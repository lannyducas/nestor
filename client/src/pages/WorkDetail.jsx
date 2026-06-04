import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import Nav from '../components/Nav'
import { useAuth } from '../context/AuthContext'
import { apiUrl } from '../lib/api'

function formatYear(year) {
  if (year < 0) return `${Math.abs(year)} BC`
  return String(year)
}

export default function WorkDetail() {
  const { workId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [work, setWork] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Set of text_ids the current user already has in their library
  const [savedIds, setSavedIds] = useState(new Set())
  const [addingId, setAddingId] = useState(null) // which text is mid-request

  useEffect(() => {
    fetch(apiUrl(`/api/works/${workId}`))
      .then((r) => {
        if (!r.ok) throw new Error('Work not found')
        return r.json()
      })
      .then(setWork)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [workId])

  // Fetch the user's library to pre-mark already-saved texts
  useEffect(() => {
    if (!user) return
    fetch(apiUrl('/api/library'), { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then((items) => setSavedIds(new Set(items.map((i) => i.text_id))))
      .catch(() => {})
  }, [user])

  async function addToLibrary(textId) {
    if (!user) {
      navigate('/login')
      return
    }
    setAddingId(textId)
    const r = await fetch(apiUrl('/api/library'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text_id: textId }),
    })
    if (r.ok || r.status === 409) {
      // 409 = already saved — treat as success
      setSavedIds((prev) => new Set([...prev, textId]))
    }
    setAddingId(null)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[--color-ink-50]">
        <Nav />
        <div className="max-w-3xl mx-auto px-6 py-12">
          <p className="text-[--color-ink-400] text-sm">Loading…</p>
        </div>
      </div>
    )
  }

  if (error || !work) {
    return (
      <div className="min-h-screen bg-[--color-ink-50]">
        <Nav />
        <div className="max-w-3xl mx-auto px-6 py-12">
          <p className="text-red-700 text-sm">{error ?? 'Work not found.'}</p>
          <Link to="/" className="mt-4 inline-block text-sm text-[--color-ink-500] underline underline-offset-2">
            ← Back to catalog
          </Link>
        </div>
      </div>
    )
  }

  const texts = work.texts ?? []
  const canCompare = texts.length >= 2

  return (
    <div className="min-h-screen bg-[--color-ink-50]">
      <Nav />

      <main className="max-w-3xl mx-auto px-6 py-12">

        {/* Back */}
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs text-[--color-ink-500] tracking-widest uppercase hover:text-[--color-ink-800] transition-colors mb-8"
        >
          ← Catalog
        </Link>

        {/* Work header */}
        <div className="border-b border-[--color-ink-200] pb-8 mb-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs tracking-widest uppercase text-[--color-ink-400] mb-2">
                {work.genre} · {work.original_language}
              </p>
              <h1 className="font-serif text-3xl text-[--color-ink-900] leading-tight mb-2">
                {work.title}
              </h1>
              <p className="text-[--color-ink-600]">
                {work.author}
                {work.year ? (
                  <span className="text-[--color-ink-400]"> · {formatYear(work.year)}</span>
                ) : null}
              </p>
            </div>

            {canCompare && (
              <button
                onClick={() => navigate(`/compare/${work.id}`)}
                className="shrink-0 px-4 py-2 border border-[--color-ink-300] text-xs tracking-widest uppercase text-[--color-ink-700] hover:border-[--color-ink-600] hover:text-[--color-ink-900] transition-colors"
              >
                Compare translations
              </button>
            )}
          </div>

          {work.description && (
            <p className="mt-5 text-sm text-[--color-ink-600] leading-relaxed max-w-xl">
              {work.description}
            </p>
          )}
        </div>

        {/* Translations */}
        <section>
          <h2 className="text-xs tracking-widest uppercase text-[--color-ink-500] mb-5">
            {texts.length === 1 ? 'Edition' : `${texts.length} editions & translations`}
          </h2>

          <ul className="divide-y divide-[--color-ink-200] border-y border-[--color-ink-200]">
            {texts.map((text) => (
              <TextRow
                key={text.id}
                text={text}
                work={work}
                saved={savedIds.has(text.id)}
                adding={addingId === text.id}
                onAdd={() => addToLibrary(text.id)}
              />
            ))}
          </ul>
        </section>

      </main>
    </div>
  )
}

function TextRow({ text, work, saved, adding, onAdd }) {
  const navigate = useNavigate()

  function openReader() {
    navigate(`/reader/${text.id}`, { state: { work, text } })
  }

  return (
    <li className="py-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm text-[--color-ink-900] font-medium truncate">
          {text.translator ?? 'Original'}
        </p>
        <p className="text-xs text-[--color-ink-500] mt-0.5">
          {[text.edition, text.year_translated].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {saved && (
          <button
            onClick={openReader}
            className="px-3 py-1.5 text-xs tracking-widest uppercase border border-[--color-ink-700] text-[--color-ink-900] hover:bg-[--color-ink-900] hover:text-white transition-colors"
          >
            Read
          </button>
        )}
        <button
          onClick={onAdd}
          disabled={saved || adding}
          className={[
            'px-3 py-1.5 text-xs tracking-widest uppercase transition-colors border',
            saved
              ? 'border-[--color-ink-200] text-[--color-ink-400] cursor-default'
              : adding
              ? 'border-[--color-ink-200] text-[--color-ink-400] cursor-wait'
              : 'border-[--color-ink-400] text-[--color-ink-700] hover:border-[--color-ink-700] hover:text-[--color-ink-900]',
          ].join(' ')}
        >
          {saved ? 'In library' : adding ? 'Saving…' : 'Add to library'}
        </button>
      </div>
    </li>
  )
}
