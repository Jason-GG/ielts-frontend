import { Breadcrumb } from '../../components/common/Breadcrumb'
import { useAuth } from '../../context/AuthContext'

export function SpeakingMockPage() {
  const { openBookingModal } = useAuth()

  return (
    <div>
      <Breadcrumb current="口语模考" />
      <div className="rounded-3xl bg-obsidian p-8 text-white shadow-[0_12px_36px_rgba(0,0,0,0.08)] sm:p-10">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/55">IELTS SPEAKING MOCK</p>
        <p className="mt-2 text-sm text-white/60 line-through">原价 ¥71.7</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">
          ¥18.8 起 · 50 分钟真人口语全真模考
        </h1>
        <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-white/75">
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
