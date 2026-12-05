import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { StudentHomeworkModal } from '../homework/StudentHomeworkModal'
import { BookingModal } from '../membership/BookingModal'
import { LoginModal } from '../membership/LoginModal'
import { MembershipModal } from '../membership/MembershipModal'

const NAV_ITEMS: {
  label: string
  to: string
  matchPrefix?: string
  hot?: boolean
  dropdown?: { label: string; to: string }[]
}[] = [
  { label: '首页', to: '/' },
  {
    label: '雅思语料库',
    to: '/corpus/listening',
    matchPrefix: '/corpus',
    hot: true,
    dropdown: [
      { label: '听力语料库', to: '/corpus/listening' },
      { label: '阅读语料库', to: '/corpus/reading' },
      { label: '审题训练', to: '/corpus/listening-training' },
    ],
  },
  {
    label: '口语题库',
    to: '/speaking',
    dropdown: [
      { label: '口语题库', to: '/speaking' },
      { label: '口语模考', to: '/speaking/mock' },
    ],
  },
  {
    label: '剑雅题库',
    to: '/bank/listening',
    dropdown: [
      { label: '听力 A/G', to: '/bank/listening' },
      { label: '阅读 A', to: '/bank/reading-a' },
      { label: '阅读 G', to: '/bank/reading-g' },
      { label: '写作 A', to: '/bank/writing-a' },
      { label: '写作 G', to: '/bank/writing-g' },
      { label: '全文精听', to: '/bank/full-dictation' },
    ],
  },
  {
    label: '机经题库',
    to: '/jijing',
    matchPrefix: '/jijing',
    dropdown: [
      { label: '三科综合 Part 模考', to: '/jijing' },
      { label: '听力', to: '/jijing/listening' },
      { label: '阅读', to: '/jijing/reading' },
      { label: '写作', to: '/jijing/writing' },
    ],
  },
  {
    label: '套题模考',
    to: '/sets/practice-a',
    dropdown: [
      { label: '单科套题练习 A', to: '/sets/practice-a' },
      { label: '单科套题练习 G', to: '/sets/practice-g' },
      { label: '三科全真模考 A', to: '/sets/full-mock-a' },
      { label: '三科全真模考 G', to: '/sets/full-mock-g' },
      { label: '单科机经模考', to: '/sets/generate' },
      { label: '三科机经真题 A', to: '/sets/jijing-a' },
    ],
  },
  { label: '听阅自学营', to: '/self-study-camp' },
]

export function Header() {
  const location = useLocation()
  const [homeworkOpen, setHomeworkOpen] = useState(false)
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

  return (
    <header className="sticky top-0 z-40 bg-surface shadow-sm">
      <div className="mx-auto flex h-[70px] max-w-[1300px] items-center justify-between px-[70px]">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
            点
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-ink-900">点对点英语学习网</div>
            <div className="text-[11px] text-ink-400">让雅思学习更简单</div>
          </div>
        </Link>
        <div className="flex items-center gap-2.5">
          <Link
            to="/admin"
            data-testid="link-teacher-platform"
            className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18M9 3v18" />
            </svg>
            教学管理平台
          </Link>
          <button
            type="button"
            onClick={() =>
              openBookingModal({
                serviceType: 'tutor_onboarding',
                title: '机构 / 独立老师入驻申请',
                planName: 'B2B 专属教学工作台与白标题库合作',
              })
            }
            className="rounded-full bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            机构/老师入驻
          </button>
        </div>
      </div>
      <nav className="border-y border-ink-400/10 bg-surface">
        <div className="mx-auto flex h-[56px] max-w-[1300px] items-center justify-between px-[70px] text-sm font-medium text-ink-800">
          <ul className="flex h-full items-stretch">
            {NAV_ITEMS.map((item) => (
              <li key={item.label} className="group relative flex items-center">
                <NavLink
                  to={item.to}
                  className={({ isActive }) => {
                    const active = isActive || (item.matchPrefix ? location.pathname.startsWith(item.matchPrefix) : false)
                    return `flex h-full items-center gap-1.5 px-4 ${active ? 'font-semibold text-ink-900' : 'text-ink-600 hover:text-ink-900'}`
                  }}
                >
                  {item.label}
                  {item.hot && (
                    <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold leading-4 text-white">
                      hot
                    </span>
                  )}
                </NavLink>
                {item.dropdown && (
                  <ul className="absolute left-0 top-full hidden min-w-[180px] flex-col rounded-2xl border border-ink-400/10 bg-surface py-2 text-ink-800 shadow-lg group-hover:flex">
                    {item.dropdown.map((sub) => (
                      <li key={sub.to}>
                        <NavLink
                          to={sub.to}
                          className={({ isActive }) =>
                            `mx-2 block rounded-full px-4 py-2 text-sm hover:bg-surface-alt ${isActive ? 'font-semibold text-ink-900' : ''}`
                          }
                        >
                          {sub.label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <button
                  type="button"
                  data-testid="btn-student-homework"
                  onClick={() => setHomeworkOpen(true)}
                  className="rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                >
                  我的作业
                </button>
                <button
                  type="button"
                  onClick={openMembershipModal}
                  className="flex items-center gap-2 rounded-full bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                >
                  <span>{user.display_name}</span>
                  {user.is_vip ? (
                    <span className="rounded-full bg-accent-500 px-2 py-0.5 text-[10px] text-white">VIP</span>
                  ) : (
                    <span className="rounded-full bg-ink-400/20 px-2 py-0.5 text-[10px] text-ink-600">开通会员</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="rounded-full border border-ink-900/15 px-3 py-1 text-xs text-ink-600 hover:bg-surface-alt"
                >
                  退出
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={openLoginModal}
                  className="rounded-full border border-ink-900/15 px-4 py-1.5 text-ink-800 hover:bg-surface-alt"
                >
                  登录
                </button>
                <button
                  type="button"
                  onClick={openMembershipModal}
                  className="rounded-full bg-accent-500 px-4 py-1.5 text-white hover:bg-accent-600"
                >
                  会员 / 注册
                </button>
              </>
            )}
          </div>
        </div>
      </nav>
      <LoginModal open={loginOpen} onClose={closeLoginModal} />
      <MembershipModal open={membershipOpen} onClose={closeMembershipModal} />
      <BookingModal target={bookingTarget} onClose={closeBookingModal} />
      <StudentHomeworkModal open={homeworkOpen} onClose={() => setHomeworkOpen(false)} />
    </header>
  )
}
