#!/bin/sh
# Production entrypoint: apply DB migrations, then serve with gunicorn.
# One worker with threads keeps the in-memory rate limiter and stats coherent on a small instance.
set -e
cd "$(dirname "$0")"
python manage.py migrate --noinput
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-1}" --threads 8 \
  --access-logfile - --timeout 30
