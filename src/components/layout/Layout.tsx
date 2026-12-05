import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Footer } from './Footer'
import { Header } from './Header'

export function Layout() {
  const location = useLocation()
  const { openBookingModal } = useAuth()
  const isHome = location.pathname === '/'

  return (
    <div className={`flex min-h-screen flex-col ${isHome ? 'bg-white' : 'bg-surface-alt sci-grid-bg'}`}>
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
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full border border-white/40 bg-gradient-to-r from-[#f97316] to-[#ea580c] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_10px_28px_rgba(249,115,22,0.32)] backdrop-blur-md transition-all hover:brightness-105 hover:shadow-[0_14px_34px_rgba(249,115,22,0.42)]"
      >
        <span className="h-2 w-2 rounded-full bg-[#fef08a] shadow-[0_0_8px_#fef08a]" />
        <span>咨询客服</span>
      </button>
    </div>
  )
}
