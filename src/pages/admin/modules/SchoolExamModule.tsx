import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminPaper,
  AdminSchoolExam,
  AdminSchoolExamCandidate,
  AdminTeacher,
  SchoolExamControls,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import {
  exportRowsToCsv,
  formatAdminDate,
  getSourceLabelZh,
  getSubjectLabelZh,
} from '../adminUtils'
import {
  AdminModal,
  BoxedPagination,
  ConfirmModal,
  EmptyState,
  IosSwitch,
  LoadingBlock,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface SchoolExamModuleProps {
  institutionId?: number | null
  onBreadcrumbDetailChange?: (label: string | null) => void
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

const DEFAULT_EXAM_CONTROLS: SchoolExamControls = {
  show_correct_answer: true,
  show_explanation: true,
  show_transcript: true,
}

function formatExamTypeLabel(exam: AdminSchoolExam): string {
  const cat = exam.exam_type === 'General' ? 'G类' : 'A类'
  const subj = (exam.subject || '').toLowerCase()
  if (subj === 'listening') return `${cat}单科模考 听力`
  if (subj === 'reading') return `${cat}单科模考 阅读`
  if (subj === 'writing') return `${cat}单科模考 写作`
  if (subj === 'speaking') return `${cat}单科模考 口语`
  return `${cat}全科模考`
}

function getExamStatusDisplay(status: string): { label: string; tone: 'success' | 'warning' | 'neutral' | 'primary' } {
  const s = (status || '').toLowerCase()
  if (s === 'ongoing' || s === 'in_progress') return { label: '进行中', tone: 'success' }
  if (s === 'completed' || s === 'closed') return { label: '已完成', tone: 'neutral' }
  if (s === 'draft') return { label: '草稿', tone: 'warning' }
  return { label: '未开始', tone: 'primary' }
}

function formatSkillScoreCell(score?: number | null, total?: number | null, band?: number | null): string {
  if (score !== null && score !== undefined && total && total > 0) {
    return band !== null && band !== undefined ? `${score}/${total} (${band})` : `${score}/${total}`
  }
  if (band !== null && band !== undefined) return String(band)
  return '—'
}

export function SchoolExamModule({
  institutionId,
  onBreadcrumbDetailChange,
  onToast,
  onDataMutated,
}: SchoolExamModuleProps) {
  const { t } = useAdminLocale()

  const [exams, setExams] = useState<AdminSchoolExam[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [papers, setPapers] = useState<AdminPaper[]>([])
  const [teachers, setTeachers] = useState<AdminTeacher[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [statusFilter, setStatusFilter] = useState('all')
  const [creatorFilter, setCreatorFilter] = useState('')
  const [keyword, setKeyword] = useState('')
  const [appliedKeyword, setAppliedKeyword] = useState('')

  // Full Detail Page
  const [detailExam, setDetailExam] = useState<AdminSchoolExam | null>(null)
  const [candidates, setCandidates] = useState<AdminSchoolExamCandidate[]>([])
  const [candLoading, setCandLoading] = useState(false)
  const [candStatusFilter, setCandStatusFilter] = useState('all')
  const [candSearch, setCandSearch] = useState('')
  const [savingControl, setSavingControl] = useState(false)
  const [inspectCandidate, setInspectCandidate] = useState<AdminSchoolExamCandidate | null>(null)

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminSchoolExam | null>(null)
  const [title, setTitle] = useState('')
  const [examType, setExamType] = useState<'Academic' | 'General'>('Academic')
  const [subject, setSubject] = useState<'listening' | 'reading' | 'writing' | 'mixed'>('listening')
  const [sourceType, setSourceType] = useState<'cambridge' | 'jijing' | 'custom_paper'>('cambridge')
  const [contentMode, setContentMode] = useState<'existing_set' | 'custom_paper'>('existing_set')
  const [paperId, setPaperId] = useState('')
  const [targetClassIds, setTargetClassIds] = useState<number[]>([])
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('45')
  const [antiCheatEnabled, setAntiCheatEnabled] = useState(true)
  const [lockOnSwitchLimit, setLockOnSwitchLimit] = useState(true)
  const [switchLimit, setSwitchLimit] = useState('25')
  const [controls, setControls] = useState<SchoolExamControls>(DEFAULT_EXAM_CONTROLS)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<AdminSchoolExam | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [examRes, clsRes, paperRes, teacherRes] = await Promise.all([
        adminApi.listSchoolExams({
          q: appliedKeyword.trim() || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          creator_id: creatorFilter ? Number(creatorFilter) : undefined,
          page,
          page_size: pageSize,
          institution_id: institutionId,
        }),
        adminApi.listClasses({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
        adminApi.listPapers({ institution_id: institutionId, page_size: 100 }).catch(() => ({ items: [], total: 0 })),
        adminApi.listTeachers({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
      ])
      setExams(examRes.items)
      setTotal(examRes.total)
      setClasses(clsRes.items)
      setPapers(paperRes.items)
      setTeachers(teacherRes.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载学校模考失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, appliedKeyword, statusFilter, creatorFilter, page, pageSize, onToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    onBreadcrumbDetailChange?.(detailExam ? detailExam.title : null)
    return () => {
      onBreadcrumbDetailChange?.(null)
    }
  }, [detailExam, onBreadcrumbDetailChange])

  async function openDetail(exam: AdminSchoolExam) {
    setDetailExam(exam)
    setCandStatusFilter('all')
    setCandSearch('')
    setCandLoading(true)
    try {
      const rows = await adminApi.getSchoolExamCandidates(exam.id)
      setCandidates(rows)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载考生名单与成绩失败' })
    } finally {
      setCandLoading(false)
    }
  }

  async function handleToggleDetailControl(key: keyof SchoolExamControls, nextVal: boolean) {
    if (!detailExam || savingControl) return
    const nextControls: SchoolExamControls = { ...detailExam.controls, [key]: nextVal }
    setSavingControl(true)
    try {
      const updated = await adminApi.updateSchoolExam(detailExam.id, { controls: nextControls })
      setDetailExam(updated)
      setExams((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      onToast({ type: 'success', message: '模考作答管控已实时更新' })
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新模考管控失败' })
    } finally {
      setSavingControl(false)
    }
  }

  function handleExportExamCsv() {
    if (!detailExam) return
    const headers = ['姓名', '英文名', '账号', '班级', '状态', '切屏次数', '锁定次数', '听力', '阅读', '写作', '总分Band', '交卷时间']
    const rows = candidates.map((c) => [
      c.student_name,
      c.student_english_name || '',
      c.student_username || '',
      c.class_name || '',
      c.status === 'graded'
        ? '已出分'
        : c.status === 'submitted'
          ? '已提交'
          : c.status === 'in_progress'
            ? '考试中'
            : '未进入',
      c.screen_switch_count,
      c.lock_count,
      formatSkillScoreCell(c.listening_score, c.listening_total, c.listening_band),
      formatSkillScoreCell(c.reading_score, c.reading_total, c.reading_band),
      c.writing_band ?? '',
      c.overall_band !== null && c.overall_band !== undefined ? c.overall_band.toFixed(1) : '',
      formatAdminDate(c.submitted_at, true),
    ])
    exportRowsToCsv(`${detailExam.title}_模考成绩汇总.csv`, headers, rows)
    onToast({ type: 'success', message: '模考成绩 CSV 已导出' })
  }

  function openCreate() {
    setEditing(null)
    setTitle('')
    setExamType('Academic')
    setSubject('listening')
    setSourceType('cambridge')
    setContentMode('existing_set')
    setPaperId(papers[0] ? String(papers[0].id) : '')
    setTargetClassIds(classes[0] ? [classes[0].id] : [])
    const now = new Date()
    const inThreeDays = new Date(Date.now() + 3 * 86400 * 1000)
    setStartTime(now.toISOString().slice(0, 16))
    setEndTime(inThreeDays.toISOString().slice(0, 16))
    setDurationMinutes('45')
    setAntiCheatEnabled(true)
    setLockOnSwitchLimit(true)
    setSwitchLimit('25')
    setControls(DEFAULT_EXAM_CONTROLS)
    setNotes('')
    setModalOpen(true)
  }

  function openEdit(exam: AdminSchoolExam) {
    setEditing(exam)
    setTitle(exam.title)
    setExamType(exam.exam_type === 'General' ? 'General' : 'Academic')
    const s = (exam.subject || 'listening').toLowerCase()
    setSubject(s === 'reading' || s === 'writing' || s === 'mixed' ? s : 'listening')
    const src = (exam.source_type || 'cambridge').toLowerCase()
    setSourceType(src === 'jijing' || src === 'custom_paper' ? src : 'cambridge')
    setContentMode(exam.content_mode === 'custom_paper' ? 'custom_paper' : 'existing_set')
    setPaperId(exam.paper_id ? String(exam.paper_id) : '')
    setTargetClassIds(exam.target_class_ids)
    setStartTime(exam.start_time ? exam.start_time.slice(0, 16) : '')
    setEndTime(exam.end_time ? exam.end_time.slice(0, 16) : '')
    setDurationMinutes(String(exam.duration_minutes || 60))
    setAntiCheatEnabled(exam.anti_cheat_enabled)
    setLockOnSwitchLimit(exam.lock_on_switch_limit)
    setSwitchLimit(String(exam.switch_limit || 25))
    setControls({ ...DEFAULT_EXAM_CONTROLS, ...exam.controls })
    setNotes(exam.notes || '')
    setModalOpen(true)
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      const pickedPaper = papers.find((p) => String(p.id) === paperId)
      const payload = {
        title: title.trim(),
        exam_type: examType,
        subject,
        source_type: sourceType,
        content_mode: contentMode,
        paper_id: paperId ? Number(paperId) : null,
        paper_title: pickedPaper ? pickedPaper.title : undefined,
        target_class_ids: targetClassIds,
        start_time: startTime ? new Date(startTime).toISOString() : null,
        end_time: endTime ? new Date(endTime).toISOString() : null,
        duration_minutes: Number(durationMinutes) || 60,
        anti_cheat_enabled: antiCheatEnabled,
        lock_on_switch_limit: lockOnSwitchLimit,
        switch_limit: Number(switchLimit) || 25,
        controls,
        notes: notes.trim(),
      }
      if (editing) {
        const updated = await adminApi.updateSchoolExam(editing.id, payload)
        if (detailExam?.id === updated.id) setDetailExam(updated)
        onToast({ type: 'success', message: '模考场次已更新' })
      } else {
        await adminApi.createSchoolExam({ ...payload, institution_id: institutionId })
        onToast({ type: 'success', message: '学校模考已发布' })
      }
      setModalOpen(false)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存学校模考失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(exam: AdminSchoolExam, nextStatus: 'ongoing' | 'completed') {
    try {
      const updated = await adminApi.updateSchoolExam(exam.id, { status: nextStatus })
      if (detailExam?.id === updated.id) setDetailExam(updated)
      onToast({
        type: 'success',
        message: nextStatus === 'ongoing' ? `模考「${exam.title}」已开考` : `模考「${exam.title}」已结束封卷`,
      })
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新模考状态失败' })
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setSaving(true)
    try {
      await adminApi.deleteSchoolExam(deleteTarget.id)
      onToast({ type: 'success', message: `模考「${deleteTarget.title}」已删除` })
      if (detailExam?.id === deleteTarget.id) setDetailExam(null)
      setDeleteTarget(null)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '删除模考失败' })
    } finally {
      setSaving(false)
    }
  }

  const filteredCandidates = useMemo(() => {
    const q = candSearch.trim().toLowerCase()
    return candidates.filter((c) => {
      if (candStatusFilter === 'not_started' && c.status !== 'not_started' && c.status !== 'registered') return false
      if (candStatusFilter === 'in_progress' && c.status !== 'in_progress') return false
      if (candStatusFilter === 'submitted' && c.status !== 'submitted') return false
      if (candStatusFilter === 'graded' && c.status !== 'graded') return false
      if (!q) return true
      return (
        c.student_name.toLowerCase().includes(q) ||
        (c.student_english_name || '').toLowerCase().includes(q) ||
        (c.student_username || '').toLowerCase().includes(q) ||
        (c.class_name || '').toLowerCase().includes(q)
      )
    })
  }, [candidates, candStatusFilter, candSearch])

  const detailAvgBand = useMemo(() => {
    const bands = candidates
      .map((c) => c.overall_band)
      .filter((b): b is number => typeof b === 'number' && !Number.isNaN(b))
    if (bands.length === 0) return '—'
    return (bands.reduce((a, b) => a + b, 0) / bands.length).toFixed(1)
  }, [candidates])

  // ==================== FULL DETAIL PAGE (matching ieltspartner.com) ====================
  if (detailExam) {
    const stInfo = getExamStatusDisplay(detailExam.status)
    return (
      <div data-testid="school-exam-detail-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Header Bar */}
        <div className="ia-card" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ia-btn ia-btn-default ia-btn-sm"
                onClick={() => setDetailExam(null)}
              >
                &lt; {t('返回')}
              </button>
              <h2 className="ia-page-title">{detailExam.title}</h2>
              <StatusBadge label={stInfo.label} tone={stInfo.tone} />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={() => openEdit(detailExam)}>
                {t('编辑模考')}
              </button>
              <button
                type="button"
                className="ia-btn ia-btn-primary ia-btn-sm"
                data-testid="btn-export-exam-csv"
                onClick={handleExportExamCsv}
              >
                {t('导出模考数据')}
              </button>
            </div>
          </div>

          {/* Metadata Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--border-lighter)',
              fontSize: 13,
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('开始时间（北京时间）')}</div>
              <div style={{ fontWeight: 600, marginTop: 2 }}>{formatAdminDate(detailExam.start_time, true)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('类型')}</div>
              <div style={{ fontWeight: 600, marginTop: 2 }}>{t(formatExamTypeLabel(detailExam))}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('模考内容')}</div>
              <div style={{ fontWeight: 600, marginTop: 2 }}>{detailExam.paper_title}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('参考班级 / 时长')}</div>
              <div style={{ fontWeight: 600, marginTop: 2 }}>
                {detailExam.target_class_names.join('、') || t('全部班级')} · {detailExam.duration_minutes} {t('分钟')}
              </div>
            </div>
          </div>
        </div>

        {/* 模考配置 Card + Live 作答管控 Toggles */}
        <div className="ia-card" style={{ padding: '16px 20px' }} data-testid="school-exam-config-card">
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>{t('模考配置')}</div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '10px 20px',
              fontSize: 13,
              paddingBottom: 14,
              borderBottom: '1px solid var(--border-lighter)',
            }}
          >
            <div>
              <span style={{ color: 'var(--text-tertiary)' }}>{t('模考类型')}：</span>
              <strong>{t(formatExamTypeLabel(detailExam))}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-tertiary)' }}>{t('题目来源')}：</span>
              <strong>{t(getSourceLabelZh(detailExam.source_type))}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-tertiary)' }}>{t('内容方式')}：</span>
              <strong>{detailExam.content_mode === 'custom_paper' ? t('自定义组卷') : t('已有套题')}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-tertiary)' }}>{t('切屏检测')}：</span>
              <strong style={{ color: detailExam.anti_cheat_enabled ? 'var(--success)' : 'var(--text-tertiary)' }}>
                {detailExam.anti_cheat_enabled ? t('已开启') : t('未开启')}
              </strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-tertiary)' }}>{t('切屏超限锁定')}：</span>
              <strong>
                {detailExam.lock_on_switch_limit
                  ? `${t('已开启')}（${t(`切屏次数上限${detailExam.switch_limit}次`)}）`
                  : t('未开启')}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{t('作答管控')}：</span>
              <IosSwitch
                checked={detailExam.controls.show_correct_answer}
                disabled={savingControl}
                onChange={(v) => handleToggleDetailControl('show_correct_answer', v)}
                label="正确答案"
              />
              <IosSwitch
                checked={detailExam.controls.show_explanation}
                disabled={savingControl}
                onChange={(v) => handleToggleDetailControl('show_explanation', v)}
                label="答案解析"
              />
              <IosSwitch
                checked={detailExam.controls.show_transcript}
                disabled={savingControl}
                onChange={(v) => handleToggleDetailControl('show_transcript', v)}
                label="听力原文"
              />
            </div>
            {savingControl && <span style={{ fontSize: 12, color: 'var(--primary)' }}>{t('保存中...')}</span>}
          </div>
        </div>

        {/* 成绩汇总 Table */}
        <div className="ia-card" data-testid="school-exam-scores-card">
          <div className="ia-card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="ia-card-title">{t('成绩汇总')}</span>
              <StatusBadge label={`考生 ${candidates.length} 人`} tone="primary" />
              <StatusBadge label={`平均 Band ${detailAvgBand}`} tone="success" />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div className="ia-pill-tabs">
                {(
                  [
                    { key: 'all', label: '全部' },
                    { key: 'not_started', label: '未进入' },
                    { key: 'in_progress', label: '考试中' },
                    { key: 'submitted', label: '已提交' },
                    { key: 'graded', label: '已出分' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className={`ia-pill-tab ${candStatusFilter === p.key ? 'active' : ''}`}
                    onClick={() => setCandStatusFilter(p.key)}
                  >
                    {t(p.label)}
                  </button>
                ))}
              </div>
              <input
                className="ia-input"
                style={{ width: 190, height: 32, fontSize: 12 }}
                placeholder={t('搜索考生姓名 / 班级')}
                value={candSearch}
                onChange={(e) => setCandSearch(e.target.value)}
              />
            </div>
          </div>

          {candLoading ? (
            <LoadingBlock label="加载考生成绩汇总..." />
          ) : filteredCandidates.length === 0 ? (
            <EmptyState title="暂无符合条件的考生记录" description="请确认该场模考已绑定参考班级或调整筛选条件" />
          ) : (
            <div className="ia-table-wrap">
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>{t('姓名')}</th>
                    <th>{t('状态')}</th>
                    <th>{t('切屏次数')}</th>
                    <th>{t('锁定次数')}</th>
                    <th>{t('听力')}</th>
                    <th>{t('阅读')}</th>
                    <th>{t('写作')}</th>
                    <th>{t('总分 Band')}</th>
                    <th>{t('操作')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCandidates.map((cand) => {
                    const stLabel =
                      cand.status === 'graded'
                        ? '已出分'
                        : cand.status === 'submitted'
                          ? '已提交'
                          : cand.status === 'in_progress'
                            ? '考试中'
                            : '未进入'
                    const stTone =
                      cand.status === 'graded'
                        ? 'success'
                        : cand.status === 'submitted'
                          ? 'primary'
                          : cand.status === 'in_progress'
                            ? 'warning'
                            : 'neutral'
                    return (
                      <tr key={cand.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{cand.student_name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            {cand.class_name || '—'}
                            {cand.student_username ? ` · ${cand.student_username}` : ''}
                          </div>
                        </td>
                        <td>
                          <StatusBadge label={stLabel} tone={stTone} />
                        </td>
                        <td style={{ color: cand.screen_switch_count > 0 ? 'var(--warning)' : 'var(--text-secondary)', fontWeight: cand.screen_switch_count > 0 ? 700 : 400 }}>
                          {cand.screen_switch_count}
                        </td>
                        <td style={{ color: cand.lock_count > 0 ? 'var(--danger)' : 'var(--text-secondary)', fontWeight: cand.lock_count > 0 ? 700 : 400 }}>
                          {cand.lock_count}
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {formatSkillScoreCell(cand.listening_score, cand.listening_total, cand.listening_band)}
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {formatSkillScoreCell(cand.reading_score, cand.reading_total, cand.reading_band)}
                        </td>
                        <td style={{ fontWeight: 600 }}>{cand.writing_band ?? '—'}</td>
                        <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          {cand.overall_band !== null && cand.overall_band !== undefined
                            ? cand.overall_band.toFixed(1)
                            : '—'}
                        </td>
                        <td>
                          <button type="button" className="ia-btn-link" onClick={() => setInspectCandidate(cand)}>
                            {t('查看详情')}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Candidate Detail Modal */}
        <AdminModal
          open={inspectCandidate !== null}
          title={inspectCandidate ? `考生模考详情 · ${inspectCandidate.student_name}` : '考生详情'}
          onClose={() => setInspectCandidate(null)}
          maxWidth={540}
          footer={
            <button type="button" className="ia-btn ia-btn-primary" onClick={() => setInspectCandidate(null)}>
              {t('关闭')}
            </button>
          }
        >
          {inspectCandidate && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>{t('考生账号')}：</span>
                  <strong>{inspectCandidate.student_username || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>{t('所属班级')}：</span>
                  <strong>{inspectCandidate.class_name || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>{t('切屏次数')}：</span>
                  <strong style={{ color: inspectCandidate.screen_switch_count > 0 ? 'var(--warning)' : undefined }}>
                    {inspectCandidate.screen_switch_count} 次
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>{t('超限锁定')}：</span>
                  <strong style={{ color: inspectCandidate.lock_count > 0 ? 'var(--danger)' : undefined }}>
                    {inspectCandidate.lock_count} 次
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>{t('交卷时间')}：</span>
                  <strong>{formatAdminDate(inspectCandidate.submitted_at, true)}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)' }}>{t('模考总分')}：</span>
                  <strong style={{ color: 'var(--primary)' }}>
                    {inspectCandidate.overall_band !== null && inspectCandidate.overall_band !== undefined
                      ? `Band ${inspectCandidate.overall_band.toFixed(1)}`
                      : '—'}
                  </strong>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 4 }}>
                {[
                  { label: '听力', val: formatSkillScoreCell(inspectCandidate.listening_score, inspectCandidate.listening_total, inspectCandidate.listening_band) },
                  { label: '阅读', val: formatSkillScoreCell(inspectCandidate.reading_score, inspectCandidate.reading_total, inspectCandidate.reading_band) },
                  { label: '写作', val: inspectCandidate.writing_band !== null && inspectCandidate.writing_band !== undefined ? String(inspectCandidate.writing_band) : '—' },
                  { label: '口语', val: inspectCandidate.speaking_band !== null && inspectCandidate.speaking_band !== undefined ? String(inspectCandidate.speaking_band) : '—' },
                ].map((box) => (
                  <div
                    key={box.label}
                    style={{
                      background: 'var(--bg-layout)',
                      borderRadius: 8,
                      padding: '10px 8px',
                      textAlign: 'center',
                      border: '1px solid var(--border-lighter)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t(box.label)}</div>
                    <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>{box.val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </AdminModal>
      </div>
    )
  }

  // ==================== LIST VIEW (模考管理 matching ieltspartner.com) ====================
  return (
    <div data-testid="school-exam-module">
      <div className="ia-card">
        <div className="ia-card-header">
          <h2 className="ia-page-title">{t('模考管理')}</h2>
          <button type="button" className="ia-btn ia-btn-primary ia-btn-sm" onClick={openCreate}>
            ＋ {t('发布模考')}
          </button>
        </div>

        {/* Status Pills + 布置人 + 搜索模考名称 */}
        <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-lighter)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="ia-filter-row" style={{ justifyContent: 'space-between' }}>
            <div className="ia-pill-tabs" role="tablist">
              {(
                [
                  { key: 'all', label: '全部' },
                  { key: 'not_started', label: '未开始' },
                  { key: 'ongoing', label: '进行中' },
                  { key: 'completed', label: '已完成' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.key}
                  className={`ia-pill-tab ${statusFilter === tab.key ? 'active' : ''}`}
                  onClick={() => {
                    setStatusFilter(tab.key)
                    setPage(1)
                  }}
                >
                  {t(tab.label)}
                </button>
              ))}
            </div>

            <div className="ia-filter-row">
              <div className="ia-filter-item">
                <span>{t('布置人')}</span>
                <select
                  className="ia-select"
                  aria-label="按布置人筛选模考"
                  value={creatorFilter}
                  onChange={(e) => {
                    setCreatorFilter(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">{t('全部')}</option>
                  {teachers.map((tch) => (
                    <option key={tch.id} value={String(tch.id)}>
                      {tch.display_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ia-filter-item">
                <input
                  className="ia-input"
                  style={{ width: 200 }}
                  placeholder={t('搜索模考名称')}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setAppliedKeyword(keyword)
                      setPage(1)
                    }
                  }}
                />
              </div>
              <button
                type="button"
                className="ia-btn ia-btn-primary ia-btn-sm"
                onClick={() => {
                  setAppliedKeyword(keyword)
                  setPage(1)
                }}
              >
                {t('搜索')}
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingBlock label="加载学校模考列表..." />
        ) : exams.length === 0 ? (
          <EmptyState
            title="暂无学校模考场次"
            description="点击「＋ 发布模考」，选择套题与参考班级并设置防作弊与开考时间窗口"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
                ＋ {t('发布第一场模考')}
              </button>
            }
          />
        ) : (
          <>
            <div className="ia-table-wrap">
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>{t('模考名称')}</th>
                    <th>{t('类型')}</th>
                    <th>{t('状态')}</th>
                    <th>{t('开始时间（北京时间）')}</th>
                    <th>{t('学生')}</th>
                    <th>{t('发布人')}</th>
                    <th>{t('创建时间')}</th>
                    <th>{t('操作')}</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.map((exam) => {
                    const st = getExamStatusDisplay(exam.status)
                    return (
                      <tr key={exam.id}>
                        <td>
                          <button
                            type="button"
                            className="ia-btn-link"
                            style={{ padding: 0, fontWeight: 700, textAlign: 'left' }}
                            onClick={() => openDetail(exam)}
                          >
                            {exam.title}
                          </button>
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                            {exam.paper_title}
                          </div>
                        </td>
                        <td>
                          <StatusBadge label={formatExamTypeLabel(exam)} tone="primary" />
                        </td>
                        <td>
                          <StatusBadge label={st.label} tone={st.tone} />
                        </td>
                        <td style={{ fontSize: 12 }}>{formatAdminDate(exam.start_time, true)}</td>
                        <td style={{ fontWeight: 600 }}>
                          {exam.candidate_count} {t('人')}
                        </td>
                        <td>{exam.creator_name || t('系统教师')}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {formatAdminDate(exam.created_at)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            <button type="button" className="ia-btn-link" onClick={() => openDetail(exam)}>
                              {t('查看')}
                            </button>
                            {(exam.status === 'draft' || exam.status === 'scheduled') && (
                              <button
                                type="button"
                                className="ia-btn-link"
                                onClick={() => handleStatusChange(exam, 'ongoing')}
                              >
                                {t('开始')}
                              </button>
                            )}
                            {exam.status === 'ongoing' && (
                              <button
                                type="button"
                                className="ia-btn-link"
                                onClick={() => handleStatusChange(exam, 'completed')}
                              >
                                {t('结束')}
                              </button>
                            )}
                            <button type="button" className="ia-btn-link" onClick={() => openEdit(exam)}>
                              {t('编辑')}
                            </button>
                            <button
                              type="button"
                              className="ia-btn-link danger"
                              onClick={() => setDeleteTarget(exam)}
                            >
                              {t('删除')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <BoxedPagination
              page={page}
              pageSize={pageSize}
              total={total}
              onChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>

      {/* Publish / Edit Exam Modal */}
      <AdminModal
        open={modalOpen}
        title={editing ? '编辑学校模考' : '发布学校模考'}
        onClose={() => setModalOpen(false)}
        maxWidth={680}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setModalOpen(false)}>
              {t('取消')}
            </button>
            <button type="submit" form="school-exam-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? t('保存中...') : editing ? t('保存修改') : t('发布模考')}
            </button>
          </>
        }
      >
        <form id="school-exam-form" onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px 140px', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('模考名称')} *</label>
              <input
                className="ia-input"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('例如：2026 秋季阶段全真雅思模考')}
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('考试类别')}</label>
              <select
                className="ia-select"
                value={examType}
                onChange={(e) => setExamType(e.target.value as 'Academic' | 'General')}
              >
                <option value="Academic">A类 (Academic)</option>
                <option value="General">G类 (General)</option>
              </select>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('模考科目')}</label>
              <select
                className="ia-select"
                value={subject}
                onChange={(e) => setSubject(e.target.value as 'listening' | 'reading' | 'writing' | 'mixed')}
              >
                <option value="listening">{t('单科 · 听力')}</option>
                <option value="reading">{t('单科 · 阅读')}</option>
                <option value="writing">{t('单科 · 写作')}</option>
                <option value="mixed">{t('全科模考 (听+读+写)')}</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 130px', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('题目来源')}</label>
              <select
                className="ia-select"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as 'cambridge' | 'jijing' | 'custom_paper')}
              >
                <option value="cambridge">{t('剑雅真题')}</option>
                <option value="jijing">{t('高频机经')}</option>
                <option value="custom_paper">{t('机构自定义套题')}</option>
              </select>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('内容方式')}</label>
              <select
                className="ia-select"
                value={contentMode}
                onChange={(e) => setContentMode(e.target.value as 'existing_set' | 'custom_paper')}
              >
                <option value="existing_set">{t('已有套题')}</option>
                <option value="custom_paper">{t('自定义组卷')}</option>
              </select>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('时长（分钟）')}</label>
              <input
                className="ia-input"
                type="number"
                min={15}
                max={300}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="ia-form-group">
            <label className="ia-form-label">{t('选择套题 / 试卷')}</label>
            <select className="ia-select" value={paperId} onChange={(e) => setPaperId(e.target.value)}>
              <option value="">{t('标准平台模考套题')}（{getSubjectLabelZh(subject)}）</option>
              {papers.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.title} ({p.total_questions}题)
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('开始时间（北京时间）')}</label>
              <input
                className="ia-input"
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('结束时间（北京时间）')}</label>
              <input
                className="ia-input"
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="ia-form-group">
            <label className="ia-form-label">{t('参考班级')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {classes.map((c) => {
                const selected = targetClassIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                    onClick={() =>
                      setTargetClassIds((prev) =>
                        prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                      )
                    }
                  >
                    {selected ? '✓ ' : ''}
                    {c.name}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Anti-cheat & Controls Box */}
          <div
            style={{
              background: 'var(--bg-layout)',
              border: '1px solid var(--border-light)',
              borderRadius: 10,
              padding: 14,
              marginBottom: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700 }}>{t('防作弊与作答管控')}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 22px' }}>
              <IosSwitch
                checked={antiCheatEnabled}
                onChange={setAntiCheatEnabled}
                label="切屏检测"
                tone="green"
              />
              <IosSwitch
                checked={lockOnSwitchLimit}
                onChange={setLockOnSwitchLimit}
                label="切屏超限锁定"
                tone="green"
              />
              {lockOnSwitchLimit && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                  {t('切屏次数上限')}
                  <input
                    className="ia-input"
                    type="number"
                    min={1}
                    max={200}
                    style={{ width: 68, height: 28, fontSize: 12 }}
                    value={switchLimit}
                    onChange={(e) => setSwitchLimit(e.target.value)}
                  />
                  {t('次')}
                </label>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 24px', borderTop: '1px solid var(--border-lighter)', paddingTop: 10 }}>
              <IosSwitch
                checked={controls.show_correct_answer}
                onChange={(v) => setControls((c) => ({ ...c, show_correct_answer: v }))}
                label="显示正确答案"
              />
              <IosSwitch
                checked={controls.show_explanation}
                onChange={(v) => setControls((c) => ({ ...c, show_explanation: v }))}
                label="显示答案解析"
              />
              <IosSwitch
                checked={controls.show_transcript}
                onChange={(v) => setControls((c) => ({ ...c, show_transcript: v }))}
                label="显示听力原文"
              />
            </div>
          </div>

          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">{t('监考说明 / 备注')}</label>
            <textarea
              className="ia-textarea"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('例如：统一机房闭卷测试，交卷后自动出分')}
            />
          </div>
        </form>
      </AdminModal>

      <ConfirmModal
        open={deleteTarget !== null}
        title="删除模考确认"
        message={`确定删除学校模考「${deleteTarget?.title || ''}」吗？`}
        confirmText="确认删除"
        danger
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
