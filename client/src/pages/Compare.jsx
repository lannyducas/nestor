import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AnnotationPanel from '../components/AnnotationPanel'
import {
  FONT_SIZE_CLASS,
  getCharOffsetInChapter,
  ChapterText,
  SelectionTooltip,
} from '../components/ReaderCore'
import { apiUrl } from '../lib/api'

function savedPref(key, fallback) {
  try { return localStorage.getItem(key) || fallback } catch { return fallback }
}

// ── ComparePane ───────────────────────────────────────────────────────────────
// A self-contained scrollable reading pane. Handles its own mouseup and fires
// onSelection(selectionData) upward when the user selects text in this pane.

function ComparePane({
  textId,
  textMeta,
  chapters,
  chapterIndex,
  content,
  annotations,
  fontSize,
  fontFamily,
  onSelection,  // (selectionData) => void
  onMarkClick,  // (annotation) => void
}) {
  const chapter = chapters[chapterIndex] ?? null
  const chapterText = chapter && content ? content.slice(chapter.char_start, chapter.char_end) : ''
  const containerRef = useRef(null)

  const chapterAnnotations = chapter
    ? annotations.filter(
        (a) => a.passage_start >= chapter.char_start && a.passage_end <= chapter.char_end
      )
    : []

  function handleMouseUp() {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || !sel.rangeCount) return

    const range = sel.getRangeAt(0)
    const passageText = range.toString().trim()
    if (!passageText) return

    const col = containerRef.current
    if (!col || !col.contains(range.commonAncestorContainer)) return

    const startInChapter = getCharOffsetInChapter(range.startContainer, range.startOffset, col)
    const endInChapter   = getCharOffsetInChapter(range.endContainer,   range.endOffset,   col)

    if (!chapter) return
    const passage_start = chapter.char_start + Math.min(startInChapter, endInChapter)
    const passage_end   = chapter.char_start + Math.max(startInChapter, endInChapter)

    onSelection({
      passage_start,
      passage_end,
      passage_text: passageText,
      rect: range.getBoundingClientRect(),
    })
  }

  if (!content && !chapter) {
    return (
      <div className="flex-1 overflow-y-auto flex items-center justify-center">
        <p className="text-sm text-[--color-ink-400]">Loading…</p>
      </div>
    )
  }

  if (!chapter) {
    return (
      <div className="flex-1 overflow-y-auto flex items-center justify-center px-8">
        <p className="text-sm text-[--color-ink-400] italic font-serif text-center">
          This translation has no chapter at this position.
        </p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto" onMouseUp={handleMouseUp}>
      <div className="max-w-[54ch] mx-auto px-6 py-10">
        {/* Pane header */}
        <div className="mb-8 pb-5 border-b border-[--color-ink-100]">
          <p className="text-sm font-medium text-[--color-ink-800]">
            {textMeta?.translator ?? 'Original'}
          </p>
          {(textMeta?.edition || textMeta?.year_translated) && (
            <p className="text-xs text-[--color-ink-400] mt-0.5">
              {[textMeta.edition, textMeta.year_translated].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>

        {chapters.length > 1 && (
          <p className="text-xs tracking-widest uppercase text-[--color-ink-400] mb-8">
            {chapter.label}
          </p>
        )}

        <ChapterText
          chapterText={chapterText}
          chapterStart={chapter.char_start}
          fontSize={fontSize}
          fontFamily={fontFamily}
          annotations={chapterAnnotations}
          onMarkClick={onMarkClick}
          containerRef={containerRef}
        />
      </div>
    </div>
  )
}

// ── Compare ───────────────────────────────────────────────────────────────────

export default function Compare() {
  const { workId } = useParams()
  const { user }   = useAuth()
  const navigate   = useNavigate()

  // Translations list (from /works/:id/translations)
  const [translationsData, setTranslationsData] = useState(null)
  const [textAId, setTextAId] = useState(null)
  const [textBId, setTextBId] = useState(null)

  // Compare metadata (chapter_sync_warning, work info)
  const [chapterSyncWarning, setChapterSyncWarning] = useState(false)
  const [workTitle,          setWorkTitle]          = useState('')

  // Per-pane content
  const [chaptersA, setChaptersA] = useState([])
  const [contentA,  setContentA]  = useState('')
  const [chaptersB, setChaptersB] = useState([])
  const [contentB,  setContentB]  = useState('')
  const [annotationsA, setAnnotationsA] = useState([])
  const [annotationsB, setAnnotationsB] = useState([])
  const [loadingPanes, setLoadingPanes] = useState(false)

  // Shared chapter index (both panes navigate together)
  const [chapterIndex, setChapterIndex] = useState(0)

  // Typography (synced with reader prefs)
  const [fontSize,   setFontSize]   = useState(() => savedPref('reader-font-size',   'medium'))
  const [fontFamily, setFontFamily] = useState(() => savedPref('reader-font-family', 'serif'))
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef(null)

  // Shared selection / annotation panel
  const [activeSelection, setActiveSelection] = useState(null)
  const [activePaneId,    setActivePaneId]    = useState(null) // textId of the pane that produced the selection
  const [panelOpen,       setPanelOpen]       = useState(false)
  const [panelMode,       setPanelMode]       = useState(null)
  const [panelAnnotation, setPanelAnnotation] = useState(null)

  // ── Auth guard ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) navigate('/login', { replace: true })
  }, [user])

  // ── Close typography popover on outside click ─────────────────────────────────
  useEffect(() => {
    if (!settingsOpen) return
    function onDown(e) {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) setSettingsOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [settingsOpen])

  // ── Fetch translations list ───────────────────────────────────────────────────
  useEffect(() => {
    if (!workId) return
    fetch(apiUrl(`/api/works/${workId}/translations`))
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!data) return
        setTranslationsData(data)
        setWorkTitle(data.work_title ?? '')
        if (data.texts.length >= 2) {
          setTextAId(data.texts[0].id)
          setTextBId(data.texts[1].id)
        }
      })
  }, [workId])

  // ── Fetch compare metadata ────────────────────────────────────────────────────
  useEffect(() => {
    if (!textAId || !textBId || textAId === textBId) return
    fetch(apiUrl(`/api/works/${workId}/compare?textA=${textAId}&textB=${textBId}`))
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) setChapterSyncWarning(data.chapter_sync_warning)
      })
  }, [workId, textAId, textBId])

  // ── Load content + chapters for both panes ────────────────────────────────────
  useEffect(() => {
    if (!textAId || !textBId || textAId === textBId || !user) return
    setLoadingPanes(true)
    setChapterIndex(0)
    setContentA('')
    setContentB('')

    Promise.all([
      fetch(apiUrl(`/api/texts/${textAId}/chapters`), { credentials: 'include' }).then((r) => r.ok ? r.json() : []),
      fetch(apiUrl(`/api/texts/${textAId}/content`),  { credentials: 'include' }).then((r) => r.ok ? r.text() : ''),
      fetch(apiUrl(`/api/texts/${textBId}/chapters`), { credentials: 'include' }).then((r) => r.ok ? r.json() : []),
      fetch(apiUrl(`/api/texts/${textBId}/content`),  { credentials: 'include' }).then((r) => r.ok ? r.text() : ''),
    ])
      .then(([chA, cA, chB, cB]) => {
        setChaptersA(chA); setContentA(cA)
        setChaptersB(chB); setContentB(cB)
      })
      .finally(() => setLoadingPanes(false))
  }, [textAId, textBId, user])

  // ── Fetch annotations for both panes ─────────────────────────────────────────
  useEffect(() => {
    if (!user || !textAId) return
    fetch(apiUrl(`/api/annotations?textId=${textAId}`), { credentials: 'include' })
      .then((r) => r.ok ? r.json() : []).then(setAnnotationsA).catch(() => {})
  }, [user, textAId])

  useEffect(() => {
    if (!user || !textBId) return
    fetch(apiUrl(`/api/annotations?textId=${textBId}`), { credentials: 'include' })
      .then((r) => r.ok ? r.json() : []).then(setAnnotationsB).catch(() => {})
  }, [user, textBId])

  // ── Dismiss tooltip on Escape ─────────────────────────────────────────────────
  useEffect(() => {
    if (!activeSelection) return
    const onKey = (e) => { if (e.key === 'Escape') setActiveSelection(null) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [activeSelection])

  // ── Selection handlers ────────────────────────────────────────────────────────
  function handleSelectionFromPane(sel, textId) {
    setActivePaneId(textId)
    setActiveSelection(sel)
  }

  function handleMarkClickFromPane(annotation, textId) {
    const sel = window.getSelection()
    if (sel && !sel.isCollapsed) return
    setActiveSelection(null)
    setActivePaneId(textId)
    setPanelMode('view')
    setPanelAnnotation(annotation)
    setPanelOpen(true)
  }

  // ── Tooltip actions ───────────────────────────────────────────────────────────
  async function handleHighlight() {
    if (!activeSelection || !activePaneId) return
    const sel = activeSelection
    setActiveSelection(null)
    window.getSelection()?.removeAllRanges()

    const r = await fetch(apiUrl('/api/annotations'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text_id:          activePaneId,
        passage_start:    sel.passage_start,
        passage_end:      sel.passage_end,
        passage_text:     sel.passage_text,
        translation_scope: 'this_translation',
      }),
    })
    if (r.ok) {
      const ann = await r.json()
      if (activePaneId === textAId) setAnnotationsA((p) => [...p, ann])
      else setAnnotationsB((p) => [...p, ann])
    }
  }

  function handleAnnotate() {
    if (!activeSelection) return
    window.getSelection()?.removeAllRanges()
    setPanelMode('new')
    setPanelAnnotation(null)
    setPanelOpen(true)
  }

  // ── Panel callbacks ───────────────────────────────────────────────────────────
  function handleAnnotationSaved(newAnn) {
    if (activePaneId === textAId) setAnnotationsA((p) => [...p, newAnn])
    else setAnnotationsB((p) => [...p, newAnn])
    closePanel()
  }
  function handleAnnotationUpdated(updated) {
    setAnnotationsA((p) => p.map((a) => a.id === updated.id ? updated : a))
    setAnnotationsB((p) => p.map((a) => a.id === updated.id ? updated : a))
    closePanel()
  }
  function handleAnnotationDeleted(id) {
    setAnnotationsA((p) => p.filter((a) => a.id !== id))
    setAnnotationsB((p) => p.filter((a) => a.id !== id))
    closePanel()
  }
  function closePanel() {
    setPanelOpen(false)
    setActiveSelection(null)
    setActivePaneId(null)
  }

  function changeFontSize(s) {
    setFontSize(s)
    try { localStorage.setItem('reader-font-size', s) } catch {}
  }
  function changeFontFamily(f) {
    setFontFamily(f)
    try { localStorage.setItem('reader-font-family', f) } catch {}
  }

  // ── Derived ───────────────────────────────────────────────────────────────────
  const texts     = translationsData?.texts ?? []
  const textAMeta = texts.find((t) => t.id === textAId)
  const textBMeta = texts.find((t) => t.id === textBId)
  const maxChapters = Math.max(chaptersA.length, chaptersB.length, 1)
  const canGoPrev = chapterIndex > 0
  const canGoNext = chapterIndex < maxChapters - 1

  if (!user) return null

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-white">

      {/* ── Header ─────────────────────────────────────────────────────────────── */}
      <header className="shrink-0 border-b border-[--color-ink-200] bg-white/95 backdrop-blur-sm z-50">
        <div className="px-4 h-12 flex items-center gap-3">

          {/* Brand + back */}
          <Link
            to={workId ? `/works/${workId}` : '/'}
            className="font-serif italic text-base text-[--color-ink-700] hover:text-[--color-ink-900] transition-colors shrink-0"
          >
            nestor
          </Link>

          {workTitle && (
            <span className="text-xs text-[--color-ink-400] truncate hidden sm:block">{workTitle}</span>
          )}

          {/* Text selectors */}
          <div className="flex items-center gap-2 ml-auto">
            {texts.length >= 2 && (
              <>
                <select
                  value={textAId ?? ''}
                  onChange={(e) => {
                    if (e.target.value !== textBId) setTextAId(e.target.value)
                  }}
                  className="text-xs border border-[--color-ink-200] px-2 py-1 bg-white text-[--color-ink-700] focus:outline-none focus:border-[--color-ink-500] max-w-[160px] truncate"
                >
                  {texts.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.translator ?? 'Original'}{t.year_translated ? ` (${t.year_translated})` : ''}
                    </option>
                  ))}
                </select>

                <span className="text-[--color-ink-300] text-xs shrink-0">vs</span>

                <select
                  value={textBId ?? ''}
                  onChange={(e) => {
                    if (e.target.value !== textAId) setTextBId(e.target.value)
                  }}
                  className="text-xs border border-[--color-ink-200] px-2 py-1 bg-white text-[--color-ink-700] focus:outline-none focus:border-[--color-ink-500] max-w-[160px] truncate"
                >
                  {texts.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.translator ?? 'Original'}{t.year_translated ? ` (${t.year_translated})` : ''}
                    </option>
                  ))}
                </select>
              </>
            )}

            {/* Typography */}
            <div className="relative ml-1" ref={settingsRef}>
              <button
                onClick={() => setSettingsOpen((o) => !o)}
                className={[
                  'text-xs px-2 py-1 border transition-colors font-serif italic',
                  settingsOpen
                    ? 'border-[--color-ink-500] text-[--color-ink-900]'
                    : 'border-[--color-ink-200] text-[--color-ink-500] hover:border-[--color-ink-400]',
                ].join(' ')}
              >
                Aa
              </button>

              {settingsOpen && (
                <div className="absolute right-0 top-full mt-2 w-44 bg-white border border-[--color-ink-200] shadow-sm p-4 space-y-4 z-50">
                  <div>
                    <p className="text-[10px] tracking-widest uppercase text-[--color-ink-400] mb-2">Size</p>
                    <div className="flex gap-1">
                      {['small', 'medium', 'large'].map((s) => (
                        <button
                          key={s}
                          onClick={() => changeFontSize(s)}
                          className={[
                            'flex-1 py-1 text-xs border capitalize transition-colors',
                            fontSize === s
                              ? 'bg-[--color-ink-900] text-white border-[--color-ink-900]'
                              : 'border-[--color-ink-200] text-[--color-ink-600] hover:border-[--color-ink-400]',
                          ].join(' ')}
                        >
                          {s === 'small' ? 'S' : s === 'medium' ? 'M' : 'L'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] tracking-widest uppercase text-[--color-ink-400] mb-2">Typeface</p>
                    <div className="flex gap-1">
                      {[
                        { key: 'serif', label: 'Serif', cls: 'font-serif italic' },
                        { key: 'sans',  label: 'Sans',  cls: 'font-sans' },
                      ].map(({ key, label, cls }) => (
                        <button
                          key={key}
                          onClick={() => changeFontFamily(key)}
                          className={[
                            'flex-1 py-1 text-xs border transition-colors', cls,
                            fontFamily === key
                              ? 'bg-[--color-ink-900] text-white border-[--color-ink-900]'
                              : 'border-[--color-ink-200] text-[--color-ink-600] hover:border-[--color-ink-400]',
                          ].join(' ')}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chapter sync warning */}
        {chapterSyncWarning && (
          <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 text-xs text-amber-700 flex items-center gap-2">
            <span>⚠</span>
            <span>These translations have different chapter counts — chapters may not align perfectly.</span>
          </div>
        )}
      </header>

      {/* ── Narrow viewport message ───────────────────────────────────────────── */}
      <div className="min-[900px]:hidden flex-1 flex items-center justify-center px-8">
        <div className="text-center max-w-sm">
          <p className="font-serif italic text-[--color-ink-500] text-lg mb-3">
            Side-by-side comparison requires a wider screen.
          </p>
          <p className="text-sm text-[--color-ink-400] mb-6">
            Please open this page on a device with at least 900px of screen width.
          </p>
          <Link
            to={workId ? `/works/${workId}` : '/'}
            className="text-xs tracking-widest uppercase text-[--color-ink-600] underline underline-offset-2 hover:text-[--color-ink-900]"
          >
            ← Back to work
          </Link>
        </div>
      </div>

      {/* ── Split view (≥900px) ───────────────────────────────────────────────── */}
      <div className="hidden min-[900px]:flex flex-1 overflow-hidden">

        {loadingPanes ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-sm text-[--color-ink-400]">Loading texts…</p>
          </div>
        ) : (
          <>
            {/* Pane A */}
            <ComparePane
              textId={textAId}
              textMeta={textAMeta}
              chapters={chaptersA}
              chapterIndex={chapterIndex}
              content={contentA}
              annotations={annotationsA}
              fontSize={fontSize}
              fontFamily={fontFamily}
              onSelection={(sel) => handleSelectionFromPane(sel, textAId)}
              onMarkClick={(ann) => handleMarkClickFromPane(ann, textAId)}
            />

            {/* Middle: chapter navigation column */}
            <div className="shrink-0 w-14 flex flex-col items-center justify-center gap-3 border-x border-[--color-ink-200] bg-[--color-ink-50]">
              <button
                onClick={() => setChapterIndex((i) => Math.max(0, i - 1))}
                disabled={!canGoPrev}
                aria-label="Previous chapter"
                className="text-[--color-ink-400] hover:text-[--color-ink-900] disabled:opacity-25 transition-colors text-base leading-none"
              >
                ▴
              </button>

              {maxChapters > 1 && (
                <span className="text-[10px] tabular-nums text-[--color-ink-500] text-center leading-tight">
                  {chapterIndex + 1}<br />
                  <span className="text-[--color-ink-300]">/{maxChapters}</span>
                </span>
              )}

              <button
                onClick={() => setChapterIndex((i) => Math.min(maxChapters - 1, i + 1))}
                disabled={!canGoNext}
                aria-label="Next chapter"
                className="text-[--color-ink-400] hover:text-[--color-ink-900] disabled:opacity-25 transition-colors text-base leading-none"
              >
                ▾
              </button>
            </div>

            {/* Pane B */}
            <ComparePane
              textId={textBId}
              textMeta={textBMeta}
              chapters={chaptersB}
              chapterIndex={chapterIndex}
              content={contentB}
              annotations={annotationsB}
              fontSize={fontSize}
              fontFamily={fontFamily}
              onSelection={(sel) => handleSelectionFromPane(sel, textBId)}
              onMarkClick={(ann) => handleMarkClickFromPane(ann, textBId)}
            />
          </>
        )}
      </div>

      {/* ── Selection tooltip ────────────────────────────────────────────────── */}
      {activeSelection && !panelOpen && (
        <SelectionTooltip
          rect={activeSelection.rect}
          onHighlight={handleHighlight}
          onAnnotate={handleAnnotate}
        />
      )}

      {/* ── Annotation panel ─────────────────────────────────────────────────── */}
      <div
        className={[
          'fixed top-12 right-0 bottom-0 w-[320px] max-w-full',
          'bg-white border-l border-[--color-ink-200] shadow-xl z-40',
          'transition-transform duration-300 ease-in-out',
          panelOpen ? 'translate-x-0' : 'translate-x-full',
        ].join(' ')}
        aria-hidden={!panelOpen}
      >
        {panelOpen && (
          <AnnotationPanel
            key={panelAnnotation?.id ?? 'new'}
            mode={panelMode}
            selection={panelMode === 'new' ? activeSelection : null}
            annotation={panelMode === 'view' ? panelAnnotation : null}
            textId={activePaneId}
            onSave={handleAnnotationSaved}
            onUpdate={handleAnnotationUpdated}
            onDelete={handleAnnotationDeleted}
            onClose={closePanel}
          />
        )}
      </div>

    </div>
  )
}
