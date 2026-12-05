import { Breadcrumb } from '../../components/common/Breadcrumb'
import { useAuth } from '../../context/AuthContext'

export function SpeakingMockPage() {
  const { openBookingModal } = useAuth()

  return (
    <div>
      <Breadcrumb current="口语模考" />
      <div className="sci-banner relative overflow-hidden rounded-3xl p-8 text-ink-900 sm:p-10">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0066ff] via-[#06b6d4] to-[#4f46e5]"
        />
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">
          // IELTS SPEAKING MOCK
        </p>
        <p className="mt-2 text-sm text-ink-400 line-through">原价 ¥71.7</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.025em] text-ink-900 sm:text-3xl">
          ¥18.8 起 · 50 分钟真人口语全真模考
        </h1>
        <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-ink-600">
          测试 + Feedback + 备考技巧录音 30 分钟 · 课堂笔记 + 模考报告 · 熟悉流程/缓解紧张
        </p>
        <button
          type="button"
          onClick={() =>
            openBookingModal({
              serviceType: 'speaking_mock',
              title: '报名 50 分钟真人口语全真模考',
              planName: '真人口语全真模考（¥18.8 新人特惠）',
            })
          }
          className="apple-pill-primary mt-6 px-6 py-2.5 text-sm font-medium"
        >
          立即报名
        </button>
      </div>
      <div className="mt-6 grid gap-4 text-sm text-ink-700 sm:grid-cols-3">
        <div className="rounded-2xl border border-hairline/80 bg-surface p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          老师平均教龄 8 年+，本科以上
        </div>
        <div className="rounded-2xl border border-hairline/80 bg-surface p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          教学资格认证齐全
        </div>
        <div className="rounded-2xl border border-hairline/80 bg-surface p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          4 步流程 + 模考报告样例
        </div>
      </div>
    </div>
  )
}
