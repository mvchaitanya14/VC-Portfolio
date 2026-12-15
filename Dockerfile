# syntax=docker/dockerfile:1
# One image: the built React app is served by Django (WhiteNoise) next to the API.

# ---------- 1. Frontend ----------
FROM node:22-alpine AS web
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci --no-audit --no-fund
COPY data ./data
COPY frontend ./frontend
# Validates portfolio.json against the schema, type-checks, then builds.
RUN cd frontend && npm run build

# ---------- 2. Django ----------
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt
COPY backend backend
COPY data data
COPY --from=web /app/frontend/dist frontend/dist
RUN useradd --create-home app \
 && cd backend && DJANGO_DEBUG=false DJANGO_SECRET_KEY=build-only python manage.py collectstatic --noinput \
 && chown -R app /app
USER app
ENV PORT=8000 DJANGO_DEBUG=false NUM_PROXIES=1
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD python -c "import urllib.request,os; urllib.request.urlopen('http://localhost:%s/api/health' % os.environ.get('PORT','8000'))" || exit 1
CMD ["sh", "backend/start.sh"]
