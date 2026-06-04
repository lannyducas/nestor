import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Nav from '../components/Nav'
import { apiUrl } from '../lib/api'

const GENRES = ['all', 'philosophy', 'fiction', 'poetry', 'essay', 'other']

const GENRE_LABELS = {
  all: 'All',
  philosophy: 'Philosophy',
  fiction: 'Fiction',
  poetry: 'Poetry',
  essay: 'Essay',
  other: 'Other',
}

// Muted genre colours — tonal, not traffic-light bright
const GENRE_CHIP = {
  philosophy: 'bg-[--color-ink-100] text-[--color-ink-700]',
  fiction:    'bg-amber-50 text-amber-800',
  poetry:     'bg-stone-100 text-stone-700',
  essay:      'bg-slate-100 text-slate-700',
  other:      'bg-[--color-ink-100] text-[--color-ink-600]',
}

export default function Catalog() {
  const [works, setWorks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activeGenre, setActiveGenre] = useState('all')
  const navigate = useNavigate()

  useEffect(() => {
    fetch(apiUrl('/api/catalog'))
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load catalog')
        return r.json()
      })
      .then(setWorks)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const visibleGenres = GENRES.filter(
    (g) => g === 'all' || works.some((w) => w.genre === g)
  )

  const filtered =
    activeGenre === 'all' ? works : works.filter((w) => w.genre === activeGenre)

  return (
    <div className="min-h-screen bg-[--color-ink-50]">
      <Nav />

      <main className="max-w-5xl mx-auto px-6 py-12">

        {/* Page header */}
        <div className="mb-10 border-b border-[--color-ink-200] pb-8">
          <h1 className="font-serif text-3xl text-[--color-ink-900] mb-2">
            Reading list
          </h1>
          <p className="text-[--color-ink-500] text-sm leading-relaxed max-w-lg">
            A curated selection of works in political philosophy, fiction, and
            poetry — sourced from the public domain.
          </p>
        </div>

        {/* Genre filter pills */}
        {!loading && !error && (
          <div className="flex flex-wrap gap-2 mb-8">
            {visibleGenres.map((g) => (
              <button
                key={g}
                onClick={() => setActiveGenre(g)}
                className={[
                  'px-3 py-1 text-xs tracking-widest uppercase border transition-colors',
                  activeGenre === g
                    ? 'border-[--color-ink-700] bg-[--color-ink-900] text-white'
                    : 'border-[--color-ink-200] text-[--color-ink-500] hover:border-[--color-ink-400] hover:text-[--color-ink-800]',
                ].join(' ')}
              >
                {GENRE_LABELS[g]}
              </button>
            ))}
          </div>
        )}

        {/* States */}
        {loading && (
          <p className="text-[--color-ink-400] text-sm">Loading…</p>
        )}
        {error && (
          <p className="text-red-700 text-sm">{error}</p>
        )}

        {/* Works grid */}
        {!loading && !error && (
          <>
            {filtered.length === 0 ? (
              <p className="text-[--color-ink-400] text-sm">No works in this genre yet.</p>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[--color-ink-200]">
                {filtered.map((work) => (
                  <WorkCard
                    key={work.id}
                    work={work}
                    onClick={() => navigate(`/works/${work.id}`)}
                  />
                ))}
              </ul>
            )}
            <p className="mt-8 text-xs text-[--color-ink-400]">
              {filtered.length} {filtered.length === 1 ? 'work' : 'works'}
              {activeGenre !== 'all' && ` in ${GENRE_LABELS[activeGenre].toLowerCase()}`}
            </p>
          </>
        )}
      </main>
    </div>
  )
}

function WorkCard({ work, onClick }) {
  return (
    <li className="bg-[--color-ink-50]">
      <button
        onClick={onClick}
        className="w-full h-full text-left p-6 hover:bg-white transition-colors group"
      >
        {/* Genre + translation badges */}
        <div className="flex items-center gap-2 mb-3">
          <span className={`text-[10px] tracking-widest uppercase px-2 py-0.5 ${GENRE_CHIP[work.genre] ?? GENRE_CHIP.other}`}>
            {work.genre}
          </span>
          {work.text_count > 1 && (
            <span className="text-[10px] tracking-widest uppercase px-2 py-0.5 bg-[--color-ink-100] text-[--color-ink-500]">
              {work.text_count} translations
            </span>
          )}
        </div>

        {/* Title + author */}
        <h2 className="font-serif text-[--color-ink-900] text-base leading-snug mb-1 group-hover:text-[--color-ink-700] transition-colors">
          {work.title}
        </h2>
        <p className="text-xs text-[--color-ink-500] mb-3">
          {work.author}{work.year ? ` · ${formatYear(work.year)}` : ''}
        </p>

        {/* Description */}
        {work.description && (
          <p className="text-xs text-[--color-ink-600] leading-relaxed line-clamp-3">
            {work.description}
          </p>
        )}
      </button>
    </li>
  )
}

function formatYear(year) {
  if (year < 0) return `${Math.abs(year)} BC`
  return String(year)
}
