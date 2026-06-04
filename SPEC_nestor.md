# Nestor — Product Specification
**Version:** 0.2 (Draft)
**Status:** Pre-implementation

> Named for the elder of Pylos in Homer's *Iliad* and *Odyssey* — a trusted counselor whose authority came not from force but from accumulated wisdom and memory.

---

## 1. Purpose & Vision

Nestor is a web-based reading environment for serious texts — political philosophy, literary fiction, poetry, and canonical essays. It provides clean, distraction-free reading combined with a personal annotation and tagging system that lets readers build a thematic map across multiple works over time.

A distinguishing feature is translation comparison: for works that exist in multiple translations, Nestor allows readers to place two translations side by side, synchronized by chapter, to compare tone, word choice, and interpretive decisions.

The core experience: pull up a text (or two translations of the same text), read carefully, highlight passages, tag them by theme, and return later to see how ideas connect across authors, works, and translators.

---

## 2. Scope

### In Scope (v1)
- User authentication (registration, login, logout)
- Text discovery via curated catalog and Internet Archive search
- Clean text reader with adjustable typography
- Translation comparison mode: two translations side by side, synced by chapter
- Passage highlighting and annotation
- Annotations optionally scoped to a specific translation or to the work as a whole
- Thematic tagging system across texts
- Personal library (saved texts + reading progress)
- Tag-based browsing (see all passages tagged with a given theme)
- Reading progress tracking (by chapter)

### Out of Scope (v1)
- Social features (sharing annotations, public profiles)
- AI-generated summaries or commentary
- PDF/scan rendering (clean text only)
- Mobile native apps
- Offline mode / local-first sync
- Export (annotations, highlights)
- Shadow library integrations
- More than two panes in comparison mode

---

## 3. User Roles

### Unauthenticated User
- Can browse the curated catalog
- Can search Internet Archive
- Can preview text and work metadata (title, author, available translations)
- Cannot read, annotate, or save texts
- Prompted to register/login to access full features

### Authenticated User
- Full reading access
- Can save works/texts to personal library
- Can highlight passages and write annotations
- Can create and assign tags
- Can track reading progress per text
- Can open comparison mode for any work with multiple translations
- Can browse their own tag index

---

## 4. Data Models

### User
```
id: UUID
email: string (unique)
password_hash: string
display_name: string
created_at: timestamp
```

---

### Work
A canonical work — the abstract entity that multiple translations or editions share.
```
id: UUID
title: string                  # canonical title (e.g. "The Brothers Karamazov")
author: string                 # original author
original_language: string      # e.g. "Russian", "German", "Ancient Greek"
year: integer | null           # year of original publication
description: string | null
genre: enum["philosophy", "fiction", "poetry", "essay", "other"]
is_curated: boolean
```

---

### Text
A specific edition or translation of a Work. One Work has one or more Texts.
```
id: UUID
work_id: UUID (FK → Work)
ia_identifier: string          # Internet Archive item ID
title: string                  # edition-specific title if different
translator: string | null      # null for works in English originally
edition: string | null         # e.g. "Penguin Classics, 1993"
year_translated: integer | null
source: enum["curated", "ia_search"]
full_text_url: string          # URL to plain text on IA
has_chapter_markers: boolean   # whether the text has parseable chapter structure
```

Constraint: (work_id, translator) should be unique for translated works; (work_id, edition) for original-language works.

---

### Chapter
Parsed structural divisions within a Text. Generated at index time if `has_chapter_markers` is true.
```
id: UUID
text_id: UUID (FK → Text)
index: integer                 # 0-based ordering
label: string                  # e.g. "Chapter 3", "Part II: Book 1", "Preface"
char_start: integer            # character offset in full text
char_end: integer
```

For texts without parseable chapters, a single Chapter record spanning the full text is created, labeled "Full Text".

---

