import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminLicenseBatch,
  AdminStudent,
  AdminStudentCounts,
  AdminTeacher,
  StudentAuthStatus,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import { formatAdminDate, parseBatchImportLines } from '../adminUtils'
import {
  AdminModal,
  BoxedPagination,
  EmptyState,
  LoadingBlock,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'
import { StudentDetailView } from './StudentDetailView'

interface StudentModuleProps {
  institutionId?: number | null
  initialDetailStudentId?: number | null
  onClearInitialDetail?: () => void
  onBreadcrumbDetailChange?: (detailLabel: string | null) => void
  onAssignHomework?: (studentId: number) => void
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function StudentModule({
  institutionId,
  initialDetailStudentId,
  onClearInitialDetail,
  onBreadcrumbDetailChange,
  onAssignHomework,
  onToast,
  onDataMutated,
}: StudentModuleProps) {
  const { t } = useAdminLocale()
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState<AdminStudentCounts>({ all: 0, authorized: 0, unauthorized: 0, expired: 0 })
  const [teachers, setTeachers] = useState<AdminTeacher[]>([])
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [licenseBatches, setLicenseBatches] = useState<AdminLicenseBatch[]>([])
  const [loading, setLoading] = useState(true)

  // Filters & Pagination
  const [authTab, setAuthTab] = useState<'all' | StudentAuthStatus>('all')
  const [keyword, setKeyword] = useState('')
  const [teacherFilter, setTeacherFilter] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [moreFilterOpen, setMoreFilterOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Full Student Detail Page state
  const [detailStudentId, setDetailStudentId] = useState<number | null>(initialDetailStudentId ?? null)

  useEffect(() => {
    if (initialDetailStudentId) {
      setDetailStudentId(initialDetailStudentId)
    }
  }, [initialDetailStudentId])

  // Create / Edit Modal
  const [editOpen, setEditOpen] = useState(false)
  const [editing, setEditing] = useState<AdminStudent | null>(null)
  const [formUsername, setFormUsername] = useState('')
  const [formName, setFormName] = useState('')
  const [formEnglishName, setFormEnglishName] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [formTargetBand, setFormTargetBand] = useState('7.0')
  const [formTeacherId, setFormTeacherId] = useState('')
  const [formClassIds, setFormClassIds] = useState<number[]>([])
  const [formNotes, setFormNotes] = useState('')
  const [saving, setSaving] = useState(false)

  // Bind Modal
  const [bindOpen, setBindOpen] = useState(false)
  const [bindAccount, setBindAccount] = useState('')
  const [bindTeacherId, setBindTeacherId] = useState('')
  const [bindClassIds, setBindClassIds] = useState<number[]>([])

  // Batch Import Modal
  const [batchOpen, setBatchOpen] = useState(false)
  const [batchText, setBatchText] = useState('')
  const [batchTeacherId, setBatchTeacherId] = useState('')
  const [batchClassId, setBatchClassId] = useState('')

  // Authorize Modal
  const [authTarget, setAuthTarget] = useState<AdminStudent | null>(null)
  const [authBatchId, setAuthBatchId] = useState('')
  const [authDays, setAuthDays] = useState('180')

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<AdminStudent | null>(null)
  const [resetPw, setResetPw] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [stuRes, tRes, cRes, bRes] = await Promise.all([
        adminApi.listStudents({
          q: keyword.trim() || undefined,
          auth_status: authTab !== 'all' ? authTab : undefined,
          teacher_id: teacherFilter ? Number(teacherFilter) : undefined,
          class_id: classFilter ? Number(classFilter) : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          institution_id: institutionId,
        }),
        adminApi.listTeachers({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
        adminApi.listClasses({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
        adminApi.listLicenseBatches({ institution_id: institutionId }).catch(() => []),
      ])
      setStudents(stuRes.items)
      setTotal(stuRes.total)
      setCounts(stuRes.counts)
      setTeachers(tRes.items)
      setClasses(cRes.items)
      setLicenseBatches(bRes)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载学生列表失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, keyword, authTab, teacherFilter, classFilter, statusFilter, onToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const parsedBatchRows = useMemo(() => parseBatchImportLines(batchText), [batchText])
  const paginatedStudents = useMemo(() => {
    const start = (page - 1) * pageSize
    return students.slice(start, start + pageSize)
  }, [students, page, pageSize])

  function openCreate() {
    setEditing(null)
    setFormUsername('')
    setFormName('')
    setFormEnglishName('')
    setFormPhone('')
    setFormEmail('')
    setFormPassword('student123456')
    setFormTargetBand('7.0')
    setFormTeacherId('')
    setFormClassIds([])
    setFormNotes('')
    setEditOpen(true)
  }

  function openEdit(stu: AdminStudent) {
    setEditing(stu)
    setFormUsername(stu.username)
    setFormName(stu.display_name)
    setFormEnglishName(stu.english_name || '')
    setFormPhone(stu.phone || '')
    setFormEmail(stu.email || '')
    setFormPassword('')
    setFormTargetBand(String(stu.target_band || 7.0))
    setFormTeacherId(stu.teacher_id ? String(stu.teacher_id) : '')
    setFormClassIds(stu.class_ids)
    setFormNotes(stu.notes || '')
    setEditOpen(true)
  }

  async function handleSaveStudent(e: FormEvent) {
    e.preventDefault()
    if (!formName.trim()) return
    setSaving(true)
    try {
      if (editing) {
        await adminApi.updateStudent(editing.id, {
          display_name: formName.trim(),
          english_name: formEnglishName.trim() || undefined,
          phone: formPhone.trim() || undefined,
          email: formEmail.trim() || undefined,
          target_band: Number(formTargetBand) || 7.0,
          teacher_id: formTeacherId ? Number(formTeacherId) : null,
          class_ids: formClassIds,
          notes: formNotes.trim(),
        })
        onToast({ type: 'success', message: '学生信息已更新' })
      } else {
        const res = await adminApi.createStudent({
          username: formUsername.trim(),
          display_name: formName.trim(),
          english_name: formEnglishName.trim() || undefined,
          password: formPassword.trim() || undefined,
          phone: formPhone.trim() || undefined,
          email: formEmail.trim() || undefined,
          target_band: Number(formTargetBand) || 7.0,
          teacher_id: formTeacherId ? Number(formTeacherId) : null,
          class_ids: formClassIds,
          notes: formNotes.trim(),
          institution_id: institutionId,
        })
        onToast({
          type: 'success',
          message: res.temp_password ? `学生已新增，初始密码：${res.temp_password}` : `学生「${formName.trim()}」已新增`,
        })
      }
      setEditOpen(false)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存学生失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleBindStudent(e: FormEvent) {
    e.preventDefault()
    if (!bindAccount.trim()) return
    setSaving(true)
    try {
      await adminApi.bindStudent({
        account: bindAccount.trim(),
        teacher_id: bindTeacherId ? Number(bindTeacherId) : null,
        class_ids: bindClassIds,
        institution_id: institutionId,
      })
      onToast({ type: 'success', message: '学生账号绑定成功' })
      setBindOpen(false)
      setBindAccount('')
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '绑定学生失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleBatchImport() {
    if (parsedBatchRows.length === 0) return
    setSaving(true)
    try {
      const res = await adminApi.batchImportStudents({
        students: parsedBatchRows,
        teacher_id: batchTeacherId ? Number(batchTeacherId) : null,
        class_id: batchClassId ? Number(batchClassId) : null,
        institution_id: institutionId,
      })
      onToast({
        type: 'success',
        message: `批量导入完成：成功 ${res.created_count} 人${res.skipped_count ? `，跳过 ${res.skipped_count} 人` : ''}`,
      })
      setBatchOpen(false)
      setBatchText('')
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '批量导入失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleAuthorize(action: 'authorize' | 'revoke') {
    if (!authTarget) return
    setSaving(true)
    try {
      await adminApi.authorizeStudent(authTarget.id, {
        action,
        license_batch_id: authBatchId ? Number(authBatchId) : undefined,
        duration_days: Number(authDays) || 180,
      })
      onToast({
        type: 'success',
        message: action === 'authorize' ? `已为「${authTarget.display_name}」开通题库授权` : `已回收「${authTarget.display_name}」的授权`,
      })
      setAuthTarget(null)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '授权操作失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleResetPassword() {
    if (!resetTarget) return
    setSaving(true)
    try {
      const res = await adminApi.resetStudentPassword(resetTarget.id)
      setResetPw(res.new_password)
      onToast({ type: 'success', message: '学生密码已重置' })
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '重置密码失败' })
    } finally {
      setSaving(false)
    }
  }

  const activeBatches = licenseBatches.filter((b) => b.effective_status === 'active' && b.total_seats > b.used_seats)

  return (
    <div data-testid="student-module">
      {detailStudentId !== null ? (
        <StudentDetailView
          studentId={detailStudentId}
          allTeachers={teachers}
          allClasses={classes}
          onBack={() => {
            setDetailStudentId(null)
            onClearInitialDetail?.()
            onBreadcrumbDetailChange?.(null)
          }}
          onOpenAuthorize={(stu) => {
            setAuthTarget(stu)
            setAuthBatchId(activeBatches[0] ? String(activeBatches[0].id) : '')
            setAuthDays('180')
          }}
          onOpenResetPassword={(stu) => {
            setResetTarget(stu)
            setResetPw(null)
          }}
          onAssignHomework={onAssignHomework}
          onBreadcrumbChange={onBreadcrumbDetailChange}
          onStudentMutated={loadData}
          onToast={onToast}
        />
      ) : (
        <div className="ia-card">
          <div className="ia-card-header">
            <div className="ia-seg-tabs" role="tablist">
              {(
                [
                  { key: 'all', label: '全部', count: counts.all },
                  { key: 'authorized', label: '有授权', count: counts.authorized },
                  { key: 'unauthorized', label: '无授权', count: counts.unauthorized },
                  { key: 'expired', label: '已过期', count: counts.expired },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={authTab === tab.key}
                  className={`ia-seg-tab ${authTab === tab.key ? 'active' : ''}`}
                  onClick={() => {
                    setAuthTab(tab.key)
                    setPage(1)
                  }}
                >
                  <span>{t(tab.label)}</span>
                  <span className="ia-seg-count">{tab.count}</span>
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setBindOpen(true)}>
                {t('绑定学生')}
              </button>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setBatchOpen(true)}>
                {t('批量导入')}
              </button>
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
                ＋ {t('添加学生')}
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-lighter)' }}>
            <div className="ia-filters">
              <input
                className="ia-input"
                placeholder={t('搜索姓名/学生ID/登录账号/手机号')}
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value)
                  setPage(1)
                }}
                style={{ width: 260 }}
              />
              <select
                className="ia-select"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value)
                  setPage(1)
                }}
                aria-label="按所在班级筛选"
              >
                <option value="">{t('全部班级')}</option>
                {classes.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="ia-btn ia-btn-default ia-btn-sm"
                onClick={() => setMoreFilterOpen((v) => !v)}
              >
                {moreFilterOpen ? `${t('收起筛选')} ▲` : `${t('更多筛选')} ▼`}
              </button>
            </div>

            {moreFilterOpen && (
              <div
                style={{
                  marginTop: 12,
                  paddingTop: 12,
                  borderTop: '1px dashed var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <label className="ia-filter-item">
                  <span>{t('负责老师')}</span>
                  <select
                    className="ia-select"
                    value={teacherFilter}
                    onChange={(e) => {
                      setTeacherFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="">{t('全部负责老师')}</option>
                    {teachers.map((tch) => (
                      <option key={tch.id} value={String(tch.id)}>
                        {tch.display_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ia-filter-item">
                  <span>{t('账号状态')}</span>
                  <select
                    className="ia-select"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部状态')}</option>
                    <option value="active">{t('正常启用')}</option>
                    <option value="disabled">{t('已停用')}</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="ia-btn-link"
                  onClick={() => {
                    setKeyword('')
                    setTeacherFilter('')
                    setClassFilter('')
                    setStatusFilter('all')
                    setAuthTab('all')
                    setPage(1)
                  }}
                >
                  {t('重置筛选')}
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <LoadingBlock label="加载学生名册..." />
          ) : students.length === 0 ? (
            <EmptyState
              title="暂无符合条件的学生"
              description="支持手动添加学生、绑定已注册的平台学生或粘贴 CSV 批量导入"
              action={
                <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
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
                      <th>{t('学生姓名')}</th>
                      <th>{t('学生ID / 登录账号')}</th>
                      <th>{t('负责老师')}</th>
                      <th>{t('所在班级')}</th>
                      <th>{t('授权状态')}</th>
                      <th>{t('账号状态')}</th>
                      <th>{t('操作')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedStudents.map((stu) => (
                      <tr key={stu.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <button
                              type="button"
                              className="ia-btn-link"
                              style={{ fontWeight: 700, padding: 0 }}
                              onClick={() => setDetailStudentId(stu.id)}
                            >
                              {stu.display_name}
                            </button>
                            {!stu.is_active && (
                              <span
                                style={{
                                  fontSize: 10,
                                  padding: '1px 6px',
                                  borderRadius: 4,
                                  background: 'var(--danger-bg)',
                                  color: 'var(--danger)',
                                  fontWeight: 600,
                                }}
                              >
                                {t('已停用')}
                              </span>
                            )}
                          </div>
                          {stu.english_name && (
                            <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>{stu.english_name}</div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: 12.5 }}>
                            <span style={{ fontFamily: 'monospace', color: 'var(--text-tertiary)', marginRight: 6 }}>
                              #{stu.id}
                            </span>
                            {stu.username}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                            {stu.phone || stu.email || '—'}
                          </div>
                        </td>
                        <td>{stu.teacher_name || <span style={{ color: 'var(--text-tertiary)' }}>{t('未指派')}</span>}</td>
                        <td>
                          {stu.class_names.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                              {stu.class_names.map((cn) => (
                                <span key={cn} className="ia-role-pill">
                                  {cn}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-tertiary)' }}>{t('未分班')}</span>
                          )}
                        </td>
                        <td>
                          {stu.auth_status === 'authorized' ? (
                            <div>
                              <StatusBadge label="已授权" tone="success" />
                              {stu.auth_expires_at && (
                                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                                  {t('至')} {formatAdminDate(stu.auth_expires_at)}
                                </div>
                              )}
                            </div>
                          ) : stu.auth_status === 'expired' ? (
                            <StatusBadge label="已过期" tone="warning" />
                          ) : (
                            <StatusBadge label="无授权" tone="neutral" />
                          )}
                        </td>
                        <td>
                          <StatusBadge
                            label={stu.is_active ? '正常' : '已停用'}
                            tone={stu.is_active ? 'success' : 'danger'}
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            <button type="button" className="ia-btn-link" onClick={() => setDetailStudentId(stu.id)}>
                              {t('学生档案')}
                            </button>
                            <button
                              type="button"
                              className="ia-btn-link"
                              onClick={() => {
                                setAuthTarget(stu)
                                setAuthBatchId(activeBatches[0] ? String(activeBatches[0].id) : '')
                                setAuthDays('180')
                              }}
                            >
                              {stu.auth_status === 'authorized' ? t('重新授权') : t('授权')}
                            </button>
                            <button type="button" className="ia-btn-link" onClick={() => openEdit(stu)}>
                              {t('编辑')}
                            </button>
                            <button
                              type="button"
                              className="ia-btn-link"
                              onClick={() => {
                                setResetTarget(stu)
                                setResetPw(null)
                              }}
                            >
                              {t('改密')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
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
      )}

      {/* Create / Edit Student Modal */}
      <AdminModal
        open={editOpen}
        title={editing ? '编辑学生信息' : '新增学生账号'}
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setEditOpen(false)}>
              {t('取消')}
            </button>
            <button type="submit" form="student-edit-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? t('保存中...') : t('保存')}
            </button>
          </>
        }
      >
        <form id="student-edit-form" onSubmit={handleSaveStudent}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('中文名')} *</label>
              <input className="ia-input" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="例如：张同学" />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('英文名')}</label>
              <input className="ia-input" value={formEnglishName} onChange={(e) => setFormEnglishName(e.target.value)} placeholder="例如：Eric Zhang" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('登录账号')} *</label>
              <input className="ia-input" required disabled={editing !== null} value={formUsername} onChange={(e) => setFormUsername(e.target.value)} placeholder="例如：stu_zhang" />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('手机号')}</label>
              <input className="ia-input" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('雅思目标分')}</label>
              <select className="ia-select" value={formTargetBand} onChange={(e) => setFormTargetBand(e.target.value)}>
                {['5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5'].map((b) => (
                  <option key={b} value={b}>
                    Band {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('负责老师')}</label>
              <select className="ia-select" value={formTeacherId} onChange={(e) => setFormTeacherId(e.target.value)}>
                <option value="">{t('暂不指派')}</option>
                {teachers.map((tch) => (
                  <option key={tch.id} value={String(tch.id)}>
                    {tch.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!editing && (
            <div className="ia-form-group">
              <label className="ia-form-label">{t('初始密码')}</label>
              <input className="ia-input" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} placeholder="默认 student123456" />
            </div>
          )}

          <div className="ia-form-group">
            <label className="ia-form-label">{t('加入班级')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {classes.map((c) => {
                const selected = formClassIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                    onClick={() =>
                      setFormClassIds((prev) => (prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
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
            <label className="ia-form-label">{t('学情备注')}</label>
            <textarea className="ia-textarea" rows={2} value={formNotes} onChange={(e) => setFormNotes(e.target.value)} />
          </div>
        </form>
      </AdminModal>

      {/* Bind Existing Student Modal */}
      <AdminModal
        open={bindOpen}
        title="绑定已有平台学生"
        onClose={() => setBindOpen(false)}
        maxWidth={480}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setBindOpen(false)}>
              {t('取消')}
            </button>
            <button type="submit" form="bind-student-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? t('绑定中...') : t('确认绑定')}
            </button>
          </>
        }
      >
        <form id="bind-student-form" onSubmit={handleBindStudent}>
          <div className="ia-form-group">
            <label className="ia-form-label">{t('学生用户名 / 手机号 / 邮箱')} *</label>
            <input className="ia-input" required value={bindAccount} onChange={(e) => setBindAccount(e.target.value)} placeholder="例如：demo_student" />
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">{t('分配负责老师')}</label>
            <select className="ia-select" value={bindTeacherId} onChange={(e) => setBindTeacherId(e.target.value)}>
              <option value="">{t('默认归属当前老师/机构')}</option>
              {teachers.map((tch) => (
                <option key={tch.id} value={String(tch.id)}>
                  {tch.display_name}
                </option>
              ))}
            </select>
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">{t('同时加入班级')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {classes.map((c) => {
                const selected = bindClassIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                    onClick={() =>
                      setBindClassIds((prev) => (prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                    }
                  >
                    {selected ? '✓ ' : ''}
                    {c.name}
                  </button>
                )
              })}
            </div>
          </div>
        </form>
      </AdminModal>

      {/* Batch Import Modal */}
      <AdminModal
        open={batchOpen}
        title="批量导入学生（粘贴 CSV / 文本行）"
        onClose={() => setBatchOpen(false)}
        maxWidth={640}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setBatchOpen(false)}>
              {t('取消')}
            </button>
            <button
              type="button"
              className="ia-btn ia-btn-primary"
              disabled={saving || parsedBatchRows.length === 0}
              onClick={handleBatchImport}
            >
              {saving ? t('导入中...') : `${t('确认导入')} (${parsedBatchRows.length} 人)`}
            </button>
          </>
        }
      >
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
          每行一名学生，逗号或 Tab 分隔：<code>姓名, 用户名(可选), 手机号(可选), 邮箱(可选), 目标分(可选)</code>
        </p>
        <div className="ia-form-group">
          <textarea
            className="ia-textarea"
            rows={5}
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
            placeholder={'李明, stu_liming, 13900001111, liming@example.com, 7.0\n王芳, stu_wangfang, 13900002222, , 6.5'}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">{t('统一指派负责老师')}</label>
            <select className="ia-select" value={batchTeacherId} onChange={(e) => setBatchTeacherId(e.target.value)}>
              <option value="">{t('暂不指定')}</option>
              {teachers.map((tch) => (
                <option key={tch.id} value={String(tch.id)}>
                  {tch.display_name}
                </option>
              ))}
            </select>
          </div>
          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">{t('统一加入班级')}</label>
            <select className="ia-select" value={batchClassId} onChange={(e) => setBatchClassId(e.target.value)}>
              <option value="">{t('暂不入班')}</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </AdminModal>

      {/* Authorize / Revoke Modal */}
      <AdminModal
        open={authTarget !== null}
        title={`学生题库授权管理 · ${authTarget?.display_name || ''}`}
        onClose={() => setAuthTarget(null)}
        maxWidth={480}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setAuthTarget(null)}>
              {t('取消')}
            </button>
            {authTarget?.auth_status === 'authorized' && (
              <button type="button" className="ia-btn ia-btn-danger" disabled={saving} onClick={() => handleAuthorize('revoke')}>
                {t('回收授权')}
              </button>
            )}
            <button type="button" className="ia-btn ia-btn-primary" disabled={saving} onClick={() => handleAuthorize('authorize')}>
              {saving ? t('处理中...') : authTarget?.auth_status === 'authorized' ? t('续期 / 重新授权') : t('确认授权')}
            </button>
          </>
        }
      >
        <div className="ia-form-group">
          <label className="ia-form-label">{t('选择账号池批次')}</label>
          <select className="ia-select" value={authBatchId} onChange={(e) => setAuthBatchId(e.target.value)}>
            <option value="">{t('自动匹配可用账号池')}</option>
            {activeBatches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.batch_name}（剩余 {b.total_seats - b.used_seats} / {b.total_seats}）
              </option>
            ))}
          </select>
        </div>
        <div className="ia-form-group">
          <label className="ia-form-label">{t('授权有效期（天）')}</label>
          <input className="ia-input" type="number" min={7} max={730} value={authDays} onChange={(e) => setAuthDays(e.target.value)} />
        </div>
      </AdminModal>

      {/* Reset Password Modal */}
      <AdminModal
        open={resetTarget !== null}
        title={`重置学生密码 · ${resetTarget?.display_name || ''}`}
        onClose={() => setResetTarget(null)}
        maxWidth={420}
        footer={
          resetPw ? (
            <button type="button" className="ia-btn ia-btn-primary" onClick={() => setResetTarget(null)}>
              {t('完成')}
            </button>
          ) : (
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setResetTarget(null)}>
                {t('取消')}
              </button>
              <button type="button" className="ia-btn ia-btn-primary" disabled={saving} onClick={handleResetPassword}>
                {saving ? t('重置中...') : t('确认重置')}
              </button>
            </>
          )
        }
      >
        {resetPw ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 10, background: 'var(--primary-bg)' }}>
            <code style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary)' }}>{resetPw}</code>
            <button
              type="button"
              className="ia-btn ia-btn-primary ia-btn-sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(resetPw)
                  onToast({ type: 'info', message: '新密码已复制' })
                } catch {
                  onToast({ type: 'info', message: `新密码：${resetPw}` })
                }
              }}
            >
              {t('复制密码')}
            </button>
          </div>
        ) : (
          <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
            确定重置学生「{resetTarget?.display_name}」的登录密码吗？
          </p>
        )}
      </AdminModal>
    </div>
  )
}
