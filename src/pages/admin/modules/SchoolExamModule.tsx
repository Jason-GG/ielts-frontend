import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminPaper,
  AdminSchoolExam,
  AdminSchoolExamCandidate,
} from '../../../types/admin'
import { computeCompletionPercent, formatAdminDate } from '../adminUtils'
import {
  AdminDrawer,
  AdminModal,
  ConfirmModal,
  EmptyState,
  KpiCard,
  LoadingBlock,
  ProgressBar,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface SchoolExamModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function SchoolExamModule({ institutionId, onToast, onDataMutated }: SchoolExamModuleProps) {
  const [exams, setExams] = useState<AdminSchoolExam[]>([])
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [papers, setPapers] = useState<AdminPaper[]>([])
  const [loading, setLoading] = useState(true)

  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [examTypeFilter, setExamTypeFilter] = useState('all')

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminSchoolExam | null>(null)
  const [title, setTitle] = useState('')
  const [examType, setExamType] = useState<'Academic' | 'General'>('Academic')
  const [paperId, setPaperId] = useState('')
  const [targetClassIds, setTargetClassIds] = useState<number[]>([])
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('165')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<AdminSchoolExam | null>(null)

  // Candidates Drawer
  const [drawerExam, setDrawerExam] = useState<AdminSchoolExam | null>(null)
  const [candidates, setCandidates] = useState<AdminSchoolExamCandidate[]>([])
  const [candLoading, setCandLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [examRes, clsRes, paperRes] = await Promise.all([
        adminApi.listSchoolExams({
          q: keyword.trim() || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          exam_type: examTypeFilter !== 'all' ? examTypeFilter : undefined,
          institution_id: institutionId,
        }),
        adminApi.listClasses({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
        adminApi.listPapers({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
      ])
      setExams(examRes.items)
      setClasses(clsRes.items)
      setPapers(paperRes.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载学校模考失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, keyword, statusFilter, examTypeFilter, onToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  function openCreate() {
    setEditing(null)
    setTitle('')
    setExamType('Academic')
    setPaperId(papers[0] ? String(papers[0].id) : '')
    setTargetClassIds(classes[0] ? [classes[0].id] : [])
    const now = new Date()
    const inThreeDays = new Date(Date.now() + 3 * 86400 * 1000)
    setStartTime(now.toISOString().slice(0, 16))
    setEndTime(inThreeDays.toISOString().slice(0, 16))
    setDurationMinutes('165')
    setNotes('')
    setModalOpen(true)
  }

  function openEdit(exam: AdminSchoolExam) {
    setEditing(exam)
    setTitle(exam.title)
    setExamType(exam.exam_type === 'General' ? 'General' : 'Academic')
    setPaperId(exam.paper_id ? String(exam.paper_id) : '')
    setTargetClassIds(exam.target_class_ids)
    setStartTime(exam.start_time ? exam.start_time.slice(0, 16) : '')
    setEndTime(exam.end_time ? exam.end_time.slice(0, 16) : '')
    setDurationMinutes(String(exam.duration_minutes || 165))
    setNotes(exam.notes || '')
    setModalOpen(true)
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      const payload = {
        title: title.trim(),
        exam_type: examType,
        paper_id: paperId ? Number(paperId) : null,
        target_class_ids: targetClassIds,
        start_time: startTime ? new Date(startTime).toISOString() : null,
        end_time: endTime ? new Date(endTime).toISOString() : null,
        duration_minutes: Number(durationMinutes) || 165,
        notes: notes.trim(),
      }
      if (editing) {
        await adminApi.updateSchoolExam(editing.id, payload)
        onToast({ type: 'success', message: '模考场次已更新' })
      } else {
        await adminApi.createSchoolExam({ ...payload, institution_id: institutionId })
        onToast({ type: 'success', message: '学校模考已创建（草稿状态）' })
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

  async function handleStatusChange(exam: AdminSchoolExam, nextStatus: 'published' | 'closed') {
    try {
      await adminApi.updateSchoolExam(exam.id, { status: nextStatus })
      onToast({
        type: 'success',
        message: nextStatus === 'published' ? `模考「${exam.title}」已发布开考` : `模考「${exam.title}」已结束封卷`,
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
      setDeleteTarget(null)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '删除模考失败' })
    } finally {
      setSaving(false)
    }
  }

  async function openCandidates(exam: AdminSchoolExam) {
    setDrawerExam(exam)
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

  const publishedCount = exams.filter((e) => e.status === 'published').length
  const totalCandidates = exams.reduce((s, e) => s + e.candidate_count, 0)

  const drawerBands = candidates
    .map((c) => c.overall_band)
    .filter((b): b is number => typeof b === 'number' && !Number.isNaN(b))
  const drawerAvgBand =
    drawerBands.length > 0 ? (drawerBands.reduce((a, b) => a + b, 0) / drawerBands.length).toFixed(1) : '—'

  return (
    <div data-testid="school-exam-module">
      <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard label="学校模考场次" value={exams.length} sub={`进行中 / 已发布 ${publishedCount} 场`} accentColor="#2D5CEC" />
        <KpiCard label="覆盖参考人次" value={totalCandidates} sub="按目标班级自动同步考生名单" accentColor="#1A9D6D" />
        <KpiCard label="可用自定义套题" value={papers.length} sub="支持 A 类 / G 类全真机考" accentColor="#D4940A" />
      </div>

      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-filters">
            <input
              className="ia-input"
              placeholder="搜索模考名称 / 套题"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 220 }}
            />
            <select
              className="ia-select"
              value={examTypeFilter}
              onChange={(e) => setExamTypeFilter(e.target.value)}
              aria-label="按类型筛选模考"
            >
              <option value="all">全部类别 (A/G)</option>
              <option value="Academic">Academic (A类)</option>
              <option value="General">General (G类)</option>
            </select>
            <select
              className="ia-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="按状态筛选模考"
            >
              <option value="all">全部状态</option>
              <option value="draft">草稿</option>
              <option value="published">已发布</option>
              <option value="closed">已结束</option>
            </select>
          </div>
          <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
            + 创建学校模考
          </button>
        </div>

        {loading ? (
          <LoadingBlock label="加载学校模考列表..." />
        ) : exams.length === 0 ? (
          <EmptyState
            title="暂无学校模考场次"
            description="点击「创建学校模考」，选择套题与参考班级并设置开考时间窗口"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
                + 创建第一场模考
              </button>
            }
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>模考名称 / 试卷</th>
                  <th>类别</th>
                  <th>参考班级</th>
                  <th>开考窗口 / 时长</th>
                  <th>完考进度</th>
                  <th>均分</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((exam) => {
                  const pct = computeCompletionPercent(exam.completed_count, exam.candidate_count)
                  return (
                    <tr key={exam.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{exam.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                          试卷：{exam.paper_title}
                        </div>
                      </td>
                      <td>
                        <StatusBadge
                          label={exam.exam_type === 'General' ? 'G 类' : 'A 类'}
                          tone={exam.exam_type === 'General' ? 'warning' : 'primary'}
                        />
                      </td>
                      <td>{exam.target_class_names.join('、') || '全校开放'}</td>
                      <td style={{ fontSize: 12 }}>
                        <div>{formatAdminDate(exam.start_time, true)} ~</div>
                        <div>{formatAdminDate(exam.end_time, true)}</div>
                        <div style={{ color: 'var(--text-tertiary)' }}>限时 {exam.duration_minutes} 分钟</div>
                      </td>
                      <td style={{ minWidth: 140 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                          <span>
                            {exam.completed_count}/{exam.candidate_count}
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <ProgressBar percent={pct} tone={pct >= 80 ? 'success' : 'primary'} />
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {exam.avg_band !== null && exam.avg_band !== undefined ? `Band ${exam.avg_band}` : '—'}
                      </td>
                      <td>
                        <StatusBadge
                          label={
                            exam.status === 'published'
                              ? '已发布'
                              : exam.status === 'closed'
                                ? '已结束'
                                : '草稿'
                          }
                          tone={
                            exam.status === 'published'
                              ? 'success'
                              : exam.status === 'closed'
                                ? 'neutral'
                                : 'warning'
                          }
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          <button type="button" className="ia-btn-link" onClick={() => openCandidates(exam)}>
                            考生与成绩
                          </button>
                          {exam.status === 'draft' && (
                            <button
                              type="button"
                              className="ia-btn-link"
                              onClick={() => handleStatusChange(exam, 'published')}
                            >
                              发布
                            </button>
                          )}
                          {exam.status === 'published' && (
                            <button
                              type="button"
                              className="ia-btn-link"
                              onClick={() => handleStatusChange(exam, 'closed')}
                            >
                              结束
                            </button>
                          )}
                          <button type="button" className="ia-btn-link" onClick={() => openEdit(exam)}>
                            编辑
                          </button>
                          <button
                            type="button"
                            className="ia-btn-link danger"
                            onClick={() => setDeleteTarget(exam)}
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Exam Modal */}
      <AdminModal
        open={modalOpen}
        title={editing ? '编辑学校模考' : '创建学校模考'}
        onClose={() => setModalOpen(false)}
        maxWidth={620}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button type="submit" form="school-exam-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? '保存中...' : '保存模考'}
            </button>
          </>
        }
      >
        <form id="school-exam-form" onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">模考名称 *</label>
              <input
                className="ia-input"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：2026 秋季阶段全真雅思模考"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">模考类型</label>
              <select
                className="ia-select"
                value={examType}
                onChange={(e) => setExamType(e.target.value as 'Academic' | 'General')}
              >
                <option value="Academic">Academic (A类)</option>
                <option value="General">General (G类)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">选择自定义套题 / 试卷</label>
              <select className="ia-select" value={paperId} onChange={(e) => setPaperId(e.target.value)}>
                <option value="">标准平台模考套题</option>
                {papers.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.title} ({p.total_questions}题)
                  </option>
                ))}
              </select>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">考试时长（分钟）</label>
              <input
                className="ia-input"
                type="number"
                min={20}
                max={300}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">开考时间</label>
              <input
                className="ia-input"
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">结束时间</label>
              <input
                className="ia-input"
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="ia-form-group">
            <label className="ia-form-label">参考班级</label>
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

          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">监考说明 / 备注</label>
            <textarea
              className="ia-textarea"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：统一机房闭卷测试，交卷后自动出分"
            />
          </div>
        </form>
      </AdminModal>

      {/* Candidate Roster & Band Score Drawer */}
      <AdminDrawer
        open={drawerExam !== null}
        title={drawerExam ? `考生名册与成绩 · ${drawerExam.title}` : '考生名册'}
        subtitle={
          drawerExam
            ? `参考人数 ${candidates.length} · 平均总分 Band ${drawerAvgBand} · ${drawerExam.exam_type}`
            : undefined
        }
        onClose={() => setDrawerExam(null)}
        maxWidth={760}
      >
        {candLoading ? (
          <LoadingBlock label="加载考生名册与各科 Band 分数..." />
        ) : candidates.length === 0 ? (
          <EmptyState title="暂无考生记录" description="请确认该场模考已绑定包含学员的班级" />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>考生姓名</th>
                  <th>班级</th>
                  <th>考试状态</th>
                  <th>听力</th>
                  <th>阅读</th>
                  <th>写作</th>
                  <th>总分 Band</th>
                  <th>交卷时间</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((cand) => (
                  <tr key={cand.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{cand.student_name}</div>
                      {cand.student_username && (
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{cand.student_username}</div>
                      )}
                    </td>
                    <td>{cand.class_name || '—'}</td>
                    <td>
                      <StatusBadge
                        label={
                          cand.status === 'graded'
                            ? '已出分'
                            : cand.status === 'submitted'
                              ? '已交卷'
                              : cand.status === 'in_progress'
                                ? '考试中'
                                : '未开考'
                        }
                        tone={
                          cand.status === 'graded'
                            ? 'success'
                            : cand.status === 'submitted'
                              ? 'primary'
                              : cand.status === 'in_progress'
                                ? 'warning'
                                : 'neutral'
                        }
                      />
                    </td>
                    <td>{cand.listening_band ?? '—'}</td>
                    <td>{cand.reading_band ?? '—'}</td>
                    <td>{cand.writing_band ?? '—'}</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {cand.overall_band !== null && cand.overall_band !== undefined
                        ? `Band ${cand.overall_band.toFixed(1)}`
                        : '—'}
                    </td>
                    <td>{formatAdminDate(cand.submitted_at, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminDrawer>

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
