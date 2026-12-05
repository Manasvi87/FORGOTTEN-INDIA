#!/usr/bin/env bash
set -o errexit

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

pip install -r "$SCRIPT_DIR/requirements.txt"

DJANGO_SECRET_KEY="${DJANGO_SECRET_KEY:-build-only-placeholder}" \
DJANGO_ALLOWED_HOSTS="${DJANGO_ALLOWED_HOSTS:-localhost}" \
  python "$SCRIPT_DIR/manage.py" collectstatic --noinput

# Run migrations and editorial seeding once during build when DATABASE_URL is available,
# so container cold starts skip directly to Gunicorn.
DJANGO_SECRET_KEY="${DJANGO_SECRET_KEY:-build-only-placeholder}" \
DJANGO_ALLOWED_HOSTS="${DJANGO_ALLOWED_HOSTS:-localhost}" \
  python "$SCRIPT_DIR/bootstrap.py" --if-db-ready
