import { Link } from 'react-router-dom'

export function Breadcrumb({ current }: { current: string }) {
  return (
    <nav aria-label="面包屑导航" className="mb-4 flex items-center gap-1.5 text-[13px] text-ink-500">
      <Link to="/" className="text-brand-700 transition-colors hover:text-brand-600 hover:underline">
        首页
      </Link>
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="text-ink-400"
      >
        <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-medium text-ink-900">{current}</span>
    </nav>
  )
}
