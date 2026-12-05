import { useEffect, useRef, useState } from 'react'
import { buildHighlightedSegments, type TextHighlight } from './examTypes'

interface HighlightableTextProps {
  blockId: string
  sectionId: number
  text: string
  highlights: TextHighlight[]
  onAddHighlight: (payload: {
    blockId: string
    sectionId: number
    start: number
    end: number
    text: string
    openNote?: boolean
  }) => void
  onRemoveHighlight: (highlightId: string) => void
  onInspectHighlightNote?: (highlight: TextHighlight) => void
  className?: string
  as?: 'span' | 'p' | 'div'
}

interface FloatingAction {
  x: number
  y: number
  mode: 'selection' | 'existing'
  start?: number
  end?: number
  selectedText?: string
  existingHighlight?: TextHighlight
}

/**
 * Compute character offset of a DOM node/offset relative to the plain textContent of a root container.
 */
function getTextOffsetInRoot(root: HTMLElement, targetNode: Node, targetOffset: number): number | null {
  if (!root.contains(targetNode)) return null
  const range = document.createRange()
  try {
    range.selectNodeContents(root)
    range.setEnd(targetNode, targetOffset)
    return range.toString().length
  } catch {
    return null
  }
}

export function HighlightableText({
  blockId,
  sectionId,
  text,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
  onInspectHighlightNote,
  className = '',
  as = 'span',
}: HighlightableTextProps) {
  const containerRef = useRef<HTMLElement | null>(null)
  const [popover, setPopover] = useState<FloatingAction | null>(null)

  const blockHighlights = highlights.filter((h) => h.blockId === blockId)
  const segments = buildHighlightedSegments(text, blockHighlights)

  useEffect(() => {
    if (!popover) return
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('[data-highlight-popover="true"]')) return
      setPopover(null)
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopover(null)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [popover])

  function handleMouseUp() {
    const root = containerRef.current
    if (!root) return
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return

    const range = sel.getRangeAt(0)
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return

    const selectedText = sel.toString()
    if (!selectedText.trim()) return

    const start = getTextOffsetInRoot(root, range.startContainer, range.startOffset)
    const end = getTextOffsetInRoot(root, range.endContainer, range.endOffset)
    if (start === null || end === null || end <= start) return

    const rect = range.getBoundingClientRect()
    setPopover({
      x: Math.min(window.innerWidth - 190, Math.max(12, rect.left + rect.width / 2 - 76)),
      y: Math.max(64, rect.top - 42),
      mode: 'selection',
      start,
      end,
      selectedText: text.slice(start, end),
    })
  }

  function applyHighlight(openNote: boolean) {
    if (!popover || popover.start === undefined || popover.end === undefined || !popover.selectedText) return
    onAddHighlight({
      blockId,
      sectionId,
      start: popover.start,
      end: popover.end,
      text: popover.selectedText,
      openNote,
    })
    window.getSelection()?.removeAllRanges()
    setPopover(null)
  }

  const content = segments.map((seg, idx) => {
    if (!seg.highlight) {
      return <span key={idx}>{seg.text}</span>
    }
    const hl = seg.highlight
    return (
      <mark
        key={hl.id + '_' + idx}
        onClick={(e) => {
          e.stopPropagation()
          const rect = e.currentTarget.getBoundingClientRect()
          setPopover({
            x: Math.min(window.innerWidth - 190, Math.max(12, rect.left + rect.width / 2 - 72)),
            y: Math.max(64, rect.top - 42),
            mode: 'existing',
            existingHighlight: hl,
          })
        }}
        title="点击管理高亮或笔记"
        className="exam-highlight cursor-pointer rounded-[2px] px-0.5 transition hover:brightness-95"
      >
        {seg.text}
      </mark>
    )
  })

  const popoverNode = popover && (
    <div
      data-highlight-popover="true"
      style={{ left: popover.x, top: popover.y }}
      className="fixed z-50 flex items-center gap-1 rounded-full border border-[#bfdbfe] bg-white/95 px-2 py-1 text-xs font-medium text-[#0f1f3d] shadow-[0_10px_28px_rgba(0,102,255,0.18)] backdrop-blur-md"
    >
      {popover.mode === 'selection' ? (
        <>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyHighlight(false)}
            className="flex items-center gap-1 rounded px-2 py-0.5 hover:bg-amber-400 hover:text-slate-950"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-300" />
            高亮
          </button>
          <span className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyHighlight(true)}
            className="rounded px-2 py-0.5 hover:bg-slate-700"
          >
            笔记
          </button>
        </>
      ) : (
        <>
          {onInspectHighlightNote && popover.existingHighlight && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onInspectHighlightNote(popover.existingHighlight!)
                setPopover(null)
              }}
              className="rounded px-2 py-0.5 hover:bg-slate-700"
            >
              添加笔记
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (popover.existingHighlight) {
                onRemoveHighlight(popover.existingHighlight.id)
              }
              setPopover(null)
            }}
            className="rounded px-2 py-0.5 text-rose-300 hover:bg-rose-600 hover:text-white"
          >
            清除高亮
          </button>
        </>
      )}
    </div>
  )

  if (as === 'p') {
    return (
      <>
        <p
          ref={(el) => {
            containerRef.current = el
          }}
          onMouseUp={handleMouseUp}
          className={className}
        >
          {content}
        </p>
        {popoverNode}
      </>
    )
  }

  if (as === 'div') {
    return (
      <>
        <div
          ref={(el) => {
            containerRef.current = el
          }}
          onMouseUp={handleMouseUp}
          className={className}
        >
          {content}
        </div>
        {popoverNode}
      </>
    )
  }

  return (
    <>
      <span
        ref={(el) => {
          containerRef.current = el
        }}
        onMouseUp={handleMouseUp}
        className={className}
      >
        {content}
      </span>
      {popoverNode}
    </>
  )
}
