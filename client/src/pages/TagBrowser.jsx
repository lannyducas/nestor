import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Nav from '../components/Nav'
import { apiUrl } from '../lib/api'

// ── Tag browser ───────────────────────────────────────────────────────────────

export default function TagBrowser() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [tags,    setTags]    = useState([])
  const [loading, setLoading] = useState(true)

  // Which tag row is expanded
  const [expandedId,      setExpandedId]      = useState(null)
  // Data for the currently expanded tag
  const [tagAnnotations,  setTagAnnotations]  = useState([])
  const [workMap,         setWorkMap]         = useState({})  // work_id → work (with textLookup)
  const [chapterMap,      setChapterMap]      = useState({})  // text_id → [chapter]
  const [tagLoading,      setTagLoading]      = useState(false)

  // Inline rename
  const [renamingId,   setRenamingId]   = useState(null)
  const [renameValue,  setRenameValue]  = useState('')
  const renameRef = useRef(null)

  // Auth guard
  useEffect(() => {
    if (!user) navigate('/login', { replace: true, state: { from: '/tags' } })
  }, [user])

  // Fetch all tags with annotation counts
  useEffect(() => {
    if (!user) return
    fetch(apiUrl('/api/tags'), { credentials: 'include' })
      .then((r) => r.ok ? r.json() : [])
      .then(setTags)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [user])

  // Focus the rename input once it mounts
  useEffect(() => {
    if (renamingId) setTimeout(() => renameRef.current?.focus(), 0)
  }, [renamingId])

  // ── Expand / collapse ───────────────────────────────────────────────────────
  async function toggleTag(tagId) {
    if (expandedId === tagId) { setExpandedId(null); return }

    setExpandedId(tagId)
    setTagAnnotations([])
    setWorkMap({})
    setChapterMap({})
    setTagLoading(true)

    try {
      const anns = await fetch(apiUrl(`/api/annotations?tagId=${tagId}`), { credentials: 'include' })
        .then((r) => r.ok ? r.json() : [])

      setTagAnnotations(anns)

      const workIds = [...new Set(anns.map((a) => a.work_id))]
      const textIds = [...new Set(anns.map((a) => a.text_id))]

      const [works, chaptersArr] = await Promise.all([
        Promise.all(
          workIds.map((id) =>
            fetch(apiUrl(`/api/works/${id}`), { credentials: 'include' })
              .then((r) => r.ok ? r.json() : null)
          )
        ),
        Promise.all(
          textIds.map((id) =>
            fetch(apiUrl(`/api/texts/${id}/chapters`), { credentials: 'include' })
              .then((r) => r.ok ? r.json() : [])
          )
        ),
      ])

      const newWorkMap = {}
      works.forEach((w) => {
        if (!w) return
        const textLookup = {}
        ;(w.texts ?? []).forEach((t) => { textLookup[t.id] = t })
        newWorkMap[w.id] = { ...w, textLookup }
      })
      setWorkMap(newWorkMap)

      const newChapterMap = {}
      textIds.forEach((id, i) => { newChapterMap[id] = chaptersArr[i] ?? [] })
      setChapterMap(newChapterMap)
    } finally {
      setTagLoading(false)
    }
  }

  // ── Rename ──────────────────────────────────────────────────────────────────
  function startRename(tag) {
    setRenamingId(tag.id)
    setRenameValue(tag.name)
  }

  async function submitRename(tagId) {
    const name = renameValue.trim()
    setRenamingId(null)
    if (!name) return
    const r = await fetch(apiUrl(`/api/tags/${tagId}`), {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    if (r.ok) {
      const updated = await r.json()
      setTags((prev) => prev.map((t) => t.id === tagId ? { ...t, name: updated.name } : t))
    }
  }

  // ── Delete ──────────────────────────────────────────────────────────────────
  async function deleteTag(tagId) {
    if (!confirm('Delete this tag? It will be removed from all annotations.')) return
    const r = await fetch(apiUrl(`/api/tags/${tagId}`), { method: 'DELETE', credentials: 'include' })
    if (r.ok) {
      setTags((prev) => prev.filter((t) => t.id !== tagId))
      if (expandedId === tagId) setExpandedId(null)
    }
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-[--color-ink-50]">
      <Nav />

      <main className="max-w-3xl mx-auto px-6 py-12">

        <div className="flex items-baseline justify-between mb-8">
          <h1 className="font-serif text-2xl text-[--color-ink-900]">Tags</h1>
          <Link
            to="/library"
            className="text-xs tracking-widest uppercase text-[--color-ink-500] hover:text-[--color-ink-800] transition-colors"
          >
            ← Library
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-[--color-ink-400]">Loading…</p>
        ) : tags.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-serif italic text-[--color-ink-400] text-lg mb-3">No tags yet.</p>
            <p className="text-sm text-[--color-ink-500]">
              Tags appear here once you annotate passages in the reader.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[--color-ink-200] border-y border-[--color-ink-200]">
            {tags.map((tag) => (
              <TagRow
                key={tag.id}
                tag={tag}
                isExpanded={expandedId === tag.id}
                isRenaming={renamingId === tag.id}
                renameValue={renameValue}
                renameRef={renamingId === tag.id ? renameRef : null}
                tagLoading={tagLoading}
                tagAnnotations={tagAnnotations}
                workMap={workMap}
                chapterMap={chapterMap}
                onToggle={() => toggleTag(tag.id)}
                onStartRename={() => startRename(tag)}
                onRenameChange={setRenameValue}
                onRenameSubmit={() => submitRename(tag.id)}
                onRenameCancel={() => setRenamingId(null)}
                onDelete={() => deleteTag(tag.id)}
              />
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

// ── TagRow ────────────────────────────────────────────────────────────────────

function TagRow({
  tag,
  isExpanded,
  isRenaming,
  renameValue,
  renameRef,
  tagLoading,
  tagAnnotations,
  workMap,
  chapterMap,
  onToggle,
  onStartRename,
  onRenameChange,
  onRenameSubmit,
  onRenameCancel,
  onDelete,
}) {
  return (
    <li>
      {/* Header row */}
      <div className="py-4 flex items-center gap-3 min-h-[52px]">
        {isRenaming ? (
          <input
            ref={renameRef}
            value={renameValue}
            onChange={(e) => onRenameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter')  onRenameSubmit()
              if (e.key === 'Escape') onRenameCancel()
            }}
            onBlur={onRenameSubmit}
            className="flex-1 text-sm border-b border-[--color-ink-500] bg-transparent focus:outline-none text-[--color-ink-900] py-0.5"
          />
        ) : (
          <button
            onClick={onToggle}
            className="flex-1 text-left flex items-center gap-3 group"
          >
            <span className="text-sm font-medium text-[--color-ink-900]">{tag.name}</span>
            <span className="text-xs text-[--color-ink-400] tabular-nums">
              {tag.annotation_count === 1 ? '1 annotation' : `${tag.annotation_count} annotations`}
            </span>
            <span
              className={[
                'ml-auto text-[--color-ink-400] text-xs transition-transform duration-200',
                isExpanded ? 'rotate-180' : '',
              ].join(' ')}
            >
              ▾
            </span>
          </button>
        )}

        {!isRenaming && (
          <div className="flex gap-1 shrink-0">
            <button
              onClick={onStartRename}
              className="text-[11px] text-[--color-ink-400] hover:text-[--color-ink-700] px-2 py-1 transition-colors"
            >
              Rename
            </button>
            <button
              onClick={onDelete}
              className="text-[11px] text-[--color-ink-400] hover:text-red-600 px-2 py-1 transition-colors"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Expanded annotations */}
      {isExpanded && (
        <div className="pb-8">
          {tagLoading ? (
            <p className="text-xs text-[--color-ink-400] pb-4">Loading annotations…</p>
          ) : tagAnnotations.length === 0 ? (
            <p className="text-xs text-[--color-ink-400] italic pb-4">No annotations with this tag.</p>
          ) : (
            <AnnotationGroups
              annotations={tagAnnotations}
              workMap={workMap}
              chapterMap={chapterMap}
            />
          )}
        </div>
      )}
    </li>
  )
}

// ── AnnotationGroups ──────────────────────────────────────────────────────────

function AnnotationGroups({ annotations, workMap, chapterMap }) {
  // Group: work_id → text_id → [annotations]
  const byWork = {}
  for (const ann of annotations) {
    if (!byWork[ann.work_id]) byWork[ann.work_id] = {}
    if (!byWork[ann.work_id][ann.text_id]) byWork[ann.work_id][ann.text_id] = []
    byWork[ann.work_id][ann.text_id].push(ann)
  }

  return (
    <div className="space-y-8">
      {Object.entries(byWork).map(([workId, byText]) => {
        const work = workMap[workId]
        return (
          <div key={workId}>
            <p className="text-[10px] tracking-widest uppercase text-[--color-ink-500] mb-4">
              {work?.title ?? 'Unknown work'}
              {work?.author ? <span className="text-[--color-ink-400]"> · {work.author}</span> : null}
            </p>

            {Object.entries(byText).map(([textId, anns]) => {
              const text = work?.textLookup?.[textId]
              const chapters = chapterMap[textId] ?? []

              return (
                <div key={textId} className="mb-5">
                  {(text?.translator || text?.edition) && (
                    <p className="text-xs text-[--color-ink-500] mb-2">
                      {text.translator ?? 'Original'}
                      {text.year_translated ? (
                        <span className="text-[--color-ink-400]"> · {text.year_translated}</span>
                      ) : null}
                    </p>
                  )}

                  <ul className="space-y-3">
                    {anns.map((ann) => {
                      const chapter = chapters.find(
                        (ch) => ch.char_start <= ann.passage_start && ann.passage_start < ch.char_end
                      ) ?? chapters[0] ?? null

                      return (
                        <AnnotationCard
                          key={ann.id}
                          annotation={ann}
                          chapter={chapter}
                          textId={textId}
                          work={work}
                          text={text}
                        />
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

// ── AnnotationCard ────────────────────────────────────────────────────────────

function AnnotationCard({ annotation: ann, chapter, textId, work, text }) {
  const navigate = useNavigate()

  function goToPassage() {
    navigate(`/reader/${textId}`, {
      state: {
        work: work ?? null,
        text: text ?? null,
        jumpToPassage: ann.passage_start,
      },
    })
  }

  return (
    <li className="border border-[--color-ink-200] bg-white p-4 space-y-2.5">
      {/* Passage */}
      <blockquote className="border-l-2 border-[--color-ink-300] pl-3 text-sm text-[--color-ink-600] italic leading-relaxed line-clamp-4">
        {ann.passage_text}
      </blockquote>

      {/* Note */}
      {ann.note && (
        <p className="text-sm text-[--color-ink-800] leading-relaxed">{ann.note}</p>
      )}

      {/* Footer */}
      <div className="flex items-center gap-2 flex-wrap pt-0.5">
        {chapter && (
          <span className="text-[10px] text-[--color-ink-400]">{chapter.label}</span>
        )}
        <span className="text-[10px] border border-[--color-ink-200] px-1.5 py-0.5 text-[--color-ink-500]">
          {ann.translation_scope === 'this_work' ? 'This work' : 'This translation'}
        </span>
        <button
          onClick={goToPassage}
          className="ml-auto text-xs text-[--color-ink-500] hover:text-[--color-ink-900] transition-colors underline underline-offset-2"
        >
          Go to passage →
        </button>
      </div>
    </li>
  )
}
