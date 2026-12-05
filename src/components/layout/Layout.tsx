import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Footer } from './Footer'
import { Header } from './Header'

export function Layout() {
  const location = useLocation()
  const { openBookingModal } = useAuth()
  const isHome = location.pathname === '/'

  return (
    <div className={`flex min-h-screen flex-col ${isHome ? 'bg-white' : 'bg-surface-alt'}`}>
      <Header />
      {isHome ? (
        <main className="w-full flex-1 bg-white">
          <Outlet />
        </main>
      ) : (
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      )}
      <Footer />
      <button
        type="button"
        onClick={() =>
          openBookingModal({
            serviceType: 'self_study_camp',
            title: '在线咨询题库客服 Candy',
            planName: '会员权益 / 课程规划 / 异常反馈答疑',
          })
        }
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full border border-white/15 bg-ink-900/90 px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_10px_30px_rgba(0,0,0,0.18)] backdrop-blur-md transition-all hover:bg-brand-600 hover:shadow-[0_12px_32px_rgba(0,113,227,0.3)]"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        <span>咨询客服</span>
      </button>
    </div>
  )
}
