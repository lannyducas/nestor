# Nestor

A web-based reading environment for serious texts (political philosophy,
literary fiction, poetry). Clean reader, personal annotation system,
thematic tagging, and translation comparison mode.

## Current state

### Backend (all slices complete, deployed to Render)
- Auth: register, login, logout, /auth/me — Flask sessions
- Catalog: Work + Text models, 17 curated works / 20 texts seeded (`flask seed`)
- Library: LibraryItem model, GET/POST/DELETE/PATCH /library
- Reader: Chapter model, GET /texts/:id/content + /chapters; IA fetch + filesystem cache under instance/text_cache/
- Annotations: Annotation, Tag, AnnotationTag models; full CRUD; POST/DELETE /annotations/:id/tags; GET /annotations?tagId= filter via annotation_tags join
- Translation Comparison: GET /works/:id/translations, GET /works/:id/compare (chapter_sync_warning, work ownership validation)
- Setup endpoint: POST /setup — runs flask_migrate.upgrade() + run_seed(); disabled unless SETUP_KEY env var is set; SETUP_KEY has been removed from Render after seeding
- Audit fixes applied: reader endpoints require auth, `_require_auth()` centralised in `app/utils/auth.py`, model import order fixed (tag → annotation → annotation_tag), bare `except Exception` narrowed to `RequestException` in reader routes, ON DELETE CASCADE on annotation_tags.tag_id FK

### Frontend (all slices complete, not yet deployed)
- Scaffold: React + Vite at `client/`, Tailwind CSS v4 via `@tailwindcss/vite` plugin
- Auth UI: /login and /register pages; AuthContext with session restore
- Catalog UI: /catalog browsable grid with genre filter pills; /works/:id work detail with translations list and Add to Library / Read buttons
- Reader UI: /reader/:textId — chapter pagination, resume-reading prompt, progress saving, typography controls (size + serif/sans, persisted to localStorage), ReaderNav with scroll-hide behaviour
- Annotation UI: text selection → tooltip (Highlight / Annotate), highlight rendering with `<mark>` spans, AnnotationPanel slide-in with note, scope toggle, tag management
- Tag Browser: /tags — all user tags with annotation counts; expand to see annotations grouped by work/text; inline rename/delete; "Go to passage" links navigate to reader with jumpToPassage offset
- Translation Comparison: /compare/:workId — two-column split reader, shared chapter navigation, per-pane annotation support, chapter sync warning banner, narrow-viewport message

## Stack
- Backend: Python + Flask, deployed on Render at https://nestor-api-onc9.onrender.com
- Database: PostgreSQL — managed by Render (DATABASE_URL injected automatically)
- ORM: SQLAlchemy + Flask-Migrate
- Frontend: React + Vite, port 5173 (dev) — Vercel deploy pending

## Deployment

### Backend (Render) — live
- URL: https://nestor-api-onc9.onrender.com
- Process: `gunicorn run:app` (Procfile)
- CORS_ORIGINS set to Vercel frontend URL once that is known
- SETUP_KEY has been removed — POST /setup returns 403

### Frontend (Vercel) — pending
1. Import repo in Vercel, set root directory to `client/`
2. Set env var: `VITE_API_URL=https://nestor-api-onc9.onrender.com`
3. After deploy, update `CORS_ORIGINS` on Render to the Vercel domain

### Remote setup pattern (for reference)
POST /setup is a one-shot endpoint that runs `flask_migrate.upgrade()` then `run_seed()`.
It is disabled unless `SETUP_KEY` is set in env. After first use, remove SETUP_KEY to
permanently disable it. Idempotent — safe to run twice (seed skips existing records).

```bash
curl -s -X POST https://nestor-api-onc9.onrender.com/setup \
     -H "Content-Type: application/json" \
     -d '{"key": "YOUR_KEY"}' | python -m json.tool
```

## Key architectural decisions

### Annotation offset calculation (`data-para-start`)
IA plain text is split into paragraphs by `/\n{2,}/` and rendered with `\n` collapsed to spaces within each paragraph. DB offsets are absolute positions in the full `content` string. To map DOM selection back to DB offsets without error:
- Each rendered `<p>` carries `data-para-start` = its byte offset within `chapterText`
- On `mouseup`, `getCharOffsetInChapter()` walks text nodes *within* the containing `<p>` only, then adds `data-para-start`
- `\n→space` is 1:1 in length so counts stay exact within a paragraph
- Absolute offset = `chapter.char_start + charOffsetInChapter`
- This avoids counting across the discarded `\n\n` gap bytes between paragraphs

### AnnotationPanel key remount pattern
`<AnnotationPanel key={panelAnnotation?.id ?? 'new'} ...>` forces a clean React remount whenever a different annotation is opened. Eliminates all stale form state between annotations without needing `useEffect` reset logic.

### Vite dev proxy + production API routing
`vite.config.js` proxies `/api/*` → `http://localhost:5000` (stripping the `/api` prefix). All frontend fetch calls use `apiUrl('/api/...')` from `client/src/lib/api.js`. In dev, `apiUrl` returns the path as-is (proxy handles it). In production, `VITE_API_URL` is baked into the build and `apiUrl` strips `/api` and prepends the Render base URL — so `/api/auth/login` → `https://nestor-api-onc9.onrender.com/auth/login`.

