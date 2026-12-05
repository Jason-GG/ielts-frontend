import { useEffect, type ReactNode } from 'react'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  widthClass?: string
}

export function Modal({ open, title, onClose, children, widthClass = 'max-w-lg' }: ModalProps) {
  useEffect(() => {
    if (!open) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/38 p-4 backdrop-blur-sm"
    >
      <div
        className={`w-full ${widthClass} overflow-hidden rounded-2xl border border-hairline/70 bg-surface shadow-[0_24px_64px_rgba(0,0,0,0.22)]`}
      >
        <div className="flex items-center justify-between border-b border-hairline/70 px-6 py-4">
          <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-ink-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-alt text-xs text-ink-600 transition-colors hover:bg-[#e5e5ea] hover:text-ink-900"
          >
            ✕
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  )
}
