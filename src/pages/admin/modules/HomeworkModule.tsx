import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminHomework,
  AdminHomeworkSubmission,
  AdminStudent,
  HomeworkResourceOption,
} from '../../../types/admin'
import { computeCompletionPercent, formatAdminDate, getSubjectLabelZh } from '../adminUtils'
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

interface HomeworkModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function HomeworkModule({ institutionId, onToast, onDataMutated }: HomeworkModuleProps) {
  const [list, setList] = useState<AdminHomework[]>([])
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [resources, setResources] = useState<HomeworkResourceOption[]>([])
  const [loading, setLoading] = useState(true)

  const [keyword, setKeyword] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')

  // Create / Edit Homework Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminHomework | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [resTypeFilter, setResTypeFilter] = useState<'all' | 'test' | 'corpus_book' | 'listening_training' | 'custom_paper'>('all')
  const [resSearch, setResSearch] = useState('')
  const [selectedResource, setSelectedResource] = useState<HomeworkResourceOption | null>(null)
  const [targetMode, setTargetMode] = useState<'class' | 'students'>('class')
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([])
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([])
  const [saving, setSaving] = useState(false)

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<AdminHomework | null>(null)

  // Submissions Drawer
  const [drawerHw, setDrawerHw] = useState<AdminHomework | null>(null)
  const [submissions, setSubmissions] = useState<AdminHomeworkSubmission[]>([])
  const [subsLoading, setSubsLoading] = useState(false)
  const [editingSubId, setEditingSubId] = useState<number | null>(null)
  const [subComment, setSubComment] = useState('')
  const [subBand, setSubBand] = useState('')
  const [subStatus, setSubStatus] = useState('graded')

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [hwRes, clsRes, stuRes] = await Promise.all([
        adminApi.listHomework({
          q: keyword.trim() || undefined,
          class_id: classFilter ? Number(classFilter) : undefined,
          subject: subjectFilter || undefined,
          institution_id: institutionId,
        }),
        adminApi.listClasses({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
        adminApi.listStudents({ institution_id: institutionId }).catch(() => ({
          items: [],
          total: 0,
          counts: { all: 0, authorized: 0, unauthorized: 0, expired: 0 },
        })),
      ])
      setList(hwRes.items)
      setClasses(clsRes.items)
      setStudents(stuRes.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载作业列表失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, keyword, classFilter, subjectFilter, onToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const loadResources = useCallback(async () => {
    if (resources.length > 0) return
    try {
      const items = await adminApi.getHomeworkResources()
      setResources(items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载题库与语料库资源失败' })
    }
  }, [resources.length, onToast])

  function openCreate() {
    setEditing(null)
    setTitle('')
    setDescription('')
    const nextWeek = new Date(Date.now() + 7 * 86400 * 1000)
    setDueAt(nextWeek.toISOString().slice(0, 16))
    setSelectedResource(null)
    setResSearch('')
    setResTypeFilter('all')
    setTargetMode('class')
    setSelectedClassIds(classes[0] ? [classes[0].id] : [])
    setSelectedStudentIds([])
    setModalOpen(true)
    loadResources()
  }

  function openEdit(hw: AdminHomework) {
    setEditing(hw)
    setTitle(hw.title)
    setDescription(hw.description || '')
    setDueAt(hw.due_at ? hw.due_at.slice(0, 16) : '')
    setSelectedResource({
      resource_type: hw.resource_type,
      resource_id: hw.resource_id,
      title: hw.resource_title,
      subject: hw.subject,
    })
    setTargetMode(hw.target_class_ids.length > 0 ? 'class' : 'students')
    setSelectedClassIds(hw.target_class_ids)
    setSelectedStudentIds(hw.target_student_ids)
    setModalOpen(true)
    loadResources()
  }

  const filteredResources = useMemo(() => {
    const q = resSearch.trim().toLowerCase()
    return resources.filter((r) => {
      if (resTypeFilter !== 'all' && r.resource_type !== resTypeFilter) return false
      if (!q) return true
      return (
        r.title.toLowerCase().includes(q) ||
        (r.category || '').toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q)
      )
    })
  }, [resources, resTypeFilter, resSearch])

  async function handleSaveHomework(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    if (!editing && !selectedResource) {
      onToast({ type: 'error', message: '请先选择一份真题或语料库学习资源' })
      return
    }
    setSaving(true)
    try {
      const targetClasses = targetMode === 'class' ? selectedClassIds : []
      const targetStudents = targetMode === 'students' ? selectedStudentIds : []
      if (editing) {
        await adminApi.updateHomework(editing.id, {
          title: title.trim(),
          description: description.trim(),
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          target_class_ids: targetClasses,
          target_student_ids: targetStudents,
        })
        onToast({ type: 'success', message: '作业内容已更新' })
      } else if (selectedResource) {
        await adminApi.createHomework({
          title: title.trim(),
          description: description.trim(),
          subject: selectedResource.subject || 'mixed',
          resource_type: selectedResource.resource_type,
          resource_id: selectedResource.resource_id,
          resource_title: selectedResource.title,
          target_class_ids: targetClasses,
          target_student_ids: targetStudents,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          institution_id: institutionId,
        })
        onToast({ type: 'success', message: '新作业已布置并推送至学生端' })
      }
      setModalOpen(false)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存作业失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteHomework() {
    if (!deleteTarget) return
    setSaving(true)
    try {
      await adminApi.deleteHomework(deleteTarget.id)
      onToast({ type: 'success', message: `作业「${deleteTarget.title}」已删除` })
      setDeleteTarget(null)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '删除作业失败' })
    } finally {
      setSaving(false)
    }
  }

  async function openSubmissions(hw: AdminHomework) {
    setDrawerHw(hw)
    setSubsLoading(true)
    setEditingSubId(null)
    try {
      const rows = await adminApi.getHomeworkSubmissions(hw.id)
      setSubmissions(rows)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载提交进度失败' })
    } finally {
      setSubsLoading(false)
    }
  }

  async function handleSaveSubmissionReview(sub: AdminHomeworkSubmission) {
    if (!drawerHw) return
    setSaving(true)
    try {
      const updated = await adminApi.updateHomeworkSubmission(drawerHw.id, sub.id, {
        status: subStatus,
        band_score: subBand.trim() ? Number(subBand) : null,
        teacher_comment: subComment.trim(),
      })
      setSubmissions((prev) => prev.map((row) => (row.id === sub.id ? updated : row)))
      setEditingSubId(null)
      onToast({ type: 'success', message: `已更新「${sub.student_name}」的作业批阅` })
      await loadData()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存作业批阅失败' })
    } finally {
      setSaving(false)
    }
  }

  const totalAssigned = list.reduce((sum, hw) => sum + hw.total_assigned, 0)
  const totalCompleted = list.reduce((sum, hw) => sum + hw.completed_count, 0)
  const overallRate = computeCompletionPercent(totalCompleted, totalAssigned)

  return (
    <div data-testid="homework-module">
      <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard label="已布置作业" value={list.length} sub="覆盖剑雅真题 / 语料库 / 套题" accentColor="#2D5CEC" />
        <KpiCard
          label="总完成率"
          value={`${overallRate}%`}
          sub={`已完成 ${totalCompleted} / ${totalAssigned} 人次`}
          accentColor="#1A9D6D"
        />
        <KpiCard
          label="进行中任务"
          value={list.filter((h) => h.status === 'active').length}
          sub="学生可在顶部「我的作业」直达练习"
          accentColor="#D4940A"
        />
      </div>

      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-filters">
            <input
              className="ia-input"
              placeholder="搜索作业名称 / 资源标题"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 220 }}
            />
            <select
              className="ia-select"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="按班级筛选作业"
            >
              <option value="">全部班级</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              className="ia-select"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="按科目筛选作业"
            >
              <option value="">全部科目</option>
              <option value="listening">听力</option>
              <option value="reading">阅读</option>
              <option value="writing">写作</option>
              <option value="corpus">语料库</option>
            </select>
          </div>
          <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
            + 布置作业
          </button>
        </div>

        {loading ? (
          <LoadingBlock label="加载作业列表..." />
        ) : list.length === 0 ? (
          <EmptyState
            title="暂无作业记录"
            description="点击「布置作业」，选择剑雅真题或语料库词书并下发给班级或指定学生"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
                + 布置第一份作业
              </button>
            }
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>作业标题 / 练习资源</th>
                  <th>科目</th>
                  <th>下发范围</th>
                  <th>完成进度</th>
                  <th>截止时间</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {list.map((hw) => {
                  const pct = computeCompletionPercent(hw.completed_count, hw.total_assigned)
                  const isOverdue = hw.due_at ? new Date(hw.due_at).getTime() < Date.now() : false
                  return (
                    <tr key={hw.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{hw.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                          资源：{hw.resource_title}
                        </div>
                      </td>
                      <td>
                        <StatusBadge label={getSubjectLabelZh(hw.subject)} tone="primary" />
                      </td>
                      <td>
                        {hw.target_class_names.length > 0 ? (
                          <span>{hw.target_class_names.join('、')}</span>
                        ) : (
                          <span>指定 {hw.total_assigned} 名学生</span>
                        )}
                      </td>
                      <td style={{ minWidth: 160 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                          <span>
                            {hw.completed_count} / {hw.total_assigned} 人
                          </span>
                          <span style={{ fontWeight: 700, color: pct >= 80 ? 'var(--success)' : 'var(--primary)' }}>
                            {pct}%
                          </span>
                        </div>
                        <ProgressBar percent={pct} tone={pct >= 80 ? 'success' : 'primary'} />
                      </td>
                      <td>
                        <span style={{ color: isOverdue ? 'var(--danger)' : 'var(--text-primary)' }}>
                          {formatAdminDate(hw.due_at, true)}
                        </span>
                      </td>
                      <td>
                        <StatusBadge
                          label={hw.status === 'closed' ? '已结束' : isOverdue ? '已截止' : '进行中'}
                          tone={hw.status === 'closed' ? 'neutral' : isOverdue ? 'warning' : 'success'}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="ia-btn-link" onClick={() => openSubmissions(hw)}>
                            提交追踪
                          </button>
                          <button type="button" className="ia-btn-link" onClick={() => openEdit(hw)}>
                            编辑
                          </button>
                          <button
                            type="button"
                            className="ia-btn-link danger"
                            onClick={() => setDeleteTarget(hw)}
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

      {/* Create / Edit Homework Modal */}
      <AdminModal
        open={modalOpen}
        title={editing ? '编辑作业' : '布置新作业'}
        onClose={() => setModalOpen(false)}
        maxWidth={720}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button type="submit" form="homework-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? '发布中...' : editing ? '保存修改' : '发布作业'}
            </button>
          </>
        }
      >
        <form id="homework-form" onSubmit={handleSaveHomework}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">作业标题 *</label>
              <input
                className="ia-input"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：本周听力语料库高频词 + 剑19 Test 1"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">截止时间</label>
              <input
                className="ia-input"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </div>
          </div>

          <div className="ia-form-group">
            <label className="ia-form-label">作业要求说明</label>
            <textarea
              className="ia-textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="例如：要求听写正确率达到 90% 以上，完成后提交答题卡"
            />
          </div>

          {!editing && (
            <div className="ia-form-group">
              <label className="ia-form-label">选择平台学习资源（剑雅真题 / 语料库词书 / 审题训练 / 自定义套题） *</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                {(
                  [
                    { key: 'all', label: '全部资源' },
                    { key: 'test', label: '剑雅 / 真题' },
                    { key: 'corpus_book', label: '雅思语料库' },
                    { key: 'listening_training', label: '审题训练' },
                    { key: 'custom_paper', label: '自定义套题' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`ia-btn ia-btn-sm ${resTypeFilter === t.key ? 'ia-btn-primary' : 'ia-btn-default'}`}
                    onClick={() => setResTypeFilter(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
                <input
                  className="ia-input"
                  placeholder="搜索资源标题..."
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                  style={{ height: 30, flex: 1, minWidth: 160 }}
                />
              </div>

              <div
                style={{
                  maxHeight: 190,
                  overflowY: 'auto',
                  border: '1px solid var(--border-light)',
                  borderRadius: 8,
                }}
              >
                {filteredResources.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
                    未找到匹配的题库或语料库资源
                  </div>
                ) : (
                  filteredResources.slice(0, 60).map((res) => {
                    const isPicked =
                      selectedResource?.resource_type === res.resource_type &&
                      selectedResource?.resource_id === res.resource_id
                    return (
                      <div
                        key={`${res.resource_type}-${res.resource_id}`}
                        onClick={() => {
                          setSelectedResource(res)
                          if (!title.trim()) setTitle(res.title)
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '9px 12px',
                          borderBottom: '1px solid var(--border-lighter)',
                          cursor: 'pointer',
                          background: isPicked ? 'var(--primary-bg)' : '#fff',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{res.title}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            {res.category || res.resource_type} · {getSubjectLabelZh(res.subject)}
                          </div>
                        </div>
                        {isPicked && <StatusBadge label="已选择" tone="primary" />}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">下发对象</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <button
                type="button"
                className={`ia-btn ia-btn-sm ${targetMode === 'class' ? 'ia-btn-primary' : 'ia-btn-default'}`}
                onClick={() => setTargetMode('class')}
              >
                按班级下发
              </button>
              <button
                type="button"
                className={`ia-btn ia-btn-sm ${targetMode === 'students' ? 'ia-btn-primary' : 'ia-btn-default'}`}
                onClick={() => setTargetMode('students')}
              >
                按指定学生下发
              </button>
            </div>

            {targetMode === 'class' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {classes.map((c) => {
                  const selected = selectedClassIds.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                      onClick={() =>
                        setSelectedClassIds((prev) =>
                          prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                        )
                      }
                    >
                      {selected ? '✓ ' : ''}
                      {c.name} ({c.student_count}人)
                    </button>
                  )
                })}
              </div>
            ) : (
              <div
                style={{
                  maxHeight: 140,
                  overflowY: 'auto',
                  border: '1px solid var(--border-light)',
                  borderRadius: 8,
                  padding: 8,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                {students.map((s) => {
                  const selected = selectedStudentIds.includes(s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                      onClick={() =>
                        setSelectedStudentIds((prev) =>
                          prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id],
                        )
                      }
                    >
                      {selected ? '✓ ' : ''}
                      {s.display_name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </form>
      </AdminModal>

      {/* Submissions Tracker Drawer */}
      <AdminDrawer
        open={drawerHw !== null}
        title={drawerHw ? `作业提交追踪 · ${drawerHw.title}` : '提交追踪'}
        subtitle={drawerHw ? `资源：${drawerHw.resource_title} · 完成 ${drawerHw.completed_count}/${drawerHw.total_assigned}` : undefined}
        onClose={() => setDrawerHw(null)}
        maxWidth={740}
      >
        {subsLoading ? (
          <LoadingBlock label="加载学生提交列表..." />
        ) : submissions.length === 0 ? (
          <EmptyState title="暂无分配记录" description="该作业下暂无关联的学生提交项" />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {submissions.map((sub) => {
              const isEditingRow = editingSubId === sub.id
              return (
                <div
                  key={sub.id}
                  style={{
                    border: '1px solid var(--border-light)',
                    borderRadius: 10,
                    padding: 14,
                    background: '#fff',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{sub.student_name}</span>
                      {sub.class_name && (
                        <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>
                          {sub.class_name}
                        </span>
                      )}
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                        {sub.submitted_at ? `提交于 ${formatAdminDate(sub.submitted_at, true)}` : '尚未提交'}
                        {sub.band_score !== null && sub.band_score !== undefined && ` · Band ${sub.band_score}`}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <StatusBadge
                        label={
                          sub.status === 'graded'
                            ? '已批改'
                            : sub.status === 'submitted'
                              ? '已提交'
                              : sub.status === 'in_progress'
                                ? '进行中'
                                : '未开始'
                        }
                        tone={
                          sub.status === 'graded'
                            ? 'success'
                            : sub.status === 'submitted'
                              ? 'primary'
                              : sub.status === 'in_progress'
                                ? 'warning'
                                : 'neutral'
                        }
                      />
                      <button
                        type="button"
                        className="ia-btn ia-btn-soft ia-btn-sm"
                        onClick={() => {
                          if (isEditingRow) {
                            setEditingSubId(null)
                          } else {
                            setEditingSubId(sub.id)
                            setSubComment(sub.teacher_comment || '')
                            setSubBand(sub.band_score !== null && sub.band_score !== undefined ? String(sub.band_score) : '')
                            setSubStatus(sub.status === 'pending' ? 'submitted' : 'graded')
                          }
                        }}
                      >
                        {isEditingRow ? '收起' : '点评 / 评分'}
                      </button>
                    </div>
                  </div>

                  {sub.teacher_comment && !isEditingRow && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '8px 10px',
                        borderRadius: 6,
                        background: 'var(--primary-subtle)',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      教师评语：{sub.teacher_comment}
                    </div>
                  )}

                  {isEditingRow && (
                    <div
                      style={{
                        marginTop: 12,
                        paddingTop: 12,
                        borderTop: '1px dashed var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div>
                          <label className="ia-form-label">状态更新</label>
                          <select
                            className="ia-select"
                            style={{ width: '100%' }}
                            value={subStatus}
                            onChange={(e) => setSubStatus(e.target.value)}
                          >
                            <option value="graded">已批改</option>
                            <option value="submitted">已提交</option>
                            <option value="in_progress">进行中</option>
                            <option value="pending">未开始</option>
                          </select>
                        </div>
                        <div>
                          <label className="ia-form-label">评定 Band（选填）</label>
                          <input
                            className="ia-input"
                            style={{ width: '100%' }}
                            type="number"
                            step="0.5"
                            min="4"
                            max="9"
                            value={subBand}
                            onChange={(e) => setSubBand(e.target.value)}
                            placeholder="如 7.0"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="ia-form-label">教师评语</label>
                        <textarea
                          className="ia-textarea"
                          style={{ width: '100%' }}
                          rows={2}
                          value={subComment}
                          onChange={(e) => setSubComment(e.target.value)}
                          placeholder="输入表扬或下一步改进建议..."
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          className="ia-btn ia-btn-default ia-btn-sm"
                          onClick={() => setEditingSubId(null)}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          className="ia-btn ia-btn-primary ia-btn-sm"
                          disabled={saving}
                          onClick={() => handleSaveSubmissionReview(sub)}
                        >
                          {saving ? '保存中...' : '保存批阅'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </AdminDrawer>

      <ConfirmModal
        open={deleteTarget !== null}
        title="删除作业确认"
        message={`确定删除作业「${deleteTarget?.title || ''}」吗？删除后学生端将不再展示该作业任务。`}
        confirmText="确认删除"
        danger
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteHomework}
      />
    </div>
  )
}
