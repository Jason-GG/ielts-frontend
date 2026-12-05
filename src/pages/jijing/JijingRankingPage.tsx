import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { StatusPill } from '../../components/common/StatusPill'
import { useAuth } from '../../context/AuthContext'
import type { JijingExamPart, JijingPartSkillItem, JijingPartsCatalogResponse, JijingSkillSubject } from '../../types'
import {
  buildCombinedPartPracticeUrl,
  buildSingleSkillPracticeUrl,
  filterJijingParts,
  getVisibleSkillsForFilter,
  JIJING_SKILL_META,
  pickNextRecommendedPart,
  type JijingProgressFilter,
  type JijingSkillFilter,
} from './jijingHelpers'

interface JijingRankingPageProps {
  title?: string
  breadcrumb?: string
  highlightSkill?: JijingSkillSubject
}

const SKILL_CARD_THEMES: Record<
  JijingSkillSubject,
  {
    cardBorder: string
    cardBg: string
    accentBar: string
    badgeClass: string
    buttonClass: string
  }
> = {
  listening: {
    cardBorder: 'border-hairline/80 hover:border-brand-400/70',
    cardBg: 'bg-brand-50/35',
    accentBar: 'bg-brand-600',
    badgeClass: 'bg-brand-50 text-brand-700 border border-brand-200/70',
    buttonClass: 'border-brand-600 bg-white text-brand-600 hover:bg-brand-600 hover:text-white',
  },
  reading: {
    cardBorder: 'border-hairline/80 hover:border-emerald-400/70',
    cardBg: 'bg-emerald-50/35',
    accentBar: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
    buttonClass: 'border-emerald-600/70 bg-white text-emerald-700 hover:bg-emerald-600 hover:text-white',
  },
  writing: {
    cardBorder: 'border-hairline/80 hover:border-violet-400/70',
    cardBg: 'bg-violet-50/35',
    accentBar: 'bg-violet-600',
    badgeClass: 'bg-violet-50 text-violet-700 border border-violet-200/70',
    buttonClass: 'border-violet-600/70 bg-white text-violet-700 hover:bg-violet-600 hover:text-white',
  },
}

const SKILL_FILTER_OPTIONS: Array<{ value: JijingSkillFilter; label: string }> = [
  { value: 'all', label: '全部三科 (听+读+写)' },
  { value: 'listening', label: '听力 Listening' },
  { value: 'reading', label: '阅读 Reading' },
  { value: 'writing', label: '写作 Writing' },
]

const PROGRESS_FILTER_OPTIONS: JijingProgressFilter[] = ['全部', '未开始', '练习中', '已完成']