### LibraryItem (User <-> Text relationship)
Progress is tracked per Text (a specific translation), not per Work.
```
id: UUID
user_id: UUID (FK → User)
text_id: UUID (FK → Text)
added_at: timestamp
current_chapter_index: integer  # 0-based; last chapter opened
last_read_at: timestamp | null
```

---

### Annotation
```
id: UUID
user_id: UUID (FK → User)
text_id: UUID (FK → Text)       # always scoped to a specific Text
work_id: UUID (FK → Work)       # denormalized for easier cross-translation queries
passage_start: integer          # character offset in full text
passage_end: integer
passage_text: string            # snapshot at creation time
note: string | null
translation_scope: enum["this_translation", "this_work"]
  # "this_translation": annotation is specific to word choice / style of this translator
  # "this_work": annotation is about the scene/idea itself, translator-agnostic
created_at: timestamp
updated_at: timestamp
```

---

### Tag
```
id: UUID
user_id: UUID (FK → User)
name: string                   # e.g. "alienation", "guilt", "the sublime"
color: string | null           # hex color
created_at: timestamp
```
Constraint: (user_id, name) must be unique (case-insensitive).

---

### AnnotationTag
```
annotation_id: UUID (FK → Annotation)
tag_id: UUID (FK → Tag)
```

---

## 5. Feature Specifications

### 5.1 Authentication

**Registration**
- Fields: email, display_name, password, password confirmation
- Validation:
  - Email must be valid format and not already registered → `"Email already in use"`
  - Password must be ≥ 8 characters → `"Password must be at least 8 characters"`
  - Passwords must match → `"Passwords do not match"`
- On success: creates User record, issues session token, redirects to library

**Login**
- Fields: email, password
- On invalid credentials: returns `"Invalid email or password"` (no specificity about which field)
- On success: issues session token, redirects to library

**Session**
- JWT or server-side session; token stored in httpOnly cookie
- Session expires after 30 days of inactivity

**Logout**
- Invalidates session token
- Redirects to home/catalog

---

### 5.2 Text Discovery

**Curated Catalog**
- Browsable grid/list on home screen, organized by Work
- Each Work entry shows: title, author, genre badge, description, and a translation count badge if multiple translations are available (e.g. "4 translations")
- Filterable by genre
- Clicking a Work opens a Work Detail page showing all available translations/editions

**Work Detail Page**
- Shows Work metadata (title, author, original language, year, description)
- Lists all available Texts (translations/editions) with: translator name, edition info, year
- "Add to Library" button per Text
- "Compare Translations" button — visible only when 2+ texts exist for the Work; opens translation picker before entering comparison mode

**Initial Curated Works (minimum at launch)**
- Marx: *Capital Vol. 1*, *The Communist Manifesto*, *Economic and Philosophic Manuscripts of 1848*
- Nietzsche: *Beyond Good and Evil*, *On the Genealogy of Morality*
- Locke: *Two Treatises of Government*
- Dostoevsky: *Notes from Underground*, *The Brothers Karamazov* (target: Garnett, Pevear/Volokhonsky, McDuff translations)
- Kafka: *The Trial*, *The Metamorphosis*
- Baudelaire: *Les Fleurs du Mal*
- Woolf: *To the Lighthouse*, *A Room of One's Own*
- Plato: *The Republic*, *Symposium*
- Homer: *The Iliad*, *The Odyssey* (multiple translations)

**Internet Archive Search**
- Queries the IA Metadata API (`https://archive.org/advancedsearch.php`)
- Filtered to `mediatype:texts`, `language:eng`
- Results show: title, author, date, IA identifier
- On selecting a result: user can assign it to an existing Work or create a new Work
- If no plain text version is available, item is flagged as "unavailable for reading"

---

### 5.3 Library

- Authenticated users save individual Texts (translations), not abstract Works
- Library view shows: title, translator (if applicable), author, current chapter, last read date
- Works with multiple translations saved show them grouped under the Work title
- Texts can be removed from library (does not delete annotations)
- Sorted by last read date by default; sortable by title or author

---

### 5.4 Reader (Single Text Mode)

