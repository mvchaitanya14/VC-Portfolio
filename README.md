# Data-Driven Developer Portfolio

A full-stack personal portfolio: **React + TypeScript** (plain CSS, no UI or animation libraries) on the front, **Django 5 + Django REST Framework** on the back.
Nothing about the person is hard-coded. Every word, date, skill, project, colour and section comes from one file:
[`data/portfolio.json`](data/portfolio.json). Change it, push, and the pipeline validates, tests, builds and redeploys.
On a running server the API also **hot-reloads** the file, so edits go live within a few seconds without a restart.

```
data/portfolio.json ──► JSON Schema validation (CI + server start-up)
        │
        ├──► Django REST API  ── /api/portfolio  (ETag, 304s, hot reload)
        │                     ── /api/resume     (served from data/, path-traversal safe)
        │                     ── /api/contact    (serializer validation, honeypot, token-bucket throttle, saved via ORM, optional email)
        │                     ── /api/stats, /api/health, /api/swagger-ui, /admin/
        │
        └──► Vite plugin      ── injects <title>, meta, Open Graph, JSON-LD into index.html at build time
                              ── bundles a static snapshot as an offline fallback
                                         │
                                         ▼
                              React SPA (fetches API → falls back to snapshot), served by Django via WhiteNoise
```

---

## Use it for yourself

1. Edit **`data/portfolio.json`**. The schema (`data/portfolio.schema.json`) gives you autocomplete and inline errors in VS Code.
2. Put your resume in `data/` and set `resume.file` (or set `resume.url` to link to an external one instead).
3. Run `npm run validate:data` in `frontend/`. It reports exactly which field is wrong.
4. Push. That's it.

| You want to… | Change in `portfolio.json` |
|---|---|
| Re-order, rename or hide sections | `sections[]`. Order is page and nav order; `"enabled": false` hides a section |
| Change brand colours | `theme.accent`, `theme.accentSecondary`, `theme.defaultMode` (`dark` / `light` / `system`) |
| Name, title and intro line in the hero | `profile.name`, `profile.headline`, `profile.tagline` |
| Photo in the hero | `profile.avatar` (a URL, or a file name you put in `data/`) |
| Skill icons | `skills.categories[].items[].icon`: a [devicon](https://devicon.dev) id like `java/java-original`, any full URL, or `""` for an auto-generated monogram |
| Add a promotion at the same company | Add another entry to that company's `roles[]`. Both roles show under the one company |
| Project links / images | `projects[].links[]`, `projects[].image` (optional screenshot) |
| Endpoints in the live API console | `architecture.endpoints[]` |

Empty strings hide things. For example, a social link with `"url": ""` won't render, which is why GitHub is hidden right now. To add more (LinkedIn, X, a blog), append `{ "platform": "LinkedIn", "icon": "linkedin", "url": "https://..." }` to `profile.socials`.

---

## Run locally

Prerequisites: Node 20+, Python 3.12+.

```bash
# Terminal 1: API on :8000 (reads ../data)
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000

# Terminal 2: frontend on :5173 (proxies /api to :8000)
cd frontend
npm install
npm run dev
```

To read contact messages in the admin, create a login once with `python manage.py createsuperuser`, then open http://localhost:8000/admin/.

The frontend also works **without** the backend: it falls back to the static snapshot, the contact form opens the visitor's mail app, and the API console replays snapshot data.

Tests: `cd backend && python manage.py test` · `cd frontend && npm test && npm run typecheck`

### One container (production)

```bash
docker compose up --build        # http://localhost:8000
```

The image builds the React app, then serves it from Django with WhiteNoise next to the API, under gunicorn. `docker-compose.yml` mounts `./data` read-only, so editing the JSON on the host updates the live site without a rebuild.

Environment variables:

| Variable | Purpose |
|---|---|
| `DJANGO_SECRET_KEY` | Required in production |
| `DJANGO_DEBUG` | `false` in production (the Docker image sets this) |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated host names (default allows `localhost` and `*.onrender.com`) |
| `DATABASE_URL` | Postgres URL in production; SQLite file locally when unset |
| `PORTFOLIO_DATA_DIR` | Folder containing `portfolio.json` (default `../data`) |
| `PORTFOLIO_MAIL_ENABLED`, `EMAIL_HOST/PORT/HOST_USER/HOST_PASSWORD` | Email contact messages to `profile.email` |
| `PORTFOLIO_CONTACT_BURST`, `PORTFOLIO_CONTACT_REFILL_SECONDS` | Rate limit (default 3 messages per 10 min per IP) |
| `NUM_PROXIES` | Proxies in front of the app, so the client IP is read correctly (`1` in the image) |

---

## Deploy (Render)

[`render.yaml`](render.yaml) is a Render Blueprint: one Docker web service plus a Postgres database for contact messages, both on the free plan.

1. Push this project to a GitHub repository.
2. In Render: **New → Blueprint**, pick the repository, and confirm.
3. Render builds the Dockerfile, generates `DJANGO_SECRET_KEY`, wires `DATABASE_URL`, and gives you a `https://<name>.onrender.com` URL.
4. Every push to `main` redeploys. That includes data-only edits to `portfolio.json`.

Free-plan notes: the service sleeps after about 15 minutes without traffic, and the first visit after that takes about a minute to wake it. Render's free Postgres expires after 30 days, unless you upgrade or point `DATABASE_URL` at another free Postgres such as Neon.

To read messages on the live site, open the service's **Shell** in Render and run `python backend/manage.py createsuperuser`, then sign in at `/admin/`.

## CI (`.github/workflows/ci-cd.yml`)

On every push to `main`, on every PR, and on manual "Run workflow":

1. **Data + Frontend**: schema-validate `portfolio.json` (plus semantic checks: unique ids, date ranges, resume file exists), type-check, unit-test, build.
2. **Backend (Django)**: `manage.py check`, verify migrations are up to date, run the test suite against the real `data/` folder.
3. **Docker**: build and push `ghcr.io/<owner>/<repo>`. If the secret `DEPLOY_HOOK_URL` is set, the job calls it to redeploy.
4. **GitHub Pages** (optional): set the repo variable `DEPLOY_PAGES=true` to also publish a static-only copy.

---

## Project layout

```
data/                       portfolio.json, portfolio.schema.json, resume.pdf  ← the only thing you edit
backend/
  config/                   settings (env-driven), root URLs, WSGI
  portfolio/                the app: repository, views, serializers, model, admin, throttle, middleware, tests
  start.sh                  production entrypoint: migrate, then gunicorn
frontend/
  plugins/portfolioData.ts  Vite plugin: SEO injection, snapshot, dev HMR
  scripts/validate-data.mjs schema + semantic validation (CI)
  src/api, context, hooks, components, sections, styles
Dockerfile, docker-compose.yml, render.yaml, .github/workflows/ci-cd.yml
```
