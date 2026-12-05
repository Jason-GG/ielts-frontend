import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { StudentHomeworkModal } from '../homework/StudentHomeworkModal'
import { BookingModal } from '../membership/BookingModal'
import { LoginModal } from '../membership/LoginModal'
import { MembershipModal } from '../membership/MembershipModal'

interface NavDropdownItem {
  label: string
  to: string
  hint?: string
}

interface NavItem {
  label: string
  to: string
  matchPrefix?: string
  hot?: boolean
  dropdown?: NavDropdownItem[]
}

const NAV_ITEMS: NavItem[] = [
  { label: '首页', to: '/' },
  {
    label: '雅思语料库',
    to: '/corpus/listening',
    matchPrefix: '/corpus',
    hot: true,
    dropdown: [
      { label: '听力语料库', to: '/corpus/listening', hint: '高频答案词拼写听写' },
      { label: '阅读语料库', to: '/corpus/reading', hint: '同义替换与核心词库' },
      { label: '审题训练', to: '/corpus/listening-training', hint: '填空预测与审题专项' },
    ],
  },
  {
    label: '口语题库',
    to: '/speaking',
    matchPrefix: '/speaking',
    dropdown: [
      { label: '口语题库', to: '/speaking', hint: 'Part 1/2/3 当季话题' },
      { label: '口语模考', to: '/speaking/mock', hint: '全真录音模拟演练' },
    ],
  },
  {
    label: '剑雅题库',
    to: '/bank/listening',
    matchPrefix: '/bank',
    dropdown: [
      { label: '听力 A/G', to: '/bank/listening', hint: 'C1–C21 + 9分达人' },
      { label: '阅读 A', to: '/bank/reading-a', hint: '学术类双栏原文精读' },
      { label: '阅读 G', to: '/bank/reading-g', hint: '培训类高频真题' },
      { label: '写作 A', to: '/bank/writing-a', hint: 'Task 1 / Task 2 范文' },
      { label: '写作 G', to: '/bank/writing-g', hint: '书信与大作文专项' },
      { label: '全文精听', to: '/bank/full-dictation', hint: '逐句精听磨耳朵' },
    ],
  },
  {
    label: '机经题库',
    to: '/jijing',
    matchPrefix: '/jijing',
    dropdown: [
      { label: '三科综合 Part 模考', to: '/jijing', hint: '听读写综合 Part 1–20' },
      { label: '听力', to: '/jijing/listening', hint: '高频预测听力机经' },
      { label: '阅读', to: '/jijing/reading', hint: '高频预测阅读机经' },
      { label: '写作', to: '/jijing/writing', hint: '高频预测写作题库' },
    ],
  },
  {
    label: '套题模考',
    to: '/sets/practice-a',
    matchPrefix: '/sets',
    dropdown: [
      { label: '单科套题练习 A', to: '/sets/practice-a', hint: '学术类分科计时' },
      { label: '单科套题练习 G', to: '/sets/practice-g', hint: '培训类分科计时' },
      { label: '三科全真模考 A', to: '/sets/full-mock-a', hint: '完整机考流程 A 类' },
      { label: '三科全真模考 G', to: '/sets/full-mock-g', hint: '完整机考流程 G 类' },
      { label: '单科机经模考', to: '/sets/generate', hint: '自由智能组卷' },
      { label: '三科机经真题 A', to: '/sets/jijing-a', hint: '机经三科全真卷' },
    ],
  },
  { label: '听阅自学营', to: '/self-study-camp' },
]