### AuthContext session restore pattern
`AuthProvider` fires `GET /api/auth/me` on mount and holds `loading: true` until it resolves. `AppRoutes` renders `null` while `loading` is true. This prevents any flash of unauthenticated UI on page reload before the session check completes. Routes that require auth redirect to `/login` with `{ state: { from: location.pathname } }` so they can redirect back after login.

### Annotation workId query uses denormalized column
`Annotation.work_id` is copied from `Text.work_id` at creation time. `GET /annotations?workId=` filters directly on `annotations.work_id` — no JOIN through `texts`. This makes cross-translation annotation queries fast at the cost of one extra column.

### Chapter parsing fallback
If regex finds zero chapter headers in a `has_chapter_markers=true` text (common with poor IA OCR quality), `parse_chapters()` falls back to a single "Full Text" chapter spanning the whole text. This also applies to all `has_chapter_markers=false` texts. The DB uniqueness constraint `(text_id, index)` prevents duplicate parsing.

### jumpToPassage navigation
TagBrowser passes `{ jumpToPassage: ann.passage_start }` in React Router location state when navigating to the Reader. Reader.jsx detects this on mount (after chapters load), finds the chapter containing that offset via `chapters.findIndex(ch => ch.char_start <= offset < ch.char_end)`, jumps there directly, and suppresses the resume banner.

### Session cookies cross-origin
In production, `SESSION_COOKIE_SAMESITE = "None"` and `SESSION_COOKIE_SECURE = True` so the Vercel frontend can send cookies cross-origin to Render. Flask-CORS is configured with `supports_credentials=True` and an explicit `CORS_ORIGINS` list (not `"*"`).

## Backend project structure
```
app/
  __init__.py          — app factory; registers all blueprints and models
  config.py            — environment config (DB, session secret, CORS_ORIGINS)
  reader.py            — fetch_text (IA + filesystem cache), parse_chapters, get_or_parse_chapters
  seeds.py             — curated seed data; run_seed() callable + flask seed CLI
  utils/
    auth.py            — shared require_auth() used by all protected blueprints
  models/
    user.py            — User
    work.py            — Work, Text
    library.py         — LibraryItem
    chapter.py         — Chapter
    annotation.py      — Annotation
    tag.py             — Tag
    annotation_tag.py  — annotation_tags join table (db.Table, no model class)
  routes/
    auth.py            — POST /auth/register|login|logout, GET /auth/me
    catalog.py         — GET /catalog, /works/:id, /works/:id/translations, /works/:id/compare
    library.py         — GET/POST/DELETE/PATCH /library, /library/:textId
    reader.py          — GET /texts/:id/content, /texts/:id/chapters
    annotations.py     — GET/POST/PATCH/DELETE /annotations; POST/DELETE /annotations/:id/tags
    tags.py            — GET/POST/PATCH/DELETE /tags
    setup.py           — POST /setup (disabled unless SETUP_KEY env var is set)
```

## Frontend project structure
```
client/src/
  main.jsx
  App.jsx              — BrowserRouter + AuthProvider + AppRoutes
  index.css            — Tailwind import + @theme (--font-serif, --font-sans, --color-ink-*)
  lib/
    api.js             — apiUrl() helper: dev returns path as-is; prod strips /api + prepends VITE_API_URL
  context/
    AuthContext.jsx    — user state, login/logout/register, /auth/me restore on mount
  pages/
    Catalog.jsx        — / — works grid with genre filter
    WorkDetail.jsx     — /works/:workId — translations list, Add to Library, Read, Compare
    Login.jsx          — /login
    Register.jsx       — /register
    Library.jsx        — /library (placeholder)
    Reader.jsx         — /reader/:textId — full reader with annotations; handles jumpToPassage state
    TagBrowser.jsx     — /tags — tag list with counts, expandable annotation groups, inline rename/delete
    Compare.jsx        — /compare/:workId — split-pane comparison reader
  components/
    Nav.jsx            — shared header for catalog/detail pages
    ReaderNav.jsx      — minimal fixed reader header, hides on scroll-down
    ReaderCore.jsx     — shared: buildParagraphs, getCharOffsetInChapter, ParagraphContent, ChapterText, SelectionTooltip
    AnnotationPanel.jsx — slide-in panel: new annotation / view-edit existing
```

## Design system
- Palette: `--color-ink-*` (warm parchment browns, not cool gray) — ink-50 background, ink-900 text
- Fonts: Lora (serif, headings + reader body), Inter (sans, UI chrome)
- Inputs: underline-only style in auth forms; editorial, not startup-y
- Buttons: ink-900 fill for primary; hairline border for secondary
- Reader column: max-width 68ch, leading 1.8–1.9 depending on font size

## Running locally
```bash
# Backend (from project root)
source venv/bin/activate
flask run --port 5000

# Frontend (from client/)
npm run dev -- --port 5173
```

## Next
- Deploy frontend to Vercel; set VITE_API_URL=https://nestor-api-onc9.onrender.com; update CORS_ORIGINS on Render
- Library page UI (list saved texts, reading progress, link to reader)
- Internet Archive search proxy: GET /search?q= → IA advancedsearch.php, flag items with no plain-text file

## Spec
Full product spec is in SPEC_nestor.md — read this before making any structural decisions.
