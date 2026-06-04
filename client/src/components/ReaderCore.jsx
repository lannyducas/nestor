// Shared primitives used by Reader.jsx and Compare.jsx.
// Exports: FONT_SIZE_CLASS, buildParagraphs, getCharOffsetInChapter,
//          ParagraphContent, ChapterText, SelectionTooltip

// ─── Typography ───────────────────────────────────────────────────────────────

export const FONT_SIZE_CLASS = {
  small:  'text-[15px] leading-[1.8]',
  medium: 'text-[17px] leading-[1.85]',
  large:  'text-[20px] leading-[1.9]',
}

// ─── Offset utilities ─────────────────────────────────────────────────────────
//
// The DB stores absolute character offsets into the full `content` string.
// Within Reader, we work in two offset spaces:
//   - "chapter-relative": offset from chapter.char_start (0 = first char of chapter)
//   - "absolute": offset in the full content string
//
// The chapter is split into paragraphs by /\n{2,}/. Each <p> receives a
// data-para-start attribute = its offset within chapterText. Within a
// paragraph, \n is replaced with a space for display, but both are 1 char,
// so the byte count is preserved and offsets stay consistent.

export function buildParagraphs(text) {
  // Returns [{start: number, text: string}] for each paragraph block.
  // `start` is the offset of the first character of the block within `text`.
  const result = []
  const re = /\n{2,}/g
  let lastEnd = 0
  let m
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastEnd)
      result.push({ start: lastEnd, text: text.slice(lastEnd, m.index) })
    lastEnd = m.index + m[0].length
  }
  if (lastEnd < text.length)
    result.push({ start: lastEnd, text: text.slice(lastEnd) })
  return result.filter((p) => p.text.trim())
}

// Given a DOM text node + offset within that node, and the <div data-text-col>
// container, return the character offset within chapterText.
//
// Strategy: walk up from the target node to the nearest <p data-para-start>.
// Then count text-node characters within that <p> up to the target.
// Adding data-para-start gives the offset in chapterText.
export function getCharOffsetInChapter(targetNode, targetOffset, containerEl) {
  let el = targetNode.nodeType === Node.TEXT_NODE
    ? targetNode.parentElement
    : targetNode
  while (el && el !== containerEl) {
    if (el.dataset?.paraStart !== undefined) break
    el = el.parentElement
  }
  if (!el || el === containerEl) return 0

  const paraStart = parseInt(el.dataset.paraStart, 10)

  let counted = 0
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node === targetNode) { counted += targetOffset; break }
    counted += node.length
  }
  return paraStart + counted
}

// ─── Paragraph renderer (with highlight segments) ────────────────────────────

// `highlights` is [{start, end, annotation}] with offsets relative to chapterText.
export function ParagraphContent({ rawText, paraStart, highlights, onMarkClick }) {
  const displayText = rawText.replace(/\n/g, ' ')
  const paraEnd = paraStart + rawText.length

  const relevant = highlights
    .filter((h) => h.start < paraEnd && h.end > paraStart)
    .sort((a, b) => a.start - b.start)

  if (!relevant.length) return displayText

  const segments = []
  let pos = 0
  for (const h of relevant) {
    const relStart = Math.max(0, h.start - paraStart)
    const relEnd   = Math.min(rawText.length, h.end - paraStart)
    if (relStart > pos)
      segments.push(<span key={`t${pos}`}>{displayText.slice(pos, relStart)}</span>)
    if (relEnd > relStart)
      segments.push(
        <mark
          key={h.annotation.id}
          onClick={(e) => { e.stopPropagation(); onMarkClick(h.annotation) }}
          className="bg-amber-100 text-inherit cursor-pointer rounded-[2px] hover:bg-amber-200 transition-colors"
        >
          {displayText.slice(relStart, relEnd)}
        </mark>
      )
    pos = relEnd
  }
  if (pos < displayText.length)
    segments.push(<span key={`t${pos}`}>{displayText.slice(pos)}</span>)
  return segments
}

export function ChapterText({ chapterText, chapterStart, fontSize, fontFamily, annotations, onMarkClick, containerRef }) {
  const paragraphs = buildParagraphs(chapterText)

  const highlights = annotations
    .map((ann) => ({
      start: ann.passage_start - chapterStart,
      end:   ann.passage_end   - chapterStart,
      annotation: ann,
    }))
    .filter((h) => h.start >= 0 && h.end <= chapterText.length && h.start < h.end)

  return (
    <div
      ref={containerRef}
      data-text-col
      className={[
        FONT_SIZE_CLASS[fontSize] ?? FONT_SIZE_CLASS.medium,
        fontFamily === 'serif' ? 'font-serif' : 'font-sans',
        'text-[--color-ink-900]',
      ].join(' ')}
    >
      {paragraphs.map((para) => (
        <p key={para.start} data-para-start={para.start} className="mb-[1.5em]">
          <ParagraphContent
            rawText={para.text}
            paraStart={para.start}
            highlights={highlights}
            onMarkClick={onMarkClick}
          />
        </p>
      ))}
    </div>
  )
}

// ─── Selection tooltip ────────────────────────────────────────────────────────

export function SelectionTooltip({ rect, onHighlight, onAnnotate }) {
  const tooltipW = 180
  const tooltipH = 36
  const left = Math.max(8, Math.min(rect.left + rect.width / 2 - tooltipW / 2, window.innerWidth - tooltipW - 8))
  const top  = rect.top - tooltipH - 8

  return (
    <div
      style={{ position: 'fixed', top, left, width: tooltipW, zIndex: 60 }}
      onMouseDown={(e) => e.preventDefault()}
      className="flex bg-[--color-ink-950] text-white text-xs overflow-hidden shadow-lg"
    >
      <button
        onClick={onHighlight}
        className="flex-1 py-2 px-3 hover:bg-[--color-ink-700] transition-colors border-r border-[--color-ink-800]"
      >
        Highlight
      </button>
      <button
        onClick={onAnnotate}
        className="flex-1 py-2 px-3 hover:bg-[--color-ink-700] transition-colors"
      >
        Annotate
      </button>
    </div>
  )
}
