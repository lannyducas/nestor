import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

// Hides when scrolling down past threshold, reappears on any upward movement.
function useNavHidden(threshold = 80) {
  const [hidden, setHidden] = useState(false)
  const lastY = useRef(0)

  useEffect(() => {
    function onScroll() {
      const y = window.scrollY
      const delta = y - lastY.current
      if (Math.abs(delta) < 6) return // ignore tiny jitter
      if (y > threshold && delta > 0) setHidden(true)
      else if (delta < 0) setHidden(false)
      lastY.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [threshold])

  return hidden
}

export default function ReaderNav({
  workTitle,
  translator,
  chapters,
  currentIndex,
  onChapterSelect,
  fontSize,
  fontFamily,
  onFontSizeChange,
  onFontFamilyChange,
}) {
  const hidden = useNavHidden()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef(null)

  // Close settings popover when clicking outside it
  useEffect(() => {
    if (!settingsOpen) return
    function onDown(e) {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setSettingsOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [settingsOpen])

  const multiChapter = chapters.length > 1

  return (
    <header
      className={[
        'fixed top-0 left-0 right-0 z-50',
        'bg-white/95 backdrop-blur-sm border-b border-[--color-ink-200]',
        'transition-transform duration-300 ease-in-out',
        hidden ? '-translate-y-full' : 'translate-y-0',
      ].join(' ')}
    >
      <div className="max-w-4xl mx-auto px-6 h-12 flex items-center gap-4">

        {/* Brand */}
        <Link
          to="/"
          className="font-serif italic text-base text-[--color-ink-700] hover:text-[--color-ink-900] transition-colors shrink-0"
        >
          nestor
        </Link>

        {/* Work title + translator — centered, fades when no data */}
        <div className="flex-1 text-center min-w-0 px-4">
          {workTitle && (
            <p className="text-xs text-[--color-ink-600] truncate">
              <span className="font-medium">{workTitle}</span>
              {translator && (
                <span className="text-[--color-ink-400]"> · {translator}</span>
              )}
            </p>
          )}
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-3 shrink-0">

          {/* Chapter selector */}
          {multiChapter && (
            <select
              value={currentIndex}
              onChange={(e) => onChapterSelect(Number(e.target.value))}
              className="text-xs text-[--color-ink-600] bg-transparent border-none outline-none cursor-pointer max-w-[160px] truncate"
              aria-label="Select chapter"
            >
              {chapters.map((ch, i) => (
                <option key={ch.id} value={i}>
                  {ch.label}
                </option>
              ))}
            </select>
          )}

          {/* Progress: "3 / 12" */}
          {multiChapter && (
            <span className="text-xs text-[--color-ink-400] tabular-nums">
              {currentIndex + 1}/{chapters.length}
            </span>
          )}

          {/* Typography settings */}
          <div className="relative" ref={settingsRef}>
            <button
              onClick={() => setSettingsOpen((o) => !o)}
              aria-label="Typography settings"
              className={[
                'text-xs px-2 py-1 border transition-colors font-serif italic',
                settingsOpen
                  ? 'border-[--color-ink-500] text-[--color-ink-900]'
                  : 'border-[--color-ink-200] text-[--color-ink-500] hover:border-[--color-ink-400] hover:text-[--color-ink-700]',
              ].join(' ')}
            >
              Aa
            </button>

            {settingsOpen && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-[--color-ink-200] shadow-sm p-4 space-y-4">
                {/* Font size */}
                <div>
                  <p className="text-[10px] tracking-widest uppercase text-[--color-ink-400] mb-2">
                    Size
                  </p>
                  <div className="flex gap-1">
                    {['small', 'medium', 'large'].map((s) => (
                      <button
                        key={s}
                        onClick={() => onFontSizeChange(s)}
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

                {/* Typeface */}
                <div>
                  <p className="text-[10px] tracking-widest uppercase text-[--color-ink-400] mb-2">
                    Typeface
                  </p>
                  <div className="flex gap-1">
                    {[
                      { key: 'serif', label: 'Serif', cls: 'font-serif italic' },
                      { key: 'sans', label: 'Sans', cls: 'font-sans' },
                    ].map(({ key, label, cls }) => (
                      <button
                        key={key}
                        onClick={() => onFontFamilyChange(key)}
                        className={[
                          'flex-1 py-1 text-xs border transition-colors',
                          cls,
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
    </header>
  )
}
