import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminClassDetail,
  AdminClassMember,
  AdminStudent,
  AdminTeacher,
} from '../../../types/admin'
import { formatAdminDate } from '../adminUtils'
import {
  AdminModal,
  ConfirmModal,
  EmptyState,
  KpiCard,
  LoadingBlock,
  PaginationBar,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface ClazzModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onBreadcrumbDetailChange?: (detailLabel: string | null) => void
  onDataMutated?: () => void
}

const MEMBER_PAGE_SIZE = 10

export function ClazzModule({
  institutionId,
  onToast,
  onBreadcrumbDetailChange,
  onDataMutated,
}: ClazzModuleProps) {
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [teachers, setTeachers] = useState<AdminTeacher[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [teacherFilter, setTeacherFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  // Detail state
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null)
  const [detail, setDetail] = useState<AdminClassDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [memberKeyword, setMemberKeyword] = useState('')
  const [memberPage, setMemberPage] = useState(1)

  // Modals
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<AdminClass | null>(null)
  const [formName, setFormName] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [formTeacherIds, setFormTeacherIds] = useState<number[]>([])
  const [saving, setSaving] = useState(false)

  const [dissolveTarget, setDissolveTarget] = useState<AdminClass | null>(null)
  const [removeTarget, setRemoveTarget] = useState<AdminClassMember | null>(null)

  const [addStudentModalOpen, setAddStudentModalOpen] = useState(false)
  const [candidateStudents, setCandidateStudents] = useState<AdminStudent[]>([])
  const [studentPickerQuery, setStudentPickerQuery] = useState('')
  const [pickedStudentIds, setPickedStudentIds] = useState<number[]>([])

  const loadList = useCallback(async () => {
    setLoading(true)
    try {
      const [clsRes, tRes] = await Promise.all([
        adminApi.listClasses({
          q: keyword.trim() || undefined,
          teacher_id: teacherFilter ? Number(teacherFilter) : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          institution_id: institutionId,
        }),
        adminApi.listTeachers({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
      ])
      setClasses(clsRes.items)
      setTeachers(tRes.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载班级列表失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, keyword, teacherFilter, statusFilter, onToast])

  useEffect(() => {
    loadList()
  }, [loadList])

  const loadDetail = useCallback(
    async (classId: number) => {
      setDetailLoading(true)
      try {
        const res = await adminApi.getClassDetail(classId)
        setDetail(res)
        onBreadcrumbDetailChange?.(res.clazz.name)
      } catch (err) {
        onToast({ type: 'error', message: err instanceof Error ? err.message : '加载班级详情失败' })
      } finally {
        setDetailLoading(false)
      }
    },
    [onBreadcrumbDetailChange, onToast],
  )

  useEffect(() => {
    if (selectedClassId !== null) {
      loadDetail(selectedClassId)
    } else {
      setDetail(null)
      onBreadcrumbDetailChange?.(null)
    }
    return () => {
      onBreadcrumbDetailChange?.(null)
    }
  }, [selectedClassId, loadDetail, onBreadcrumbDetailChange])

  function openCreateModal() {
    setEditingClass(null)
    setFormName('')
    setFormDesc('')
    setFormTeacherIds([])
    setEditModalOpen(true)
  }

  function openEditModal(clazz: AdminClass) {
    setEditingClass(clazz)
    setFormName(clazz.name)
    setFormDesc(clazz.description || '')
    setFormTeacherIds(clazz.teacher_ids)
    setEditModalOpen(true)
  }

  function toggleTeacherSelection(id: number) {
    setFormTeacherIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function handleSaveClass(e: FormEvent) {
    e.preventDefault()
    if (!formName.trim()) return
    setSaving(true)
    try {
      if (editingClass) {
        await adminApi.updateClass(editingClass.id, {
          name: formName.trim(),
          description: formDesc.trim(),
          teacher_ids: formTeacherIds,
        })
        onToast({ type: 'success', message: '班级信息已更新' })
      } else {
        await adminApi.createClass({
          name: formName.trim(),
          description: formDesc.trim(),
          teacher_ids: formTeacherIds,
          institution_id: institutionId,
        })
        onToast({ type: 'success', message: '新班级已创建' })
      }
      setEditModalOpen(false)
      await loadList()
      if (selectedClassId) await loadDetail(selectedClassId)
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存班级失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleDissolveClass() {
    if (!dissolveTarget) return
    setSaving(true)
    try {
      await adminApi.deleteClass(dissolveTarget.id)
      onToast({ type: 'success', message: `班级「${dissolveTarget.name}」已解散` })
      const wasSelected = selectedClassId === dissolveTarget.id
      setDissolveTarget(null)
      if (wasSelected) setSelectedClassId(null)
      await loadList()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '解散班级失败' })
    } finally {
      setSaving(false)
    }
  }

  async function openAddStudentsModal() {
    setPickedStudentIds([])
    setStudentPickerQuery('')
    setAddStudentModalOpen(true)
    try {
      const res = await adminApi.listStudents({ institution_id: institutionId })
      setCandidateStudents(res.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载学生列表失败' })
    }
  }

  async function handleAddStudentsConfirm() {
    if (!selectedClassId || pickedStudentIds.length === 0) return
    setSaving(true)
    try {
      const res = await adminApi.addClassStudents(selectedClassId, pickedStudentIds)
      onToast({ type: 'success', message: `成功添加 ${res.added} 名学生到班级` })
      setAddStudentModalOpen(false)
      await loadDetail(selectedClassId)
      await loadList()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '添加学生失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveStudent() {
    if (!selectedClassId || !removeTarget) return
    setSaving(true)
    try {
      await adminApi.removeClassStudent(selectedClassId, removeTarget.id)
      onToast({ type: 'success', message: `已将 ${removeTarget.display_name} 移出班级` })
      setRemoveTarget(null)
      await loadDetail(selectedClassId)
      await loadList()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '移出学生失败' })
    } finally {
      setSaving(false)
    }
  }

  const filteredMembers = useMemo(() => {
    const list = detail?.students || []
    const q = memberKeyword.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (s) =>
        s.display_name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.phone || '').includes(q),
    )
  }, [detail, memberKeyword])

  const paginatedMembers = useMemo(() => {
    const start = (memberPage - 1) * MEMBER_PAGE_SIZE
    return filteredMembers.slice(start, start + MEMBER_PAGE_SIZE)
  }, [filteredMembers, memberPage])

  const existingMemberIds = useMemo(() => new Set((detail?.students || []).map((s) => s.id)), [detail])
  const availableStudents = useMemo(() => {
    const q = studentPickerQuery.trim().toLowerCase()
    return candidateStudents.filter((s) => {
      if (existingMemberIds.has(s.id)) return false
      if (!q) return true
      return (
        s.display_name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.phone || '').includes(q)
      )
    })
  }, [candidateStudents, existingMemberIds, studentPickerQuery])

  const activeCount = classes.filter((c) => c.status === 'active').length
  const totalStudentsInClasses = classes.reduce((sum, c) => sum + c.student_count, 0)

  // ========== Detail View ==========
  if (selectedClassId !== null) {
    return (
      <div data-testid="clazz-detail-view">
        <div className="ia-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="ia-btn ia-btn-default"
              onClick={() => {
                setSelectedClassId(null)
                setMemberPage(1)
                setMemberKeyword('')
              }}
            >
              ← 返回班级列表
            </button>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>{detail?.clazz.name || '班级详情'}</h2>
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                {detail?.clazz.description || '管理该班级的授课教师与学员名册'}
              </p>
            </div>
          </div>
          {detail && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => openEditModal(detail.clazz)}>
                调整授课老师 / 信息
              </button>
              <button type="button" className="ia-btn ia-btn-primary" onClick={openAddStudentsModal}>
                + 添加学生
              </button>
            </div>
          )}
        </div>

        {detailLoading && !detail ? (
          <div className="ia-card">
            <LoadingBlock label="加载班级成员数据..." />
          </div>
        ) : detail ? (
          <>
            <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <KpiCard
                label="班级学员数"
                value={detail.students.length}
                sub={`已授权 ${detail.students.filter((s) => s.auth_status === 'authorized').length} 人`}
                accentColor="#2D5CEC"
              />
              <KpiCard
                label="授课教师"
                value={detail.clazz.teachers.length > 0 ? detail.clazz.teachers.map((t) => t.display_name).join('、') : '未分配'}
                sub={`共 ${detail.clazz.teachers.length} 位老师负责`}
                accentColor="#1A9D6D"
              />
              <KpiCard
                label="班级状态"
                value={detail.clazz.status === 'active' ? '开班中' : '已解散'}
                sub={`创建于 ${formatAdminDate(detail.clazz.created_at)}`}
                accentColor="#D4940A"
              />
            </div>

            <div className="ia-card">
              <div className="ia-card-header">
                <div className="ia-card-title">班级成员名册 ({filteredMembers.length})</div>
                <div className="ia-filters">
                  <input
                    className="ia-input"
                    placeholder="搜索学生姓名 / 用户名 / 手机号"
                    value={memberKeyword}
                    onChange={(e) => {
                      setMemberKeyword(e.target.value)
                      setMemberPage(1)
                    }}
                    style={{ width: 240 }}
                  />
                </div>
              </div>

              {filteredMembers.length === 0 ? (
                <EmptyState
                  title="班级暂无匹配学员"
                  description="点击右上角「添加学生」将机构学生加入本班"
                  action={
                    <button type="button" className="ia-btn ia-btn-primary" onClick={openAddStudentsModal}>
                      + 添加学生
                    </button>
                  }
                />
              ) : (
                <>
                  <div className="ia-table-wrap">
                    <table className="ia-table">
                      <thead>
                        <tr>
                          <th>学生姓名</th>
                          <th>账号 / 联系方式</th>
                          <th>目标分</th>
                          <th>授权状态</th>
                          <th>做题次数</th>
                          <th>入班时间</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedMembers.map((stu) => (
                          <tr key={stu.id}>
                            <td style={{ fontWeight: 600 }}>{stu.display_name}</td>
                            <td>
                              <div>{stu.username}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                                {stu.phone || stu.email || '—'}
                              </div>
                            </td>
                            <td>Band {stu.target_band.toFixed(1)}</td>
                            <td>
                              {stu.auth_status === 'authorized' ? (
                                <StatusBadge label="已授权" tone="success" />
                              ) : stu.auth_status === 'expired' ? (
                                <StatusBadge label="已过期" tone="warning" />
                              ) : (
                                <StatusBadge label="无授权" tone="neutral" />
                              )}
                            </td>
                            <td>{stu.attempt_count ?? 0} 次</td>
                            <td>{formatAdminDate(stu.joined_at)}</td>
                            <td>
                              <button
                                type="button"
                                className="ia-btn-link danger"
                                onClick={() => setRemoveTarget(stu)}
                              >
                                移出班级
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    page={memberPage}
                    pageSize={MEMBER_PAGE_SIZE}
                    total={filteredMembers.length}
                    onChange={setMemberPage}
                  />
                </>
              )}
            </div>
          </>
        ) : null}

        {/* Add Students Modal */}
        <AdminModal
          open={addStudentModalOpen}
          title="向班级添加学生"
          onClose={() => setAddStudentModalOpen(false)}
          maxWidth={560}
          footer={
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setAddStudentModalOpen(false)}>
                取消
              </button>
              <button
                type="button"
                className="ia-btn ia-btn-primary"
                disabled={saving || pickedStudentIds.length === 0}
                onClick={handleAddStudentsConfirm}
              >
                {saving ? '添加中...' : `确认添加 (${pickedStudentIds.length})`}
              </button>
            </>
          }
        >
          <div className="ia-form-group">
            <input
              className="ia-input"
              placeholder="搜索未入班学生姓名 / 用户名 / 手机号"
              value={studentPickerQuery}
              onChange={(e) => setStudentPickerQuery(e.target.value)}
            />
          </div>
          <div
            style={{
              maxHeight: 320,
              overflowY: 'auto',
              border: '1px solid var(--border-light)',
              borderRadius: 8,
            }}
          >
            {availableStudents.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
                暂无可添加的未入班学生
              </div>
            ) : (
              availableStudents.map((stu) => {
                const checked = pickedStudentIds.includes(stu.id)
                return (
                  <label
                    key={stu.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderBottom: '1px solid var(--border-lighter)',
                      cursor: 'pointer',
                      background: checked ? 'var(--primary-subtle)' : 'transparent',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPickedStudentIds((prev) =>
                            prev.includes(stu.id) ? prev.filter((id) => id !== stu.id) : [...prev, stu.id],
                          )
                        }
                      />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{stu.display_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          {stu.username} · {stu.phone || stu.email || '未填联系方式'}
                        </div>
                      </div>
                    </div>
                    <StatusBadge
                      label={stu.auth_status === 'authorized' ? '已授权' : stu.auth_status === 'expired' ? '已过期' : '无授权'}
                      tone={stu.auth_status === 'authorized' ? 'success' : stu.auth_status === 'expired' ? 'warning' : 'neutral'}
                    />
                  </label>
                )
              })
            )}
          </div>
        </AdminModal>

        {/* Edit / Adjust Teachers Modal */}
        <AdminModal
          open={editModalOpen}
          title={editingClass ? '编辑班级 / 调整教师' : '创建班级'}
          onClose={() => setEditModalOpen(false)}
          footer={
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setEditModalOpen(false)}>
                取消
              </button>
              <button type="submit" form="clazz-edit-form" className="ia-btn ia-btn-primary" disabled={saving}>
                {saving ? '保存中...' : '保存'}
              </button>
            </>
          }
        >
          <form id="clazz-edit-form" onSubmit={handleSaveClass}>
            <div className="ia-form-group">
              <label className="ia-form-label">班级名称 *</label>
              <input
                className="ia-input"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="例如：2026 雅思 7.0 冲刺 1 班"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">班级备注 / 课程说明</label>
              <textarea
                className="ia-textarea"
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="选填：如每周二四晚直播精讲、配套剑19真题作业"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">分配授课教师</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {teachers.length === 0 ? (
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>暂无可选教师</span>
                ) : (
                  teachers.map((t) => {
                    const selected = formTeacherIds.includes(t.id)
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTeacherSelection(t.id)}
                        className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                      >
                        {selected ? '✓ ' : ''}
                        {t.display_name}
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </form>
        </AdminModal>

        <ConfirmModal
          open={removeTarget !== null}
          title="移出班级确认"
          message={`确定将学生「${removeTarget?.display_name || ''}」移出「${detail?.clazz.name || ''}」吗？移出后不会删除该学生账号及历史做题记录。`}
          confirmText="确认移出"
          danger
          busy={saving}
          onCancel={() => setRemoveTarget(null)}
          onConfirm={handleRemoveStudent}
        />
      </div>
    )
  }

  // ========== List View ==========
  return (
    <div data-testid="clazz-list-view">
      <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard label="班级总数" value={classes.length} sub={`开班中 ${activeCount} 个`} accentColor="#2D5CEC" />
        <KpiCard label="在班学员人次" value={totalStudentsInClasses} sub="支持多班并发管理" accentColor="#1A9D6D" />
        <KpiCard label="授课教师团队" value={teachers.length} sub="可按负责老师筛选班级" accentColor="#D4940A" />
      </div>

      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-filters">
            <input
              className="ia-input"
              placeholder="搜索班级名称 / 描述"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 220 }}
            />
            <select
              className="ia-select"
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              aria-label="按负责教师筛选"
            >
              <option value="">全部负责老师</option>
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.display_name}
                </option>
              ))}
            </select>
            <select
              className="ia-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="按班级状态筛选"
            >
              <option value="all">全部状态</option>
              <option value="active">开班中</option>
              <option value="dissolved">已解散</option>
            </select>
          </div>
          <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateModal}>
            + 创建班级
          </button>
        </div>

        {loading ? (
          <LoadingBlock label="加载班级列表..." />
        ) : classes.length === 0 ? (
          <EmptyState
            title="暂无班级"
            description="创建班级后可分配授课老师、添加学员并统一布置真题与语料库作业"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateModal}>
                + 创建第一个班级
              </button>
            }
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>班级名称</th>
                  <th>授课教师</th>
                  <th>学员人数</th>
                  <th>说明</th>
                  <th>状态</th>
                  <th>创建时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {classes.map((cls) => (
                  <tr key={cls.id}>
                    <td>
                      <button
                        type="button"
                        className="ia-btn-link"
                        style={{ fontWeight: 700, padding: 0 }}
                        onClick={() => setSelectedClassId(cls.id)}
                      >
                        {cls.name}
                      </button>
                    </td>
                    <td>
                      {cls.teachers.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {cls.teachers.map((t) => (
                            <span
                              key={t.id}
                              style={{
                                background: 'var(--primary-bg)',
                                color: 'var(--primary)',
                                padding: '2px 8px',
                                borderRadius: 999,
                                fontSize: 12,
                              }}
                            >
                              {t.display_name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-tertiary)' }}>未分配</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 600 }}>{cls.student_count} 人</td>
                    <td style={{ color: 'var(--text-secondary)', maxWidth: 220 }}>{cls.description || '—'}</td>
                    <td>
                      <StatusBadge
                        label={cls.status === 'active' ? '开班中' : '已解散'}
                        tone={cls.status === 'active' ? 'success' : 'neutral'}
                      />
                    </td>
                    <td>{formatAdminDate(cls.created_at)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="ia-btn-link"
                          onClick={() => setSelectedClassId(cls.id)}
                        >
                          成员详情
                        </button>
                        <button type="button" className="ia-btn-link" onClick={() => openEditModal(cls)}>
                          编辑
                        </button>
                        <button
                          type="button"
                          className="ia-btn-link danger"
                          onClick={() => setDissolveTarget(cls)}
                        >
                          解散
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <AdminModal
        open={editModalOpen}
        title={editingClass ? '编辑班级' : '创建班级'}
        onClose={() => setEditModalOpen(false)}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setEditModalOpen(false)}>
              取消
            </button>
            <button type="submit" form="clazz-list-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? '保存中...' : '保存'}
            </button>
          </>
        }
      >
        <form id="clazz-list-form" onSubmit={handleSaveClass}>
          <div className="ia-form-group">
            <label className="ia-form-label">班级名称 *</label>
            <input
              className="ia-input"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="例如：2026 雅思 7.0 冲刺 1 班"
            />
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">班级说明</label>
            <textarea
              className="ia-textarea"
              rows={3}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="填写班型、上课时间或目标分数说明"
            />
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">负责教师</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {teachers.length === 0 ? (
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>暂无可选教师</span>
              ) : (
                teachers.map((t) => {
                  const selected = formTeacherIds.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTeacherSelection(t.id)}
                      className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                    >
                      {selected ? '✓ ' : ''}
                      {t.display_name}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </form>
      </AdminModal>

      <ConfirmModal
        open={dissolveTarget !== null}
        title="解散班级确认"
        message={`确定解散班级「${dissolveTarget?.name || ''}」吗？解散后班内学员将解除班级绑定，个人做题记录保留。`}
        confirmText="确认解散"
        danger
        busy={saving}
        onCancel={() => setDissolveTarget(null)}
        onConfirm={handleDissolveClass}
      />
    </div>
  )
}
