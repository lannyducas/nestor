# Nestor

A focused reading environment for serious texts — political philosophy, literary
fiction, poetry. Clean reader with personal annotations, thematic tagging, and
side-by-side translation comparison.

## Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python · Flask · SQLAlchemy · Flask-Migrate |
| Database | PostgreSQL |
| Frontend | React · Vite · Tailwind CSS v4 |
| Deployment | Render (backend) · Vercel (frontend) |

---

## Running locally

### Prerequisites

- Python 3.11+
- Node.js 18+
- Docker Desktop (for the local Postgres container)

### 1. Clone and set up Python

```bash
git clone https://github.com/your-username/nestor.git
cd nestor

python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure environment

```bash
cp .env.example .env
# Defaults work for local dev — edit if you want different Postgres credentials
```

### 3. Start Postgres

```bash
docker compose up -d
```

### 4. Run migrations and seed data

```bash
flask --app run.py db upgrade   # apply all migrations
flask --app run.py seed         # load the curated catalog (17 works / 20 texts)
```

### 5. Start the backend

```bash
flask run --port 5000
```

### 6. Start the frontend

```bash
cd client
npm install
npm run dev -- --port 5173
```

Open [http://localhost:5173](http://localhost:5173).

---

## Project structure

```
nestor/
├── run.py                   # WSGI entry point (gunicorn run:app)
├── Procfile                 # Render process definition
├── requirements.txt
├── docker-compose.yml       # Local Postgres
├── .env.example
├── migrations/              # Flask-Migrate / Alembic migrations
├── app/
│   ├── __init__.py          # App factory, extensions, blueprint registration
│   ├── config.py            # Config class — reads env vars
│   ├── reader.py            # Internet Archive fetch + chapter parsing
│   ├── seeds.py             # Curated catalog seed data
│   ├── utils/
│   │   └── auth.py          # require_auth() shared by all protected routes
│   ├── models/
│   │   ├── user.py
│   │   ├── work.py          # Work + Text
│   │   ├── library.py       # LibraryItem (reading progress)
│   │   ├── chapter.py
│   │   ├── annotation.py
│   │   ├── tag.py
│   │   └── annotation_tag.py
│   └── routes/
│       ├── auth.py          # POST /auth/register|login|logout, GET /auth/me
│       ├── catalog.py       # GET /catalog, /works/:id, /works/:id/translations|compare
│       ├── library.py       # GET/POST/DELETE/PATCH /library
│       ├── reader.py        # GET /texts/:id/content|chapters
│       ├── annotations.py   # Full annotation CRUD + tag association
│       └── tags.py          # Full tag CRUD
└── client/
    ├── vite.config.js       # Dev proxy + Tailwind plugin
    ├── .env.example         # VITE_API_URL for production builds
    └── src/
        ├── lib/
        │   └── api.js       # apiUrl() helper — routes fetches to Render in prod
        ├── context/
        │   └── AuthContext.jsx
        ├── components/
        │   ├── Nav.jsx
        │   ├── ReaderNav.jsx
        │   ├── ReaderCore.jsx   # Shared: paragraph renderer, offset utils, tooltip
        │   └── AnnotationPanel.jsx
        └── pages/
            ├── Catalog.jsx      # /
            ├── WorkDetail.jsx   # /works/:workId
            ├── Library.jsx      # /library
            ├── Reader.jsx       # /reader/:textId
            ├── Compare.jsx      # /compare/:workId
            ├── TagBrowser.jsx   # /tags
            ├── Login.jsx        # /login
            └── Register.jsx     # /register
```

---

## Deploying

### Backend → Render

1. Create a new Render web service and add a **PostgreSQL** database — Render injects
   `DATABASE_URL` automatically.
2. Connect your GitHub repo. Render detects the `Procfile` and runs
   `gunicorn run:app`.
3. Set these environment variables in Render:

   | Variable | Value |
   |----------|-------|
   | `FLASK_ENV` | `production` |
   | `FLASK_SECRET_KEY` | a long random string |
   | `CORS_ORIGINS` | your Vercel frontend URL (e.g. `https://nestor.vercel.app`) |
   | `SETUP_KEY` | a secret string you choose (remove after setup) |

4. After the first deploy, trigger migrations + seed remotely:
   ```bash
   curl -s -X POST https://your-app.onrender.com/setup \
        -H "Content-Type: application/json" \
        -d '{"key": "your-setup-key"}' | python -m json.tool
   ```
   Expected response: `{"status": "ok", "results": {"migrations": "ok", "seed": {"works_added": 17, "texts_added": 20}}}`

   Once setup is confirmed, **remove `SETUP_KEY`** from Render env vars to
   disable the endpoint permanently.

### Frontend → Vercel

1. Import the repo in Vercel. Set the **root directory** to `client/`.
2. Build command: `npm run build` — Vercel detects Vite automatically.
3. Set this environment variable in Vercel:

   | Variable | Value |
   |----------|-------|
   | `VITE_API_URL` | your Render backend URL (e.g. `https://nestor-production.onrender.com`) |

4. Deploy. The `apiUrl()` helper in `src/lib/api.js` uses `VITE_API_URL` to
   direct all API calls to Render. In local dev, leave `VITE_API_URL` unset
   and the Vite proxy handles routing to `localhost:5000`.

---

## Key architectural notes

- **Annotation offsets** — DB stores absolute char offsets into the full IA text.
  Each rendered `<p>` carries `data-para-start` so `getCharOffsetInChapter()`
  can map a DOM selection back to an exact offset without counting across the
  `\n\n` paragraph gaps.
- **Chapter caching** — chapters are parsed once from the IA plain text and
  persisted to Postgres. Subsequent loads hit the DB, not the IA endpoint.
- **Session cookies** — Flask sessions with `SameSite=None; Secure` in production
  so the Vercel frontend can send credentials cross-origin to Render.
- **Translation comparison** — `Annotation.work_id` is denormalised from
  `Text.work_id` at creation time, enabling fast cross-translation annotation
  queries without joins through the texts table.
