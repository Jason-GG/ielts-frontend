import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminLicenseBatch,
  AdminStudent,
  AdminStudentCounts,
  AdminStudentProfile,
  AdminTeacher,
  StudentAuthStatus,
} from '../../../types/admin'
import { formatAdminDate, getSubjectLabelZh, parseBatchImportLines } from '../adminUtils'
import {
  AdminDrawer,
  AdminModal,
  EmptyState,
  LoadingBlock,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface StudentModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function StudentModule({ institutionId, onToast, onDataMutated }: StudentModuleProps) {
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [counts, setCounts] = useState<AdminStudentCounts>({ all: 0, authorized: 0, unauthorized: 0, expired: 0 })
  const [teachers, setTeachers] = useState<AdminTeacher[]>([])
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [licenseBatches, setLicenseBatches] = useState<AdminLicenseBatch[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [authTab, setAuthTab] = useState<'all' | StudentAuthStatus>('all')
  const [keyword, setKeyword] = useState('')
  const [teacherFilter, setTeacherFilter] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [moreFilterOpen, setMoreFilterOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')

  // Create / Edit Modal
  const [editOpen, setEditOpen] = useState(false)
  const [editing, setEditing] = useState<AdminStudent | null>(null)
  const [formUsername, setFormUsername] = useState('')
  const [formName, setFormName] = useState('')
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

  // Student Profile Drawer
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileData, setProfileData] = useState<AdminStudentProfile | null>(null)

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

  function openCreate() {
    setEditing(null)
    setFormUsername('')
    setFormName('')
    setFormPhone('')
    setFormEmail('')
    setFormPassword('ielts123456')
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

  async function openStudentProfile(stu: AdminStudent) {
    setProfileOpen(true)
    setProfileLoading(true)
    setProfileData(null)
    try {
      const res = await adminApi.getStudentProfile(stu.id)
      setProfileData(res)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载学生档案失败' })
      setProfileOpen(false)
    } finally {
      setProfileLoading(false)
    }
  }

  const activeBatches = licenseBatches.filter((b) => b.status === 'active' && b.total_seats > b.used_seats)

  return (
    <div data-testid="student-module">
      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-seg-tabs" role="tablist">
            {(
              [
                { key: 'all', label: '全部', count: counts.all },
                { key: 'authorized', label: '已授权', count: counts.authorized },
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
                onClick={() => setAuthTab(tab.key)}
              >
                <span>{tab.label}</span>
                <span className="ia-seg-count">{tab.count}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setBindOpen(true)}>
              绑定学生
            </button>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setBatchOpen(true)}>
              批量导入
            </button>
            <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
              + 添加学生
            </button>
          </div>
        </div>

        {/* Multi-layer filter bar */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-lighter)' }}>
          <div className="ia-filters">
            <input
              className="ia-input"
              placeholder="搜索学生姓名 / 用户名 / 手机号"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 230 }}
            />
            <select
              className="ia-select"
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              aria-label="按负责老师筛选"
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
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="按所在班级筛选"
            >
              <option value="">全部所在班级</option>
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
              {moreFilterOpen ? '收起筛选 ▲' : '更多筛选 ▼'}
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
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>账号状态：</span>
              <select
                className="ia-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="账号状态"
              >
                <option value="all">全部账号状态</option>
                <option value="active">正常启用</option>
                <option value="disabled">已停用</option>
              </select>
              <button
                type="button"
                className="ia-btn-link"
                onClick={() => {
                  setKeyword('')
                  setTeacherFilter('')
                  setClassFilter('')
                  setStatusFilter('all')
                  setAuthTab('all')
                }}
              >
                重置所有筛选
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
                + 添加学生
              </button>
            }
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>学生姓名</th>
                  <th>账号 / 联系方式</th>
                  <th>负责老师</th>
                  <th>所在班级</th>
                  <th>授权状态</th>
                  <th>目标分 / 做题</th>
                  <th>账号状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {students.map((stu) => (
                  <tr key={stu.id}>
                    <td>
                      <button
                        type="button"
                        className="ia-btn-link"
                        style={{ fontWeight: 700, padding: 0 }}
                        onClick={() => openStudentProfile(stu)}
                      >
                        {stu.display_name}
                      </button>
                    </td>
                    <td>
                      <div>{stu.username}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                        {stu.phone || stu.email || '—'}
                      </div>
                    </td>
                    <td>{stu.teacher_name || <span style={{ color: 'var(--text-tertiary)' }}>未指派</span>}</td>
                    <td>
                      {stu.class_names.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {stu.class_names.map((cn) => (
                            <span
                              key={cn}
                              style={{
                                background: 'var(--primary-bg)',
                                color: 'var(--primary)',
                                padding: '2px 7px',
                                borderRadius: 999,
                                fontSize: 11,
                              }}
                            >
                              {cn}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-tertiary)' }}>未分班</span>
                      )}
                    </td>
                    <td>
                      {stu.auth_status === 'authorized' ? (
                        <div>
                          <StatusBadge label="已授权" tone="success" />
                          {stu.auth_expires_at && (
                            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                              至 {formatAdminDate(stu.auth_expires_at)}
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
                      <div>Band {stu.target_band.toFixed(1)}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                        做题 {stu.attempt_count} 次{stu.avg_band ? ` · 均分 ${stu.avg_band}` : ''}
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        label={stu.is_active ? '正常' : '停用'}
                        tone={stu.is_active ? 'success' : 'danger'}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        <button type="button" className="ia-btn-link" onClick={() => openStudentProfile(stu)}>
                          档案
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
                          {stu.auth_status === 'authorized' ? '管理授权' : '授权'}
                        </button>
                        <button type="button" className="ia-btn-link" onClick={() => openEdit(stu)}>
                          编辑
                        </button>
                        <button
                          type="button"
                          className="ia-btn-link"
                          onClick={() => {
                            setResetTarget(stu)
                            setResetPw(null)
                          }}
                        >
                          改密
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

      {/* Create / Edit Student Modal */}
      <AdminModal
        open={editOpen}
        title={editing ? '编辑学生信息' : '新增学生账号'}
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setEditOpen(false)}>
              取消
            </button>
            <button type="submit" form="student-edit-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? '保存中...' : '保存'}
            </button>
          </>
        }
      >
        <form id="student-edit-form" onSubmit={handleSaveStudent}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">学生姓名 *</label>
              <input
                className="ia-input"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="例如：张同学"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">登录用户名 *</label>
              <input
                className="ia-input"
                required
                disabled={editing !== null}
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value)}
                placeholder="例如：stu_zhang"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">手机号</label>
              <input className="ia-input" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">邮箱</label>
              <input className="ia-input" type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">雅思目标分</label>
              <select
                className="ia-select"
                value={formTargetBand}
                onChange={(e) => setFormTargetBand(e.target.value)}
              >
                {['5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5'].map((b) => (
                  <option key={b} value={b}>
                    Band {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">负责老师</label>
              <select
                className="ia-select"
                value={formTeacherId}
                onChange={(e) => setFormTeacherId(e.target.value)}
              >
                <option value="">暂不指派</option>
                {teachers.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!editing && (
            <div className="ia-form-group">
              <label className="ia-form-label">初始密码</label>
              <input
                className="ia-input"
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
                placeholder="默认 ielts123456"
              />
            </div>
          )}

          <div className="ia-form-group">
            <label className="ia-form-label">加入班级</label>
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

          <div className="ia-form-group">
            <label className="ia-form-label">学情备注</label>
            <textarea
              className="ia-textarea"
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="例如：听力基础较弱，重点安排语料库前两章"
            />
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
              取消
            </button>
            <button type="submit" form="bind-student-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? '绑定中...' : '确认绑定'}
            </button>
          </>
        }
      >
        <form id="bind-student-form" onSubmit={handleBindStudent}>
          <div className="ia-form-group">
            <label className="ia-form-label">学生用户名 / 手机号 / 邮箱 *</label>
            <input
              className="ia-input"
              required
              value={bindAccount}
              onChange={(e) => setBindAccount(e.target.value)}
              placeholder="例如：demo_student"
            />
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">分配负责老师</label>
            <select
              className="ia-select"
              value={bindTeacherId}
              onChange={(e) => setBindTeacherId(e.target.value)}
            >
              <option value="">默认归属当前老师/机构</option>
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.display_name}
                </option>
              ))}
            </select>
          </div>
          <div className="ia-form-group">
            <label className="ia-form-label">同时加入班级</label>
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
              取消
            </button>
            <button
              type="button"
              className="ia-btn ia-btn-primary"
              disabled={saving || parsedBatchRows.length === 0}
              onClick={handleBatchImport}
            >
              {saving ? '导入中...' : `确认导入 (${parsedBatchRows.length} 人)`}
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
            rows={6}
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
            placeholder={'李明, stu_liming, 13900001111, liming@example.com, 7.0\n王芳, stu_wangfang, 13900002222, , 6.5'}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">统一指派负责老师</label>
            <select
              className="ia-select"
              value={batchTeacherId}
              onChange={(e) => setBatchTeacherId(e.target.value)}
            >
              <option value="">暂不指定</option>
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.display_name}
                </option>
              ))}
            </select>
          </div>
          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">统一加入班级</label>
            <select
              className="ia-select"
              value={batchClassId}
              onChange={(e) => setBatchClassId(e.target.value)}
            >
              <option value="">暂不入班</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {parsedBatchRows.length > 0 && (
          <div
            style={{
              maxHeight: 170,
              overflowY: 'auto',
              border: '1px solid var(--border-light)',
              borderRadius: 8,
            }}
          >
            <table className="ia-table">
              <thead>
                <tr>
                  <th>姓名</th>
                  <th>用户名</th>
                  <th>手机号</th>
                  <th>目标分</th>
                </tr>
              </thead>
              <tbody>
                {parsedBatchRows.map((row, idx) => (
                  <tr key={`${row.username}-${idx}`}>
                    <td>{row.display_name}</td>
                    <td>{row.username}</td>
                    <td>{row.phone || '—'}</td>
                    <td>Band {(row.target_band || 7.0).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
              取消
            </button>
            {authTarget?.auth_status === 'authorized' && (
              <button
                type="button"
                className="ia-btn ia-btn-danger"
                disabled={saving}
                onClick={() => handleAuthorize('revoke')}
              >
                回收授权
              </button>
            )}
            <button
              type="button"
              className="ia-btn ia-btn-primary"
              disabled={saving}
              onClick={() => handleAuthorize('authorize')}
            >
              {saving ? '处理中...' : authTarget?.auth_status === 'authorized' ? '续期 / 重新授权' : '确认授权'}
            </button>
          </>
        }
      >
        <div className="ia-form-group">
          <label className="ia-form-label">选择账号池批次</label>
          <select className="ia-select" value={authBatchId} onChange={(e) => setAuthBatchId(e.target.value)}>
            <option value="">自动匹配可用账号池</option>
            {activeBatches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.batch_name}（剩余 {b.total_seats - b.used_seats} / {b.total_seats}）
              </option>
            ))}
          </select>
        </div>
        <div className="ia-form-group">
          <label className="ia-form-label">授权有效期（天）</label>
          <input
            className="ia-input"
            type="number"
            min={7}
            max={730}
            value={authDays}
            onChange={(e) => setAuthDays(e.target.value)}
          />
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
          开通授权后，该学生将自动获得全站剑雅真题、机经题库与雅思语料库完整学习权限。
        </p>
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
              完成
            </button>
          ) : (
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setResetTarget(null)}>
                取消
              </button>
              <button type="button" className="ia-btn ia-btn-primary" disabled={saving} onClick={handleResetPassword}>
                {saving ? '重置中...' : '确认重置'}
              </button>
            </>
          )
        }
      >
        {resetPw ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--primary-bg)',
            }}
          >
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
              复制密码
            </button>
          </div>
        ) : (
          <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
            确定重置学生「{resetTarget?.display_name}」的登录密码吗？
          </p>
        )}
      </AdminModal>

      {/* Student Profile Drawer */}
      <AdminDrawer
        open={profileOpen}
        title={profileData ? `学生档案 · ${profileData.student.display_name}` : '学生档案'}
        subtitle={profileData ? `${profileData.student.username} · 目标分 Band ${profileData.student.target_band.toFixed(1)}` : undefined}
        onClose={() => setProfileOpen(false)}
      >
        {profileLoading || !profileData ? (
          <LoadingBlock label="正在加载学情档案..." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: 10,
                background: 'var(--bg-layout)',
                borderRadius: 10,
                padding: 14,
                fontSize: 13,
              }}
            >
              <div>
                <span style={{ color: 'var(--text-tertiary)' }}>联系方式：</span>
                {profileData.student.phone || profileData.student.email || '—'}
              </div>
              <div>
                <span style={{ color: 'var(--text-tertiary)' }}>授权状态：</span>
                {profileData.student.auth_status === 'authorized'
                  ? `已授权（至 ${formatAdminDate(profileData.student.auth_expires_at)}）`
                  : profileData.student.auth_status === 'expired'
                    ? '已过期'
                    : '未授权'}
              </div>
              <div>
                <span style={{ color: 'var(--text-tertiary)' }}>负责老师：</span>
                {profileData.teachers.map((t) => t.display_name).join('、') || profileData.student.teacher_name || '—'}
              </div>
              <div>
                <span style={{ color: 'var(--text-tertiary)' }}>所在班级：</span>
                {profileData.classes.map((c) => c.name).join('、') || profileData.student.class_names.join('、') || '—'}
              </div>
            </div>

            <div>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>近期做题记录 ({profileData.recent_records.length})</h4>
              {profileData.recent_records.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>暂无做题记录</div>
              ) : (
                <div className="ia-table-wrap">
                  <table className="ia-table">
                    <thead>
                      <tr>
                        <th>试卷</th>
                        <th>科目</th>
                        <th>正确率</th>
                        <th>Band</th>
                        <th>提交时间</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profileData.recent_records.map((rec) => (
                        <tr key={rec.id}>
                          <td>{rec.test_title}</td>
                          <td>{getSubjectLabelZh(rec.subject)}</td>
                          <td>{rec.accuracy}%</td>
                          <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                            {rec.teacher_band_score ?? rec.band_score ?? '—'}
                          </td>
                          <td>{formatAdminDate(rec.submitted_at, true)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>作业任务 ({profileData.homework.length})</h4>
              {profileData.homework.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>暂无分配作业</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {profileData.homework.map((hw) => (
                    <div
                      key={`${hw.homework_id}-${hw.id}`}
                      style={{
                        border: '1px solid var(--border-light)',
                        borderRadius: 8,
                        padding: '10px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{hw.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                          {hw.resource_title} · 截止 {formatAdminDate(hw.due_at)}
                        </div>
                      </div>
                      <StatusBadge
                        label={hw.status === 'graded' ? '已批改' : hw.status === 'submitted' ? '已提交' : '待完成'}
                        tone={hw.status === 'graded' ? 'success' : hw.status === 'submitted' ? 'primary' : 'warning'}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </AdminDrawer>
    </div>
  )
}
