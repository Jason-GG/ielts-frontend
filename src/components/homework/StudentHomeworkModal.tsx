import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminClient'
import { buildStudentHomeworkLaunchUrl, formatAdminDate, getSubjectLabelZh } from '../../pages/admin/adminUtils'
import type { StudentHomeworkItem } from '../../types/admin'
import { Modal } from '../common/Modal'

interface StudentHomeworkModalProps {
  open: boolean
  onClose: () => void
}

export function StudentHomeworkModal({ open, onClose }: StudentHomeworkModalProps) {
  const [items, setItems] = useState<StudentHomeworkItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all')

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    setError(null)
    adminApi
      .getStudentHomework()
      .then((list) => {
        if (active) setItems(list)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '加载作业失败')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open])

  const filtered = useMemo(() => {
    if (filter === 'pending') {
      return items.filter((it) => it.status === 'pending' || it.status === 'in_progress')
    }
    if (filter === 'done') {
      return items.filter((it) => it.status === 'submitted' || it.status === 'graded')
    }
    return items
  }, [items, filter])

  const pendingCount = items.filter((it) => it.status === 'pending' || it.status === 'in_progress').length

  return (
    <Modal open={open} onClose={onClose} title="我的作业" widthClass="max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-full bg-surface-alt p-1 text-xs font-medium">
          {[
            { key: 'all' as const, label: `全部 (${items.length})` },
            { key: 'pending' as const, label: `待完成 (${pendingCount})` },
            { key: 'done' as const, label: `已提交 (${items.length - pendingCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-full px-3 py-1 transition ${
                filter === tab.key ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-ink-400">点击「开始练习」将直接跳转对应真题 / 语料库</span>
      </div>

      {loading && <div className="py-10 text-center text-sm text-ink-400">正在加载老师布置的作业...</div>}
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="py-10 text-center text-sm text-ink-400">
          {items.length === 0 ? '目前暂无老师布置的作业，可以自由刷剑雅题库或语料库。' : '当前筛选下暂无作业。'}
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="flex flex-col gap-3">
          {filtered.map((item) => {
            const isDone = item.status === 'submitted' || item.status === 'graded'
            const launchUrl = buildStudentHomeworkLaunchUrl(item)
            return (
              <div
                key={`${item.homework_id}-${item.id}`}
                className="rounded-xl border border-ink-400/15 bg-white p-4 shadow-xs transition hover:border-brand-300"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                        {getSubjectLabelZh(item.subject)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.status === 'graded'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'submitted'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {item.status === 'graded'
                          ? '已批改'
                          : item.status === 'submitted'
                            ? '已提交'
                            : item.status === 'in_progress'
                              ? '进行中'
                              : '待完成'}
                      </span>
                      <h4 className="truncate text-sm font-bold text-ink-900">{item.title}</h4>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-600">
                      <span>任务内容：{item.resource_title}</span>
                      {item.teacher_name && <span>布置老师：{item.teacher_name}</span>}
                      {item.class_name && <span>班级：{item.class_name}</span>}
                      {item.due_at && <span>截止：{formatAdminDate(item.due_at, true)}</span>}
                    </div>

                    {item.description && (
                      <p className="mt-1.5 text-xs text-ink-400">{item.description}</p>
                    )}

                    {(item.band_score !== null && item.band_score !== undefined) || item.teacher_comment ? (
                      <div className="mt-2 rounded-lg bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                        {item.band_score !== null && item.band_score !== undefined && (
                          <span className="mr-3 font-bold">老师评分：Band {item.band_score}</span>
                        )}
                        {item.teacher_comment && <span>评语：{item.teacher_comment}</span>}
                      </div>
                    ) : null}
                  </div>

                  <Link
                    to={launchUrl}
                    onClick={onClose}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      isDone
                        ? 'border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100'
                        : 'bg-brand-600 text-white hover:bg-brand-700'
                    }`}
                  >
                    {isDone ? '再次练习' : '开始练习'}
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