**Text Loading**
- Full text fetched from IA plain text URL and cached server-side
- If `has_chapter_markers` is true, text is parsed into Chapter records on first load
- Loading state shown while fetching; error state if fetch fails

**Reading Experience**
- Clean, centered column layout (max-width ~680px)
- User-configurable: font size (small/medium/large), serif vs. sans-serif
- Navigation by chapter: previous/next chapter buttons; chapter selector dropdown showing all chapter labels
- Current chapter label shown in header
- Progress auto-saved on chapter navigation (updates `LibraryItem.current_chapter_index`)
- On opening a text already in library: offer "Resume reading" (last chapter) or "Start from beginning"

**Text Selection & Annotation**
- User selects text with cursor
- Tooltip appears near selection with: "Highlight" and "Annotate"
- **Highlight only**: creates Annotation with no note; defaults `translation_scope` to `"this_translation"`
- **Annotate**: opens side panel with:
  - Selected passage (read-only)
  - Text area for note (optional, max 2,000 characters)
  - Tag selector (existing tags + inline creation)
  - Scope toggle: "This translation" / "This work" — with brief explanatory label:
    - *"This translation"*: marks something specific to how this translator rendered the text
    - *"This work"*: marks something about the scene or idea itself
  - Save / Cancel
- Existing highlights rendered visually in text
- Clicking a highlight opens annotation detail in side panel

---

### 5.5 Translation Comparison Mode

**Entering Comparison Mode**
- Accessible from Work Detail page ("Compare Translations" button) or from within the reader ("Compare" button in header)
- If entering from reader: current text is pre-selected as the left pane
- User selects a second translation from a dropdown of available texts for that Work
- Layout shifts to two-column split pane

**Split Pane Layout**
- Two equal-width columns, each rendering one Text
- Each pane header shows: translator name, edition, year
- Typography settings apply to both panes simultaneously
- On narrow viewports (< 900px): comparison mode is disabled; user shown a message that comparison requires a wider screen

**Chapter Synchronization**
- Both panes display the same chapter by index (Chapter.index)
- Chapter navigation controls are shared: a single previous/next chapter control and chapter selector between the two panes advances both simultaneously
- If one Text has chapters the other lacks (structural mismatch): a warning banner is shown ("Chapter structure differs between translations — sync may be approximate") and the user can opt to navigate panes independently

**Annotation in Comparison Mode**
- Text selection and annotation work identically to single reader mode in each pane
- When annotating, the scope toggle is the same: "This translation" / "This work"
- Annotations from both panes appear in the user's unified annotation list and tag browser

**Exiting Comparison Mode**
- "Exit comparison" button in header returns to single-pane reader for the left pane's text

---

### 5.6 Tagging System

**Tag Management**
- Tags are user-scoped (private)
- Name and optional hex color
- Created inline during annotation or in a dedicated Tags view
- Case-insensitive: "Mortality" and "mortality" are the same tag
- Renameable; rename propagates to all AnnotationTag records
- Deletable; deletion removes AnnotationTag relationships but does NOT delete annotations

**Tag Browser**
- Accessible from main navigation
- Lists all user tags with annotation counts
- Clicking a tag shows all annotations for that tag, grouped by Work then by Text (translator)
- Each result shows: passage text, note (if any), work title, translator, chapter label, scope badge ("This translation" or "This work"), link to open that location in the reader

---

### 5.7 Reading Progress

- Progress tracked as `current_chapter_index` on `LibraryItem`
- Updated on every chapter navigation
- Library view displays progress as "Chapter X of Y" or as a progress bar (chapters completed / total chapters)
- "Resume reading" on re-open jumps to `current_chapter_index`

---

## 6. API Endpoints (Backend)

