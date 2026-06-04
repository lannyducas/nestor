import { useState, useEffect, useRef } from 'react'
import { apiUrl } from '../lib/api'

const SCOPE_META = {
  this_translation: {
    label: 'This translation',
    description: "Specific to how this translator rendered the text — word choice, rhythm, phrasing.",
  },
  this_work: {
    label: 'This work',
    description: "About the scene or idea itself, independent of which translation you're reading.",
  },
}

const MAX_NOTE = 2000

// ── Tag pill ──────────────────────────────────────────────────────────────────

function TagPill({ tag, selected, onClick, removable }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'inline-flex items-center gap-1 px-2.5 py-1 text-xs transition-colors border',
        selected
          ? 'bg-[--color-ink-900] text-white border-[--color-ink-900]'
          : 'bg-transparent text-[--color-ink-600] border-[--color-ink-300] hover:border-[--color-ink-600]',
      ].join(' ')}
    >
      {tag.name}
      {selected && removable && (
        <span className="opacity-60 ml-0.5">×</span>
      )}
    </button>
  )
}

// ── Panel ─────────────────────────────────────────────────────────────────────

export default function AnnotationPanel({
  mode,         // 'new' | 'view'
  selection,    // { passage_text, passage_start, passage_end }  — new mode
  annotation,   // existing annotation object  — view mode
  textId,
  onSave,       // (newAnnotation) => void
  onUpdate,     // (updatedAnnotation) => void
  onDelete,     // (annotationId) => void
  onClose,
}) {
  // View mode can transition to edit mode
  const [isEditing, setIsEditing] = useState(mode === 'new')

  // Form state — initialised from annotation when mode='view'
  const [note,   setNote]   = useState(annotation?.note ?? '')
  const [scope,  setScope]  = useState(annotation?.translation_scope ?? 'this_translation')
  const [selectedTagIds, setSelectedTagIds] = useState(
    () => new Set((annotation?.tags ?? []).map((t) => t.id))
  )

  // Tags
  const [tags,         setTags]         = useState([])
  const [newTagInput,  setNewTagInput]  = useState('')
  const [creatingTag,  setCreatingTag]  = useState(false)

  // Submit
  const [saving,  setSaving]  = useState(false)
  const [deleting, setDeleting] = useState(false)

  const textareaRef = useRef(null)

  // Focus the textarea when entering edit/new mode
  useEffect(() => {
    if (isEditing) textareaRef.current?.focus()
  }, [isEditing])

  // Fetch user's tags
  useEffect(() => {
    fetch(apiUrl('/api/tags'), { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then(setTags)
      .catch(() => {})
  }, [])

  function toggleTag(tagId) {
    setSelectedTagIds((prev) => {
      const next = new Set(prev)
      next.has(tagId) ? next.delete(tagId) : next.add(tagId)
      return next
    })
  }

  async function createTag() {
    const name = newTagInput.trim().toLowerCase()
    if (!name) return
    setCreatingTag(true)
    try {
      const r = await fetch(apiUrl('/api/tags'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (r.ok) {
        const tag = await r.json()
        setTags((prev) => [...prev, tag])
        setSelectedTagIds((prev) => new Set([...prev, tag.id]))
        setNewTagInput('')
      }
    } finally {
      setCreatingTag(false)
    }
  }

  async function handleSave() {
    setSaving(true)
    try {
      // 1. Create or update the annotation
      const isNew = mode === 'new'
      const endpoint = isNew ? '/api/annotations' : `/api/annotations/${annotation.id}`
      const method   = isNew ? 'POST' : 'PATCH'
      const body     = isNew
        ? {
            text_id:          textId,
            passage_start:    selection.passage_start,
            passage_end:      selection.passage_end,
            passage_text:     selection.passage_text,
            note:             note || null,
            translation_scope: scope,
          }
        : { note: note || null }

      const r = await fetch(endpoint, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.ok) return
      const saved = await r.json()

      // 2. Reconcile tags
      const originalIds = new Set((annotation?.tags ?? []).map((t) => t.id))
      const toAdd    = [...selectedTagIds].filter((id) => !originalIds.has(id))
      const toRemove = [...originalIds].filter((id) => !selectedTagIds.has(id))

      await Promise.all([
        ...toAdd.map((id) =>
          fetch(apiUrl(`/api/annotations/${saved.id}/tags`), {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tag_id: id }),
          })
        ),
        ...toRemove.map((id) =>
          fetch(apiUrl(`/api/annotations/${saved.id}/tags/${id}`), {
            method: 'DELETE',
            credentials: 'include',
          })
        ),
      ])

      // 3. Build the final object with embedded tags
      const selectedTagObjects = tags.filter((t) => selectedTagIds.has(t.id))
      const final = { ...saved, tags: selectedTagObjects }

      isNew ? onSave(final) : onUpdate(final)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!confirm('Remove this annotation?')) return
    setDeleting(true)
    try {
      const r = await fetch(apiUrl(`/api/annotations/${annotation.id}`), {
        method: 'DELETE',
        credentials: 'include',
      })
      if (r.ok) onDelete(annotation.id)
    } finally {
      setDeleting(false)
    }
  }

  const passage = mode === 'new' ? selection.passage_text : annotation.passage_text
  const charsLeft = MAX_NOTE - note.length

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full">

      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[--color-ink-200] shrink-0">
        <span className="text-xs tracking-widest uppercase text-[--color-ink-500]">
          {mode === 'new' ? 'New annotation' : 'Annotation'}
        </span>
        <button
          onClick={onClose}
          aria-label="Close panel"
          className="text-[--color-ink-400] hover:text-[--color-ink-900] transition-colors text-lg leading-none"
        >
          ×
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">

        {/* Passage quote */}
        <blockquote className="border-l-2 border-[--color-ink-300] pl-3 text-sm text-[--color-ink-600] italic leading-relaxed line-clamp-5">
          {passage}
        </blockquote>

        {/* Note */}
        {isEditing ? (
          <div>
            <label className="block text-[10px] tracking-widest uppercase text-[--color-ink-400] mb-1.5">
              Note
            </label>
            <textarea
              ref={textareaRef}
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE))}
              rows={4}
              placeholder="Write a note…"
              className="w-full resize-none border border-[--color-ink-200] px-3 py-2 text-sm text-[--color-ink-900] placeholder:text-[--color-ink-300] focus:outline-none focus:border-[--color-ink-500] transition-colors"
            />
            <p className={['text-right text-[10px] mt-1', charsLeft < 100 ? 'text-amber-600' : 'text-[--color-ink-300]'].join(' ')}>
              {charsLeft} left
            </p>
          </div>
        ) : (
          annotation?.note && (
            <p className="text-sm text-[--color-ink-800] leading-relaxed">
              {annotation.note}
            </p>
          )
        )}

        {/* Scope */}
        <div>
          <p className="text-[10px] tracking-widest uppercase text-[--color-ink-400] mb-2">
            Scope
          </p>
          {isEditing ? (
            <div className="space-y-2">
              {Object.entries(SCOPE_META).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScope(key)}
                  className={[
                    'w-full text-left px-3 py-2 border text-xs transition-colors',
                    scope === key
                      ? 'border-[--color-ink-700] bg-[--color-ink-50]'
                      : 'border-[--color-ink-200] text-[--color-ink-500] hover:border-[--color-ink-400]',
                  ].join(' ')}
                >
                  <span className="font-medium text-[--color-ink-900] block mb-0.5">{meta.label}</span>
                  <span className="text-[--color-ink-500] leading-snug">{meta.description}</span>
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs border border-[--color-ink-200] px-2 py-1 text-[--color-ink-600]">
              {SCOPE_META[annotation?.translation_scope]?.label ?? 'This translation'}
            </span>
          )}
        </div>

        {/* Tags */}
        <div>
          <p className="text-[10px] tracking-widest uppercase text-[--color-ink-400] mb-2">
            Tags
          </p>
          {isEditing ? (
            <div className="space-y-2">
              {/* Existing tag pills */}
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <TagPill
                      key={tag.id}
                      tag={tag}
                      selected={selectedTagIds.has(tag.id)}
                      onClick={() => toggleTag(tag.id)}
                      removable
                    />
                  ))}
                </div>
              )}
              {/* New tag input */}
              <div className="flex gap-1">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createTag() } }}
                  placeholder="New tag…"
                  disabled={creatingTag}
                  className="flex-1 text-xs border-b border-[--color-ink-200] py-1 bg-transparent text-[--color-ink-900] placeholder:text-[--color-ink-300] focus:outline-none focus:border-[--color-ink-600] transition-colors"
                />
                <button
                  type="button"
                  onClick={createTag}
                  disabled={!newTagInput.trim() || creatingTag}
                  className="text-xs text-[--color-ink-500] hover:text-[--color-ink-900] disabled:opacity-40 transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(annotation?.tags ?? []).length === 0 ? (
                <span className="text-xs text-[--color-ink-400] italic">No tags</span>
              ) : (
                (annotation?.tags ?? []).map((tag) => (
                  <span
                    key={tag.id}
                    className="px-2.5 py-1 text-xs bg-[--color-ink-100] text-[--color-ink-700] border border-[--color-ink-200]"
                  >
                    {tag.name}
                  </span>
                ))
              )}
            </div>
          )}
        </div>

      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-[--color-ink-200] px-5 py-4">
        {isEditing ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 text-xs tracking-widest uppercase border border-[--color-ink-200] text-[--color-ink-500] hover:border-[--color-ink-400] hover:text-[--color-ink-700] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2 text-xs tracking-widest uppercase bg-[--color-ink-900] text-white hover:bg-[--color-ink-700] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="py-2 px-3 text-xs tracking-widest uppercase border border-[--color-ink-200] text-[--color-ink-400] hover:border-red-300 hover:text-red-600 disabled:opacity-50 transition-colors"
            >
              {deleting ? '…' : 'Delete'}
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="flex-1 py-2 text-xs tracking-widest uppercase border border-[--color-ink-400] text-[--color-ink-700] hover:border-[--color-ink-700] hover:text-[--color-ink-900] transition-colors"
            >
              Edit
            </button>
          </div>
        )}
      </div>

    </div>
  )
}
