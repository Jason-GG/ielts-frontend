import { Link } from 'react-router-dom'

export type CorpusSectionKey = 'listening' | 'reading' | 'listening-training'

const CORPUS_TABS: Array<{
  key: CorpusSectionKey
  to: string
  title: string
  subtitle: string
  badge?: string
}> = [
  {
    key: 'listening',
    to: '/corpus/listening',
    title: '听力语料库',
    subtitle: '答案词听写 · 考点精听 · 听音辨音',
  },
  {
    key: 'reading',
    to: '/corpus/reading',
    title: '刘夏来雅思阅读语料库',
    subtitle: '阅读核心/场景词 · 替换与 F/NG · 意群/标题题',
    badge: 'NEW',
  },
  {
    key: 'listening-training',
    to: '/corpus/listening-training',
    title: '雅思语料库-审题训练',
    subtitle: '填空预判 · 选择/配对审题 · 地图题预判',
    badge: 'NEW',
  },
]

export function CorpusSubNav({ active }: { active: CorpusSectionKey }) {
  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-3">
      {CORPUS_TABS.map((tab) => {
        const isActive = tab.key === active
        return (
          <Link
            key={tab.key}
            to={tab.to}
            className={`group flex items-center justify-between rounded-2xl border px-4 py-3 transition ${
              isActive
                ? 'border-brand-600/35 bg-brand-50/70 shadow-xs ring-1 ring-brand-600/20'
                : 'border-hairline/80 bg-surface hover:border-brand-600/35 hover:bg-surface-alt/70'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`truncate text-sm font-semibold ${
                    isActive ? 'text-brand-600' : 'text-ink-900 group-hover:text-brand-600'
                  }`}
                >
                  {tab.title}
                </span>
                {tab.badge && (
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                      isActive ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-ink-500">{tab.subtitle}</p>
            </div>
            <span
              className={`ml-2 shrink-0 text-xs font-medium ${
                isActive ? 'text-brand-600' : 'text-ink-400 group-hover:text-brand-600'
              }`}
            >
              {isActive ? '当前' : '进入 ›'}
            </span>
          </Link>
        )
      })}
    </div>
  )
}
