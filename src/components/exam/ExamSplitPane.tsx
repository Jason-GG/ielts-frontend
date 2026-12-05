import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

interface ExamSplitPaneProps {
  left: ReactNode
  right: ReactNode
  initialLeftPercent?: number
  minPercent?: number
  maxPercent?: number
}

export function ExamSplitPane({
  left,
  right,
  initialLeftPercent = 50,
  minPercent = 28,
  maxPercent = 72,
}: ExamSplitPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [leftPercent, setLeftPercent] = useState(initialLeftPercent)
  const [dragging, setDragging] = useState(false)

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const container = containerRef.current
      if (!container) return
      const rect = container.getBoundingClientRect()
      if (rect.width <= 0) return
      const raw = ((clientX - rect.left) / rect.width) * 100
      setLeftPercent(Math.min(maxPercent, Math.max(minPercent, raw)))
    },
    [minPercent, maxPercent],
  )

  useEffect(() => {
    if (!dragging) return

    const onMouseMove = (e: MouseEvent) => {
      e.preventDefault()
      updateFromClientX(e.clientX)
    }
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        updateFromClientX(e.touches[0].clientX)
      }
    }
    const onEnd = () => setDragging(false)

    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onEnd)
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('touchend', onEnd)

    return () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onEnd)
    }
  }, [dragging, updateFromClientX])

  return (
    <div
      ref={containerRef}
      className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row"
      style={{ backgroundColor: 'var(--exam-bg)' }}
    >
      {/* Left Pane (independently scrollable) */}
      <div
        className="exam-scroll min-h-0 overflow-y-auto border-b lg:h-full lg:border-b-0"
        style={{
          flexBasis: `${leftPercent}%`,
          borderColor: 'var(--exam-border)',
          backgroundColor: 'var(--exam-pane-bg)',
        }}
      >
        {left}
      </div>

      {/* Official CD IELTS Draggable ↔ Divider Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize left and right panels"
        aria-valuenow={Math.round(leftPercent)}
        aria-valuemin={minPercent}
        aria-valuemax={maxPercent}
        tabIndex={0}
        onMouseDown={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onTouchStart={() => setDragging(true)}
        onDoubleClick={() => setLeftPercent(initialLeftPercent)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault()
            setLeftPercent((p) => Math.max(minPercent, p - 3))
          } else if (e.key === 'ArrowRight') {
            e.preventDefault()
            setLeftPercent((p) => Math.min(maxPercent, p + 3))
          } else if (e.key === 'Home') {
            setLeftPercent(initialLeftPercent)
          }
        }}
        title="拖动调整左右宽度（双击恢复 50/50）"
        className={`group relative hidden w-3 shrink-0 cursor-col-resize items-center justify-center select-none transition-colors lg:flex ${
          dragging ? 'bg-blue-500/20' : 'hover:bg-blue-500/10'
        }`}
        style={{
          backgroundColor: dragging ? undefined : 'var(--exam-subtle-bg)',
          borderLeft: '1px solid var(--exam-border)',
          borderRight: '1px solid var(--exam-border)',
        }}
      >
        <div
          className={`flex h-9 w-6 items-center justify-center rounded border text-[11px] font-bold shadow-sm transition ${
            dragging
              ? 'border-[#0071e3] bg-[#0071e3] text-white'
              : 'border-slate-300 bg-white text-slate-600 group-hover:border-[#0071e3] group-hover:text-[#0071e3]'
          }`}
        >
          ↔
        </div>
      </div>

      {/* Right Pane (independently scrollable) */}
      <div
        className="exam-scroll min-h-0 flex-1 overflow-y-auto lg:h-full"
        style={{
          flexBasis: `${100 - leftPercent}%`,
          backgroundColor: 'var(--exam-pane-bg)',
        }}
      >
        {right}
      </div>
    </div>
  )
}
