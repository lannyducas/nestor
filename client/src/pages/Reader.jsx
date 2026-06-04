import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ReaderNav from '../components/ReaderNav'
import AnnotationPanel from '../components/AnnotationPanel'
import {
  getCharOffsetInChapter,
  ChapterText,
  SelectionTooltip,
} from '../components/ReaderCore'
import { apiUrl } from '../lib/api'

function savedPref(key, fallback) {
  try { return localStorage.getItem(key) || fallback } catch { return fallback }
}

// ── Resume banner ─────────────────────────────────────────────────────────────

function ResumeBanner({ chapter, onResume, onStartOver }) {
  return (
    <div className="bg-[--color-ink-100] border-b border-[--color-ink-200] px-6 py-3 flex items-center justify-between gap-4 text-sm">
      <p className="text-[--color-ink-700]">
        You left off at{' '}
        <span className="font-medium">{chapter?.label ?? 'a previous chapter'}</span>.
      </p>
      <div className="flex gap-4 shrink-0">
        <button onClick={onResume} className="text-[--color-ink-900] underline underline-offset-2 hover:text-[--color-ink-700] transition-colors">
          Resume
        </button>
        <button onClick={onStartOver} className="text-[--color-ink-500] underline underline-offset-2 hover:text-[--color-ink-700] transition-colors">
          Start from beginning
        </button>
      </div>
    </div>
  )
}

// ── Reader ────────────────────────────────────────────────────────────────────

