#!/usr/bin/env bash
set -o errexit

cd "$(dirname "$0")"

python manage.py migrate --noinput
python manage.py seed_traditions
python manage.py seed_archive
python manage.py seed_debates
python manage.py import_content

exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-2}" \
  --timeout 60