export function JijingRankingPage({
  title = '机经三科综合实考中心',
  breadcrumb = '机经题库',
  highlightSkill,
}: JijingRankingPageProps) {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [catalog, setCatalog] = useState<JijingPartsCatalogResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const [selectedPartNumber, setSelectedPartNumber] = useState<number | null>(null)
  const [skillFilter, setSkillFilter] = useState<JijingSkillFilter>('all')
  const [progressFilter, setProgressFilter] = useState<JijingProgressFilter>('全部')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .getJijingParts()
      .then((res) => {
        if (!cancelled) setCatalog(res)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '加载机经题库失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id, reloadTick])

  const allParts = catalog?.parts ?? []

  const filteredParts = useMemo(
    () =>
      filterJijingParts(allParts, {
        selectedPartNumber,
        skillFilter,
        progressFilter,
      }),
    [allParts, selectedPartNumber, skillFilter, progressFilter],
  )

  const visibleSkills = useMemo(() => getVisibleSkillsForFilter(skillFilter), [skillFilter])
  const recommendedPart = useMemo(() => pickNextRecommendedPart(allParts), [allParts])

  const totalParts = catalog?.totalParts ?? 0
  const completedParts = catalog?.completedParts ?? 0
  const totalItems = catalog?.totalItems ?? 0
  const completedItems = catalog?.completedItems ?? 0
  const updatedAt = catalog?.updatedAt ?? '实时更新'
  const completionPct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0

  function resetFilters() {
    setSelectedPartNumber(null)
    setSkillFilter('all')
    setProgressFilter('全部')
  }

  function renderSkillModule(item: JijingPartSkillItem, emphasized: boolean) {
    const meta = JIJING_SKILL_META[item.subject]
    const theme = SKILL_CARD_THEMES[item.subject]
    const singleUrl = buildSingleSkillPracticeUrl(item.testId, item.sectionId)
    const countLabel = item.subject === 'writing' ? `${item.questionCount} 篇写作` : `${item.questionCount} 题`

    return (
      <div
        key={`${item.subject}-${item.id}`}
        className={`relative flex flex-col justify-between overflow-hidden rounded-xl border p-4 transition ${theme.cardBorder} ${theme.cardBg} ${
          emphasized ? 'ring-2 ring-brand-500/35' : ''
        }`}
      >
        <span className={`absolute inset-x-0 top-0 h-1 ${theme.accentBar}`} />

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-bold tracking-wide ${theme.badgeClass}`}>
              {meta.badgeText}
            </span>
            <StatusPill status={item.status} />
          </div>

          <h4 className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-ink-900" title={item.title}>
            {item.title}
          </h4>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {item.part && (
              <span className="rounded-md bg-white/90 px-2 py-0.5 font-semibold text-ink-700 ring-1 ring-ink-400/15">
                {item.part}
              </span>
            )}
            {item.scene && (
              <span className="rounded-md bg-white/90 px-2 py-0.5 text-ink-600 ring-1 ring-ink-400/15">
                {item.scene}
              </span>
            )}
            {item.questionType && item.questionType !== item.scene && (
              <span className="rounded-md bg-white/90 px-2 py-0.5 text-ink-600 ring-1 ring-ink-400/15">
                {item.questionType}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink-400/10 pt-3">
          <div className="flex items-center gap-2 text-xs text-ink-600">
            <span className="font-semibold text-ink-800">{countLabel}</span>
            <span className="text-ink-400">·</span>
            <span className="text-[11px] text-ink-500">{meta.unitHint}</span>
          </div>

          <button
            type="button"
            disabled={!singleUrl}
            onClick={() => {
              if (singleUrl) navigate(singleUrl)
            }}
            className={`shrink-0 rounded-full border px-3.5 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${theme.buttonClass}`}
          >
            {meta.singleActionLabel} →
          </button>
        </div>
      </div>
    )
  }

  function renderPartCard(part: JijingExamPart) {
    return (
      <section
        key={part.partNumber}
        data-jijing-part={part.partNumber}
        className="overflow-hidden rounded-2xl border border-hairline/80 bg-surface shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition hover:border-brand-300"
      >
        {/* IELTS Exam Part Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline/70 bg-surface-alt/70 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-full bg-gradient-to-r from-[#0066ff] to-[#f97316] px-3 py-1 font-mono text-xs font-semibold tracking-wide text-white">
              {part.label}
            </span>
            <h3 className="text-base font-semibold tracking-[-0.015em] text-ink-900">{part.title}</h3>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent-200/80 bg-accent-50 px-2.5 py-0.5 text-[11px] font-semibold text-accent-700">
              高频热度 {part.hitFrequency}
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink-600 ring-1 ring-hairline/80">
              共 {part.totalQuestions} 题
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink-700 ring-1 ring-hairline/80">
              已完成 {part.completedSubjects}/{part.totalSubjects} 科
            </span>
            <StatusPill status={part.status} />
          </div>

          <button
            type="button"
            onClick={() => navigate(buildCombinedPartPracticeUrl(part.partNumber))}
            className="apple-pill-primary gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <span>开始 {part.label} 综合实考 (听+读+写)</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* 3-Column Combined Listening + Reading + Writing Grid */}
        <div className={`grid gap-3.5 p-4 ${visibleSkills.length === 3 ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1'}`}>
          {visibleSkills.map((subj) =>
            renderSkillModule(part[subj], Boolean(highlightSkill && skillFilter === 'all' && highlightSkill === subj)),
          )}
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-5">
      <Breadcrumb current={breadcrumb} />

      {/* IELTS Exam Center Hero Banner */}
      <section className="sci-banner relative overflow-hidden rounded-3xl p-6 text-ink-900 sm:p-7">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0066ff] via-[#f97316] to-[#10b981]"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-gradient-to-r from-[#f97316] to-[#ea580c] px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-white">
                IELTS LAB
              </span>
              <span className="rounded-full border border-brand-200/80 bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-brand-700">
                Listening + Reading + Writing 三科同卷
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.025em] text-ink-900 sm:text-[28px]">{title}</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-600 sm:text-sm">
              按真实雅思机考节奏将高频机经编排为 Part 1 – Part {totalParts || 20}，每个 Part 同步集合
              <strong className="text-ink-900"> 听力 · 阅读 · 写作 </strong>
              三科真题。可一键开启三科综合实考自动判分，也可随时切入单科专项精练。
            </p>
            <p className="mt-2 font-mono text-[11px] text-ink-500">榜单更新于 {updatedAt}</p>
          </div>

          <div className="flex flex-col gap-3 sm:min-w-[300px]">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-brand-200/75 bg-white/95 px-3 py-2.5 shadow-xs">
                <div className="text-[11px] text-ink-500">综合 Part 数</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-brand-600">{totalParts}</div>
                <div className="text-[10px] text-ink-500">已完成 {completedParts} 个</div>
              </div>
              <div className="rounded-2xl border border-emerald-200/75 bg-white/95 px-3 py-2.5 shadow-xs">
                <div className="text-[11px] text-ink-500">三科进度</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-emerald-600">
                  {completedItems}/{totalItems}
                </div>
                <div className="text-[10px] text-ink-500">完成率 {completionPct}%</div>
              </div>
              <div className="rounded-2xl border border-accent-200/75 bg-white/95 px-3 py-2.5 shadow-xs">
                <div className="text-[11px] text-ink-500">单 Part 结构</div>
                <div className="mt-0.5 text-lg font-semibold text-accent-600">听·读·写</div>
                <div className="text-[10px] text-ink-500">官方机考界面</div>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0066ff] via-[#10b981] to-[#f97316] transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            {recommendedPart && (
              <button
                type="button"
                onClick={() => navigate(buildCombinedPartPracticeUrl(recommendedPart.partNumber))}
                className="apple-pill-primary w-full gap-2 px-5 py-2.5 text-sm font-medium"
              >
                <span>
                  {recommendedPart.status === '练习中'
                    ? `继续 ${recommendedPart.label} 综合实考 (听+读+写)`
                    : `立即开始 ${recommendedPart.label} 综合实考 (听+读+写)`}
                </span>
                <span aria-hidden="true">→</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Part Quick-Jump & Skill / Progress Filter Bar */}
      <section className="space-y-3.5 rounded-2xl border border-hairline/80 bg-surface p-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        {/* Part Quick-Jump Row */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold text-ink-600">Part 导航：</span>
          <button
            type="button"
            onClick={() => setSelectedPartNumber(null)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              selectedPartNumber === null
                ? 'bg-brand-600 text-white shadow-xs'
                : 'bg-surface-alt text-ink-700 hover:bg-brand-50 hover:text-brand-700'
            }`}
          >
            全部 ({totalParts})
          </button>
          {allParts.map((p) => {
            const active = selectedPartNumber === p.partNumber
            return (
              <button
                key={p.partNumber}
                type="button"
                onClick={() => setSelectedPartNumber(active ? null : p.partNumber)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'bg-surface-alt text-ink-700 hover:bg-brand-50 hover:text-brand-700'
                }`}
              >
                <span>{p.label}</span>
                {p.status === '已完成' && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-300' : 'bg-emerald-500'}`}
                    title="已完成"
                  />
                )}
                {p.status === '练习中' && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-amber-300' : 'bg-amber-500'}`}
                    title="练习中"
                  />
                )}
              </button>
            )
          })}
        </div>

        {/* Skill Focus & Progress Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-400/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-ink-600">科目视图：</span>
            {SKILL_FILTER_OPTIONS.map((opt) => {
              const active = skillFilter === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSkillFilter(opt.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-hairline/80 bg-surface text-ink-600 hover:border-brand-300 hover:text-ink-900'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-ink-600">完成状态：</span>
            {PROGRESS_FILTER_OPTIONS.map((status) => {
              const active = progressFilter === status
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setProgressFilter(status)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-hairline/80 bg-surface text-ink-600 hover:border-brand-300 hover:text-ink-900'
                  }`}
                >
                  {status}
                </button>
              )
            })}
            <span className="ml-1 text-xs text-ink-400">
              展示 {filteredParts.length} / {totalParts}
            </span>
          </div>
        </div>
      </section>

      {/* Main IELTS Part Cards List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="animate-pulse rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-sm">
              <div className="h-6 w-64 rounded bg-ink-400/15" />
              <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
                <div className="h-32 rounded-xl bg-ink-400/10" />
                <div className="h-32 rounded-xl bg-ink-400/10" />
                <div className="h-32 rounded-xl bg-ink-400/10" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-surface p-8 text-center shadow-sm">
          <p className="text-sm font-medium text-rose-600">{error}</p>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="mt-4 rounded-full bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            重新加载
          </button>
        </div>
      ) : filteredParts.length === 0 ? (
        <div className="rounded-2xl border border-ink-400/15 bg-surface p-10 text-center shadow-sm">
          <p className="text-sm font-semibold text-ink-800">当前筛选条件下暂无匹配的机经 Part</p>
          <p className="mt-1 text-xs text-ink-400">可切换 Part 导航或重置科目与状态筛选条件</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-full bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            重置筛选
          </button>
        </div>
      ) : (
        <div className="space-y-4">{filteredParts.map((part) => renderPartCard(part))}</div>
      )}
    </div>
  )
}
