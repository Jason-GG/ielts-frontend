import type { ProgressStatus } from '../../types'

const STYLES: Record<ProgressStatus, string> = {
  未开始: 'bg-surface-alt text-ink-500 ring-1 ring-inset ring-hairline/80',
  练习中: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/80',
  已完成: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80',
}

export function StatusPill({ status }: { status: ProgressStatus }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STYLES[status]}`}>
      {status}
    </span>
  )
}