export default function Reader() {
  const { textId }   = useParams()
  const { user }     = useAuth()
  const navigate     = useNavigate()
  const location     = useLocation()
  const navState     = location.state ?? {}

  // Content
  const [chapters,  setChapters]  = useState([])
  const [content,   setContent]   = useState('')
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState(null)

  // Position
  const [currentIndex, setCurrentIndex] = useState(0)

  // Library / progress
  const [libraryItem,    setLibraryItem]    = useState(null)
  const [showResume,     setShowResume]     = useState(false)
  const [progressSaving, setProgressSaving] = useState(false)

  // Metadata (fast-path from navigation state, otherwise filled from library)
  const [workMeta, setWorkMeta] = useState(navState.work ?? null)
  const [textMeta, setTextMeta] = useState(navState.text ?? null)

  // Typography
  const [fontSize,   setFontSize]   = useState(() => savedPref('reader-font-size',   'medium'))
  const [fontFamily, setFontFamily] = useState(() => savedPref('reader-font-family', 'serif'))

  // Annotations
  const [annotations, setAnnotations] = useState([])

  // Selection tooltip
  const [activeSelection, setActiveSelection] = useState(null)

  // Annotation panel
  const [panelOpen,       setPanelOpen]       = useState(false)
  const [panelMode,       setPanelMode]       = useState(null)   // 'new' | 'view'
  const [panelAnnotation, setPanelAnnotation] = useState(null)

  const textColRef = useRef(null)

  // jumpToPassage: absolute char offset passed via location.state from TagBrowser
  const jumpToPassage = navState.jumpToPassage

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) navigate('/login', { replace: true, state: { from: location.pathname } })
  }, [user])

  // ── Fetch chapters + content ────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return
    setLoading(true); setError(null)
    Promise.all([
      fetch(apiUrl(`/api/texts/${textId}/chapters`), { credentials: 'include' })
        .then((r) => { if (!r.ok) throw new Error('Could not load chapter list.'); return r.json() }),
      fetch(apiUrl(`/api/texts/${textId}/content`),  { credentials: 'include' })
        .then((r) => {
          if (!r.ok) throw new Error(r.status === 502
            ? 'The source text is temporarily unavailable. Try again shortly.'
            : 'Could not load text content.')
          return r.text()
        }),
    ])
      .then(([chaps, text]) => { setChapters(chaps); setContent(text) })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [textId, user])

  // ── Apply jumpToPassage once chapters are loaded ────────────────────────────
  // Finds which chapter contains the passage offset and jumps there directly,
  // bypassing the resume banner. Used when arriving from TagBrowser.
  useEffect(() => {
    if (jumpToPassage === undefined || chapters.length === 0) return
    const idx = chapters.findIndex(
      (ch) => ch.char_start <= jumpToPassage && jumpToPassage < ch.char_end
    )
    setCurrentIndex(idx >= 0 ? idx : 0)
    setShowResume(false)
  }, [chapters.length, jumpToPassage])

  // ── Fetch library (progress + metadata) ────────────────────────────────────
  useEffect(() => {
    if (!user) return
    fetch(apiUrl('/api/library'), { credentials: 'include' })
      .then((r) => r.ok ? r.json() : [])
      .then((items) => {
        const item = items.find((i) => i.text_id === textId)
        if (!item) return
        setLibraryItem(item)
        if (!workMeta) setWorkMeta(item.work)
        if (!textMeta) setTextMeta(item.text)
        // Only show resume banner if we're not jumping to a specific passage
        if (item.current_chapter_index > 0 && jumpToPassage === undefined) setShowResume(true)
      })
      .catch(() => {})
  }, [user, textId])

  // ── Fetch annotations for this text ────────────────────────────────────────
  useEffect(() => {
    if (!user) return
    fetch(apiUrl(`/api/annotations?textId=${textId}`), { credentials: 'include' })
      .then((r) => r.ok ? r.json() : [])
      .then(setAnnotations)
      .catch(() => {})
  }, [user, textId])

  // ── Dismiss tooltip on Escape ───────────────────────────────────────────────
  useEffect(() => {
    if (!activeSelection) return
    const onKey = (e) => { if (e.key === 'Escape') setActiveSelection(null) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [activeSelection])

  // ── Progress saving ─────────────────────────────────────────────────────────
  const saveProgress = useCallback(async (index) => {
    if (!libraryItem) return
    setProgressSaving(true)
    await fetch(apiUrl(`/api/library/${textId}`), {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current_chapter_index: index }),
    }).catch(() => {})
    setProgressSaving(false)
  }, [libraryItem, textId])

  // ── Chapter navigation ──────────────────────────────────────────────────────
  function goToChapter(index) {
    const clamped = Math.max(0, Math.min(index, chapters.length - 1))
    setCurrentIndex(clamped)
    saveProgress(clamped)
    setActiveSelection(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  // ── Resume ──────────────────────────────────────────────────────────────────
  function handleResume()    { setShowResume(false); setCurrentIndex(libraryItem.current_chapter_index) }
  function handleStartOver() { setShowResume(false); setCurrentIndex(0) }

  // ── Typography ──────────────────────────────────────────────────────────────
  function changeFontSize(s)   { setFontSize(s);   try { localStorage.setItem('reader-font-size',   s) } catch {} }
  function changeFontFamily(f) { setFontFamily(f); try { localStorage.setItem('reader-font-family', f) } catch {} }

  // ── Text selection handling ─────────────────────────────────────────────────
  function handleMouseUp() {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || !sel.rangeCount) { setActiveSelection(null); return }

    const range = sel.getRangeAt(0)
    const passageText = range.toString().trim()
    if (!passageText) { setActiveSelection(null); return }

    const col = textColRef.current
    if (!col || !col.contains(range.commonAncestorContainer)) { setActiveSelection(null); return }

    const startInChapter = getCharOffsetInChapter(range.startContainer, range.startOffset, col)
    const endInChapter   = getCharOffsetInChapter(range.endContainer,   range.endOffset,   col)

    const chapter = chapters[currentIndex]
    if (!chapter) return
    const passage_start = chapter.char_start + Math.min(startInChapter, endInChapter)
    const passage_end   = chapter.char_start + Math.max(startInChapter, endInChapter)

    setActiveSelection({
      passage_start,
      passage_end,
      passage_text: passageText,
      rect: range.getBoundingClientRect(),
    })
  }

  // ── Tooltip actions ─────────────────────────────────────────────────────────
  async function handleHighlight() {
    if (!activeSelection) return
    const sel = activeSelection
    setActiveSelection(null)
    window.getSelection()?.removeAllRanges()

    const r = await fetch(apiUrl('/api/annotations'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text_id:          textId,
        passage_start:    sel.passage_start,
        passage_end:      sel.passage_end,
        passage_text:     sel.passage_text,
        translation_scope: 'this_translation',
      }),
    })
    if (r.ok) {
      const ann = await r.json()
      setAnnotations((prev) => [...prev, ann])
    }
  }

  function handleAnnotate() {
    if (!activeSelection) return
    window.getSelection()?.removeAllRanges()
    setPanelMode('new')
    setPanelAnnotation(null)
    setPanelOpen(true)
  }

  // ── Mark click ──────────────────────────────────────────────────────────────
  function handleMarkClick(annotation) {
    const sel = window.getSelection()
    if (sel && !sel.isCollapsed) return
    setActiveSelection(null)
    setPanelMode('view')
    setPanelAnnotation(annotation)
    setPanelOpen(true)
  }

  // ── Panel callbacks ─────────────────────────────────────────────────────────
  function handleAnnotationSaved(newAnn) {
    setAnnotations((prev) => [...prev, newAnn])
    closePanel()
  }
  function handleAnnotationUpdated(updated) {
    setAnnotations((prev) => prev.map((a) => a.id === updated.id ? updated : a))
    closePanel()
  }
  function handleAnnotationDeleted(id) {
    setAnnotations((prev) => prev.filter((a) => a.id !== id))
    closePanel()
  }
  function closePanel() {
    setPanelOpen(false)
    setActiveSelection(null)
  }

  // ── Derived ─────────────────────────────────────────────────────────────────
  const chapter     = chapters[currentIndex]
  const chapterText = chapter && content ? content.slice(chapter.char_start, chapter.char_end) : ''
  const multiChapter = chapters.length > 1

  const chapterAnnotations = chapter
    ? annotations.filter(
        (a) => a.passage_start >= chapter.char_start && a.passage_end <= chapter.char_end
      )
    : []

  // ── Loading / error ─────────────────────────────────────────────────────────
  if (!user) return null

  if (loading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <p className="text-sm text-[--color-ink-400]">Loading text…</p>
    </div>
  )

  if (error) return (
    <div className="min-h-screen bg-white">
      <div className="max-w-2xl mx-auto px-6 py-24 text-center">
        <p className="font-serif italic text-[--color-ink-400] text-lg mb-6">{error}</p>
        <Link to="/" className="text-xs tracking-widest uppercase text-[--color-ink-600] underline underline-offset-2 hover:text-[--color-ink-900]">
          ← Back to catalog
        </Link>
      </div>
    </div>
  )

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-white">

      <ReaderNav
        workTitle={workMeta?.title}
        translator={textMeta?.translator}
        chapters={chapters}
        currentIndex={currentIndex}
        onChapterSelect={goToChapter}
        fontSize={fontSize}
        fontFamily={fontFamily}
        onFontSizeChange={changeFontSize}
        onFontFamilyChange={changeFontFamily}
      />

      {/* Resume banner */}
      {showResume && chapters[libraryItem?.current_chapter_index] && (
        <div className="pt-12">
          <ResumeBanner
            chapter={chapters[libraryItem.current_chapter_index]}
            onResume={handleResume}
            onStartOver={handleStartOver}
          />
        </div>
      )}

      {/* Reading area */}
      <main
        className={showResume ? '' : 'pt-12'}
        onMouseUp={handleMouseUp}
      >
        <div className="max-w-[68ch] mx-auto px-6 py-16">

          {multiChapter && chapter && (
            <p className="text-xs tracking-widest uppercase text-[--color-ink-400] mb-10">
              {chapter.label}
            </p>
          )}

          <ChapterText
            chapterText={chapterText}
            chapterStart={chapter?.char_start ?? 0}
            fontSize={fontSize}
            fontFamily={fontFamily}
            annotations={chapterAnnotations}
            onMarkClick={handleMarkClick}
            containerRef={textColRef}
          />

          {/* Bottom navigation */}
          <nav className="mt-16 pt-8 border-t border-[--color-ink-200] flex items-center justify-between gap-4">
            {multiChapter && currentIndex > 0 ? (
              <button
                onClick={() => goToChapter(currentIndex - 1)}
                className="text-sm text-[--color-ink-500] hover:text-[--color-ink-900] transition-colors flex items-center gap-1"
              >
                ← <span className="text-[--color-ink-600] max-w-[18ch] truncate">{chapters[currentIndex - 1].label}</span>
              </button>
            ) : <span />}

            {multiChapter && currentIndex < chapters.length - 1 ? (
              <button
                onClick={() => goToChapter(currentIndex + 1)}
                className="text-sm text-[--color-ink-500] hover:text-[--color-ink-900] transition-colors flex items-center gap-1 ml-auto"
              >
                <span className="text-[--color-ink-600] max-w-[18ch] truncate">{chapters[currentIndex + 1].label}</span> →
              </button>
            ) : (
              <span className="ml-auto text-xs text-[--color-ink-400] italic font-serif">
                {multiChapter ? 'End of text' : ''}
              </span>
            )}
          </nav>

          {progressSaving && (
            <p className="mt-4 text-right text-[10px] text-[--color-ink-300] tracking-wide">Saving…</p>
          )}
        </div>
      </main>

      {/* Selection tooltip */}
      {activeSelection && !panelOpen && (
        <SelectionTooltip
          rect={activeSelection.rect}
          onHighlight={handleHighlight}
          onAnnotate={handleAnnotate}
        />
      )}

      {/* Annotation panel — fixed overlay on the right */}
      <div
        className={[
          'fixed top-12 right-0 bottom-0 w-[340px] max-w-full',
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
            textId={textId}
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