```
POST   /auth/register
POST   /auth/login
POST   /auth/logout

GET    /catalog                          # curated works with texts
GET    /search?q=...                     # proxy to IA search
GET    /works/:id                        # work metadata + available texts
GET    /texts/:id                        # text metadata
GET    /texts/:id/content                # full text (proxied/cached from IA)
GET    /texts/:id/chapters               # chapter list for a text

GET    /library                          # user's saved texts
POST   /library                          # add text to library
DELETE /library/:textId
PATCH  /library/:textId                  # update chapter progress

GET    /annotations?textId=...           # annotations for a specific text
GET    /annotations?workId=...           # all annotations for a work (all translations)
POST   /annotations
PATCH  /annotations/:id
DELETE /annotations/:id

GET    /tags
POST   /tags
PATCH  /tags/:id
DELETE /tags/:id

POST   /annotations/:id/tags
DELETE /annotations/:id/tags/:tagId
```

---

## 7. Tech Stack (Recommended)

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | React + Vite | Component model suits reader + split-pane annotations UI |
| Styling | Tailwind CSS | Utility-first, good for prose/reader layouts |
| Backend | Node.js + Express (or FastAPI) | Lightweight, fits the API surface |
| Database | PostgreSQL | Relational; Work/Text/Annotation hierarchy benefits from FK constraints |
| Auth | JWT in httpOnly cookie | Secure, stateless |
| Text source | Internet Archive API + plain text URLs | Free, legal, extensive |
| Hosting | Render / Railway (backend) + Vercel (frontend) | Low-friction deploys |

---

## 8. Acceptance Criteria

### Authentication
- [ ] A new user can register with email, display name, and password
- [ ] A registered user can log in and access their library
- [ ] An unauthenticated user cannot access the reader or annotations
- [ ] Session persists across page reloads

### Discovery
- [ ] Curated catalog is visible without login
- [ ] Works with multiple translations show a translation count badge
- [ ] Work Detail page lists all available translations
- [ ] IA search returns results for "Brothers Karamazov"
- [ ] A text with no plain text version is flagged as unavailable

### Reading
- [ ] A text loads and renders as clean prose, navigable by chapter
- [ ] Navigating chapters updates reading progress
- [ ] Returning to a text offers "resume reading"

### Translation Comparison
- [ ] "Compare Translations" is available for any Work with 2+ texts
- [ ] Both panes render their respective texts side by side
- [ ] Navigating chapters advances both panes simultaneously
- [ ] A structural mismatch warning is shown when chapter counts differ
- [ ] Comparison mode is disabled and explained on narrow viewports

### Annotation
- [ ] A user can highlight a passage and save it without a note
- [ ] A user can annotate with a note, tags, and a translation scope
- [ ] Scope toggle is available and labeled clearly in the annotation panel
- [ ] Highlights render in the text on return visits
- [ ] Clicking a highlight opens annotation detail

### Tagging
- [ ] Tags can be created inline during annotation
- [ ] Tag browser groups annotations by Work then by translator
- [ ] Scope badge ("This translation" / "This work") is visible on each annotation
- [ ] Renaming a tag propagates to all annotations

---

## 9. Open Questions

1. **Chapter parsing strategy**: IA plain text quality varies significantly. What heuristics should be used to detect chapter boundaries (e.g. lines matching `/^(Chapter|CHAPTER|Part|PART)\s+\w+/`)? Should this be done at index time (server) or client-side at load time?
2. **Curated text sourcing**: Should curated texts point directly to IA, or should we cache our own copies for reliability? IA item availability can change.
3. **Search scope**: Should IA search be limited to public domain texts (pre-1928) only, or allow all freely available items?
4. **Overlapping annotations**: If a user highlights overlapping passages, how should the visual overlap be rendered? (Layered highlights, merged highlight, or prevention?)
5. **Tag colors**: User-chosen hex (color picker) or from a fixed curated palette?
6. **Work-scoped annotations in tag browser**: When an annotation is scoped to "This work," should it appear once in the tag browser, or once per translation the user has read?
7. **Comparison mode on return**: If a user was in comparison mode when they last read a work, should reopening from the library restore the two-pane layout or default to single-pane?

---

*End of spec v0.2*