export function Header() {
  const location = useLocation()
  const [homeworkOpen, setHomeworkOpen] = useState(false)
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null)
  const [openMobileGroup, setOpenMobileGroup] = useState<string | null>(null)
  const mobileMenuOpen = mobileMenuPath === location.pathname
  const setMobileMenuOpen = (open: boolean) => {
    setMobileMenuPath(open ? location.pathname : null)
    if (!open) setOpenMobileGroup(null)
  }
  const {
    user,
    loginOpen,
    membershipOpen,
    bookingTarget,
    openLoginModal,
    closeLoginModal,
    openMembershipModal,
    closeMembershipModal,
    openBookingModal,
    closeBookingModal,
    logout,
  } = useAuth()

  const openOnboardingModal = () =>
    openBookingModal({
      serviceType: 'tutor_onboarding',
      title: '机构 / 独立老师入驻申请',
      planName: 'B2B 专属教学工作台与白标题库合作',
    })

  return (
    <header className="sticky top-0 z-40 border-b border-hairline/75 apple-glass-nav">
      <nav
        aria-label="主导航"
        className="mx-auto flex h-[52px] max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
      >
        {/* Dual-Tone Cobalt & Solar-Orange Brand Mark */}
        <Link to="/" className="group flex shrink-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#0066ff] via-[#0ea5e9] to-[#f97316] text-white shadow-[0_4px_12px_rgba(0,102,255,0.24)] transition-transform duration-200 group-hover:scale-105"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
              <circle cx="7.5" cy="12" r="3" fill="#ffffff" />
              <circle cx="16.5" cy="12" r="3" fill="#ffedd5" />
              <path d="M10.5 12h3" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-[14px] font-semibold tracking-[-0.02em] text-ink-900 whitespace-nowrap">
            点对点英语学习网
          </span>
        </Link>

        {/* Desktop Centered Navigation Links */}
        <ul className="hidden h-full items-stretch gap-0.5 lg:flex xl:gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isSectionActive =
              item.to === '/'
                ? location.pathname === '/'
                : item.matchPrefix
                  ? location.pathname.startsWith(item.matchPrefix)
                  : location.pathname === item.to

            return (
              <li key={item.label} className="group relative flex items-center">
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={`relative flex h-full items-center gap-1.5 px-2.5 text-[12.5px] tracking-[-0.01em] transition-colors xl:px-3 ${
                    isSectionActive
                      ? 'font-medium text-ink-900'
                      : 'font-normal text-ink-900/72 hover:text-ink-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.hot && (
                    <span className="rounded-full border border-accent-200 bg-accent-50 px-1.5 py-[1px] text-[10px] font-semibold leading-4 text-accent-600">
                      HOT
                    </span>
                  )}
                  {isSectionActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#0066ff] via-[#7c3aed] to-[#f97316]"
                    />
                  )}
                </NavLink>

                {item.dropdown && (
                  <div className="invisible pointer-events-none absolute left-1/2 top-full z-50 -translate-x-1/2 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:visible group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                    <ul className="apple-glass-dropdown min-w-[220px] rounded-2xl border border-hairline/80 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.12)]">
                      {item.dropdown.map((sub) => (
                        <li key={sub.to}>
                          <NavLink
                            to={sub.to}
                            end={sub.to === '/jijing' || sub.to === '/speaking'}
                            className={({ isActive }) =>
                              `group/item flex flex-col rounded-xl px-3.5 py-2 transition-colors ${
                                isActive
                                  ? 'bg-brand-50 text-brand-600'
                                  : 'text-ink-900 hover:bg-surface-alt'
                              }`
                            }
                          >
                            <span className="text-[13px] font-medium leading-tight">{sub.label}</span>
                            {sub.hint && (
                              <span className="mt-0.5 text-[11px] font-normal text-ink-500">
                                {sub.hint}
                              </span>
                            )}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            )
          })}
        </ul>

        {/* Right Streamlined Actions */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <Link
            to="/admin"
            data-testid="link-teacher-platform"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-ink-700 transition-colors hover:bg-surface-alt hover:text-brand-600"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <path d="M3 9h18M9 9v12" />
            </svg>
            教学管理平台
          </Link>

          <button
            type="button"
            onClick={openOnboardingModal}
            className="rounded-full px-2.5 py-1 text-[12px] font-normal text-ink-600 transition-colors hover:bg-surface-alt hover:text-ink-900"
          >
            机构/老师入驻
          </button>

          <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-hairline" />

          {user ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="btn-student-homework"
                onClick={() => setHomeworkOpen(true)}
                className="rounded-full border border-emerald-500/35 bg-emerald-50 px-3 py-1 text-[12px] font-medium text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white"
              >
                我的作业
              </button>
              <button
                type="button"
                onClick={openMembershipModal}
                className="flex items-center gap-1.5 rounded-full border border-hairline/80 bg-surface-alt px-3 py-1 text-[12px] font-medium text-ink-900 transition-colors hover:border-accent-300 hover:bg-accent-50"
              >
                <span className="max-w-[84px] truncate">{user.display_name}</span>
                {user.is_vip ? (
                  <span className="rounded-full bg-gradient-to-r from-[#f97316] to-[#ea580c] px-1.5 py-[1px] text-[10px] font-semibold text-white">
                    VIP
                  </span>
                ) : (
                  <span className="rounded-full border border-accent-200 bg-accent-50 px-1.5 py-[1px] text-[10px] font-medium text-accent-700">
                    开通会员
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => logout()}
                className="rounded-full px-2 py-1 text-[12px] text-ink-500 transition-colors hover:text-ink-900"
              >
                退出
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openLoginModal}
                className="rounded-full px-3 py-1 text-[12px] font-medium text-ink-900 transition-colors hover:bg-surface-alt"
              >
                登录
              </button>
              <button
                type="button"
                onClick={openMembershipModal}
                className="apple-pill-primary px-3.5 py-1 text-[12px]"
              >
                会员 / 注册
              </button>
            </div>
          )}
        </div>

        {/* Mobile Actions + Menu Toggle */}
        <div className="flex items-center gap-2 lg:hidden">
          {user ? (
            <button
              type="button"
              onClick={() => setHomeworkOpen(true)}
              className="rounded-full border border-brand-600/30 bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-600"
            >
              我的作业
            </button>
          ) : (
            <button
              type="button"
              onClick={openLoginModal}
              className="apple-pill-primary px-3 py-1 text-[11px]"
            >
              登录
            </button>
          )}
          <button
            type="button"
            data-testid="btn-mobile-menu"
            aria-label={mobileMenuOpen ? '关闭导航菜单' : '打开导航菜单'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-900 transition-colors hover:bg-surface-alt"
          >
            {mobileMenuOpen ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          data-testid="mobile-nav-drawer"
          className="border-t border-hairline/70 bg-white/95 px-5 pb-6 pt-3 backdrop-blur-xl lg:hidden"
        >
          <div className="flex flex-col divide-y divide-hairline/60">
            {NAV_ITEMS.map((item) => {
              const hasDropdown = Boolean(item.dropdown?.length)
              const expanded = openMobileGroup === item.label
              return (
                <div key={item.label} className="py-2.5">
                  {hasDropdown ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setOpenMobileGroup(expanded ? null : item.label)}
                        className="flex w-full items-center justify-between py-1 text-left text-[15px] font-medium text-ink-900"
                      >
                        <span className="flex items-center gap-2">
                          {item.label}
                          {item.hot && (
                            <span className="rounded-full border border-accent-200 bg-accent-50 px-1.5 py-[1px] text-[10px] font-semibold text-accent-600">
                              HOT
                            </span>
                          )}
                        </span>
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          className={`text-ink-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
                        >
                          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                      {expanded && (
                        <div className="mt-1.5 flex flex-col gap-1 pl-3">
                          {item.dropdown!.map((sub) => (
                            <NavLink
                              key={sub.to}
                              to={sub.to}
                              className={({ isActive }) =>
                                `rounded-xl px-3 py-2 text-[14px] ${
                                  isActive
                                    ? 'bg-brand-50 font-medium text-brand-600'
                                    : 'text-ink-700 hover:bg-surface-alt'
                                }`
                              }
                            >
                              {sub.label}
                            </NavLink>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `block py-1 text-[15px] font-medium ${
                          isActive ? 'text-brand-600' : 'text-ink-900'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  )}
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-hairline/70 pt-4">
            <Link
              to="/admin"
              className="rounded-full border border-hairline bg-surface-alt px-4 py-1.5 text-[13px] font-medium text-ink-900"
            >
              教学管理平台
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false)
                openOnboardingModal()
              }}
              className="rounded-full border border-hairline px-4 py-1.5 text-[13px] text-ink-700"
            >
              机构/老师入驻
            </button>
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    openMembershipModal()
                  }}
                  className="rounded-full bg-brand-50 px-4 py-1.5 text-[13px] font-medium text-brand-600"
                >
                  {user.display_name} · {user.is_vip ? 'VIP' : '开通会员'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    logout()
                  }}
                  className="rounded-full px-3 py-1.5 text-[13px] text-ink-500"
                >
                  退出登录
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  openMembershipModal()
                }}
                className="apple-pill-primary px-4 py-1.5 text-[13px]"
              >
                会员 / 注册
              </button>
            )}
          </div>
        </div>
      )}

      <LoginModal open={loginOpen} onClose={closeLoginModal} />
      <MembershipModal open={membershipOpen} onClose={closeMembershipModal} />
      <BookingModal target={bookingTarget} onClose={closeBookingModal} />
      <StudentHomeworkModal open={homeworkOpen} onClose={() => setHomeworkOpen(false)} />
    </header>
  )
}
