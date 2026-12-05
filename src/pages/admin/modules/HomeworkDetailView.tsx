import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminHomework,
  AdminHomeworkDetailBundle,
  AdminHomeworkSubmission,
  HomeworkControls,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import {
  computeCompletionPercent,
  formatAdminDate,
  getHomeworkTypeLabelZh,
  getSubjectLabelZh,
} from '../adminUtils'
import {
  EmptyState,
  IosSwitch,
  LoadingBlock,
  ProgressBar,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface HomeworkDetailViewProps {
  homeworkId: number
  initialHomework?: AdminHomework | null
  onBack: () => void
  onEdit: (hw: AdminHomework) => void
  onToast: (toast: ToastState) => void
  onMutated?: () => void
}

type SubmissionStatusTab = 'all' | 'not_started' | 'in_progress' | 'completed' | 'overdue_unsubmitted'

export function HomeworkDetailView({
  homeworkId,
  initialHomework,
  onBack,
  onEdit,
  onToast,
  onMutated,
}: HomeworkDetailViewProps) {
  const { t } = useAdminLocale()
  const [bundle, setBundle] = useState<AdminHomeworkDetailBundle | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingControl, setSavingControl] = useState(false)

  const [statusTab, setStatusTab] = useState<SubmissionStatusTab>('all')
  const [searchKeyword, setSearchKeyword] = useState('')

  // Expandable per-student row + inline review
  const [expandedSubId, setExpandedSubId] = useState<number | null>(null)
  const [draftStatus, setDraftStatus] = useState('graded')
  const [draftBand, setDraftBand] = useState('')
  const [draftAccuracy, setDraftAccuracy] = useState('')
  const [draftComment, setDraftComment] = useState('')
  const [savingReview, setSavingReview] = useState(false)

  const loadDetail = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminApi.getHomeworkDetail(homeworkId)
      setBundle(res)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载作业详情失败' })
    } finally {
      setLoading(false)
    }
  }, [homeworkId, onToast])

  useEffect(() => {
    loadDetail()
  }, [loadDetail])

  const hw = bundle?.homework ?? initialHomework ?? null
  const submissions = bundle?.submissions ?? []
  const isOverdue = hw?.due_at ? new Date(hw.due_at).getTime() < Date.now() : false

  const summary = useMemo(() => {
    if (bundle?.summary) return bundle.summary
    let notStarted = 0
    let inProgress = 0
    let completed = 0
    let overdueUnsubmitted = 0
    let switches = 0
    for (const s of submissions) {
      switches += Number(s.screen_switch_count || 0)
      if (s.status === 'submitted' || s.status === 'graded') {
        completed += 1
      } else if (s.status === 'in_progress') {
        inProgress += 1
        if (isOverdue) overdueUnsubmitted += 1
      } else {
        notStarted += 1
        if (isOverdue) overdueUnsubmitted += 1
      }
    }
    return {
      total: submissions.length,
      not_started: notStarted,
      in_progress: inProgress,
      completed,
      overdue_unsubmitted: overdueUnsubmitted,
      total_screen_switches: switches,
    }
  }, [bundle?.summary, submissions, isOverdue])

  const filteredSubmissions = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase()
    return submissions.filter((s) => {
      if (statusTab === 'not_started' && s.status !== 'pending') return false
      if (statusTab === 'in_progress' && s.status !== 'in_progress') return false
      if (statusTab === 'completed' && s.status !== 'submitted' && s.status !== 'graded') return false
      if (statusTab === 'overdue_unsubmitted' && (!isOverdue || s.status === 'submitted' || s.status === 'graded')) {
        return false
      }
      if (!q) return true
      return (
        s.student_name.toLowerCase().includes(q) ||
        (s.student_english_name || '').toLowerCase().includes(q) ||
        (s.student_username || '').toLowerCase().includes(q) ||
        (s.class_name || '').toLowerCase().includes(q)
      )
    })
  }, [submissions, statusTab, isOverdue, searchKeyword])

  async function handleToggleControl(key: keyof HomeworkControls, nextVal: boolean) {
    if (!hw || savingControl) return
    const nextControls: HomeworkControls = { ...hw.controls, [key]: nextVal }
    setSavingControl(true)
    try {
      const updated = await adminApi.updateHomework(hw.id, { controls: nextControls })
      setBundle((prev) => (prev ? { ...prev, homework: updated } : prev))
      onToast({ type: 'success', message: '作答管控设置已实时更新' })
      onMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新作答管控失败' })
    } finally {
      setSavingControl(false)
    }
  }

  function openExpandRow(sub: AdminHomeworkSubmission) {
    if (expandedSubId === sub.id) {
      setExpandedSubId(null)
      return
    }
    setExpandedSubId(sub.id)
    setDraftStatus(sub.status === 'pending' ? 'graded' : sub.status)
    setDraftBand(sub.band_score !== null && sub.band_score !== undefined ? String(sub.band_score) : '')
    setDraftAccuracy(sub.accuracy !== null && sub.accuracy !== undefined ? String(sub.accuracy) : '')
    setDraftComment(sub.teacher_comment || '')
  }

  async function handleSaveReview(sub: AdminHomeworkSubmission) {
    if (!hw) return
    setSavingReview(true)
    try {
      const updated = await adminApi.updateHomeworkSubmission(hw.id, sub.id, {
        status: draftStatus,
        band_score: draftBand.trim() ? Number(draftBand) : null,
        accuracy: draftAccuracy.trim() ? Number(draftAccuracy) : null,
        teacher_comment: draftComment.trim(),
      })
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              submissions: prev.submissions.map((row) => (row.id === sub.id ? updated : row)),
            }
          : prev,
      )
      setExpandedSubId(null)
      onToast({ type: 'success', message: `已保存「${sub.student_name}」的作业批阅` })
      onMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存批阅失败' })
    } finally {
      setSavingReview(false)
    }
  }

  if (loading && !hw) {
    return (
      <div className="ia-card">
        <LoadingBlock label="正在加载作业详情与学生任务数据..." />
      </div>
    )
  }

  if (!hw) {
    return (
      <div className="ia-card">
        <EmptyState
          title="未找到该作业"
          action={
            <button type="button" className="ia-btn ia-btn-primary" onClick={onBack}>
              ← {t('返回作业列表')}
            </button>
          }
        />
      </div>
    )
  }

  const completionPct = computeCompletionPercent(summary.completed, summary.total)

  return (
    <div data-testid="homework-detail-view" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Bar */}
      <div className="ia-card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={onBack}>
              ← {t('返回作业列表')}
            </button>
            <h2 className="ia-page-title">{hw.title}</h2>
            <StatusBadge label={getHomeworkTypeLabelZh(hw.homework_type)} tone="primary" />
            <StatusBadge label={getSubjectLabelZh(hw.subject)} tone="neutral" />
            <StatusBadge
              label={hw.status === 'closed' ? '已结束' : isOverdue ? '已截止' : '进行中'}
              tone={hw.status === 'closed' ? 'neutral' : isOverdue ? 'warning' : 'success'}
            />
          </div>
          <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={() => onEdit(hw)}>
            {t('编辑作业')}
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px 24px',
            marginTop: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--border-lighter)',
            fontSize: 13,
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            {t('练习资源')}：<strong style={{ color: 'var(--text-primary)' }}>{hw.resource_title}</strong>
          </span>
          <span>
            {t('下发对象')}：
            <strong style={{ color: 'var(--text-primary)' }}>
              {hw.target_class_names.length > 0 ? hw.target_class_names.join('、') : `${t('指定')} ${hw.total_assigned} ${t('名学生')}`}
            </strong>
          </span>
          <span>
            {t('截止时间')}：
            <strong style={{ color: isOverdue ? 'var(--danger)' : 'var(--text-primary)' }}>
              {formatAdminDate(hw.due_at, true)}
            </strong>
          </span>
          <span>
            {t('布置老师')}：<strong style={{ color: 'var(--text-primary)' }}>{hw.teacher_name || t('系统教师')}</strong>
          </span>
        </div>
        {hw.description && (
          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>
            {t('作业要求')}：{hw.description}
          </div>
        )}
      </div>

      {/* Inline 作答管控 Live Toggles */}
      <div className="ia-card" style={{ padding: '16px 20px' }} data-testid="homework-controls-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{t('作答管控')}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
              {t('修改后立即同步至学生端做题页')}
            </div>
          </div>
          {savingControl && <span style={{ fontSize: 12, color: 'var(--primary)' }}>{t('保存中...')}</span>}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 28px' }}>
          <IosSwitch
            checked={hw.controls.show_correct_answer}
            disabled={savingControl}
            onChange={(val) => handleToggleControl('show_correct_answer', val)}
            label="显示正确答案"
          />
          <IosSwitch
            checked={hw.controls.show_explanation}
            disabled={savingControl}
            onChange={(val) => handleToggleControl('show_explanation', val)}
            label="显示答案解析"
          />
          <IosSwitch
            checked={hw.controls.show_transcript}
            disabled={savingControl}
            onChange={(val) => handleToggleControl('show_transcript', val)}
            label="显示听力原文"
          />
          <IosSwitch
            checked={hw.controls.anti_cheat_screen_switch}
            disabled={savingControl}
            onChange={(val) => handleToggleControl('anti_cheat_screen_switch', val)}
            label="开启切屏检测"
            tone="green"
          />
        </div>
      </div>

      {/* 任务汇总 Banner */}
      <div className="ia-card" style={{ padding: '16px 20px' }} data-testid="homework-summary-banner">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{t('任务汇总')}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 220 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              {t('整体完成率')} <strong>{completionPct}%</strong>
            </span>
            <ProgressBar percent={completionPct} tone={completionPct >= 80 ? 'success' : 'primary'} />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
          {[
            { label: '应交人数', value: summary.total, color: 'var(--text-primary)' },
            { label: '已完成', value: summary.completed, color: 'var(--success)' },
            { label: '进行中', value: summary.in_progress, color: 'var(--primary)' },
            { label: '未开始', value: summary.not_started, color: 'var(--text-secondary)' },
            { label: '截止未提交', value: summary.overdue_unsubmitted, color: summary.overdue_unsubmitted > 0 ? 'var(--danger)' : 'var(--text-tertiary)' },
            { label: '累计切屏次数', value: summary.total_screen_switches, color: summary.total_screen_switches > 0 ? 'var(--warning)' : 'var(--text-secondary)' },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                background: 'var(--bg-layout)',
                borderRadius: 8,
                padding: '10px 14px',
                border: '1px solid var(--border-lighter)',
              }}
            >
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t(stat.label)}</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: stat.color, marginTop: 2 }}>{stat.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Student Task List */}
      <div className="ia-card">
        <div className="ia-card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="ia-pill-tabs" role="tablist">
            {(
              [
                { key: 'all', label: `全部 (${summary.total})` },
                { key: 'not_started', label: `未开始 (${summary.not_started})` },
                { key: 'in_progress', label: `进行中 (${summary.in_progress})` },
                { key: 'completed', label: `已完成 (${summary.completed})` },
                { key: 'overdue_unsubmitted', label: `截止未提交 (${summary.overdue_unsubmitted})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={statusTab === tab.key}
                className={`ia-pill-tab ${statusTab === tab.key ? 'active' : ''}`}
                onClick={() => setStatusTab(tab.key)}
              >
                {t(tab.label)}
              </button>
            ))}
          </div>
          <input
            className="ia-input"
            style={{ width: 220, height: 32, fontSize: 12 }}
            placeholder={t('搜索学生姓名 / 账号 / 班级')}
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
          />
        </div>

        {loading ? (
          <LoadingBlock label="加载学生完成情况..." />
        ) : filteredSubmissions.length === 0 ? (
          <EmptyState title="暂无符合条件的学生任务" description="可切换上方任务状态筛选查看全部学生" />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>{t('学生')}</th>
                  <th>{t('班级')}</th>
                  <th>{t('任务状态')}</th>
                  <th>{t('进度')}</th>
                  <th>{t('正确率 / 分数')}</th>
                  <th>{t('切屏 / 锁定')}</th>
                  <th>{t('提交时间')}</th>
                  <th>{t('教师评语')}</th>
                  <th>{t('操作')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubmissions.map((sub) => {
                  const isExpanded = expandedSubId === sub.id
                  const isSubCompleted = sub.status === 'submitted' || sub.status === 'graded'
                  const subLabel =
                    sub.status === 'graded'
                      ? '已批改'
                      : sub.status === 'submitted'
                        ? '已提交'
                        : sub.status === 'in_progress'
                          ? '进行中'
                          : isOverdue
                            ? '截止未提交'
                            : '未开始'
                  const subTone =
                    sub.status === 'graded'
                      ? 'success'
                      : sub.status === 'submitted'
                        ? 'primary'
                        : sub.status === 'in_progress'
                          ? 'warning'
                          : isOverdue
                            ? 'danger'
                            : 'neutral'
                  return (
                    <Fragment key={sub.id}>
                      <tr>
                        <td>
                          <div style={{ fontWeight: 600 }}>{sub.student_name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            {sub.student_english_name ? `${sub.student_english_name} · ` : ''}
                            {sub.student_username || `ID:${sub.student_id}`}
                          </div>
                        </td>
                        <td>{sub.class_name || '—'}</td>
                        <td>
                          <StatusBadge label={subLabel} tone={subTone} />
                        </td>
                        <td style={{ minWidth: 110 }}>
                          <div style={{ fontSize: 12, marginBottom: 4 }}>
                            {sub.progress_percent || (isSubCompleted ? 100 : 0)}%
                          </div>
                          <ProgressBar
                            percent={sub.progress_percent || (isSubCompleted ? 100 : 0)}
                            tone={isSubCompleted ? 'success' : 'primary'}
                          />
                        </td>
                        <td>
                          {sub.band_score !== null && sub.band_score !== undefined ? (
                            <span style={{ fontWeight: 700, color: 'var(--primary)' }}>Band {sub.band_score}</span>
                          ) : sub.accuracy !== null && sub.accuracy !== undefined ? (
                            <span style={{ fontWeight: 600 }}>{sub.accuracy}%</span>
                          ) : sub.score !== null && sub.score !== undefined ? (
                            <span>{sub.score}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <span style={{ color: sub.screen_switch_count > 0 ? 'var(--warning)' : 'var(--text-secondary)', fontWeight: sub.screen_switch_count > 0 ? 700 : 400 }}>
                            {sub.screen_switch_count} 次
                          </span>
                          {sub.lock_count > 0 && (
                            <span style={{ marginLeft: 6, color: 'var(--danger)', fontSize: 11 }}>
                              (锁定 {sub.lock_count})
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: 12 }}>{formatAdminDate(sub.submitted_at, true)}</td>
                        <td style={{ maxWidth: 200, fontSize: 12, color: 'var(--text-secondary)' }}>
                          {sub.teacher_comment || '—'}
                        </td>
                        <td>
                          <button type="button" className="ia-btn-link" onClick={() => openExpandRow(sub)}>
                            {isExpanded ? t('收起') : t('批阅 / 详情')}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr>
                          <td colSpan={9} style={{ background: 'var(--bg-layout)', padding: '14px 18px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 10 }}>
                              <div className="ia-form-group" style={{ marginBottom: 0 }}>
                                <label className="ia-form-label">{t('任务状态')}</label>
                                <select
                                  className="ia-select"
                                  value={draftStatus}
                                  onChange={(e) => setDraftStatus(e.target.value)}
                                >
                                  <option value="pending">{t('未开始')}</option>
                                  <option value="in_progress">{t('进行中')}</option>
                                  <option value="submitted">{t('已提交')}</option>
                                  <option value="graded">{t('已批改')}</option>
                                </select>
                              </div>
                              <div className="ia-form-group" style={{ marginBottom: 0 }}>
                                <label className="ia-form-label">{t('Band 评分')}</label>
                                <input
                                  className="ia-input"
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  max="9"
                                  placeholder="如 6.5"
                                  value={draftBand}
                                  onChange={(e) => setDraftBand(e.target.value)}
                                />
                              </div>
                              <div className="ia-form-group" style={{ marginBottom: 0 }}>
                                <label className="ia-form-label">{t('正确率 (%)')}</label>
                                <input
                                  className="ia-input"
                                  type="number"
                                  min="0"
                                  max="100"
                                  placeholder="如 85"
                                  value={draftAccuracy}
                                  onChange={(e) => setDraftAccuracy(e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="ia-form-group" style={{ marginBottom: 10 }}>
                              <label className="ia-form-label">{t('教师评语与订正建议')}</label>
                              <textarea
                                className="ia-textarea"
                                rows={2}
                                value={draftComment}
                                onChange={(e) => setDraftComment(e.target.value)}
                                placeholder={t('输入批改意见，保存后学生端即可查看')}
                              />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                              <button
                                type="button"
                                className="ia-btn ia-btn-default ia-btn-sm"
                                onClick={() => setExpandedSubId(null)}
                              >
                                {t('取消')}
                              </button>
                              <button
                                type="button"
                                className="ia-btn ia-btn-primary ia-btn-sm"
                                disabled={savingReview}
                                onClick={() => handleSaveReview(sub)}
                              >
                                {savingReview ? t('保存中...') : t('保存批阅')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
