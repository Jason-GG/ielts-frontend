import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminClient'
import { api, setAuthToken } from '../../api/client'
import type { AdminRole, AdminUserProfile } from '../../types/admin'

interface AdminLoginGateProps {
  currentStudentName?: string | null
  onAuthenticated: (token: string, user: AdminUserProfile) => Promise<void> | void
}

export function AdminLoginGate({ currentStudentName, onAuthenticated }: AdminLoginGateProps) {
  const [account, setAccount] = useState('super_admin')
  const [password, setPassword] = useState('admin123456')
  const [busyRole, setBusyRole] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handlePasswordLogin(e: FormEvent) {
    e.preventDefault()
    setBusyRole('password')
    setError(null)
    try {
      const res = await api.login({ account: account.trim(), password })
      if (!['admin', 'campus_admin', 'tutor'].includes(res.user.role)) {
        setError('当前账号为学生角色，请使用管理员/教师账号登录或点击下方一键角色体验。')
        return
      }
      setAuthToken(res.token)
      await onAuthenticated(res.token, {
        id: res.user.id,
        username: res.user.username,
        display_name: res.user.display_name,
        role: res.user.role,
        phone: res.user.phone,
        email: res.user.email,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查账号或密码')
    } finally {
      setBusyRole(null)
    }
  }

  async function handleDemoRole(role: AdminRole) {
    setBusyRole(role)
    setError(null)
    try {
      const res = await adminApi.demoLogin(role)
      setAuthToken(res.token)
      await onAuthenticated(res.token, res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : '一键体验登录失败，请确认后端服务已启动')
    } finally {
      setBusyRole(null)
    }
  }

  return (
    <div className="inst-admin-gate" data-testid="admin-login-gate">
      <div
        style={{
          width: '100%',
          maxWidth: 920,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          background: '#fff',
          borderRadius: 20,
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.08)',
          border: '1px solid var(--border-light)',
          overflow: 'hidden',
        }}
      >
        {/* Left multi-color luminous brand panel */}
        <div
          style={{
            padding: '36px 32px',
            background:
              'radial-gradient(ellipse 80% 60% at 95% 5%, rgba(249, 115, 22, 0.16), transparent 60%), radial-gradient(ellipse 70% 55% at 10% 95%, rgba(0, 102, 255, 0.14), transparent 60%), linear-gradient(155deg, #f8fafc 0%, #ffffff 50%, #fff7ed 100%)',
            color: '#0f1f3d',
            borderRight: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 24,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #0066ff 0%, #f97316 100%)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 18,
                  boxShadow: '0 6px 16px rgba(0, 102, 255, 0.24)',
                }}
              >
                教
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#0f1f3d' }}>教学管理平台</div>
                <div style={{ fontSize: 12, color: '#5b708f' }}>点对点雅思 · 智能教务科研 SaaS</div>
              </div>
            </div>

            <h1 style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.35, marginBottom: 12, color: '#0f1f3d' }}>
              一站式雅思班级、题库、作业与模考教务中心
            </h1>
            <p style={{ fontSize: 13, color: '#334866', lineHeight: 1.7 }}>
              支持多机构与分角色权限管控，涵盖班级与学员管理、授权账号池、真题做题记录与写作批改、作业布置追踪、自定义套题组卷、学校模考以及白标品牌定制。
            </p>

            <div style={{ marginTop: 24, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12 }}>
              {[
                { text: '班级与师生精细化管理', color: '#0066ff' },
                { text: '剑雅真题 + 语料库一键留作业', color: '#f97316' },
                { text: '做题答题卡与写作人工评阅', color: '#059669' },
                { text: '自定义套题组卷 & 学校全真模考', color: '#7c3aed' },
                { text: '专属 / 共享账号池与模考额度', color: '#0066ff' },
                { text: '机构白标 Logo 与侧栏宣传定制', color: '#f97316' },
              ].map((feat) => (
                <div
                  key={feat.text}
                  style={{
                    background: 'rgba(255, 255, 255, 0.92)',
                    border: '1px solid #e2e8f0',
                    color: '#1e3354',
                    borderRadius: 10,
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 2px 8px rgba(15, 31, 61, 0.04)',
                  }}
                >
                  <span style={{ color: feat.color, fontWeight: 700 }}>✓</span>
                  <span>{feat.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#5b708f' }}>
            <span>© 点对点英语学习网</span>
            <Link to="/" style={{ color: '#0066ff', fontWeight: 600, textDecoration: 'underline' }}>
              返回学生学习端 →
            </Link>
          </div>
        </div>

        {/* Right login panel */}
        <div style={{ padding: '36px 32px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
            登录教学管理平台
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>
            请使用机构管理员或教师账号登录，或使用下方一键角色体验
          </p>

          {currentStudentName && (
            <div
              style={{
                background: 'var(--warning-bg)',
                color: 'var(--warning)',
                border: '1px solid #F6E0A8',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 12,
                marginBottom: 16,
              }}
            >
              当前浏览器已登录学生账号「{currentStudentName}」，进入教学管理平台需切换为教师或管理员身份。
            </div>
          )}

          {error && (
            <div
              style={{
                background: 'var(--danger-bg)',
                color: 'var(--danger)',
                border: '1px solid #F5C2C2',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 12,
                marginBottom: 16,
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handlePasswordLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>管理员 / 教师账号</label>
              <input
                className="ia-input"
                required
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="请输入用户名 / 手机号 / 邮箱"
                style={{ height: 40, width: '100%' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>登录密码</label>
              <input
                className="ia-input"
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入登录密码"
                style={{ height: 40, width: '100%' }}
              />
            </div>

            <button
              type="submit"
              className="ia-btn ia-btn-primary"
              disabled={busyRole !== null}
              style={{ height: 42, width: '100%', fontSize: 14, marginTop: 4 }}
            >
              {busyRole === 'password' ? '正在登录...' : '账号密码登录'}
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              margin: '22px 0 14px',
              color: 'var(--text-tertiary)',
              fontSize: 12,
            }}
          >
            <span style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
            <span>快速演示 · 一键角色体验</span>
            <span style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <button
              type="button"
              data-testid="btn-demo-admin"
              disabled={busyRole !== null}
              onClick={() => handleDemoRole('admin')}
              className="ia-btn ia-btn-default"
              style={{ height: 'auto', padding: '10px 8px', flexDirection: 'column', gap: 2 }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>
                {busyRole === 'admin' ? '进入中...' : '超级管理员体验'}
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 400 }}>全机构 · 全部权限</span>
            </button>

            <button
              type="button"
              data-testid="btn-demo-campus-admin"
              disabled={busyRole !== null}
              onClick={() => handleDemoRole('campus_admin')}
              className="ia-btn ia-btn-default"
              style={{ height: 'auto', padding: '10px 8px', flexDirection: 'column', gap: 2 }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--success)' }}>
                {busyRole === 'campus_admin' ? '进入中...' : '机构管理员体验'}
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 400 }}>本校教务 · 账号池</span>
            </button>

            <button
              type="button"
              data-testid="btn-demo-tutor"
              disabled={busyRole !== null}
              onClick={() => handleDemoRole('tutor')}
              className="ia-btn ia-btn-default"
              style={{ height: 'auto', padding: '10px 8px', flexDirection: 'column', gap: 2 }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--warning)' }}>
                {busyRole === 'tutor' ? '进入中...' : '老师端体验'}
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 400 }}>带班 · 作业 · 批改</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
