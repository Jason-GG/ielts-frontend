import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { adminApi } from '../../api/adminClient'
import { getAuthToken, setAuthToken } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import type {
  AdminBranding,
  AdminDashboardSummary,
  AdminInstitution,
  AdminModuleKey,
  AdminRole,
  AdminUserProfile,
} from '../../types/admin'
import { AdminLoginGate } from './AdminLoginGate'
import './admin.css'
import { getRoleLabelZh, getVisibleMenuItems, isAdminPortalRole } from './adminUtils'
import { AdminSidebarIcon, KpiCard, LoadingBlock, ToastBanner, type ToastState } from './components/AdminUI'
import { BrandingModule } from './modules/BrandingModule'
import { CampusAndQuotaModule } from './modules/CampusAndQuotaModule'
import { ClazzModule } from './modules/ClazzModule'
import { HomeworkModule } from './modules/HomeworkModule'
import { PaperModule } from './modules/PaperModule'
import { RecordModule } from './modules/RecordModule'
import { SchoolExamModule } from './modules/SchoolExamModule'
import { StudentModule } from './modules/StudentModule'
import { TeacherModule } from './modules/TeacherModule'

export function AdminPlatformPage() {
  const { module: routeModule } = useParams<{ module?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { user: studentAuthUser, refreshUser, logout: globalLogout } = useAuth()

  const [checkingAuth, setCheckingAuth] = useState(true)
  const [adminUser, setAdminUser] = useState<AdminUserProfile | null>(null)
  const [institutions, setInstitutions] = useState<AdminInstitution[]>([])
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<number | null>(null)
  const [branding, setBranding] = useState<AdminBranding | null>(null)
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null)

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activeModule, setActiveModule] = useState<AdminModuleKey>('clazz')
  const [breadcrumbDetail, setBreadcrumbDetail] = useState<string | null>(null)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [switchingRole, setSwitchingRole] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const userMenuRef = useRef<HTMLDivElement | null>(null)

  const showToast = useCallback((next: ToastState) => {
    setToast(next)
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 3200)
  }, [])

  const loadSummary = useCallback(async (instId?: number | null) => {
    try {
      const res = await adminApi.getDashboardSummary(instId)
      setSummary(res)
    } catch {
      // summary is optional telemetry; do not block modules
    }
  }, [])

  const bootstrapAdminSession = useCallback(async () => {
    const token = getAuthToken()
    if (!token) {
      setAdminUser(null)
      setCheckingAuth(false)
      return
    }
    setCheckingAuth(true)
    try {
      const me = await adminApi.getMe()
      if (!isAdminPortalRole(me.user.role)) {
        setAdminUser(null)
      } else {
        setAdminUser(me.user)
        const instList = me.institutions && me.institutions.length > 0 ? me.institutions : me.institution ? [me.institution] : []
        setInstitutions(instList)
        const initialInstId = me.user.institution_id ?? me.institution?.id ?? instList[0]?.id ?? null
        setSelectedInstitutionId(initialInstId)
        if (me.branding) setBranding(me.branding)
        await loadSummary(initialInstId)
      }
    } catch {
      setAdminUser(null)
    } finally {
      setCheckingAuth(false)
    }
  }, [loadSummary])

  useEffect(() => {
    bootstrapAdminSession()
  }, [bootstrapAdminSession])

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const visibleMenu = useMemo(() => getVisibleMenuItems(adminUser?.role), [adminUser?.role])

  // Sync active module with URL parameter and visible role permissions
  useEffect(() => {
    if (visibleMenu.length === 0) return
    const validKeys = new Set(visibleMenu.map((m) => m.key))
    if (routeModule && validKeys.has(routeModule as AdminModuleKey)) {
      setActiveModule(routeModule as AdminModuleKey)
      setBreadcrumbDetail(null)
    } else if (!validKeys.has(activeModule)) {
      setActiveModule(visibleMenu[0].key)
      setBreadcrumbDetail(null)
    }
  }, [routeModule, visibleMenu, activeModule])

  const basePrefix = location.pathname.startsWith('/teacher') ? '/teacher' : '/admin'

  function handleSelectMenu(key: AdminModuleKey) {
    setActiveModule(key)
    setBreadcrumbDetail(null)
    navigate(`${basePrefix}/${key}`, { replace: true })
  }

  async function handleRoleQuickSwitch(nextRole: AdminRole) {
    if (switchingRole) return
    setSwitchingRole(true)
    try {
      const res = await adminApi.demoLogin(nextRole)
      setAuthToken(res.token)
      await refreshUser()
      await bootstrapAdminSession()
      showToast({ type: 'success', message: `已切换至「${getRoleLabelZh(nextRole)}」视角` })
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : '切换角色失败' })
    } finally {
      setSwitchingRole(false)
    }
  }

  async function handleInstitutionChange(nextInstId: number | null) {
    setSelectedInstitutionId(nextInstId)
    await loadSummary(nextInstId)
    try {
      const b = await adminApi.getBranding(nextInstId)
      setBranding(b)
    } catch {
      // ignore branding load error on switch
    }
  }

  async function handleLogout() {
    setUserMenuOpen(false)
    await globalLogout()
    setAdminUser(null)
    setSummary(null)
    showToast({ type: 'info', message: '已退出教学管理平台' })
  }

  if (checkingAuth) {
    return (
      <div className="inst-admin-gate">
        <div className="ia-card" style={{ padding: '24px 40px', background: '#fff', borderRadius: 12 }}>
          <LoadingBlock label="正在验证教学管理平台权限..." />
        </div>
      </div>
    )
  }

  if (!adminUser || !isAdminPortalRole(adminUser.role)) {
    return (
      <AdminLoginGate
        currentStudentName={studentAuthUser && studentAuthUser.role === 'student' ? studentAuthUser.display_name : null}
        onAuthenticated={async () => {
          await refreshUser()
          await bootstrapAdminSession()
        }}
      />
    )
  }

  const currentMenuConfig = visibleMenu.find((m) => m.key === activeModule) || visibleMenu[0]
  const currentInstObj = institutions.find((i) => i.id === selectedInstitutionId)
  const brandTitle = branding?.brand_name || '教学管理平台'

  const groupedMenus = [
    { id: 'teaching', label: '教务与学情', items: visibleMenu.filter((m) => m.group === 'teaching') },
    { id: 'exam', label: '组卷与模考', items: visibleMenu.filter((m) => m.group === 'exam') },
    { id: 'operations', label: '机构与品牌', items: visibleMenu.filter((m) => m.group === 'operations') },
  ].filter((g) => g.items.length > 0)

  const refreshSummaryNow = () => {
    loadSummary(selectedInstitutionId)
  }

  return (
    <div className="inst-admin-layout" data-testid="admin-platform-shell">
      <ToastBanner toast={toast} />

      {/* Left Collapsible Sidebar */}
      <aside className={`ia-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`} data-testid="admin-sidebar">
        <div className="ia-sidebar-header">
          <div className="ia-logo-badge">
            {branding?.logo_url ? (
              <img src={branding.logo_url} alt={brandTitle} />
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <path d="M3 9h18M9 3v18" />
              </svg>
            )}
          </div>
          <span className="ia-logo-title" title={brandTitle}>
            {brandTitle}
          </span>
        </div>

        <nav className="ia-sidebar-menu" aria-label="教学管理导航">
          {groupedMenus.map((group) => (
            <div key={group.id}>
              <div className="ia-menu-group-label">{group.label}</div>
              {group.items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  data-testid={`link-nav-${item.key}`}
                  title={sidebarCollapsed ? item.name : undefined}
                  className={`ia-menu-item ${activeModule === item.key ? 'active' : ''}`}
                  onClick={() => handleSelectMenu(item.key)}
                >
                  <AdminSidebarIcon icon={item.icon} />
                  <span className="ia-menu-text">{item.name}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        {branding?.sidebar_promo_enabled && (
          <div className="ia-sidebar-promo">
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>
              {branding.sidebar_promo_title}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.45 }}>
              {branding.sidebar_promo_desc}
            </div>
            {branding.sidebar_promo_link && (
              <a
                href={branding.sidebar_promo_link}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-block',
                  marginTop: 8,
                  fontSize: 11,
                  fontWeight: 600,
                  color: '#fff',
                  background: 'var(--primary)',
                  padding: '3px 10px',
                  borderRadius: 999,
                  textDecoration: 'none',
                }}
              >
                {branding.sidebar_promo_cta || '了解详情'}
              </a>
            )}
          </div>
        )}

        <button
          type="button"
          className="ia-sidebar-toggle"
          onClick={() => setSidebarCollapsed((c) => !c)}
          aria-label={sidebarCollapsed ? '展开菜单' : '收起菜单'}
        >
          <span className="ia-toggle-badge">‹</span>
          <span className="ia-toggle-text">收起菜单</span>
        </button>
      </aside>

      {/* Main Content Shell */}
      <div className="ia-main">
        <header className="ia-topbar">
          <div className="ia-breadcrumb" data-testid="admin-breadcrumb">
            <button
              type="button"
              className="ia-breadcrumb-link"
              onClick={() => handleSelectMenu(visibleMenu[0].key)}
            >
              首页
            </button>
            <span>/</span>
            {breadcrumbDetail ? (
              <>
                <button
                  type="button"
                  className="ia-breadcrumb-link"
                  onClick={() => setBreadcrumbDetail(null)}
                >
                  {currentMenuConfig?.name}
                </button>
                <span>/</span>
                <span className="ia-breadcrumb-current">{breadcrumbDetail}</span>
              </>
            ) : (
              <span className="ia-breadcrumb-current">{currentMenuConfig?.name}</span>
            )}
          </div>

          <div className="ia-topbar-right">
            {/* Institution selector (Super Admin) or Institution badge */}
            {adminUser.role === 'admin' && institutions.length > 0 ? (
              <select
                className="ia-select-compact"
                aria-label="切换管理机构"
                value={selectedInstitutionId ? String(selectedInstitutionId) : ''}
                onChange={(e) => handleInstitutionChange(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">全部合作机构</option>
                {institutions.map((inst) => (
                  <option key={inst.id} value={String(inst.id)}>
                    {inst.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="ia-inst-pill">
                {currentInstObj?.name || adminUser.institution_name || '点对点示范校区'}
              </span>
            )}

            {/* Role indicator & quick demo role switcher */}
            <select
              className="ia-select-compact"
              data-testid="select-role-switcher"
              aria-label="快捷切换演示角色"
              disabled={switchingRole}
              value={adminUser.role}
              onChange={(e) => handleRoleQuickSwitch(e.target.value as AdminRole)}
            >
              <option value="admin">角色：超级管理员</option>
              <option value="campus_admin">角色：机构管理员</option>
              <option value="tutor">角色：授课教师</option>
            </select>

            <Link to="/" className="ia-btn-go-student" data-testid="btn-go-student-end">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
              去学生端
            </Link>

            {/* User dropdown */}
            <div ref={userMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="ia-user-trigger"
                onClick={() => setUserMenuOpen((o) => !o)}
              >
                <span className="ia-avatar">{adminUser.display_name.slice(0, 1)}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {adminUser.display_name}
                </span>
              </button>

              {userMenuOpen && (
                <div className="ia-dropdown-menu">
                  <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-lighter)', marginBottom: 4 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{adminUser.display_name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                      {adminUser.username} · {getRoleLabelZh(adminUser.role)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ia-dropdown-item"
                    onClick={() => {
                      setUserMenuOpen(false)
                      handleRoleQuickSwitch('admin')
                    }}
                  >
                    <span>切换为超级管理员</span>
                  </button>
                  <button
                    type="button"
                    className="ia-dropdown-item"
                    onClick={() => {
                      setUserMenuOpen(false)
                      handleRoleQuickSwitch('campus_admin')
                    }}
                  >
                    <span>切换为机构管理员</span>
                  </button>
                  <button
                    type="button"
                    className="ia-dropdown-item"
                    onClick={() => {
                      setUserMenuOpen(false)
                      handleRoleQuickSwitch('tutor')
                    }}
                  >
                    <span>切换为老师端</span>
                  </button>
                  <div style={{ height: 1, background: 'var(--border-lighter)', margin: '4px 0' }} />
                  <button type="button" className="ia-dropdown-item danger" onClick={handleLogout}>
                    <span>退出登录</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main className="ia-content">
          {/* Executive KPI Summary Strip */}
          {summary && (
            <div className="ia-kpi-grid" data-testid="admin-kpi-strip">
              <KpiCard
                label="在读学生 / 已授权"
                value={`${summary.total_students} / ${summary.authorized_students}`}
                sub={`未授权 ${summary.unauthorized_students} · 已过期 ${summary.expired_students}`}
                accentColor="#2D5CEC"
              />
              <KpiCard
                label="班级 / 教师"
                value={`${summary.total_classes} 班 / ${summary.total_teachers} 师`}
                sub={`作业完成率 ${summary.homework_completion_rate}% · 共 ${summary.total_homework} 份作业`}
                accentColor="#1A9D6D"
              />
              <KpiCard
                label="做题记录 / 模考场次"
                value={`${summary.total_records} / ${summary.total_school_exams}`}
                sub={`自定义套题 ${summary.total_papers} 套`}
                accentColor="#D4940A"
              />
              <KpiCard
                label="账号池 / 模考剩余"
                value={`${summary.license_remaining} 席 / ${summary.mock_quota_remaining} 次`}
                sub={`账号池已用 ${summary.license_used}/${summary.license_total} · 模考已用 ${summary.mock_quota_used}/${summary.mock_quota_total}`}
                accentColor="#5B6B8A"
              />
            </div>
          )}

          {/* Active Module */}
          {activeModule === 'clazz' && (
            <ClazzModule
              institutionId={selectedInstitutionId}
              onToast={showToast}
              onBreadcrumbDetailChange={setBreadcrumbDetail}
              onDataMutated={refreshSummaryNow}
            />
          )}
          {activeModule === 'teacher' && (
            <TeacherModule
              institutionId={selectedInstitutionId}
              onToast={showToast}
              onDataMutated={refreshSummaryNow}
            />
          )}
          {activeModule === 'student' && (
            <StudentModule
              institutionId={selectedInstitutionId}
              onToast={showToast}
              onDataMutated={refreshSummaryNow}
            />
          )}
          {activeModule === 'record' && (
            <RecordModule institutionId={selectedInstitutionId} onToast={showToast} />
          )}
          {activeModule === 'homework' && (
            <HomeworkModule
              institutionId={selectedInstitutionId}
              onToast={showToast}
              onDataMutated={refreshSummaryNow}
            />
          )}
          {activeModule === 'paper' && (
            <PaperModule
              institutionId={selectedInstitutionId}
              onToast={showToast}
              onDataMutated={refreshSummaryNow}
            />
          )}
          {activeModule === 'schoolExam' && (
            <SchoolExamModule
              institutionId={selectedInstitutionId}
              onToast={showToast}
              onDataMutated={refreshSummaryNow}
            />
          )}
          {(activeModule === 'campus' || activeModule === 'licensePool' || activeModule === 'mockQuota') && (
            <CampusAndQuotaModule
              mode={activeModule}
              institutionId={selectedInstitutionId}
              institutions={institutions}
              onSelectInstitution={(id) => {
                handleInstitutionChange(id)
                handleSelectMenu('clazz')
                showToast({ type: 'info', message: '已切换至该机构教务视图' })
              }}
              onToast={showToast}
              onDataMutated={refreshSummaryNow}
            />
          )}
          {activeModule === 'branding' && (
            <BrandingModule
              institutionId={selectedInstitutionId}
              onToast={showToast}
              onBrandingSaved={(saved) => setBranding(saved)}
            />
          )}
        </main>
      </div>
    </div>
  )
}
