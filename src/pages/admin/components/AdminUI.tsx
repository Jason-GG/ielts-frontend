import { useEffect, type ReactNode } from 'react'
import type { AdminMenuItemConfig } from '../adminUtils'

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
  return (
    <span className={`ia-badge ia-badge-${tone}`}>
      <span className="ia-dot" />
      {label}
    </span>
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
  return (
    <div className="ia-kpi-card" style={accentColor ? { borderTop: `3px solid ${accentColor}` } : undefined}>
      <div className="ia-kpi-label">{label}</div>
      <div className="ia-kpi-value" style={accentColor ? { color: accentColor } : undefined}>
        {value}
      </div>
      {sub && <div className="ia-kpi-sub">{sub}</div>}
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
          : '#2D5CEC'
  const clamped = Math.min(100, Math.max(0, percent))
  return (
    <div className="ia-progress-track">
      <div className="ia-progress-fill" style={{ width: `${clamped}%`, backgroundColor: color }} />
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
          <h3 className="ia-modal-title">{title}</h3>
          <button type="button" className="ia-modal-close" aria-label="关闭" onClick={onClose}>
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
            <h3 className="ia-modal-title">{title}</h3>
            {subtitle && <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{subtitle}</p>}
          </div>
          <button type="button" className="ia-modal-close" aria-label="关闭" onClick={onClose}>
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
  return (
    <AdminModal
      open={open}
      title={title}
      onClose={onCancel}
      maxWidth={440}
      footer={
        <>
          <button type="button" className="ia-btn ia-btn-default" onClick={onCancel} disabled={busy}>
            取消
          </button>
          <button
            type="button"
            className={`ia-btn ${danger ? 'ia-btn-danger' : 'ia-btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? '处理中...' : confirmText}
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.7 }}>{message}</p>
    </AdminModal>
  )
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-tertiary)' }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{title}</div>
      {description && <div style={{ fontSize: 13, marginBottom: 14 }}>{description}</div>}
      {action}
    </div>
  )
}

export function LoadingBlock({ label = '加载中...' }: { label?: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-tertiary)', fontSize: 13 }}>
      {label}
    </div>
  )
}

export function PaginationBar({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (nextPage: number) => void
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderTop: '1px solid var(--border-lighter)',
        fontSize: 12,
        color: 'var(--text-secondary)',
      }}
    >
      <span>
        共 {total} 条记录 · 第 {page} / {totalPages} 页
      </span>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="ia-btn ia-btn-default ia-btn-sm"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          上一页
        </button>
        <button
          type="button"
          className="ia-btn ia-btn-default ia-btn-sm"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          下一页
        </button>
      </div>
    </div>
  )
}

export interface ToastState {
  type: 'success' | 'error' | 'info'
  message: string
}

export function ToastBanner({ toast }: { toast: ToastState | null }) {
  if (!toast) return null
  return (
    <div className={`ia-toast ia-toast-${toast.type}`} role="status">
      <span>{toast.message}</span>
    </div>
  )
}
