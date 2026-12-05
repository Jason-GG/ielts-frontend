import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

interface CarouselItem {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  to: string
  bgClass: string
  textClass: string
  mutedClass: string
  badgeClass: string
  renderVisual: () => ReactNode
}

const CAROUSEL_ITEMS: CarouselItem[] = [
  {
    id: 'corpus',
    eyebrow: 'CORPUS · HOT',
    title: '雅思语料库',
    subtitle: '高频答案词听写 · 审题专项',
    to: '/corpus/listening',
    bgClass: 'bg-obsidian',
    textClass: 'text-white',
    mutedClass: 'text-white/75',
    badgeClass: 'bg-white/12 text-white',
    renderVisual: () => (
      <div className="mx-auto mt-6 w-[210px] rounded-[24px] border border-white/15 bg-white p-4 text-left text-ink-900 shadow-2xl">
        <div className="flex items-center justify-between text-[10px] font-semibold text-ink-500">
          <span>CH 1–3</span>
          <span>UK / US</span>
        </div>
        <div className="mt-2 text-2xl font-bold tracking-tight text-ink-900">96%</div>
        <div className="text-[11px] font-medium text-ink-500">高频答案词正确率</div>
        <div className="mt-3 flex items-end gap-1.5">
          {[32, 54, 42, 68, 52, 74, 46, 60].map((h, i) => (
            <span
              key={i}
              style={{ height: `${Math.round(h * 0.45)}px` }}
              className={`w-2.5 rounded-full ${i % 2 === 0 ? 'bg-brand-600' : 'bg-brand-400'}`}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'cambridge',
    eyebrow: 'CAMBRIDGE IELTS',
    title: '剑雅真题 C1–C21',
    subtitle: '全套真题 + 9分达人完整收录',
    to: '/bank/listening',
    bgClass: 'bg-surface-alt border border-hairline/70',
    textClass: 'text-ink-900',
    mutedClass: 'text-ink-600',
    badgeClass: 'bg-brand-50 text-brand-700',
    renderVisual: () => (
      <div className="mx-auto mt-6 grid w-[220px] grid-cols-3 gap-2">
        {['C16', 'C17', 'C18', 'C19', 'C20', 'C21'].map((book, idx) => (
          <div
            key={book}
            className={`flex h-16 flex-col items-center justify-center rounded-2xl border text-center ${
              idx === 5
                ? 'border-brand-600 bg-brand-600 text-white shadow-md'
                : 'border-hairline/80 bg-white text-ink-900'
            }`}
          >
            <span className="text-[13px] font-bold tracking-tight">{book}</span>
            <span className={`text-[9px] ${idx === 5 ? 'text-white/80' : 'text-ink-500'}`}>A / G</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'jijing',
    eyebrow: 'JIJING HUB',
    title: '高频机经题库',
    subtitle: 'Part 1–20 听读写综合实考',
    to: '/jijing',
    bgClass: 'bg-brand-50 border border-brand-200/70',
    textClass: 'text-ink-900',
    mutedClass: 'text-ink-600',
    badgeClass: 'bg-white text-brand-700',
    renderVisual: () => (
      <div className="mx-auto mt-5 flex h-[142px] w-[220px] items-center justify-center">
        <div className="relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-tr from-[#0066cc] via-[#0071e3] to-[#2997ff] shadow-lg">
          <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
            <span className="text-[10px] font-semibold tracking-wider text-ink-500">PART</span>
            <span className="text-xl font-bold leading-none text-ink-900">1–20</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'mock',
    eyebrow: 'FULL MOCK',
    title: '全真套题模考',
    subtitle: '官方机考界面 · 9 分制估分',
    to: '/sets/full-mock-a',
    bgClass: 'bg-[#2d2d30]',
    textClass: 'text-white',
    mutedClass: 'text-white/75',
    badgeClass: 'bg-white/12 text-white',
    renderVisual: () => (
      <div className="mx-auto mt-5 w-[236px] rounded-[20px] border-[5px] border-[#1d1d1f] bg-[#1d1d1f] p-2.5 shadow-2xl">
        <div className="grid grid-cols-5 gap-1.5 rounded-[12px] bg-[#262629] p-2.5">
          {[
            'from-[#2997ff] to-[#0071e3]',
            'from-[#80c0ff] to-[#0077ed]',
            'from-[#f5f5f7] to-[#86868b]',
            'from-[#2997ff] to-[#0066cc]',
            'from-[#d2d2d7] to-[#6e6e73]',
          ].map((grad, idx) => (
            <div
              key={idx}
              className={`h-[94px] rounded-full bg-gradient-to-b ${grad} shadow-inner`}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'speaking',
    eyebrow: 'SPEAKING 2026',
    title: '口语真题模考',
    subtitle: 'Part 1/2/3 新旧题与录音演练',
    to: '/speaking',
    bgClass: 'bg-[#e8e8ed]',
    textClass: 'text-ink-900',
    mutedClass: 'text-ink-600',
    badgeClass: 'bg-white/85 text-ink-700',
    renderVisual: () => (
      <div className="mx-auto mt-6 flex w-[224px] flex-col items-center justify-center rounded-2xl border border-hairline/80 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-1.5">
          {[18, 34, 48, 28, 52, 36, 22, 42, 30, 18].map((h, i) => (
            <span
              key={i}
              style={{ height: `${h}px` }}
              className="w-1.5 rounded-full bg-gradient-to-t from-[#0071e3] to-[#2997ff]"
            />
          ))}
        </div>
        <span className="mt-3 text-[11px] font-medium text-ink-600">Part 2 · 2:00 计时录音模拟</span>
      </div>
    ),
  },
  {
    id: 'camp',
    eyebrow: 'SELF-STUDY CAMP',
    title: '听阅自学营',
    subtitle: '科学打卡计划 · 突破听阅高分',
    to: '/self-study-camp',
    bgClass: 'bg-obsidian',
    textClass: 'text-white',
    mutedClass: 'text-white/75',
    badgeClass: 'bg-[#2997ff]/20 text-[#80c0ff]',
    renderVisual: () => (
      <div className="mx-auto mt-6 w-[224px] rounded-2xl border border-white/12 bg-white/8 p-4 text-left text-white backdrop-blur-sm">
        <div className="flex items-center justify-between text-[10px] opacity-75">
          <span>21 天冲刺路径</span>
          <span>Band 7.5+</span>
        </div>
        <div className="mt-3 space-y-2">
          {[
            { label: 'Week 1 · 语料词库筑基', pct: '100%' },
            { label: 'Week 2 · 剑雅精听精读', pct: '82%' },
            { label: 'Week 3 · 机经全真模考', pct: '64%' },
          ].map((row) => (
            <div key={row.label}>
              <div className="flex justify-between text-[10px]">
                <span>{row.label}</span>
                <span>{row.pct}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div style={{ width: row.pct }} className="h-full rounded-full bg-[#2997ff]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
]

interface PromoTile {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  theme: 'light' | 'dark'
  primaryCta: { label: string; to: string }
  secondaryCta:
    | { label: string; to: string }
    | { label: string; action: 'camp_booking' | 'tutor_onboarding' }
  renderPreview: () => ReactNode
}

const PROMO_TILES: PromoTile[] = [
  {
    id: 'listening-bank',
    eyebrow: 'LISTENING · A / G',
    title: '听力真题题库',
    subtitle: '剑雅 C1–C21 与 9 分达人完整收录，分段音频流媒体播放与专家解析。',
    theme: 'light',
    primaryCta: { label: '进入听力库', to: '/bank/listening' },
    secondaryCta: { label: '全文精听', to: '/bank/full-dictation' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[360px] rounded-2xl border border-hairline/80 bg-white p-4 text-left shadow-[0_12px_32px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between text-[11px] text-ink-500">
          <span className="font-semibold text-ink-900">Cambridge 21 · Test 1 · Part 1</span>
          <span className="rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-600">1.0x</span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <div className="flex flex-1 items-center gap-1">
            {[26, 48, 34, 62, 74, 44, 58, 70, 38, 52, 64, 40, 28, 50, 36].map((h, i) => (
              <span
                key={i}
                style={{ height: `${Math.round(h * 0.4)}px` }}
                className={`flex-1 rounded-full ${i < 7 ? 'bg-brand-600' : 'bg-hairline'}`}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] text-ink-500">03:18</span>
        </div>
      </div>
    ),
  },
  {
    id: 'reading-bank',
    eyebrow: 'READING · ACADEMIC & GENERAL',
    title: '阅读真题题库 A/G',
    subtitle: '双栏原文高亮对照阅读，支持题型与十大高频场景精准筛选。',
    theme: 'dark',
    primaryCta: { label: '阅读 A 类', to: '/bank/reading-a' },
    secondaryCta: { label: '阅读 G 类', to: '/bank/reading-g' },
    renderPreview: () => (
      <div className="mx-auto grid w-full max-w-[360px] grid-cols-2 gap-2.5 rounded-2xl border border-white/12 bg-white/6 p-3.5 text-left backdrop-blur-sm">
        <div className="rounded-xl bg-white/8 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#2997ff]">
            Passage 2
          </div>
          <div className="mt-2 space-y-1.5">
            <div className="h-2 w-full rounded bg-white/20" />
            <div className="h-2 w-11/12 rounded bg-[#2997ff]/45" />
            <div className="h-2 w-4/5 rounded bg-white/15" />
            <div className="h-2 w-10/12 rounded bg-white/15" />
          </div>
        </div>
        <div className="rounded-xl bg-white/8 p-3">
          <div className="text-[10px] font-semibold text-white/75">Questions 14–18</div>
          <div className="mt-2 space-y-1.5 text-[10px]">
            <div className="flex items-center justify-between rounded-md bg-white/10 px-2 py-1 text-white">
              <span>Q14</span>
              <span className="text-emerald-400">TRUE</span>
            </div>
            <div className="flex items-center justify-between rounded-md bg-white/10 px-2 py-1 text-white">
              <span>Q15</span>
              <span className="text-[#2997ff]">NOT GIVEN</span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'writing-bank',
    eyebrow: 'WRITING · TASK 1 & TASK 2',
    title: '写作真题题库',
    subtitle: '实时字数统计、审题拆解提示与考官高分范文评分维度解析。',
    theme: 'dark',
    primaryCta: { label: '写作 A 类', to: '/bank/writing-a' },
    secondaryCta: { label: '写作 G 类', to: '/bank/writing-g' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[360px] rounded-2xl border border-white/12 bg-white/6 p-4 text-left backdrop-blur-sm">
        <div className="flex items-center justify-between text-[11px] text-white/75">
          <span>Task 2 · Opinion Essay</span>
          <span className="rounded-full bg-[#2997ff]/20 px-2 py-0.5 font-mono text-[#7cc4ff]">
            286 words
          </span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-2 w-full rounded bg-white/20" />
          <div className="h-2 w-10/12 rounded bg-white/16" />
          <div className="h-2 w-8/12 rounded bg-white/12" />
        </div>
        <div className="mt-3 flex gap-1.5 text-[10px]">
          {['TR 7.5', 'CC 8.0', 'LR 7.5', 'GRA 7.5'].map((tag) => (
            <span key={tag} className="rounded-full bg-white/10 px-2 py-0.5 text-white/85">
              {tag}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'speaking-bank',
    eyebrow: 'SPEAKING · 2026 SEP–DEC',
    title: '口语题库与模考',
    subtitle: '当季新旧题与必考话题全覆盖，支持全真计时录音与高分思路示范。',
    theme: 'light',
    primaryCta: { label: '进入口语库', to: '/speaking' },
    secondaryCta: { label: '在线模考', to: '/speaking/mock' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[360px] rounded-2xl border border-hairline/80 bg-white p-4 text-left shadow-[0_12px_32px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] font-semibold text-brand-600">
            Part 2 · Cue Card
          </span>
          <span className="text-[11px] text-ink-500">当季保留题</span>
        </div>
        <p className="mt-2.5 text-[13px] font-semibold text-ink-900">
          Describe a skill that took you a long time to learn
        </p>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] text-ink-500">
          <span className="h-2 w-2 rounded-full bg-brand-600" />
          <span>支持逐题录音回放与一键组卷练习</span>
        </div>
      </div>
    ),
  },
  {
    id: 'jijing-bank',
    eyebrow: 'JIJING · PART 1–20',
    title: '机经题库',
    subtitle: '高频听力、阅读、写作三科机经整合，支持单科突破或三科综合实考。',
    theme: 'light',
    primaryCta: { label: '三科综合实考', to: '/jijing' },
    secondaryCta: { label: '听力机经', to: '/jijing/listening' },
    renderPreview: () => (
      <div className="mx-auto grid w-full max-w-[360px] grid-cols-3 gap-2.5 text-left">
        {[
          { tag: '听力', desc: 'Part 1–20', accent: 'text-brand-700 bg-brand-50' },
          { tag: '阅读', desc: '高频命中', accent: 'text-ink-800 bg-surface-alt' },
          { tag: '写作', desc: '范文精析', accent: 'text-white bg-obsidian' },
        ].map((card) => (
          <div
            key={card.tag}
            className="rounded-2xl border border-hairline/75 bg-white p-3 shadow-[0_8px_24px_rgba(0,0,0,0.04)]"
          >
            <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${card.accent}`}>
              {card.tag}
            </span>
            <div className="mt-2 text-[12px] font-semibold text-ink-900">{card.desc}</div>
            <div className="mt-0.5 text-[10px] text-ink-500">三科联动</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'sets-mock',
    eyebrow: 'FULL MOCK · INSPERA CD-IELTS',
    title: '套题模考',
    subtitle: '1:1 复刻官方电脑机考流程，支持三科全真模考与按需智能组卷。',
    theme: 'dark',
    primaryCta: { label: '三科全真模考', to: '/sets/full-mock-a' },
    secondaryCta: { label: '自由智能组卷', to: '/sets/generate' },
    renderPreview: () => (
      <div className="mx-auto flex w-full max-w-[360px] items-center justify-between rounded-2xl border border-white/12 bg-white/6 px-5 py-4 text-left backdrop-blur-sm">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-white/60">Estimated Band</div>
          <div className="mt-1 text-3xl font-semibold tracking-tight text-white">7.5</div>
          <div className="mt-0.5 text-[11px] text-white/70">L 8.0 · R 8.0 · W 6.5</div>
        </div>
        <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#2997ff] text-xs font-semibold text-white">
          CD 1:1
        </div>
      </div>
    ),
  },
  {
    id: 'self-study-camp',
    eyebrow: 'SELF-STUDY CAMP',
    title: '听阅自学营',
    subtitle: '科学阶段打卡与高频错题复盘机制，助教伴学稳步突破听阅瓶颈。',
    theme: 'dark',
    primaryCta: { label: '了解自学营', to: '/self-study-camp' },
    secondaryCta: { label: '预约课程规划', action: 'camp_booking' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[360px] rounded-2xl border border-white/12 bg-white/6 p-4 text-left backdrop-blur-sm">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { num: '21 天', label: '核心打卡周期' },
            { num: '1v1', label: '错题规划答疑' },
            { num: '7.5+', label: '听阅目标冲刺' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl bg-white/8 px-2 py-2.5">
              <div className="text-[15px] font-semibold text-white">{stat.num}</div>
              <div className="mt-0.5 text-[10px] text-white/65">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'teacher-platform',
    eyebrow: 'FOR INSTITUTIONS & TUTORS',
    title: '教学管理平台',
    subtitle: '班级管理、在线布置作业、自动批阅与学员学情趋势一站式打通。',
    theme: 'light',
    primaryCta: { label: '进入教学工作台', to: '/admin' },
    secondaryCta: { label: '机构 / 老师入驻', action: 'tutor_onboarding' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[360px] rounded-2xl border border-hairline/80 bg-white p-4 text-left shadow-[0_12px_32px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-ink-900">机构学情总览</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            实时同步
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { k: '班级管理', v: '12 班' },
            { k: '已批阅作业', v: '98%' },
            { k: '模考授权池', v: '在线分配' },
          ].map((item) => (
            <div key={item.k} className="rounded-xl bg-surface-alt px-2 py-2">
              <div className="text-[12px] font-semibold text-ink-900">{item.v}</div>
              <div className="text-[10px] text-ink-500">{item.k}</div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
]

export function Home() {
  const { user, openLoginModal, openMembershipModal, openBookingModal } = useAuth()
  const [stats, setStats] = useState<{
    total_books: number
    total_tests: number
    total_sections: number
    total_questions: number
  } | null>(null)
  const [activeSlide, setActiveSlide] = useState(0)
  const [isAutoPlaying, setIsAutoPlaying] = useState(true)
  const [isCarouselHovered, setIsCarouselHovered] = useState(false)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([])

  useEffect(() => {
    api
      .getHomeSummary()
      .then((res) => setStats(res.stats))
      .catch(() => {})
  }, [])

  const scrollToSlide = (index: number) => {
    const safeIdx = ((index % CAROUSEL_ITEMS.length) + CAROUSEL_ITEMS.length) % CAROUSEL_ITEMS.length
    setActiveSlide(safeIdx)
    const card = cardRefs.current[safeIdx]
    const track = trackRef.current
    if (card && track) {
      const targetLeft = card.offsetLeft - Math.max(0, (track.clientWidth - card.clientWidth) / 2)
      track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' })
    }
  }

  useEffect(() => {
    if (!isAutoPlaying || isCarouselHovered) return
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % CAROUSEL_ITEMS.length
        const card = cardRefs.current[next]
        const track = trackRef.current
        if (card && track) {
          const targetLeft = card.offsetLeft - Math.max(0, (track.clientWidth - card.clientWidth) / 2)
          track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' })
        }
        return next
      })
    }, 4500)
    return () => window.clearInterval(timer)
  }, [isAutoPlaying, isCarouselHovered])

  const handleTileAction = (action: 'camp_booking' | 'tutor_onboarding') => {
    if (action === 'tutor_onboarding') {
      openBookingModal({
        serviceType: 'tutor_onboarding',
        title: '机构 / 独立老师入驻申请',
        planName: 'B2B 专属教学工作台与白标题库合作',
      })
      return
    }
    openBookingModal({
      serviceType: 'self_study_camp',
      title: '听阅自学营课程规划咨询',
      planName: '21 天听阅高分打卡计划与助教答疑',
    })
  }

  return (
    <div className="flex flex-col bg-white">
      {/* =====================================================================
          1. Full-Bleed Apple-Style Hero Stage (#f5f5f7)
         ===================================================================== */}
      <section
        data-testid="home-hero"
        className="w-full overflow-hidden bg-surface-alt px-5 pb-12 pt-12 text-center sm:px-8 sm:pb-16 sm:pt-16 lg:pt-20"
      >
        <div className="mx-auto max-w-[960px]">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-500">
            BC / IELTS 备考平台
          </p>
          <h1 className="mt-2 text-[40px] font-semibold leading-[1.06] tracking-[-0.03em] text-ink-900 sm:text-[52px] lg:text-[58px]">
            点对点雅思
          </h1>
          <p className="mx-auto mt-3 max-w-[660px] text-[18px] font-normal leading-[1.35] tracking-[-0.01em] text-ink-900/85 sm:text-[22px] lg:text-[24px]">
            一站式现代雅思机考备考平台，10000+ 同期考生之选。
          </p>

          {/* Live Platform Stats Strip */}
          <div
            data-testid="home-live-stats"
            className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] text-ink-500"
          >
            {stats ? (
              <>
                <span>已收录 {stats.total_books} 本真题集</span>
                <span aria-hidden="true" className="text-ink-300">·</span>
                <span>{stats.total_tests} 套完整试卷</span>
                <span aria-hidden="true" className="text-ink-300">·</span>
                <span>{stats.total_questions.toLocaleString()} 道真题</span>
                <span aria-hidden="true" className="text-ink-300">·</span>
                <span>剑雅 C1–C21 全覆盖</span>
              </>
            ) : (
              <>
                <span>剑雅 C1–C21 + 9 分达人全覆盖</span>
                <span aria-hidden="true" className="text-ink-300">·</span>
                <span>官方 1:1 机考界面</span>
                <span aria-hidden="true" className="text-ink-300">·</span>
                <span>刘夏来听阅语料库</span>
              </>
            )}
          </div>

          {/* Signature Dual Pill CTAs */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
            {user ? (
              <>
                <Link to="/bank/listening" className="apple-pill-primary px-6 py-2.5 text-[15px]">
                  开始刷题
                </Link>
                <button
                  type="button"
                  onClick={openMembershipModal}
                  className="apple-pill-outline px-6 py-2.5 text-[15px]"
                >
                  查看会员权益
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={openLoginModal}
                  className="apple-pill-primary px-6 py-2.5 text-[15px]"
                >
                  立即注册 / 体验登录
                </button>
                <Link to="/bank/listening" className="apple-pill-outline px-6 py-2.5 text-[15px]">
                  浏览剑雅题库
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Bespoke Multi-Device IELTS CD-Exam & Corpus Workspace Centerpiece */}
        <div className="mx-auto mt-10 max-w-[820px] sm:mt-12">
          <div className="relative mx-auto flex flex-col items-center justify-center gap-4 sm:block sm:h-[360px]">
            {/* Rear Space-Black Titanium Precision Companion Slate */}
            <div
              aria-hidden="true"
              className="hidden sm:flex sm:absolute sm:left-[9%] sm:top-4 sm:h-[310px] sm:w-[210px] sm:flex-col sm:justify-between sm:rounded-[30px] sm:border sm:border-white/15 sm:bg-gradient-to-br sm:from-[#2d2d30] sm:via-[#1d1d1f] sm:to-[#121214] sm:p-5 sm:text-left sm:text-white sm:shadow-[0_28px_60px_rgba(29,29,31,0.28)]"
            >
              <div className="grid w-[78px] grid-cols-2 gap-2 rounded-2xl bg-black/25 p-2 backdrop-blur-sm">
                <span className="h-7 w-7 rounded-full border border-white/20 bg-gradient-to-br from-[#2b2b30] to-[#0e0e11]" />
                <span className="h-7 w-7 rounded-full border border-white/20 bg-gradient-to-br from-[#2b2b30] to-[#0e0e11]" />
                <span className="h-7 w-7 rounded-full border border-white/20 bg-gradient-to-br from-[#2b2b30] to-[#0e0e11]" />
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2997ff]/25 text-[9px] font-bold text-[#7cc4ff]">
                  9.0
                </span>
              </div>
              <div className="w-[96px]">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/55">IELTS CD</div>
                <div className="mt-1 text-[14px] font-semibold leading-snug tracking-tight text-white/90">
                  点对点
                  <br />
                  机考引擎
                </div>
              </div>
            </div>

            {/* Foreground Wide Foldable CD-IELTS & Corpus Workspace Display */}
            <div className="relative z-10 w-full max-w-[540px] rounded-[28px] border-[6px] border-[#262629] bg-white p-4 text-left shadow-[0_32px_70px_rgba(0,0,0,0.16)] sm:absolute sm:right-[10%] sm:top-8 sm:p-5">
              {/* Top Mini Status Bar */}
              <div className="flex items-center justify-between border-b border-hairline/70 pb-2.5 text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1d1d1f]" />
                  <span className="font-semibold text-ink-900">Cambridge 21 · Test 1</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-surface-alt px-2.5 py-0.5 font-mono text-[10px] font-medium text-ink-700">
                    54:20
                  </span>
                  <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[10px] font-medium text-white">
                    Band 8.0
                  </span>
                </div>
              </div>

              {/* Split Workspace Body */}
              <div className="mt-3.5 grid gap-3 sm:grid-cols-12">
                {/* Left Pane: CD IELTS Reading & Highlighting Preview */}
                <div className="rounded-2xl bg-gradient-to-br from-[#1d1d1f] via-[#262629] to-[#1d1d1f] p-4 text-white sm:col-span-6">
                  <div className="flex items-center justify-between text-[10px] text-white/65">
                    <span>READING PASSAGE 1</span>
                    <span>Highlight On</span>
                  </div>
                  <div className="mt-2.5 text-[13px] font-semibold leading-snug">
                    Urban Microclimates & Sustainable Architecture
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-white/80">
                    Researchers observed that{' '}
                    <span className="rounded bg-[#2997ff]/30 px-1 font-medium text-white">
                      vegetated facades
                    </span>{' '}
                    reduce peak thermal loads across dense metropolitan corridors.
                  </p>
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-[10px]">
                    <span>Q1–Q13 已答 11/13</span>
                    <span className="font-semibold text-[#80c0ff]">85%</span>
                  </div>
                </div>

                {/* Right Pane: Corpus + Quick Category Tiles */}
                <div className="flex flex-col justify-between gap-2.5 sm:col-span-6">
                  <div className="rounded-2xl bg-surface-alt p-3.5">
                    <div className="flex items-center justify-between text-[10px] text-ink-500">
                      <span className="font-semibold text-ink-900">雅思语料库 · 精听词卡</span>
                      <span className="text-brand-600">UK 🔊</span>
                    </div>
                    <div className="mt-1.5 text-[16px] font-semibold tracking-tight text-ink-900">
                      accommodation
                    </div>
                    <div className="text-[11px] text-ink-500">/əˌkɒm.əˈdeɪ.ʃən/ · n. 住宿</div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-medium">
                    <div className="flex items-center justify-between rounded-xl border border-brand-200/80 bg-brand-50 px-3 py-2 text-brand-700">
                      <span>剑雅听力</span>
                      <span>C1–21</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-hairline/70 bg-surface-alt px-3 py-2 text-ink-800">
                      <span>高频机经</span>
                      <span>20 Part</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-hairline/70 bg-surface-alt px-3 py-2 text-ink-800">
                      <span>口语模考</span>
                      <span>P1–P3</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-hairline/70 bg-surface-alt px-3 py-2 text-ink-800">
                      <span>写作范文</span>
                      <span>T1 / T2</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. Color-Blocked Editorial Carousel Strip (Screenshot 1 Bottom + 3 Top)
         ===================================================================== */}
      <section
        aria-label="核心学习模块精选"
        data-testid="home-editorial-carousel"
        className="relative mt-3 w-full bg-white"
        onMouseEnter={() => setIsCarouselHovered(true)}
        onMouseLeave={() => setIsCarouselHovered(false)}
      >
        {/* Top-Right Circular Play/Pause Toggle (Screenshot 1 Bottom-Right) */}
        <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
          <button
            type="button"
            aria-label="上一项"
            onClick={() => scrollToSlide(activeSlide - 1)}
            className="hidden h-9 w-9 items-center justify-center rounded-full bg-ink-900/65 text-white backdrop-blur-md transition hover:bg-ink-900 sm:flex"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="下一项"
            onClick={() => scrollToSlide(activeSlide + 1)}
            className="hidden h-9 w-9 items-center justify-center rounded-full bg-ink-900/65 text-white backdrop-blur-md transition hover:bg-ink-900 sm:flex"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            data-testid="carousel-toggle-play"
            aria-label={isAutoPlaying ? '暂停轮播' : '播放轮播'}
            onClick={() => setIsAutoPlaying((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-900/75 text-white shadow-md backdrop-blur-md transition hover:bg-ink-900"
          >
            {isAutoPlaying ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
        </div>

        {/* Edge-to-Edge Color-Blocked Panels with Crisp 12px White Gutters */}
        <div
          ref={trackRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1"
        >
          {CAROUSEL_ITEMS.map((item, idx) => (
            <Link
              key={item.id}
              ref={(el) => {
                cardRefs.current[idx] = el
              }}
              to={item.to}
              onClick={() => setActiveSlide(idx)}
              className={`group relative flex min-h-[300px] w-[82vw] shrink-0 snap-center flex-col justify-between overflow-hidden px-7 pb-7 pt-8 text-center transition-transform duration-300 hover:-translate-y-0.5 sm:w-[46vw] lg:w-[31vw] xl:w-[27vw] ${item.bgClass} ${item.textClass}`}
            >
              <div>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] ${item.badgeClass}`}
                >
                  {item.eyebrow}
                </span>
                <h2 className="mt-2.5 text-[24px] font-semibold tracking-[-0.02em]">
                  {item.title}
                </h2>
                <p className={`mt-1 text-[14px] ${item.mutedClass}`}>{item.subtitle}</p>
              </div>
              {item.renderVisual()}
            </Link>
          ))}
        </div>

        {/* Centered Capsule + Dot Pagination Strip (Screenshot 3 Top) */}
        <div
          data-testid="carousel-dots"
          className="flex items-center justify-center gap-2 bg-white py-4"
        >
          {CAROUSEL_ITEMS.map((item, idx) => {
            const active = idx === activeSlide
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`切换到 ${item.title}`}
                aria-pressed={active}
                onClick={() => scrollToSlide(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  active ? 'w-8 bg-ink-900' : 'w-2 bg-ink-400/55 hover:bg-ink-700'
                }`}
              />
            )
          })}
        </div>
      </section>

      {/* =====================================================================
          3. Asymmetric Split Feature Band (Screenshot 2 — Fanned Stack + Copy)
         ===================================================================== */}
      <section
        data-testid="home-split-feature"
        className="w-full overflow-hidden bg-surface-alt px-5 py-16 sm:px-8 sm:py-20 lg:py-24"
      >
        <div className="mx-auto grid max-w-[1160px] items-center gap-12 lg:grid-cols-12">
          {/* Left: Layered Apple Neutral & Signature Blue Fanned Tablet Composition */}
          <div className="relative mx-auto flex h-[340px] w-full max-w-[480px] items-end justify-center sm:h-[400px] lg:col-span-7">
            {/* Fanned Card 1: Pure White / Silver (Speaking) */}
            <div
              aria-hidden="true"
              className="absolute right-[10%] top-[2%] h-[200px] w-[142px] rotate-[6deg] rounded-[20px] border border-hairline/90 bg-gradient-to-br from-[#ffffff] to-[#e8e8ed] p-3.5 shadow-lg sm:h-[224px] sm:w-[162px]"
            >
              <span className="block h-3 w-3 rounded-full bg-ink-900/15" />
              <div className="mt-16 text-right text-[11px] font-semibold text-ink-700">口语题库</div>
            </div>

            {/* Fanned Card 2: Soft Titanium Gray (Writing) */}
            <div
              aria-hidden="true"
              className="absolute right-[21%] top-[8%] h-[200px] w-[142px] -rotate-[12deg] rounded-[20px] border border-hairline bg-gradient-to-br from-[#f5f5f7] to-[#d2d2d7] p-3.5 shadow-lg sm:h-[224px] sm:w-[162px]"
            >
              <span className="block h-3 w-3 rounded-full bg-ink-900/20" />
              <div className="mt-16 text-right text-[11px] font-semibold text-ink-900/80">写作范文</div>
            </div>

            {/* Fanned Card 3: Space-Black Obsidian (Reading) */}
            <div
              aria-hidden="true"
              className="absolute left-[22%] top-[18%] h-[200px] w-[144px] -rotate-[32deg] rounded-[20px] border border-white/10 bg-gradient-to-br from-[#2d2d30] to-[#1d1d1f] p-3.5 shadow-lg sm:h-[224px] sm:w-[164px]"
            >
              <span className="block h-3 w-3 rounded-full bg-white/25" />
              <div className="mt-16 text-right text-[11px] font-semibold text-white/90">阅读真题</div>
            </div>

            {/* Fanned Card 4: Apple Signature Blue (Listening) */}
            <div
              aria-hidden="true"
              className="absolute left-[13%] top-[34%] h-[190px] w-[142px] -rotate-[52deg] rounded-[20px] border border-white/15 bg-gradient-to-br from-[#2997ff] to-[#0071e3] p-3.5 shadow-lg sm:h-[214px] sm:w-[162px]"
            >
              <span className="block h-3 w-3 rounded-full bg-white/30" />
              <div className="mt-14 text-right text-[11px] font-semibold text-white/95">听力语料</div>
            </div>

            {/* Foreground Upright IELTS Study Tablet + Keyboard Base */}
            <div className="relative z-10 w-[290px] sm:w-[340px]">
              {/* Stylus */}
              <div
                aria-hidden="true"
                className="mx-auto mb-1 h-2 w-[150px] rounded-full bg-gradient-to-r from-[#e8e8ed] via-white to-[#d2d2d7] shadow-sm"
              />
              {/* Tablet Screen */}
              <div className="rounded-[20px] border-[7px] border-[#1d1d1f] bg-[#1d1d1f] p-3 text-left text-white shadow-[0_24px_50px_rgba(0,0,0,0.22)]">
                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-7 rounded-xl bg-gradient-to-br from-[#1d1d1f] via-[#2d2d30] to-[#003a75] p-3">
                    <div className="text-[9px] font-semibold tracking-wider text-[#80c0ff]">
                      IELTS CORPUS STUDIO
                    </div>
                    <div className="mt-1.5 text-[15px] font-bold leading-tight tracking-tight">
                      听阅语料库
                      <br />
                      与审题训练
                    </div>
                    <div className="mt-3 flex gap-1">
                      <span className="h-1.5 w-8 rounded-full bg-[#0071e3]" />
                      <span className="h-1.5 w-6 rounded-full bg-[#2997ff]" />
                      <span className="h-1.5 w-10 rounded-full bg-white/45" />
                    </div>
                  </div>
                  <div className="col-span-5 flex flex-col justify-between rounded-xl bg-white p-2.5 text-ink-900">
                    <div>
                      <div className="text-[9px] font-semibold text-ink-500">今日目标</div>
                      <div className="mt-0.5 text-[16px] font-bold text-brand-600">120 词</div>
                    </div>
                    <div className="space-y-1">
                      <div className="rounded-md bg-brand-50 px-1.5 py-1 text-[9px] font-medium text-brand-700">
                        错词本已同步
                      </div>
                      <div className="rounded-md bg-surface-alt px-1.5 py-1 text-[9px] font-medium text-ink-700">
                        审题通关 9/9
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {/* Sleek Angled Keyboard Dock */}
              <div
                aria-hidden="true"
                className="mx-auto -mt-1 h-7 w-[96%] rounded-b-2xl border-t border-hairline bg-gradient-to-b from-[#f5f5f7] to-[#e2e2e7] shadow-[0_14px_24px_rgba(0,0,0,0.12)]"
                style={{ transform: 'perspective(360px) rotateX(28deg)' }}
              />
            </div>
          </div>

          {/* Right: Centered Apple Editorial Typography + Dual Blue Pill CTAs */}
          <div className="text-center lg:col-span-5">
            <h2 className="text-[38px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink-900 sm:text-[48px]">
              雅思语料库
            </h2>
            <p className="mx-auto mt-3.5 max-w-[380px] text-[18px] leading-[1.45] text-ink-900/85 sm:text-[21px]">
              听力拼写、阅读核心词与审题训练，
              <br />
              全科联动直击高频考点。
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <Link to="/corpus/listening" className="apple-pill-primary px-6 py-2.5 text-[15px]">
                开始语料训练
              </Link>
              <Link
                to="/corpus/listening-training"
                className="apple-pill-outline px-6 py-2.5 text-[15px]"
              >
                审题专项
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. 2-Column Apple Promo Tile Grid (All 8 Platform Categories)
         ===================================================================== */}
      <section
        aria-label="全科题库与服务导航"
        data-testid="home-promo-grid"
        className="grid grid-cols-1 gap-3 bg-white p-3 md:grid-cols-2"
      >
        {PROMO_TILES.map((tile) => {
          const isDark = tile.theme === 'dark'
          return (
            <article
              key={tile.id}
              className={`flex min-h-[430px] flex-col justify-between overflow-hidden px-6 pb-8 pt-10 text-center sm:min-h-[460px] sm:px-10 sm:pt-12 ${
                isDark ? 'bg-obsidian text-white' : 'bg-surface-alt text-ink-900'
              }`}
            >
              <div className="mx-auto max-w-[440px]">
                <p
                  className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                    isDark ? 'text-white/55' : 'text-ink-500'
                  }`}
                >
                  {tile.eyebrow}
                </p>
                <h2 className="mt-2 text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[36px]">
                  {tile.title}
                </h2>
                <p
                  className={`mt-2.5 text-[15px] leading-[1.45] sm:text-[17px] ${
                    isDark ? 'text-white/78' : 'text-ink-700'
                  }`}
                >
                  {tile.subtitle}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to={tile.primaryCta.to}
                    className="apple-pill-primary px-5 py-2 text-[14px]"
                  >
                    {tile.primaryCta.label}
                  </Link>
                  {'to' in tile.secondaryCta ? (
                    <Link
                      to={tile.secondaryCta.to}
                      className={`${
                        isDark ? 'apple-pill-outline-dark' : 'apple-pill-outline'
                      } px-5 py-2 text-[14px]`}
                    >
                      {tile.secondaryCta.label}
                    </Link>
                  ) : (() => {
                    const action = tile.secondaryCta.action
                    return (
                      <button
                        type="button"
                        onClick={() => handleTileAction(action)}
                        className={`${
                          isDark ? 'apple-pill-outline-dark' : 'apple-pill-outline'
                        } px-5 py-2 text-[14px]`}
                      >
                        {tile.secondaryCta.label}
                      </button>
                    )
                  })()}
                </div>
              </div>

              <div className="mt-8">{tile.renderPreview()}</div>
            </article>
          )
        })}
      </section>
    </div>
  )
}
