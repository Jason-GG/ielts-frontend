import { useEffect, useState, type ReactNode } from 'react'
import { PAGE_SIZE_OPTIONS, type AdminMenuItemConfig } from '../adminUtils'
import { useAdminLocale } from '../adminI18n'

export function AdminSidebarIcon({ icon }: { icon: AdminMenuItemConfig['icon'] }) {
  switch (icon) {
    case 'clazz':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18M9 3v18" />
        </svg>
      )
    case 'teacher':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 4-7 8-7s8 3 8 7" />
        </svg>
      )
    case 'student':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="6" r="4" />
          <path d="M18 10c2 0 3 2 3 4v4h-6M6 10c-2 0-3 2-3 4v4h6" />
          <path d="M7 20c0-3 2.2-5 5-5s5 2 5 5" />
        </svg>
      )
    case 'record':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      )
    case 'homework':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      )
    case 'paper':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 3v18M3 9h18" />
          <line x1="14" y1="13" x2="18" y2="13" />
          <line x1="14" y1="17" x2="18" y2="17" />
        </svg>
      )
    case 'schoolExam':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c0 1 2 3 6 3s6-2 6-3v-5" />
        </svg>
      )
    case 'campus':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4" />
        </svg>
      )
    case 'licensePool':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20M7 15h4" />
        </svg>
      )
    case 'mockQuota':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 20V10M18 20V4M6 20v-4" />
        </svg>
      )
    case 'branding':
      return (
        <svg className="ia-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      )
  }
}

export type BadgeTone = 'success' | 'warning' | 'danger' | 'primary' | 'neutral'

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { t } = useAdminLocale()
  return (
    <span className={`ia-badge ia-badge-${tone}`}>
      <span className="ia-dot" />
      {t(label)}
    </span>
  )
}

