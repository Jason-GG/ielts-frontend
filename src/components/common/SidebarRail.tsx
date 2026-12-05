import { useAuth } from '../../context/AuthContext'

export function SidebarRail() {
  const { openBookingModal, openMembershipModal } = useAuth()

  const openFeedback = () =>
    openBookingModal({
      serviceType: 'self_study_camp',
      title: '异常反馈 / 使用咨询',
      planName: '浏览器兼容 / 题目纠错 / 会员权益答疑',
    })

  return (
    <aside className="flex w-full shrink-0 flex-col gap-3.5 lg:w-[260px]">
      <div className="sci-banner-warm relative overflow-hidden rounded-2xl p-5 text-ink-900">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#f97316] via-[#fb923c] to-[#f59e0b]"
        />
        <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent-600">
          // VIP BENEFIT
        </p>
        <p className="mt-1.5 text-[16px] font-semibold tracking-tight text-ink-900">会员费用报销计划</p>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-600">
          高分出分返现，你的会员费用我们来报销。
        </p>
        <button
          type="button"
          onClick={openMembershipModal}
          className="mt-3.5 inline-flex items-center gap-1 rounded-full bg-accent-500/12 px-3 py-1 text-[12px] font-semibold text-accent-700 transition hover:bg-accent-500 hover:text-white"
        >
          查看会员权益 ›
        </button>
      </div>

      <div className="rounded-2xl border border-hairline/80 bg-surface p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <p className="mb-3 text-[13px] font-semibold text-ink-900">新手小贴士</p>
        <ul className="space-y-2 text-[12px] text-brand-700">
          <li>
            <button type="button" onClick={openFeedback} className="text-left hover:underline">
              Safari 浏览器常见问题
            </button>
          </li>
          <li>
            <button type="button" onClick={openFeedback} className="text-left hover:underline">
              Highlight / Notes / Review 使用说明
            </button>
          </li>
          <li>
            <button type="button" onClick={openMembershipModal} className="text-left hover:underline">
              会员权益对比
            </button>
          </li>
          <li>
            <button type="button" onClick={openFeedback} className="text-left hover:underline">
              海外访问说明
            </button>
          </li>
        </ul>
      </div>

      <div className="rounded-2xl border border-hairline/80 bg-surface p-5 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div className="mx-auto mb-2.5 flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-hairline bg-surface-alt text-[11px] font-medium text-ink-500">
          客服支持
        </div>
        <p className="text-[12px] font-medium text-ink-900">异常 / 题目纠错反馈</p>
        <button
          type="button"
          onClick={openFeedback}
          className="mt-2 rounded-full border border-hairline px-3.5 py-1 text-[11.5px] font-medium text-ink-700 transition-colors hover:border-brand-600 hover:text-brand-600"
        >
          在线提交反馈
        </button>
      </div>
    </aside>
  )
}
