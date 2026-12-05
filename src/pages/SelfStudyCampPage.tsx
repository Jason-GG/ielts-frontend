import { Breadcrumb } from '../components/common/Breadcrumb'
import { useAuth } from '../context/AuthContext'

const STEPS = ['先诊断', '抢分规划', '每日反馈', '自习室', '结营诊断', '自己走']

export function SelfStudyCampPage() {
  const { openBookingModal } = useAuth()

  return (
    <div>
      <Breadcrumb current="听阅自学营" />
      <section className="rounded-3xl bg-obsidian p-8 text-white shadow-[0_12px_36px_rgba(0,0,0,0.08)] sm:p-10">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/55">SELF-STUDY CAMP</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">我为什么劝你自学</h1>
        <p className="mt-2 max-w-xl text-sm text-white/75">刘夏来 · 4 周 / 6 步学习方法</p>
      </section>
      <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((step, i) => (
          <div
            key={step}
            className="rounded-2xl border border-hairline/80 bg-surface p-4 text-center text-sm font-medium text-ink-900 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
          >
            <div className="mx-auto mb-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-obsidian text-xs font-semibold text-white">
              {i + 1}
            </div>
            {step}
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-hairline/80 bg-surface p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <h3 className="text-sm font-semibold text-ink-900">先诊断</h3>
          <p className="mt-1 text-xs text-ink-400 line-through">原价 ¥428</p>
          <p className="mt-0.5 text-2xl font-semibold tracking-tight text-ink-900">¥198</p>
        </div>
        <div className="rounded-2xl border border-hairline/80 bg-surface p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <h3 className="text-sm font-semibold text-ink-900">报自学营 · 听阅双科</h3>
          <p className="mt-1 text-xs text-ink-500">含 4 周系统规划与助教跟进</p>
          <p className="mt-0.5 text-2xl font-semibold tracking-tight text-ink-900">¥1,700</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() =>
          openBookingModal({
            serviceType: 'self_study_camp',
            title: '咨询刘夏来听阅自学营',
            planName: '听阅双科 4 周自学营 / 1v1 学情诊断',
          })
        }
        className="apple-pill-primary mt-6 px-7 py-2.5 text-sm font-medium"
      >
        立即咨询
      </button>
    </div>
  )
}