export function IosSwitch({
  checked,
  onChange,
  label,
  disabled = false,
  tone = 'primary',
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label?: string
  disabled?: boolean
  tone?: 'primary' | 'green'
}) {
  const { t } = useAdminLocale()
  return (
    <span className="ia-switch-wrap" onClick={() => !disabled && onChange(!checked)}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={`ia-switch ${checked ? 'checked' : ''} ${tone === 'green' ? 'green' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          if (!disabled) onChange(!checked)
        }}
      >
        <span className="ia-switch-knob" />
      </button>
      {label && <span>{t(label)}</span>}
    </span>
  )
}

export function UnderlineTabs<T extends string>({
  tabs,
  active,
  onChange,
  rightSlot,
}: {
  tabs: ReadonlyArray<{ key: T; label: string; count?: number }>
  active: T
  onChange: (key: T) => void
  rightSlot?: ReactNode
}) {
  const { t } = useAdminLocale()
  return (
    <div className="ia-underline-tabs" role="tablist" style={{ justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active === tab.key}
            className={`ia-underline-tab ${active === tab.key ? 'active' : ''}`}
            onClick={() => onChange(tab.key)}
          >
            <span>{t(tab.label)}</span>
            {tab.count !== undefined && <span className="ia-seg-count">{tab.count}</span>}
          </button>
        ))}
      </div>
      {rightSlot && <div style={{ padding: '6px 0' }}>{rightSlot}</div>}
    </div>
  )
}

export function KpiCard({
  label,
  value,
  sub,
  accentColor,
}: {
  label: string
  value: string | number
  sub?: string
  accentColor?: string
}) {
  const { t } = useAdminLocale()
  return (
    <div className="ia-kpi-card" style={accentColor ? { borderTop: `3px solid ${accentColor}` } : undefined}>
      <div className="ia-kpi-label">{t(label)}</div>
      <div className="ia-kpi-value" style={accentColor ? { color: accentColor } : undefined}>
        {typeof value === 'string' ? t(value) : value}
      </div>
      {sub && <div className="ia-kpi-sub">{t(sub)}</div>}
    </div>
  )
}

export function ProgressBar({ percent, tone = 'primary' }: { percent: number; tone?: 'primary' | 'success' | 'warning' | 'danger' }) {
  const color =
    tone === 'success'
      ? '#1A9D6D'
      : tone === 'warning'
        ? '#D4940A'
        : tone === 'danger'
          ? '#D94040'
          : '#2B66FF'
  const clamped = Math.min(100, Math.max(0, percent))
  return (
    <div className="ia-progress-track">
      <div className="ia-progress-fill" style={{ width: `${clamped}%`, backgroundColor: color }} />
    </div>
  )
}

const CHART_COLORS = ['#2B66FF', '#1A9D6D', '#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4']

export function TrendLineChart({
  title,
  weeks,
  series,
  emptyLabel = '暂无趋势数据',
}: {
  title: string
  weeks: string[]
  series: Array<{ name: string; points: Array<number | null> }>
  emptyLabel?: string
}) {
  const { t } = useAdminLocale()
  const [hovered, setHovered] = useState<{ seriesName: string; week: string; value: number } | null>(null)
  const hasAnyPoint = series.some((s) => s.points.some((p) => p !== null && p !== undefined))

  const width = 460
  const height = 210
  const padL = 38
  const padR = 18
  const padT = 16
  const padB = 30
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  const xFor = (idx: number) =>
    weeks.length <= 1 ? padL + plotW / 2 : padL + (idx / (weeks.length - 1)) * plotW
  const yFor = (val: number) => padT + plotH - (Math.min(100, Math.max(0, val)) / 100) * plotH

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid var(--border-light)',
        borderRadius: 10,
        padding: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{t(title)}</div>
        {hovered ? (
          <span style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>
            {hovered.seriesName} · {t(hovered.week)}: {hovered.value}%
          </span>
        ) : (
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('周正确率 (%)')}</span>
        )}
      </div>

      {!hasAnyPoint ? (
        <div style={{ padding: '44px 12px', textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
          {t(emptyLabel)}
        </div>
      ) : (
        <>
          <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = yFor(tick)
              return (
                <g key={tick}>
                  <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#EEF2F7" strokeWidth="1" />
                  <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#8C97AB">
                    {tick}%
                  </text>
                </g>
              )
            })}
            {weeks.map((wk, idx) => (
              <text key={wk} x={xFor(idx)} y={height - 8} textAnchor="middle" fontSize="11" fill="#6E7A90">
                {t(wk)}
              </text>
            ))}

            {series.map((s, sIdx) => {
              const color = CHART_COLORS[sIdx % CHART_COLORS.length]
              const validPts = s.points
                .map((val, idx) => (val !== null && val !== undefined ? { idx, val, x: xFor(idx), y: yFor(val) } : null))
                .filter((p): p is { idx: number; val: number; x: number; y: number } => Boolean(p))
              if (validPts.length === 0) return null
              const polylinePts = validPts.map((p) => `${p.x},${p.y}`).join(' ')
              return (
                <g key={s.name}>
                  {validPts.length > 1 && (
                    <polyline fill="none" stroke={color} strokeWidth="2.2" points={polylinePts} strokeLinecap="round" strokeLinejoin="round" />
                  )}
                  {validPts.map((pt) => (
                    <circle
                      key={`${s.name}-${pt.idx}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={4}
                      fill="#fff"
                      stroke={color}
                      strokeWidth="2.2"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() =>
                        setHovered({ seriesName: s.name, week: weeks[pt.idx] || '', value: pt.val })
                      }
                      onMouseLeave={() => setHovered(null)}
                    />
                  ))}
                </g>
              )
            })}
          </svg>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 8, justifyContent: 'center' }}>
            {series.map((s, sIdx) => (
              <span key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-secondary)' }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: CHART_COLORS[sIdx % CHART_COLORS.length],
                    display: 'inline-block',
                  }}
                />
                {t(s.name)}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function AdminModal({
  open,
  title,
  onClose,
  maxWidth = 560,
  footer,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  maxWidth?: number
  footer?: ReactNode
  children: ReactNode
}) {
  const { t } = useAdminLocale()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="ia-modal-mask"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ia-modal" style={{ maxWidth }}>
        <div className="ia-modal-hd">
          <h3 className="ia-modal-title">{t(title)}</h3>
          <button type="button" className="ia-modal-close" aria-label={t('关闭')} onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="ia-modal-bd">{children}</div>
        {footer && <div className="ia-modal-ft">{footer}</div>}
      </div>
    </div>
  )
}

