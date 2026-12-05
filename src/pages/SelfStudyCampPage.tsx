import { Breadcrumb } from '../components/common/Breadcrumb'
import { useAuth } from '../context/AuthContext'

const STEPS = ['先诊断', '抢分规划', '每日反馈', '自习室', '结营诊断', '自己走']

export function SelfStudyCampPage() {
  const { openBookingModal } = useAuth()

  return (
    <div>
      <Breadcrumb current="听阅自学营" />
      <section className="sci-banner relative overflow-hidden rounded-3xl p-8 text-ink-900 sm:p-10">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0066ff] via-[#f97316] to-[#10b981]"
        />
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-accent-600">
          // SELF-STUDY CAMP
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-ink-900 sm:text-3xl">
          我为什么劝你自学
        </h1>
        <p className="mt-2 max-w-xl text-sm text-ink-600">刘夏来 · 4 周 / 6 步科学学习方法</p>
      </section>
      <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((step, i) => {
          const stepGradients = [
            'from-[#0066ff] to-[#0ea5e9] shadow-[0_4px_12px_rgba(0,102,255,0.22)]',
            'from-[#f97316] to-[#ea580c] shadow-[0_4px_12px_rgba(249,115,22,0.24)]',
            'from-[#10b981] to-[#059669] shadow-[0_4px_12px_rgba(16,185,129,0.22)]',
            'from-[#7c3aed] to-[#6d28d9] shadow-[0_4px_12px_rgba(124,58,237,0.22)]',
            'from-[#0066ff] to-[#0ea5e9] shadow-[0_4px_12px_rgba(0,102,255,0.22)]',
            'from-[#f97316] to-[#ea580c] shadow-[0_4px_12px_rgba(249,115,22,0.24)]',
          ]
          return (
            <div
              key={step}
              className="rounded-2xl border border-hairline/80 bg-surface p-4 text-center text-sm font-medium text-ink-900 shadow-[0_4px_14px_rgba(15,31,61,0.04)]"
            >
              <div
                className={`mx-auto mb-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br font-mono text-xs font-semibold text-white ${stepGradients[i % stepGradients.length]}`}
              >
                {i + 1}
              </div>
              {step}
            </div>
          )
        })}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-brand-200/80 bg-surface p-6 shadow-[0_2px_12px_rgba(0,102,255,0.04)]">
          <h3 className="text-sm font-semibold text-ink-900">先诊断</h3>
          <p className="mt-1 text-xs text-ink-400 line-through">原价 ¥428</p>
          <p className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-brand-600">¥198</p>
        </div>
        <div className="rounded-2xl border border-accent-200/85 bg-gradient-to-br from-[#fff7ed]/60 to-[#ffffff] p-6 shadow-[0_2px_12px_rgba(249,115,22,0.06)]">
          <h3 className="text-sm font-semibold text-ink-900">报自学营 · 听阅双科</h3>
          <p className="mt-1 text-xs text-ink-500">含 4 周系统规划与助教跟进</p>
          <p className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-accent-600">¥1,700</p>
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
