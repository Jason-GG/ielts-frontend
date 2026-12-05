import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { adminApi } from '../../api/adminClient'
import { getAuthToken, setAuthToken } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import type {
  AdminBranding,
  AdminInstitution,
  AdminModuleKey,
  AdminRole,
  AdminUserProfile,
} from '../../types/admin'
import { AdminLoginGate } from './AdminLoginGate'
import './admin.css'
import { AdminLocaleContext, translateAdminText, type AdminLocale } from './adminI18n'
import { getRoleLabelZh, getVisibleMenuItems, isAdminPortalRole } from './adminUtils'
import { AdminSidebarIcon, LoadingBlock, ToastBanner, type ToastState } from './components/AdminUI'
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

  const [locale, setLocale] = useState<AdminLocale>('zh-CN')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activeModule, setActiveModule] = useState<AdminModuleKey>('clazz')
  const [breadcrumbDetail, setBreadcrumbDetail] = useState<string | null>(null)
  const [deepStudentId, setDeepStudentId] = useState<number | null>(null)
  const [assignStudentId, setAssignStudentId] = useState<number | null>(null)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [switchingRole, setSwitchingRole] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const userMenuRef = useRef<HTMLDivElement | null>(null)

  const t = useCallback((text: string) => translateAdminText(text, locale), [locale])

  const showToast = useCallback((next: ToastState) => {
    setToast(next)
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 3200)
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
      }
    } catch {
      setAdminUser(null)
    } finally {
      setCheckingAuth(false)
    }
  }, [])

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
    if (key !== 'student') setDeepStudentId(null)
    if (key !== 'homework') setAssignStudentId(null)
    navigate(`${basePrefix}/${key}`, { replace: true })
  }

  function handleOpenStudentDetail(studentId: number) {
    setDeepStudentId(studentId)
    setActiveModule('student')
    navigate(`${basePrefix}/student`, { replace: true })
  }

  function handleAssignHomeworkForStudent(studentId: number) {
    setAssignStudentId(studentId)
    setActiveModule('homework')
    navigate(`${basePrefix}/homework`, { replace: true })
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
    showToast({ type: 'info', message: '已退出教学管理平台' })
  }

  const localeValue = useMemo(() => ({ locale, setLocale, t }), [locale, t])

  if (checkingAuth) {
    return (
      <AdminLocaleContext.Provider value={localeValue}>
        <div className="inst-admin-gate">
          <div className="ia-card" style={{ padding: '24px 40px', background: '#fff', borderRadius: 12 }}>
            <LoadingBlock label="正在验证教学管理平台权限..." />
          </div>
        </div>
      </AdminLocaleContext.Provider>
    )
  }

  if (!adminUser || !isAdminPortalRole(adminUser.role)) {
    return (
      <AdminLocaleContext.Provider value={localeValue}>
        <AdminLoginGate
          currentStudentName={studentAuthUser && studentAuthUser.role === 'student' ? studentAuthUser.display_name : null}
          onAuthenticated={async () => {
            await refreshUser()
            await bootstrapAdminSession()
          }}
        />
      </AdminLocaleContext.Provider>
    )
  }

  const currentMenuConfig = visibleMenu.find((m) => m.key === activeModule) || visibleMenu[0]
  const brandTitle = branding?.brand_name || '教学管理平台'

  const coreMenus = visibleMenu.filter((m) => m.group === 'core')
  const adminMenus = visibleMenu.filter((m) => m.group === 'admin')

  return (
    <AdminLocaleContext.Provider value={localeValue}>
      <div className="inst-admin-layout" data-testid="admin-platform-shell">
        <ToastBanner toast={toast} />

        {/* Left Flat Collapsible Sidebar matching ieltspartner.com */}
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
              {t(brandTitle)}
            </span>
          </div>

          <nav className="ia-sidebar-menu" aria-label={t('教学管理导航')}>
            {coreMenus.map((item) => (
              <button
                key={item.key}
                type="button"
                data-testid={`link-nav-${item.key}`}
                title={sidebarCollapsed ? t(item.name) : undefined}
                className={`ia-menu-item ${activeModule === item.key ? 'active' : ''}`}
                onClick={() => handleSelectMenu(item.key)}
              >
                <AdminSidebarIcon icon={item.icon} />
                <span className="ia-menu-text">{t(item.name)}</span>
              </button>
            ))}

            {adminMenus.length > 0 && (
              <>
                <div className="ia-sidebar-divider" />
                {adminMenus.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    data-testid={`link-nav-${item.key}`}
                    title={sidebarCollapsed ? t(item.name) : undefined}
                    className={`ia-menu-item ${activeModule === item.key ? 'active' : ''}`}
                    onClick={() => handleSelectMenu(item.key)}
                  >
                    <AdminSidebarIcon icon={item.icon} />
                    <span className="ia-menu-text">{t(item.name)}</span>
                  </button>
                ))}
              </>
            )}
          </nav>

          {branding?.sidebar_promo_enabled && (
            <div className="ia-sidebar-promo">
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>
                {t(branding.sidebar_promo_title)}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.45 }}>
                {t(branding.sidebar_promo_desc)}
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
                  {t(branding.sidebar_promo_cta || '了解详情')}
                </a>
              )}
            </div>
          )}

          <button
            type="button"
            className="ia-sidebar-toggle"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? t('展开菜单') : t('收起菜单')}
          >
            <span className="ia-toggle-badge">‹</span>
            <span className="ia-toggle-text">{t('收起菜单')}</span>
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
                {t('首页')}
              </button>
              <span>/</span>
              {breadcrumbDetail ? (
                <>
                  <button
                    type="button"
                    className="ia-breadcrumb-link"
                    onClick={() => {
                      setBreadcrumbDetail(null)
                      setDeepStudentId(null)
                    }}
                  >
                    {t(currentMenuConfig?.name || '')}
                  </button>
                  <span>/</span>
                  <span className="ia-breadcrumb-current">{t(breadcrumbDetail)}</span>
                </>
              ) : (
                <span className="ia-breadcrumb-current">{t(currentMenuConfig?.name || '')}</span>
              )}
            </div>

            <div className="ia-topbar-right">
              {/* Language Switcher: 简体中文 / 繁體中文 */}
              <select
                className="ia-select-compact"
                data-testid="select-admin-locale"
                aria-label="界面语言"
                value={locale}
                onChange={(e) => setLocale(e.target.value as AdminLocale)}
              >
                <option value="zh-CN">简体中文</option>
                <option value="zh-TW">繁體中文</option>
              </select>

              {/* Institution selector (Super Admin) */}
              {adminUser.role === 'admin' && institutions.length > 0 && (
                <select
                  className="ia-select-compact"
                  aria-label={t('切换管理机构')}
                  value={selectedInstitutionId ? String(selectedInstitutionId) : ''}
                  onChange={(e) => handleInstitutionChange(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">{t('全部合作机构')}</option>
                  {institutions.map((inst) => (
                    <option key={inst.id} value={String(inst.id)}>
                      {inst.name}
                    </option>
                  ))}
                </select>
              )}

              {/* Quick Demo Role Switcher */}
              <select
                className="ia-select-compact"
                data-testid="select-role-switcher"
                aria-label={t('快捷切换演示角色')}
                disabled={switchingRole}
                value={adminUser.role}
                onChange={(e) => handleRoleQuickSwitch(e.target.value as AdminRole)}
              >
                <option value="admin">{t('超级管理员')}</option>
                <option value="campus_admin">{t('机构管理员')}</option>
                <option value="tutor">{t('独立老师')}</option>
              </select>

              <Link to="/" className="ia-btn-go-student" data-testid="btn-go-student-end">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                {t('去学生端')}
              </Link>

              {/* User handle + role pill + circular avatar */}
              <div ref={userMenuRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="ia-user-trigger"
                  onClick={() => setUserMenuOpen((o) => !o)}
                >
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {adminUser.display_name}
                  </span>
                  <span className="ia-role-pill">{t(getRoleLabelZh(adminUser.role))}</span>
                  <span className="ia-avatar">{adminUser.display_name.slice(0, 1)}</span>
                </button>

                {userMenuOpen && (
                  <div className="ia-dropdown-menu">
                    <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-lighter)', marginBottom: 4 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{adminUser.display_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                        {adminUser.username} · {t(getRoleLabelZh(adminUser.role))}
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
                      <span>{t('切换为超级管理员')}</span>
                    </button>
                    <button
                      type="button"
                      className="ia-dropdown-item"
                      onClick={() => {
                        setUserMenuOpen(false)
                        handleRoleQuickSwitch('campus_admin')
                      }}
                    >
                      <span>{t('切换为机构管理员')}</span>
                    </button>
                    <button
                      type="button"
                      className="ia-dropdown-item"
                      onClick={() => {
                        setUserMenuOpen(false)
                        handleRoleQuickSwitch('tutor')
                      }}
                    >
                      <span>{t('切换为老师端')}</span>
                    </button>
                    <div style={{ height: 1, background: 'var(--border-lighter)', margin: '4px 0' }} />
                    <button type="button" className="ia-dropdown-item danger" onClick={handleLogout}>
                      <span>{t('退出登录')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Clean Scrollable Workspace Body (No heavy global 4-KPI banner) */}
          <main className="ia-content">
            {activeModule === 'clazz' && (
              <ClazzModule
                institutionId={selectedInstitutionId}
                onToast={showToast}
                onBreadcrumbDetailChange={setBreadcrumbDetail}
                onOpenStudentDetail={handleOpenStudentDetail}
              />
            )}
            {activeModule === 'teacher' && (
              <TeacherModule institutionId={selectedInstitutionId} onToast={showToast} />
            )}
            {activeModule === 'student' && (
              <StudentModule
                institutionId={selectedInstitutionId}
                initialDetailStudentId={deepStudentId}
                onClearInitialDetail={() => setDeepStudentId(null)}
                onBreadcrumbDetailChange={setBreadcrumbDetail}
                onAssignHomework={handleAssignHomeworkForStudent}
                onToast={showToast}
              />
            )}
            {activeModule === 'record' && (
              <RecordModule
                institutionId={selectedInstitutionId}
                onOpenStudentDetail={handleOpenStudentDetail}
                onToast={showToast}
              />
            )}
            {activeModule === 'homework' && (
              <HomeworkModule
                institutionId={selectedInstitutionId}
                initialAssignStudentId={assignStudentId}
                onClearInitialAssign={() => setAssignStudentId(null)}
                onBreadcrumbDetailChange={setBreadcrumbDetail}
                onToast={showToast}
              />
            )}
            {activeModule === 'paper' && (
              <PaperModule institutionId={selectedInstitutionId} onToast={showToast} />
            )}
            {activeModule === 'schoolExam' && (
              <SchoolExamModule
                institutionId={selectedInstitutionId}
                onBreadcrumbDetailChange={setBreadcrumbDetail}
                onToast={showToast}
              />
            )}
            {(activeModule === 'campus' || activeModule === 'licensePool' || activeModule === 'mockQuota') && (
              <CampusAndQuotaModule
                mode={activeModule}
                userRole={adminUser.role as AdminRole}
                institutionId={selectedInstitutionId}
                institutions={institutions}
                onSelectInstitution={(id) => {
                  handleInstitutionChange(id)
                  handleSelectMenu('clazz')
                  showToast({ type: 'info', message: '已切换至该机构教务视图' })
                }}
                onToast={showToast}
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
    </AdminLocaleContext.Provider>
  )
}
