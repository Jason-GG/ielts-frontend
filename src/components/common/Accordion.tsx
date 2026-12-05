import { useState } from 'react'
import type { ReactNode } from 'react'

interface AccordionProps {
  header: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}

export function Accordion({ header, defaultOpen = false, children }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="overflow-hidden rounded-2xl border border-hairline/80 bg-surface shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-shadow hover:shadow-[0_6px_20px_rgba(0,0,0,0.05)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 bg-[#fbfbfd] px-5 py-4 text-left text-ink-900 transition-colors hover:bg-surface-alt"
      >
        <div className="min-w-0 flex-1">{header}</div>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline/70 bg-surface text-ink-600 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open && <div className="border-t border-hairline/60 p-5">{children}</div>}
    </div>
  )
}
