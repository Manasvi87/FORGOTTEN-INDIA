"""Management command to seed Forgotten India's initial sourced debates."""

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.notifications import suppress_content_notifications
from apps.community.models import DebatePost, DebateThread
from apps.traditions.ts_importer import load_frontend_debates


class Command(BaseCommand):
    help = "Seed initial sourced DebateThreads and DebatePosts from guideAndDebates.ts."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--frontend-dir",
            type=str,
            default=str(settings.FRONTEND_DIR),
            help="Path to the frontend directory.",
        )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        with suppress_content_notifications():
            self._run_seed(options)

    def _run_seed(self, options) -> None:
        frontend_dir = Path(options["frontend_dir"])
        if not (frontend_dir / "src" / "data" / "guideAndDebates.ts").exists():
            raise CommandError(f"Could not find guideAndDebates.ts under: {frontend_dir}")

        threads, hi_map = load_frontend_debates(frontend_dir)
        for item in threads:
            slug = item["id"]
            hi = hi_map.get(slug, {})
            thread, _ = DebateThread.objects.update_or_create(
                slug=slug,
                defaults={
                    "main_heading": item["mainHeading"],
                    "main_heading_hi": hi.get("mainHeading", ""),
                    "is_seeded": True,
                },
            )

            critique = item["critique"]
            DebatePost.objects.update_or_create(
                thread=thread,
                post_slug=critique["id"],
                defaults={
                    "role": DebatePost.Role.CRITIQUE,
                    "author_name": critique["author"],
                    "author_name_hi": hi.get("critiqueAuthor", ""),
                    "body": critique["body"],
                    "body_hi": hi.get("critiqueBody", ""),
                    "citation": critique.get("citation", ""),
                    "base_votes": critique.get("votes", 0),
                },
            )

            hi_counters = hi.get("counters", {})
            for counter in item.get("counters", []):
                c_hi = hi_counters.get(counter["id"], {})
                DebatePost.objects.update_or_create(
                    thread=thread,
                    post_slug=counter["id"],
                    defaults={
                        "role": DebatePost.Role.COUNTER,
                        "author_name": counter["author"],
                        "author_name_hi": c_hi.get("author", ""),
                        "body": counter["body"],
                        "body_hi": c_hi.get("body", ""),
                        "citation": counter.get("citation", ""),
                        "base_votes": counter.get("votes", 0),
                    },
                )

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(threads)} sourced debate thread(s)."))
