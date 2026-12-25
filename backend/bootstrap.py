#!/usr/bin/env python
"""Fast, idempotent startup bootstrapper for Forgotten India.

Computes a SHA-256 fingerprint across migrations, seed commands, and /content files.
When the connected database already recorded the matching fingerprint, cold-start
boot skips all migrate/seed/import work in sub-second time so Gunicorn binds right away.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent

load_dotenv(BACKEND_DIR / ".env")
load_dotenv(PROJECT_ROOT / ".env.local")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")


def _iter_tracked_files() -> list[Path]:
    """Return sorted migration, seed-command, and editorial content files."""
    files: list[Path] = []
    apps_dir = BACKEND_DIR / "apps"
    if apps_dir.exists():
        files.extend(apps_dir.glob("*/migrations/*.py"))
        files.extend(apps_dir.glob("*/management/commands/seed_*.py"))
        files.extend(apps_dir.glob("*/management/commands/import_content.py"))

    content_dir = PROJECT_ROOT / "content"
    if content_dir.exists():
        for path in content_dir.rglob("*"):
            if path.is_file():
                files.append(path)

    frontend_data_dir = PROJECT_ROOT / "frontend" / "src" / "data"
    if frontend_data_dir.exists():
        files.extend(frontend_data_dir.glob("*.ts"))

    return sorted(set(files), key=lambda p: p.relative_to(PROJECT_ROOT).as_posix())


def compute_bootstrap_stamp() -> str:
    """Compute a deterministic hash representing schema + seed/content inputs."""
    digest = hashlib.sha256()
    for path in _iter_tracked_files():
        rel = path.relative_to(PROJECT_ROOT).as_posix()
        digest.update(rel.encode("utf-8"))
        digest.update(b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()


def _is_postgres_url(url: str) -> bool:
    return url.startswith(("postgres://", "postgresql://"))


def _check_postgres_stamp_fast(database_url: str, expected_stamp: str) -> bool:
    """Return True if Postgres already has expected_stamp without importing Django."""
    try:
        import psycopg
    except ImportError:
        return False

    connect_kwargs: dict = {"connect_timeout": 10}
    ssl_require = os.environ.get("DB_SSL_REQUIRE", "True").lower() in ("1", "true", "yes")
    if ssl_require and "sslmode=" not in database_url:
        connect_kwargs["sslmode"] = "require"

    try:
        with psycopg.connect(database_url, **connect_kwargs) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT
                      EXISTS (
                        SELECT 1 FROM information_schema.tables
                        WHERE table_schema = 'public' AND table_name = 'fi_bootstrap_state'
                      ),
                      EXISTS (
                        SELECT 1 FROM information_schema.tables
                        WHERE table_schema = 'public' AND table_name = 'django_migrations'
                      )
                    """
                )
                has_stamp_table, has_migrations = cur.fetchone() or (False, False)
                if not (has_stamp_table and has_migrations):
                    return False
                cur.execute("SELECT stamp FROM fi_bootstrap_state WHERE id = 1")
                row = cur.fetchone()
                return bool(row and row[0] == expected_stamp)
    except Exception:
        return False


def _save_stamp_via_django(stamp: str) -> None:
    from django.db import connection

    with connection.cursor() as cur:
        if connection.vendor == "postgresql":
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS fi_bootstrap_state (
                    id SMALLINT PRIMARY KEY,
                    stamp TEXT NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                """
                INSERT INTO fi_bootstrap_state (id, stamp, updated_at)
                VALUES (1, %s, NOW())
                ON CONFLICT (id)
                DO UPDATE SET stamp = EXCLUDED.stamp, updated_at = NOW()
                """,
                [stamp],
            )
        else:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS fi_bootstrap_state (
                    id INTEGER PRIMARY KEY,
                    stamp TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                INSERT OR REPLACE INTO fi_bootstrap_state (id, stamp, updated_at)
                VALUES (1, %s, datetime('now'))
                """,
                [stamp],
            )


def _check_django_stamp(expected_stamp: str) -> bool:
    from django.db import connection

    try:
        tables = set(connection.introspection.table_names())
        if "fi_bootstrap_state" not in tables or "django_migrations" not in tables:
            return False
        with connection.cursor() as cur:
            cur.execute("SELECT stamp FROM fi_bootstrap_state WHERE id = 1")
            row = cur.fetchone()
            return bool(row and row[0] == expected_stamp)
    except Exception:
        return False


def run_bootstrap(*, force: bool = False, if_db_ready: bool = False) -> int:
    started = time.perf_counter()
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if if_db_ready and not database_url:
        print("Build bootstrap skipped: DATABASE_URL is not set during build.")
        return 0

    expected_stamp = compute_bootstrap_stamp()

    if not force and _is_postgres_url(database_url):
        if _check_postgres_stamp_fast(database_url, expected_stamp):
            elapsed = time.perf_counter() - started
            print(f"Bootstrap skipped cleanly in {elapsed:.2f}s (stamp {expected_stamp[:12]}).")
            return 0

    sys.path.insert(0, str(BACKEND_DIR))
    import django

    django.setup()
    from django.core.management import call_command

    if not force and _check_django_stamp(expected_stamp):
        elapsed = time.perf_counter() - started
        print(f"Bootstrap skipped cleanly in {elapsed:.2f}s (stamp {expected_stamp[:12]}).")
        return 0

    call_command("migrate", interactive=False)
    call_command("seed_traditions")
    call_command("seed_archive")
    call_command("seed_debates")
    call_command("import_content", publish_traditions=True)
    call_command("import_knowledge")

    _save_stamp_via_django(expected_stamp)
    elapsed = time.perf_counter() - started
    print(f"Bootstrap completed in {elapsed:.2f}s (stamp {expected_stamp[:12]}).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Fast single-process DB bootstrap.")
    parser.add_argument("--force", action="store_true", help="Force running migrate, seeds, and import.")
    parser.add_argument(
        "--if-db-ready",
        action="store_true",
        help="No-op cleanly if DATABASE_URL is unset (safe for build-stage usage).",
    )
    args = parser.parse_args()
    return run_bootstrap(force=args.force, if_db_ready=args.if_db_ready)


if __name__ == "__main__":
    raise SystemExit(main())
