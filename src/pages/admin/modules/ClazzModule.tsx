import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminClassDetail,
  AdminClassMember,
  AdminStudent,
  AdminTeacher,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import {
  AdminModal,
  BoxedPagination,
  ConfirmModal,
  EmptyState,
  LoadingBlock,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface ClazzModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onBreadcrumbDetailChange?: (detailLabel: string | null) => void
  onOpenStudentDetail?: (studentId: number) => void
  onDataMutated?: () => void
}

export function ClazzModule({
  institutionId,
  onToast,
  onBreadcrumbDetailChange,
  onOpenStudentDetail,
  onDataMutated,
}: ClazzModuleProps) {
  const { t } = useAdminLocale()
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [teachers, setTeachers] = useState<AdminTeacher[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [teacherFilter, setTeacherFilter] = useState('')
  const [listPage, setListPage] = useState(1)
  const [listPageSize, setListPageSize] = useState(10)

  // Detail state
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null)
  const [detail, setDetail] = useState<AdminClassDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [memberKeyword, setMemberKeyword] = useState('')
  const [memberPage, setMemberPage] = useState(1)
  const [memberPageSize, setMemberPageSize] = useState(10)

  // Modals
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<AdminClass | null>(null)
  const [formName, setFormName] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [formTeacherIds, setFormTeacherIds] = useState<number[]>([])
  const [saving, setSaving] = useState(false)

  // Quick edit student modal inside Class Detail
  const [editStudentTarget, setEditStudentTarget] = useState<AdminClassMember | null>(null)
  const [stuCnName, setStuCnName] = useState('')
  const [stuEnName, setStuEnName] = useState('')
  const [stuPhone, setStuPhone] = useState('')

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
  }, [institutionId, keyword, teacherFilter, onToast])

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

  function openEditStudentModal(stu: AdminClassMember) {
    setEditStudentTarget(stu)
    setStuCnName(stu.display_name)
    setStuEnName(stu.english_name || '')
    setStuPhone(stu.phone || '')
  }

  async function handleSaveStudentQuickEdit(e: FormEvent) {
    e.preventDefault()
    if (!editStudentTarget || !selectedClassId) return
    setSaving(true)
    try {
      await adminApi.updateStudent(editStudentTarget.id, {
        display_name: stuCnName.trim() || editStudentTarget.display_name,
        english_name: stuEnName.trim() || undefined,
        phone: stuPhone.trim() || undefined,
      })
      onToast({ type: 'success', message: '学生信息已更新' })
      setEditStudentTarget(null)
      await loadDetail(selectedClassId)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新学生失败' })
    } finally {
      setSaving(false)
    }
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
        (s.english_name || '').toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        String(s.id).includes(q) ||
        (s.phone || '').includes(q),
    )
  }, [detail, memberKeyword])

  const paginatedMembers = useMemo(() => {
    const start = (memberPage - 1) * memberPageSize
    return filteredMembers.slice(start, start + memberPageSize)
  }, [filteredMembers, memberPage, memberPageSize])

  const paginatedClasses = useMemo(() => {
    const start = (listPage - 1) * listPageSize
    return classes.slice(start, start + listPageSize)
  }, [classes, listPage, listPageSize])

  const existingMemberIds = useMemo(() => new Set((detail?.students || []).map((s) => s.id)), [detail])
  const availableStudents = useMemo(() => {
    const q = studentPickerQuery.trim().toLowerCase()
    return candidateStudents.filter((s) => {
      if (existingMemberIds.has(s.id)) return false
      if (!q) return true
      return (
        s.display_name.toLowerCase().includes(q) ||
        (s.english_name || '').toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.phone || '').includes(q)
      )
    })
  }, [candidateStudents, existingMemberIds, studentPickerQuery])

  // ========== Class Detail View (8 exact columns matching ieltspartner.com) ==========
  if (selectedClassId !== null) {
    return (
      <div data-testid="clazz-detail-view">
        <div className="ia-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="ia-btn ia-btn-default ia-btn-sm"
              onClick={() => {
                setSelectedClassId(null)
                setMemberPage(1)
                setMemberKeyword('')
              }}
            >
              ← {t('返回班级列表')}
            </button>
            <div>
              <h2 className="ia-page-title">{detail?.clazz.name || t('班级详情')}</h2>
              {detail && detail.clazz.teachers.length > 0 && (
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  {detail.clazz.teachers.map((tch) => (
                    <span key={tch.id} className="ia-role-pill">
                      {tch.display_name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          {detail && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => openEditModal(detail.clazz)}>
                {t('调整授课老师')}
              </button>
              <button type="button" className="ia-btn ia-btn-primary" onClick={openAddStudentsModal}>
                ＋ {t('添加学生')}
              </button>
            </div>
          )}
        </div>

        <div className="ia-card">
          <div className="ia-card-header">
            <div className="ia-card-title">
              {t('班级学生')} ({filteredMembers.length})
            </div>
            <div className="ia-filters">
              <input
                className="ia-input"
                placeholder={t('搜索学生ID / 账号 / 中文名 / 英文名 / 手机号')}
                value={memberKeyword}
                onChange={(e) => {
                  setMemberKeyword(e.target.value)
                  setMemberPage(1)
                }}
                style={{ width: 280, height: 34 }}
              />
            </div>
          </div>

          {detailLoading && !detail ? (
            <LoadingBlock label="加载班级成员数据..." />
          ) : filteredMembers.length === 0 ? (
            <EmptyState
              title="班级暂无匹配学员"
              description="点击右上角「添加学生」将机构学生加入本班"
              action={
                <button type="button" className="ia-btn ia-btn-primary" onClick={openAddStudentsModal}>
                  ＋ {t('添加学生')}
                </button>
              }
            />
          ) : (
            <>
              <div className="ia-table-wrap">
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('学生ID')}</th>
                      <th>{t('账号')}</th>
                      <th>{t('中文名')}</th>
                      <th>{t('英文名')}</th>
                      <th>{t('手机号')}</th>
                      <th>{t('授权状态')}</th>
                      <th>{t('账号状态')}</th>
                      <th>{t('操作')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedMembers.map((stu) => (
                      <tr key={stu.id}>
                        <td style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{stu.id}</td>
                        <td>{stu.username}</td>
                        <td>
                          <button
                            type="button"
                            className="ia-btn-link"
                            style={{ padding: 0, fontWeight: 600 }}
                            onClick={() => onOpenStudentDetail?.(stu.id)}
                          >
                            {stu.display_name}
                          </button>
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>{stu.english_name || '—'}</td>
                        <td>{stu.phone || '—'}</td>
                        <td>
                          {stu.auth_status === 'authorized' ? (
                            <StatusBadge label="已授权" tone="success" />
                          ) : stu.auth_status === 'expired' ? (
                            <StatusBadge label="已过期" tone="warning" />
                          ) : (
                            <StatusBadge label="无授权" tone="neutral" />
                          )}
                        </td>
                        <td>
                          <StatusBadge
                            label={stu.status === 'active' ? '正常' : '已停用'}
                            tone={stu.status === 'active' ? 'success' : 'danger'}
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="ia-btn-link" onClick={() => openEditStudentModal(stu)}>
                              {t('编辑')}
                            </button>
                            <button
                              type="button"
                              className="ia-btn-link danger"
                              onClick={() => setRemoveTarget(stu)}
                            >
                              {t('移除')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <BoxedPagination
                page={memberPage}
                pageSize={memberPageSize}
                total={filteredMembers.length}
                onChange={setMemberPage}
                onPageSizeChange={setMemberPageSize}
              />
            </>
          )}
        </div>

        {/* Add Students Modal */}
        <AdminModal
          open={addStudentModalOpen}
          title="向班级添加学生"
          onClose={() => setAddStudentModalOpen(false)}
          maxWidth={560}
          footer={
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setAddStudentModalOpen(false)}>
                {t('取消')}
              </button>
              <button
                type="button"
                className="ia-btn ia-btn-primary"
                disabled={saving || pickedStudentIds.length === 0}
                onClick={handleAddStudentsConfirm}
              >
                {saving ? t('添加中...') : `${t('确认添加')} (${pickedStudentIds.length})`}
              </button>
            </>
          }
        >
          <div className="ia-form-group">
            <input
              className="ia-input"
              placeholder={t('搜索未入班学生姓名 / 用户名 / 手机号')}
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
                {t('暂无可添加的未入班学生')}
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
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {stu.display_name}
                          {stu.english_name && (
                            <span style={{ color: 'var(--text-tertiary)', fontWeight: 400, marginLeft: 6 }}>
                              {stu.english_name}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          ID:{stu.id} · {stu.username} · {stu.phone || '—'}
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

        {/* Quick Edit Student Modal */}
        <AdminModal
          open={editStudentTarget !== null}
          title="编辑班级学员信息"
          onClose={() => setEditStudentTarget(null)}
          maxWidth={460}
          footer={
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setEditStudentTarget(null)}>
                {t('取消')}
              </button>
              <button type="submit" form="clazz-stu-edit-form" className="ia-btn ia-btn-primary" disabled={saving}>
                {saving ? t('保存中...') : t('保存')}
              </button>
            </>
          }
        >
          <form id="clazz-stu-edit-form" onSubmit={handleSaveStudentQuickEdit}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('中文名')} *</label>
              <input className="ia-input" required value={stuCnName} onChange={(e) => setStuCnName(e.target.value)} />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('英文名')}</label>
              <input className="ia-input" value={stuEnName} onChange={(e) => setStuEnName(e.target.value)} />
            </div>
            <div className="ia-form-group" style={{ marginBottom: 0 }}>
              <label className="ia-form-label">{t('手机号')}</label>
              <input className="ia-input" value={stuPhone} onChange={(e) => setStuPhone(e.target.value)} />
            </div>
          </form>
        </AdminModal>

        {/* Edit / Adjust Teachers Modal */}
        <AdminModal
          open={editModalOpen}
          title={editingClass ? '编辑班级 / 调整授课老师' : '创建班级'}
          onClose={() => setEditModalOpen(false)}
          footer={
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setEditModalOpen(false)}>
                {t('取消')}
              </button>
              <button type="submit" form="clazz-edit-form" className="ia-btn ia-btn-primary" disabled={saving}>
                {saving ? t('保存中...') : t('保存')}
              </button>
            </>
          }
        >
          <form id="clazz-edit-form" onSubmit={handleSaveClass}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('班级名称')} *</label>
              <input
                className="ia-input"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="例如：2026 雅思 7.0 冲刺 1 班"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('班级说明')}</label>
              <textarea
                className="ia-textarea"
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('负责老师')}</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {teachers.map((tch) => {
                  const selected = formTeacherIds.includes(tch.id)
                  return (
                    <button
                      key={tch.id}
                      type="button"
                      onClick={() => toggleTeacherSelection(tch.id)}
                      className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                    >
                      {selected ? '✓ ' : ''}
                      {tch.display_name}
                    </button>
                  )
                })}
              </div>
            </div>
          </form>
        </AdminModal>

        <ConfirmModal
          open={removeTarget !== null}
          title="移出班级确认"
          message={`确定将学生「${removeTarget?.display_name || ''}」移出「${detail?.clazz.name || ''}」吗？`}
          confirmText="确认移除"
          danger
          busy={saving}
          onCancel={() => setRemoveTarget(null)}
          onConfirm={handleRemoveStudent}
        />
      </div>
    )
  }

  // ========== Clean Class List View (matching ieltspartner.com) ==========
  return (
    <div data-testid="clazz-list-view">
      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-filters">
            <input
              className="ia-input"
              placeholder={t('搜索班级名称')}
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value)
                setListPage(1)
              }}
              style={{ width: 220 }}
            />
            <select
              className="ia-select"
              value={teacherFilter}
              onChange={(e) => {
                setTeacherFilter(e.target.value)
                setListPage(1)
              }}
              aria-label="按负责教师筛选"
            >
              <option value="">{t('全部负责老师')}</option>
              {teachers.map((tch) => (
                <option key={tch.id} value={String(tch.id)}>
                  {tch.display_name}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateModal}>
            ＋ {t('创建班级')}
          </button>
        </div>

        {loading ? (
          <LoadingBlock label="加载班级列表..." />
        ) : classes.length === 0 ? (
          <EmptyState
            title="暂无班级"
            description="创建班级后可分配负责老师、添加学生并统一布置作业与模考"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateModal}>
                ＋ {t('创建第一个班级')}
              </button>
            }
          />
        ) : (
          <>
            <div className="ia-table-wrap">
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>{t('班级名称')}</th>
                    <th>{t('负责老师')}</th>
                    <th>{t('学生数')}</th>
                    <th>{t('操作')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedClasses.map((cls) => (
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
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {cls.teachers.map((tch) => (
                              <span key={tch.id} className="ia-role-pill">
                                {tch.display_name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-tertiary)' }}>{t('未分配')}</span>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>{cls.student_count}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="ia-btn-link"
                            onClick={() => setSelectedClassId(cls.id)}
                          >
                            {t('查看学生')}
                          </button>
                          <button type="button" className="ia-btn-link" onClick={() => openEditModal(cls)}>
                            {t('编辑')}
                          </button>
                          <button
                            type="button"
                            className="ia-btn-link danger"
                            onClick={() => setDissolveTarget(cls)}
                          >
                            {t('解散')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <BoxedPagination
              page={listPage}
              pageSize={listPageSize}
              total={classes.length}
              onChange={setListPage}
              onPageSizeChange={setListPageSize}
            />
          </>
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
              {t('取消')}
            </button>
            <button type="submit" form="clazz-list-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? t('保存中...') : t('保存')}
            </button>
          </>
        }
      >
        <form id="clazz-list-form" onSubmit={handleSaveClass}>
          <div className="ia-form-group">
            <label className="ia-form-label">{t('班级名称')} *</label>
            <input
              className="ia-input"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="例如：2026 雅思 7.0 冲刺 1 班"
            />
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">{t('班级说明')}</label>
            <textarea
              className="ia-textarea"
              rows={3}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="填写班型、上课时间或目标分数说明"
            />
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">{t('负责老师')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {teachers.length === 0 ? (
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('暂无可选教师')}</span>
              ) : (
                teachers.map((tch) => {
                  const selected = formTeacherIds.includes(tch.id)
                  return (
                    <button
                      key={tch.id}
                      type="button"
                      onClick={() => toggleTeacherSelection(tch.id)}
                      className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                    >
                      {selected ? '✓ ' : ''}
                      {tch.display_name}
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
