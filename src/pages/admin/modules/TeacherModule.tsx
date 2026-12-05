import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type { AdminTeacher, TeacherPermissions } from '../../../types/admin'
import { formatAdminDate, getRoleLabelZh } from '../adminUtils'
import {
  AdminModal,
  EmptyState,
  KpiCard,
  LoadingBlock,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface TeacherModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function TeacherModule({ institutionId, onToast, onDataMutated }: TeacherModuleProps) {
  const [teachers, setTeachers] = useState<AdminTeacher[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  // Create / Edit modal
  const [editOpen, setEditOpen] = useState(false)
  const [editing, setEditing] = useState<AdminTeacher | null>(null)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'tutor' | 'campus_admin'>('tutor')
  const [perms, setPerms] = useState<TeacherPermissions>({
    can_authorize: true,
    can_add_student: true,
    can_manage_papers: true,
  })
  const [saving, setSaving] = useState(false)

  // Permission modal
  const [permTarget, setPermTarget] = useState<AdminTeacher | null>(null)
  const [permDraft, setPermDraft] = useState<TeacherPermissions>({
    can_authorize: true,
    can_add_student: true,
    can_manage_papers: true,
  })

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<AdminTeacher | null>(null)
  const [resetResultPassword, setResetResultPassword] = useState<string | null>(null)

  const loadTeachers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminApi.listTeachers({
        q: keyword.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        institution_id: institutionId,
      })
      setTeachers(res.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载教师列表失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, keyword, statusFilter, onToast])

  useEffect(() => {
    loadTeachers()
  }, [loadTeachers])

  function openCreate() {
    setEditing(null)
    setUsername('')
    setDisplayName('')
    setPhone('')
    setEmail('')
    setPassword('ielts123456')
    setRole('tutor')
    setPerms({ can_authorize: true, can_add_student: true, can_manage_papers: true })
    setEditOpen(true)
  }

  function openEdit(t: AdminTeacher) {
    setEditing(t)
    setUsername(t.username)
    setDisplayName(t.display_name)
    setPhone(t.phone || '')
    setEmail(t.email || '')
    setPassword('')
    setRole(t.role === 'campus_admin' ? 'campus_admin' : 'tutor')
    setPerms({ ...t.permissions })
    setEditOpen(true)
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!displayName.trim()) return
    setSaving(true)
    try {
      if (editing) {
        await adminApi.updateTeacher(editing.id, {
          display_name: displayName.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          role,
          permissions: perms,
        })
        onToast({ type: 'success', message: '教师信息已更新' })
      } else {
        const res = await adminApi.createTeacher({
          username: username.trim(),
          display_name: displayName.trim(),
          password: password.trim() || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          role,
          permissions: perms,
          institution_id: institutionId,
        })
        onToast({
          type: 'success',
          message: res.temp_password
            ? `教师已创建，初始密码：${res.temp_password}`
            : `教师「${displayName.trim()}」已创建`,
        })
      }
      setEditOpen(false)
      await loadTeachers()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存教师失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleActive(t: AdminTeacher) {
    const nextActive = !t.is_active
    try {
      await adminApi.updateTeacher(t.id, {
        is_active: nextActive,
        status: nextActive ? 'active' : 'disabled',
      })
      onToast({
        type: 'success',
        message: nextActive ? `已启用教师「${t.display_name}」` : `已停用教师「${t.display_name}」`,
      })
      await loadTeachers()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新状态失败' })
    }
  }

  async function handleSavePermissions() {
    if (!permTarget) return
    setSaving(true)
    try {
      await adminApi.updateTeacher(permTarget.id, { permissions: permDraft })
      onToast({ type: 'success', message: `已更新「${permTarget.display_name}」的操作权限` })
      setPermTarget(null)
      await loadTeachers()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存权限失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleResetPassword() {
    if (!resetTarget) return
    setSaving(true)
    try {
      const res = await adminApi.resetTeacherPassword(resetTarget.id)
      setResetResultPassword(res.new_password)
      onToast({ type: 'success', message: '教师密码已重置' })
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '重置密码失败' })
    } finally {
      setSaving(false)
    }
  }

  async function copyPassword(pw: string) {
    try {
      await navigator.clipboard.writeText(pw)
      onToast({ type: 'info', message: '新密码已复制到剪贴板' })
    } catch {
      onToast({ type: 'info', message: `请手动复制密码：${pw}` })
    }
  }

  const activeCount = teachers.filter((t) => t.is_active).length

  return (
    <div data-testid="teacher-module">
      <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard label="教师总数" value={teachers.length} sub={`启用中 ${activeCount} 人`} accentColor="#2D5CEC" />
        <KpiCard
          label="可授权教师"
          value={teachers.filter((t) => t.permissions.can_authorize).length}
          sub="拥有学员授权权限"
          accentColor="#1A9D6D"
        />
        <KpiCard
          label="套题管理权限"
          value={teachers.filter((t) => t.permissions.can_manage_papers).length}
          sub="可自定义组卷与发布模考"
          accentColor="#D4940A"
        />
      </div>

      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-filters">
            <input
              className="ia-input"
              placeholder="搜索教师姓名 / 用户名 / 手机号"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 240 }}
            />
            <select
              className="ia-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="按教师状态筛选"
            >
              <option value="all">全部账号状态</option>
              <option value="active">正常启用</option>
              <option value="disabled">已停用</option>
            </select>
          </div>
          <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
            + 新增教师
          </button>
        </div>

        {loading ? (
          <LoadingBlock label="加载教师列表..." />
        ) : teachers.length === 0 ? (
          <EmptyState
            title="暂无教师记录"
            description="点击右上角「新增教师」创建授课老师账号并配置教学权限"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
                + 新增教师
              </button>
            }
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>教师姓名</th>
                  <th>登录账号 / 联系方式</th>
                  <th>角色</th>
                  <th>带班 / 学生</th>
                  <th>操作权限</th>
                  <th>状态</th>
                  <th>创建时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((t) => (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600 }}>{t.display_name}</td>
                    <td>
                      <div>{t.username}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                        {t.phone || t.email || '—'}
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        label={getRoleLabelZh(t.role)}
                        tone={t.role === 'campus_admin' ? 'primary' : 'neutral'}
                      />
                    </td>
                    <td>
                      {t.class_count} 班 / {t.student_count} 人
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {t.permissions.can_authorize && (
                          <span className="ia-badge ia-badge-primary">授权权限</span>
                        )}
                        {t.permissions.can_add_student && (
                          <span className="ia-badge ia-badge-success">添加学生</span>
                        )}
                        {t.permissions.can_manage_papers && (
                          <span className="ia-badge ia-badge-warning">套题管理</span>
                        )}
                        {!t.permissions.can_authorize &&
                          !t.permissions.can_add_student &&
                          !t.permissions.can_manage_papers && (
                            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>基础查看</span>
                          )}
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        label={t.is_active ? '启用中' : '已停用'}
                        tone={t.is_active ? 'success' : 'danger'}
                      />
                    </td>
                    <td>{formatAdminDate(t.created_at)}</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        <button type="button" className="ia-btn-link" onClick={() => openEdit(t)}>
                          编辑
                        </button>
                        <button
                          type="button"
                          className="ia-btn-link"
                          onClick={() => {
                            setPermTarget(t)
                            setPermDraft({ ...t.permissions })
                          }}
                        >
                          权限
                        </button>
                        <button
                          type="button"
                          className="ia-btn-link"
                          onClick={() => {
                            setResetTarget(t)
                            setResetResultPassword(null)
                          }}
                        >
                          重置密码
                        </button>
                        <button
                          type="button"
                          className={`ia-btn-link ${t.is_active ? 'danger' : ''}`}
                          onClick={() => handleToggleActive(t)}
                        >
                          {t.is_active ? '停用' : '启用'}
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

      {/* Create / Edit Teacher Modal */}
      <AdminModal
        open={editOpen}
        title={editing ? '编辑教师信息' : '新增教师账号'}
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setEditOpen(false)}>
              取消
            </button>
            <button type="submit" form="teacher-edit-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? '保存中...' : '保存'}
            </button>
          </>
        }
      >
        <form id="teacher-edit-form" onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">教师姓名 *</label>
              <input
                className="ia-input"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：林老师"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">登录用户名 *</label>
              <input
                className="ia-input"
                required
                disabled={editing !== null}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="例如：teacher_lin"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">手机号</label>
              <input
                className="ia-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="选填"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">邮箱</label>
              <input
                className="ia-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="选填"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">账号角色</label>
              <select
                className="ia-select"
                value={role}
                onChange={(e) => setRole(e.target.value as 'tutor' | 'campus_admin')}
              >
                <option value="tutor">授课教师 (tutor)</option>
                <option value="campus_admin">机构管理员 (campus_admin)</option>
              </select>
            </div>
            {!editing && (
              <div className="ia-form-group">
                <label className="ia-form-label">初始密码</label>
                <input
                  className="ia-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="默认 ielts123456"
                />
              </div>
            )}
          </div>

          <div className="ia-form-group">
            <label className="ia-form-label">细粒度权限配置</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
              {(
                [
                  { key: 'can_authorize', label: '授权权限（允许为名下学生开通 / 回收题库授权）' },
                  { key: 'can_add_student', label: '添加学生（允许新建、绑定和批量导入学生）' },
                  { key: 'can_manage_papers', label: '套题管理（允许自定义组卷与发布学校模考）' },
                ] as const
              ).map((item) => (
                <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={perms[item.key]}
                    onChange={(e) => setPerms((p) => ({ ...p, [item.key]: e.target.checked }))}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </form>
      </AdminModal>

      {/* Dedicated Permission Modal */}
      <AdminModal
        open={permTarget !== null}
        title={`配置权限 · ${permTarget?.display_name || ''}`}
        onClose={() => setPermTarget(null)}
        maxWidth={460}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setPermTarget(null)}>
              取消
            </button>
            <button type="button" className="ia-btn ia-btn-primary" disabled={saving} onClick={handleSavePermissions}>
              {saving ? '保存中...' : '保存权限'}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(
            [
              {
                key: 'can_authorize',
                title: '授权权限',
                desc: '允许消耗机构账号池为学生开通或回收学习授权',
              },
              {
                key: 'can_add_student',
                title: '添加学生',
                desc: '允许新增学生账号、绑定平台已有学生或批量导入',
              },
              {
                key: 'can_manage_papers',
                title: '套题管理',
                desc: '允许使用真题 Section 自由组卷与配置学校模考',
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 12,
                padding: '12px 14px',
                borderRadius: 10,
                border: '1px solid var(--border-light)',
                background: permDraft[item.key] ? 'var(--primary-subtle)' : '#fff',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{item.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={permDraft[item.key]}
                onChange={(e) => setPermDraft((p) => ({ ...p, [item.key]: e.target.checked }))}
                style={{ marginTop: 4 }}
              />
            </label>
          ))}
        </div>
      </AdminModal>

      {/* Reset Password Modal */}
      <AdminModal
        open={resetTarget !== null}
        title={`重置教师密码 · ${resetTarget?.display_name || ''}`}
        onClose={() => setResetTarget(null)}
        maxWidth={440}
        footer={
          resetResultPassword ? (
            <button type="button" className="ia-btn ia-btn-primary" onClick={() => setResetTarget(null)}>
              完成
            </button>
          ) : (
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setResetTarget(null)}>
                取消
              </button>
              <button type="button" className="ia-btn ia-btn-primary" disabled={saving} onClick={handleResetPassword}>
                {saving ? '重置中...' : '确认重置密码'}
              </button>
            </>
          )
        }
      >
        {resetResultPassword ? (
          <div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              已为教师「{resetTarget?.display_name}」生成新密码，请复制发送给对方：
            </p>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 14px',
                borderRadius: 10,
                background: 'var(--primary-bg)',
                border: '1px solid var(--primary-light)',
              }}
            >
              <code style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary)' }}>{resetResultPassword}</code>
              <button
                type="button"
                className="ia-btn ia-btn-primary ia-btn-sm"
                onClick={() => copyPassword(resetResultPassword)}
              >
                一键复制
              </button>
            </div>
          </div>
        ) : (
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            确定重置教师「{resetTarget?.display_name}（{resetTarget?.username}）」的登录密码吗？重置后系统将生成新的临时密码。
          </p>
        )}
      </AdminModal>
    </div>
  )
}
