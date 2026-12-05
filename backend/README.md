# Forgotten India — Django Backend

Django + DRF backend for **Forgotten India**, sitting alongside `../frontend`.

## Phase A–C Setup Implemented

- **Virtual Environment:** `.venv/` inside `backend/` (Python 3.13 + Django 5.2, DRF, `django-cors-headers`, `psycopg[binary]`, `python-dotenv`).
- **Docker PostgreSQL:** `docker-compose.yml` (`postgres:16-alpine`) + `docker/postgres/init.sql` (enables `pg_trgm` extension on init).
- **Split Settings:** `config/settings/base.py`, `config/settings/dev.py`, and `config/settings/prod.py`.
- **Custom User Model:** `apps.accounts.User` (`email` as `USERNAME_FIELD`, plus `full_name` and `phone_number`), migrated first in `apps/accounts/migrations/0001_initial.py`.
- **Traditions, Claims & Source Gate (`apps.traditions`):**
  - `Tradition` & `Claim` models with `ClaimInline` under `TraditionAdmin`.
  - `publish_tradition()` in `apps/traditions/services.py` enforces that a tradition cannot go `published` unless `then_citation` and **every** claim have a real, `verified` source.
- **Audited Seeder:** `python manage.py seed_traditions` imports the 6 starter traditions from `../frontend/src/data/traditions.ts` (and Hindi data from `translationsHi.ts`), audits every citation via `audit_citation()`, and demotes vague/unverified citations to `draft`.

## Commands

```powershell
cd "C:\Users\Manasvi Chandra\OneDrive\Documents\projects\backend\Forgotten India\backend"

# Run tests
.\.venv\Scripts\python.exe manage.py test -v 2

# Re-run audited frontend import
.\.venv\Scripts\python.exe manage.py seed_traditions

# Start dev server / Admin
.\.venv\Scripts\python.exe manage.py createsuperuser
.\.venv\Scripts\python.exe manage.py runserver
```

## Switching to Docker PostgreSQL

Docker Desktop was not installed on this machine during initial setup, so `.env` currently uses `DB_ENGINE=sqlite` for local migration/test verification. Once Docker Desktop is installed:

1. Start Postgres: `docker compose up -d`
2. Change `DB_ENGINE=postgresql` in `.env`
3. Run `.\.venv\Scripts\python.exe manage.py migrate` and `.\.venv\Scripts\python.exe manage.py seed_traditions`