export function AdminDrawer({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 680,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  maxWidth?: number
  children: ReactNode
}) {
  const { t } = useAdminLocale()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="ia-drawer-mask"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ia-drawer" style={{ maxWidth }}>
        <div className="ia-modal-hd">
          <div>
            <h3 className="ia-modal-title">{t(title)}</h3>
            {subtitle && <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{subtitle}</p>}
          </div>
          <button type="button" className="ia-modal-close" aria-label={t('关闭')} onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="ia-modal-bd">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmText = '确认',
  danger = false,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  message: string
  confirmText?: string
  danger?: boolean
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useAdminLocale()
  return (
    <AdminModal
      open={open}
      title={title}
      onClose={onCancel}
      maxWidth={440}
      footer={
        <>
          <button type="button" className="ia-btn ia-btn-default" onClick={onCancel} disabled={busy}>
            {t('取消')}
          </button>
          <button
            type="button"
            className={`ia-btn ${danger ? 'ia-btn-danger' : 'ia-btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? t('处理中...') : t(confirmText)}
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.7 }}>{t(message)}</p>
    </AdminModal>
  )
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  const { t } = useAdminLocale()
  return (
    <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-tertiary)' }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{t(title)}</div>
      {description && <div style={{ fontSize: 13, marginBottom: 14 }}>{t(description)}</div>}
      {action}
    </div>
  )
}

export function LoadingBlock({ label = '加载中...' }: { label?: string }) {
  const { t } = useAdminLocale()
  return (
    <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-tertiary)', fontSize: 13 }}>
      {t(label)}
    </div>
  )
}

export function BoxedPagination({
  page,
  pageSize,
  total,
  onChange,
  onPageSizeChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (nextPage: number) => void
  onPageSizeChange?: (nextSize: number) => void
}) {
  const { t } = useAdminLocale()
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null

  const pages: number[] = []
  const start = Math.max(1, page - 2)
  const end = Math.min(totalPages, start + 4)
  for (let i = start; i <= end; i += 1) pages.push(i)

  return (
    <div className="ia-boxed-pagination" data-testid="boxed-pagination">
      <span>{t(`共 ${total} 条`)}</span>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <button
          type="button"
          className="ia-page-btn"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          aria-label="上一页"
        >
          ‹
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            className={`ia-page-btn ${p === page ? 'active' : ''}`}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          className="ia-page-btn"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          aria-label="下一页"
        >
          ›
        </button>
      </div>
      {onPageSizeChange && (
        <select
          className="ia-select-compact"
          aria-label="每页条数"
          value={String(pageSize)}
          onChange={(e) => {
            onPageSizeChange(Number(e.target.value))
            onChange(1)
          }}
        >
          {PAGE_SIZE_OPTIONS.map((sz) => (
            <option key={sz} value={String(sz)}>
              {sz}
              {t('条/页')}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

export function PaginationBar({
  page,
  pageSize,
  total,
  onChange,
  onPageSizeChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (nextPage: number) => void
  onPageSizeChange?: (nextSize: number) => void
}) {
  return (
    <BoxedPagination
      page={page}
      pageSize={pageSize}
      total={total}
      onChange={onChange}
      onPageSizeChange={onPageSizeChange}
    />
  )
}

export interface ToastState {
  type: 'success' | 'error' | 'info'
  message: string
}

export function ToastBanner({ toast }: { toast: ToastState | null }) {
  const { t } = useAdminLocale()
  if (!toast) return null
  return (
    <div className={`ia-toast ia-toast-${toast.type}`} role="status">
      <span>{t(toast.message)}</span>
    </div>
  )
}
