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
  accentLine: string
  badgeClass: string
  renderVisual: () => ReactNode
}

const CAROUSEL_ITEMS: CarouselItem[] = [
  {
    id: 'corpus',
    eyebrow: '01 · CORPUS LAB',
    title: '雅思语料库',
    subtitle: '高频答案词听写 · 审题专项',
    to: '/corpus/listening',
    bgClass: 'bg-gradient-to-br from-[#eff6ff] via-[#ffffff] to-[#fff7ed] border border-brand-200/80',
    accentLine: 'from-[#0066ff] via-[#0ea5e9] to-[#f97316]',
    badgeClass: 'bg-white/95 text-brand-700 border border-brand-200/80',
    renderVisual: () => (
      <div className="mx-auto mt-6 w-[224px] rounded-[22px] border border-brand-200/80 bg-white/95 p-4 text-left text-ink-900 shadow-[0_14px_32px_rgba(0,102,255,0.08)] backdrop-blur-sm">
        <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-ink-500">
          <span>CH 1–3 · AUDIO</span>
          <span className="text-accent-600">UK / US</span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="font-mono text-2xl font-bold tracking-tight text-brand-600">96%</span>
          <span className="text-[11px] font-medium text-ink-500">高频答案词正确率</span>
        </div>
        <div className="mt-3 flex items-end gap-1.5">
          {[32, 54, 42, 68, 52, 74, 46, 62].map((h, i) => (
            <span
              key={i}
              style={{ height: `${Math.round(h * 0.45)}px` }}
              className={`flex-1 rounded-full ${
                i % 3 === 0
                  ? 'bg-gradient-to-t from-[#0066ff] to-[#0ea5e9]'
                  : i % 3 === 1
                    ? 'bg-gradient-to-t from-[#f97316] to-[#fb923c]'
                    : 'bg-gradient-to-t from-[#10b981] to-[#34d399]'
              }`}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'cambridge',
    eyebrow: '02 · CAMBRIDGE C1–C21',
    title: '剑雅真题 C1–C21',
    subtitle: '全套真题 + 9分达人完整收录',
    to: '/bank/listening',
    bgClass: 'bg-white border border-hairline sci-grid-bg',
    accentLine: 'from-[#0066ff] via-[#7c3aed] to-[#f97316]',
    badgeClass: 'bg-brand-50 text-brand-700 border border-brand-200/80',
    renderVisual: () => (
      <div className="mx-auto mt-6 grid w-[228px] grid-cols-3 gap-2">
        {['C16', 'C17', 'C18', 'C19', 'C20', 'C21'].map((book, idx) => (
          <div
            key={book}
            className={`flex h-16 flex-col items-center justify-center rounded-2xl border text-center transition ${
              idx === 5
                ? 'border-accent-500 bg-gradient-to-br from-[#f97316] to-[#ea580c] text-white shadow-[0_8px_20px_rgba(249,115,22,0.30)]'
                : idx === 4
                  ? 'border-brand-300 bg-brand-50/90 text-brand-700'
                  : 'border-hairline bg-white/95 text-ink-900 shadow-[0_4px_12px_rgba(15,31,61,0.04)]'
            }`}
          >
            <span className="font-mono text-[13px] font-bold tracking-tight">{book}</span>
            <span className={`text-[9px] ${idx === 5 ? 'text-white/90' : idx === 4 ? 'text-brand-600' : 'text-ink-500'}`}>
              {idx === 5 ? 'NEW' : 'A / G'}
            </span>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'jijing',
    eyebrow: '03 · JIJING MATRIX',
    title: '高频机经题库',
    subtitle: 'Part 1–20 听读写综合实考',
    to: '/jijing',
    bgClass: 'bg-gradient-to-br from-[#fff7ed] via-[#fffbf7] to-[#ffedd5]/80 border border-accent-200/85',
    accentLine: 'from-[#f97316] via-[#fb923c] to-[#f59e0b]',
    badgeClass: 'bg-white/95 text-accent-600 border border-accent-200/80',
    renderVisual: () => (
      <div className="mx-auto mt-5 flex h-[142px] w-[224px] items-center justify-center">
        <div className="relative flex h-32 w-32 items-center justify-center rounded-full border border-accent-300/70 bg-gradient-to-tr from-[#f97316] via-[#fb923c] to-[#0066ff] p-[3px] shadow-[0_14px_32px_rgba(249,115,22,0.22)]">
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
            <span className="font-mono text-[10px] font-semibold tracking-wider text-accent-600">PART</span>
            <span className="font-mono text-xl font-bold leading-none text-ink-900">1–20</span>
            <span className="mt-1 text-[9px] font-medium text-ink-500">L · R · W</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'mock',
    eyebrow: '04 · FULL MOCK ENGINE',
    title: '全真套题模考',
    subtitle: '官方机考界面 · 9 分制估分',
    to: '/sets/full-mock-a',
    bgClass: 'bg-gradient-to-br from-[#f5f3ff] via-[#faf8ff] to-[#ede9fe]/80 border border-violet-200/85',
    accentLine: 'from-[#7c3aed] via-[#8b5cf6] to-[#0066ff]',
    badgeClass: 'bg-white/95 text-violet-600 border border-violet-200/80',
    renderVisual: () => (
      <div className="mx-auto mt-5 w-[238px] rounded-[20px] border border-violet-200/85 bg-white/95 p-3 shadow-[0_16px_36px_rgba(124,58,237,0.10)]">
        <div className="mb-2 flex items-center justify-between font-mono text-[9.5px] text-ink-500">
          <span>BAND SPECTRUM</span>
          <span className="font-semibold text-violet-600">CD 1:1</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 rounded-[12px] bg-[#f8fafc] p-2">
          {[
            'from-[#0066ff] to-[#38bdf8]',
            'from-[#10b981] to-[#34d399]',
            'from-[#7c3aed] to-[#a78bfa]',
            'from-[#f97316] to-[#fb923c]',
            'from-[#0ea5e9] to-[#22d3ee]',
          ].map((grad, idx) => (
            <div
              key={idx}
              className={`h-[78px] rounded-full bg-gradient-to-b ${grad} shadow-xs`}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'speaking',
    eyebrow: '05 · SPEAKING 2026',
    title: '口语真题模考',
    subtitle: 'Part 1/2/3 新旧题与录音演练',
    to: '/speaking',
    bgClass: 'bg-gradient-to-br from-[#ecfdf5] via-[#f6fefb] to-[#d1fae5]/75 border border-emerald-200/85',
    accentLine: 'from-[#10b981] via-[#059669] to-[#06b6d4]',
    badgeClass: 'bg-white/95 text-emerald-700 border border-emerald-200/80',
    renderVisual: () => (
      <div className="mx-auto mt-6 flex w-[228px] flex-col items-center justify-center rounded-2xl border border-emerald-200/80 bg-white/95 p-4 shadow-[0_12px_28px_rgba(16,185,129,0.09)]">
        <div className="flex items-center gap-1.5">
          {[18, 34, 48, 28, 52, 36, 22, 42, 30, 18].map((h, i) => (
            <span
              key={i}
              style={{ height: `${h}px` }}
              className={`w-1.5 rounded-full ${
                i % 3 === 1
                  ? 'bg-gradient-to-t from-[#f97316] to-[#fdba74]'
                  : 'bg-gradient-to-t from-[#059669] via-[#10b981] to-[#34d399]'
              }`}
            />
          ))}
        </div>
        <span className="mt-3 font-mono text-[10.5px] font-medium text-ink-600">
          Part 2 · 02:00 计时录音模拟
        </span>
      </div>
    ),
  },
  {
    id: 'camp',
    eyebrow: '06 · SELF-STUDY LAB',
    title: '听阅自学营',
    subtitle: '科学打卡计划 · 突破听阅高分',
    to: '/self-study-camp',
    bgClass: 'bg-gradient-to-br from-[#eff6ff] via-[#ffffff] to-[#fff7ed] border border-accent-200/80',
    accentLine: 'from-[#f97316] via-[#0066ff] to-[#10b981]',
    badgeClass: 'bg-white/95 text-accent-600 border border-accent-200/80',
    renderVisual: () => (
      <div className="mx-auto mt-6 w-[228px] rounded-2xl border border-hairline bg-white/95 p-4 text-left text-ink-900 shadow-[0_14px_32px_rgba(15,31,61,0.07)]">
        <div className="flex items-center justify-between font-mono text-[10px] text-ink-500">
          <span>21D SPRINT</span>
          <span className="font-semibold text-accent-600">BAND 7.5+</span>
        </div>
        <div className="mt-3 space-y-2">
          {[
            { label: 'Week 1 · 语料词库筑基', pct: '100%', bar: 'from-[#0066ff] to-[#0ea5e9]', text: 'text-brand-600' },
            { label: 'Week 2 · 剑雅精听精读', pct: '82%', bar: 'from-[#10b981] to-[#34d399]', text: 'text-emerald-600' },
            { label: 'Week 3 · 机经全真模考', pct: '64%', bar: 'from-[#f97316] to-[#fb923c]', text: 'text-accent-600' },
          ].map((row) => (
            <div key={row.label}>
              <div className="flex justify-between text-[10px] font-medium text-ink-700">
                <span>{row.label}</span>
                <span className={`font-mono font-semibold ${row.text}`}>{row.pct}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  style={{ width: row.pct }}
                  className={`h-full rounded-full bg-gradient-to-r ${row.bar}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
]

type PromoVariant = 'cobalt' | 'emerald' | 'violet' | 'amber'

interface PromoTile {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  variant: PromoVariant
  primaryCta: { label: string; to: string }
  secondaryCta:
    | { label: string; to: string }
    | { label: string; action: 'camp_booking' | 'tutor_onboarding' }
  renderPreview: () => ReactNode
}

const VARIANT_STYLES: Record<
  PromoVariant,
  {
    surface: string
    topBar: string
    eyebrow: string
    primaryBtn: string
  }
> = {
  cobalt: {
    surface: 'bg-gradient-to-br from-[#eff6ff] via-[#ffffff] to-[#f8fafc] border border-brand-200/80',
    topBar: 'from-[#0066ff] via-[#0ea5e9] to-transparent',
    eyebrow: 'text-brand-700 bg-white/95 border-brand-200/80',
    primaryBtn: 'apple-pill-primary',
  },
  amber: {
    surface: 'bg-gradient-to-br from-[#fff7ed] via-[#ffffff] to-[#fffbeb] border border-accent-200/85',
    topBar: 'from-[#f97316] via-[#fb923c] to-transparent',
    eyebrow: 'text-accent-600 bg-white/95 border-accent-200/85',
    primaryBtn: 'sci-pill-accent',
  },
  emerald: {
    surface: 'bg-gradient-to-br from-[#ecfdf5] via-[#ffffff] to-[#f0fdf4] border border-emerald-200/85',
    topBar: 'from-[#10b981] via-[#34d399] to-transparent',
    eyebrow: 'text-emerald-700 bg-white/95 border-emerald-200/85',
    primaryBtn: 'sci-pill-emerald',
  },
  violet: {
    surface: 'bg-gradient-to-br from-[#f5f3ff] via-[#ffffff] to-[#faf5ff] border border-violet-200/85',
    topBar: 'from-[#7c3aed] via-[#a78bfa] to-transparent',
    eyebrow: 'text-violet-700 bg-white/95 border-violet-200/85',
    primaryBtn: 'sci-pill-violet',
  },
}

const PROMO_TILES: PromoTile[] = [
  {
    id: 'listening-bank',
    eyebrow: '// LISTENING · A / G',
    title: '听力真题题库',
    subtitle: '剑雅 C1–C21 与 9 分达人完整收录，分段音频流媒体播放与专家解析。',
    variant: 'cobalt',
    primaryCta: { label: '进入听力库', to: '/bank/listening' },
    secondaryCta: { label: '全文精听', to: '/bank/full-dictation' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[376px] rounded-2xl border border-brand-200/80 bg-white/95 p-4 text-left shadow-[0_14px_34px_rgba(0,102,255,0.08)]">
        <div className="flex items-center justify-between text-[11px] text-ink-500">
          <span className="font-semibold text-ink-900">Cambridge 21 · Test 1 · Part 1</span>
          <span className="rounded-full bg-accent-50 px-2 py-0.5 font-mono font-semibold text-accent-600">
            1.0x
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0066ff] to-[#0ea5e9] text-white shadow-[0_6px_14px_rgba(0,102,255,0.28)]">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <div className="flex flex-1 items-center gap-1">
            {[26, 48, 34, 62, 74, 44, 58, 70, 38, 52, 64, 40, 28, 50, 36].map((h, i) => (
              <span
                key={i}
                style={{ height: `${Math.round(h * 0.4)}px` }}
                className={`flex-1 rounded-full ${
                  i < 7
                    ? i % 2 === 0
                      ? 'bg-gradient-to-t from-[#0066ff] to-[#0ea5e9]'
                      : 'bg-gradient-to-t from-[#f97316] to-[#fb923c]'
                    : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] font-medium text-ink-500">03:18</span>
        </div>
      </div>
    ),
  },
  {
    id: 'reading-bank',
    eyebrow: '// READING · ACADEMIC & GENERAL',
    title: '阅读真题题库 A/G',
    subtitle: '双栏原文高亮对照阅读，支持题型与十大高频场景精准筛选。',
    variant: 'emerald',
    primaryCta: { label: '阅读 A 类', to: '/bank/reading-a' },
    secondaryCta: { label: '阅读 G 类', to: '/bank/reading-g' },
    renderPreview: () => (
      <div className="mx-auto grid w-full max-w-[376px] grid-cols-2 gap-2.5 rounded-2xl border border-emerald-200/85 bg-white/95 p-3.5 text-left shadow-[0_14px_34px_rgba(16,185,129,0.09)]">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
            Passage 2
          </div>
          <div className="mt-2 space-y-1.5">
            <div className="h-2 w-full rounded bg-slate-200/80" />
            <div className="h-2 w-11/12 rounded bg-gradient-to-r from-[#f97316]/60 to-[#fbbf24]/60" />
            <div className="h-2 w-4/5 rounded bg-slate-200/70" />
            <div className="h-2 w-10/12 rounded bg-slate-200/70" />
          </div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface-alt p-3">
          <div className="font-mono text-[10px] font-semibold text-ink-600">Questions 14–18</div>
          <div className="mt-2 space-y-1.5 font-mono text-[10px]">
            <div className="flex items-center justify-between rounded-md border border-emerald-200/80 bg-emerald-50/80 px-2 py-1 text-ink-900">
              <span>Q14</span>
              <span className="font-semibold text-emerald-700">TRUE</span>
            </div>
            <div className="flex items-center justify-between rounded-md border border-accent-200/80 bg-accent-50/80 px-2 py-1 text-ink-900">
              <span>Q15</span>
              <span className="font-semibold text-accent-600">NOT GIVEN</span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'writing-bank',
    eyebrow: '// WRITING · TASK 1 & TASK 2',
    title: '写作真题题库',
    subtitle: '实时字数统计、审题拆解提示与考官高分范文评分维度解析。',
    variant: 'violet',
    primaryCta: { label: '写作 A 类', to: '/bank/writing-a' },
    secondaryCta: { label: '写作 G 类', to: '/bank/writing-g' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[376px] rounded-2xl border border-violet-200/80 bg-white/95 p-4 text-left shadow-[0_14px_34px_rgba(124,58,237,0.08)]">
        <div className="flex items-center justify-between text-[11px] text-ink-600">
          <span className="font-semibold text-ink-900">Task 2 · Opinion Essay</span>
          <span className="rounded-full bg-violet-50 px-2.5 py-0.5 font-mono font-semibold text-violet-600">
            286 words
          </span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-2 w-full rounded bg-violet-100" />
          <div className="h-2 w-10/12 rounded bg-brand-100" />
          <div className="h-2 w-8/12 rounded bg-accent-100" />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10px]">
          {[
            { tag: 'TR 7.5', cls: 'border-brand-200/70 bg-brand-50 text-brand-700' },
            { tag: 'CC 8.0', cls: 'border-emerald-200/70 bg-emerald-50 text-emerald-700' },
            { tag: 'LR 7.5', cls: 'border-violet-200/70 bg-violet-50 text-violet-700' },
            { tag: 'GRA 7.5', cls: 'border-accent-200/70 bg-accent-50 text-accent-700' },
          ].map((item) => (
            <span
              key={item.tag}
              className={`rounded-full border px-2.5 py-0.5 font-semibold ${item.cls}`}
            >
              {item.tag}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'speaking-bank',
    eyebrow: '// SPEAKING · 2026 SEP–DEC',
    title: '口语题库与模考',
    subtitle: '当季新旧题与必考话题全覆盖，支持全真计时录音与高分思路示范。',
    variant: 'amber',
    primaryCta: { label: '进入口语库', to: '/speaking' },
    secondaryCta: { label: '在线模考', to: '/speaking/mock' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[376px] rounded-2xl border border-accent-200/80 bg-white/95 p-4 text-left shadow-[0_14px_34px_rgba(249,115,22,0.08)]">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-accent-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent-600">
            Part 2 · Cue Card
          </span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            当季新题
          </span>
        </div>
        <p className="mt-2.5 text-[13px] font-semibold text-ink-900">
          Describe a skill that took you a long time to learn
        </p>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] text-ink-500">
          <span className="h-2 w-2 rounded-full bg-accent-500 shadow-[0_0_8px_rgba(249,115,22,0.6)]" />
          <span>支持逐题录音回放与一键组卷练习</span>
        </div>
      </div>
    ),
  },
  {
    id: 'jijing-bank',
    eyebrow: '// JIJING · PART 1–20',
    title: '机经题库',
    subtitle: '高频听力、阅读、写作三科机经整合，支持单科突破或三科综合实考。',
    variant: 'amber',
    primaryCta: { label: '三科综合实考', to: '/jijing' },
    secondaryCta: { label: '听力机经', to: '/jijing/listening' },
    renderPreview: () => (
      <div className="mx-auto grid w-full max-w-[376px] grid-cols-3 gap-2.5 text-left">
        {[
          { tag: '听力', desc: 'Part 1–20', accent: 'text-brand-700 bg-brand-50 border border-brand-200/80' },
          { tag: '阅读', desc: '高频命中', accent: 'text-emerald-700 bg-emerald-50 border border-emerald-200/80' },
          { tag: '写作', desc: '范文精析', accent: 'text-violet-700 bg-violet-50 border border-violet-200/80' },
        ].map((card) => (
          <div
            key={card.tag}
            className="rounded-2xl border border-hairline bg-white/95 p-3 shadow-[0_8px_24px_rgba(15,31,61,0.05)]"
          >
            <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${card.accent}`}>
              {card.tag}
            </span>
            <div className="mt-2 text-[12px] font-semibold text-ink-900">{card.desc}</div>
            <div className="mt-0.5 font-mono text-[10px] text-ink-500">三科联动</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'sets-mock',
    eyebrow: '// FULL MOCK · INSPERA CD-IELTS',
    title: '套题模考',
    subtitle: '1:1 复刻官方电脑机考流程，支持三科全真模考与按需智能组卷。',
    variant: 'cobalt',
    primaryCta: { label: '三科全真模考', to: '/sets/full-mock-a' },
    secondaryCta: { label: '自由智能组卷', to: '/sets/generate' },
    renderPreview: () => (
      <div className="mx-auto flex w-full max-w-[376px] items-center justify-between rounded-2xl border border-brand-200/85 bg-white/95 px-5 py-4 text-left shadow-[0_14px_34px_rgba(0,102,255,0.09)]">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-brand-600">
            Estimated Band
          </div>
          <div className="mt-1 font-mono text-3xl font-bold tracking-tight text-accent-600">7.5</div>
          <div className="mt-0.5 font-mono text-[11px] text-ink-500">L 8.0 · R 8.0 · W 6.5</div>
        </div>
        <div className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-accent-400 bg-gradient-to-br from-[#eff6ff] to-[#fff7ed] font-mono text-xs font-bold text-brand-700 shadow-[0_0_20px_rgba(249,115,22,0.16)]">
          CD 1:1
        </div>
      </div>
    ),
  },
  {
    id: 'self-study-camp',
    eyebrow: '// SELF-STUDY CAMP',
    title: '听阅自学营',
    subtitle: '科学阶段打卡与高频错题复盘机制，助教伴学稳步突破听阅瓶颈。',
    variant: 'emerald',
    primaryCta: { label: '了解自学营', to: '/self-study-camp' },
    secondaryCta: { label: '预约课程规划', action: 'camp_booking' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[376px] rounded-2xl border border-emerald-200/85 bg-white/95 p-4 text-left shadow-[0_14px_34px_rgba(16,185,129,0.09)]">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { num: '21 天', label: '核心打卡周期', cls: 'border-brand-100 bg-brand-50/70', numCls: 'text-brand-600' },
            { num: '1v1', label: '错题规划答疑', cls: 'border-emerald-100 bg-emerald-50/70', numCls: 'text-emerald-600' },
            { num: '7.5+', label: '听阅目标冲刺', cls: 'border-accent-100 bg-accent-50/70', numCls: 'text-accent-600' },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-xl border px-2 py-2.5 ${stat.cls}`}
            >
              <div className={`font-mono text-[15px] font-bold ${stat.numCls}`}>{stat.num}</div>
              <div className="mt-0.5 text-[10px] text-ink-600">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'teacher-platform',
    eyebrow: '// FOR INSTITUTIONS & TUTORS',
    title: '教学管理平台',
    subtitle: '班级管理、在线布置作业、自动批阅与学员学情趋势一站式打通。',
    variant: 'violet',
    primaryCta: { label: '进入教学工作台', to: '/admin' },
    secondaryCta: { label: '机构 / 老师入驻', action: 'tutor_onboarding' },
    renderPreview: () => (
      <div className="mx-auto w-full max-w-[376px] rounded-2xl border border-violet-200/80 bg-white/95 p-4 text-left shadow-[0_14px_34px_rgba(124,58,237,0.08)]">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-ink-900">机构学情总览</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
            ● 实时同步
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { k: '班级管理', v: '12 班', vCls: 'text-brand-600' },
            { k: '已批阅作业', v: '98%', vCls: 'text-emerald-600' },
            { k: '模考授权池', v: '在线分配', vCls: 'text-accent-600' },
          ].map((item) => (
            <div key={item.k} className="rounded-xl border border-hairline/80 bg-surface-alt px-2 py-2">
              <div className={`font-mono text-[12px] font-bold ${item.vCls}`}>{item.v}</div>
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
          1. Full-Bleed Luminous High-Science Hero Stage
         ===================================================================== */}
      <section
        data-testid="home-hero"
        className="sci-hero-glow relative w-full overflow-hidden border-b border-hairline/80 px-5 pb-14 pt-12 text-center sm:px-8 sm:pb-16 sm:pt-16 lg:pt-20"
      >
        <div className="mx-auto max-w-[960px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent-200/80 bg-white/90 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-800 shadow-[0_4px_16px_rgba(15,31,61,0.05)] backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-accent-500 shadow-[0_0_8px_#f97316]" />
            <span>BC / IELTS LAB · 智能机考科研级备考引擎</span>
          </div>

          <h1 className="mt-4 text-[42px] font-semibold leading-[1.06] tracking-[-0.03em] text-ink-900 sm:text-[54px] lg:text-[60px]">
            点对点雅思
          </h1>
          <p className="mx-auto mt-3 max-w-[680px] text-[18px] font-normal leading-[1.4] tracking-[-0.01em] text-ink-700 sm:text-[21px] lg:text-[23px]">
            一站式现代雅思机考备考平台，10000+ 同期考生的数据化提分实验室。
          </p>

          {/* Live Platform Telemetry Stats Strip */}
          <div
            data-testid="home-live-stats"
            className="mt-5 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-full border border-hairline bg-white/90 px-5 py-2 font-mono text-[12px] text-ink-600 shadow-[0_6px_20px_rgba(15,31,61,0.05)] backdrop-blur-md"
          >
            {stats ? (
              <>
                <span>
                  真题集 <strong className="text-brand-600">{stats.total_books}</strong> 本
                </span>
                <span aria-hidden="true" className="text-ink-300">/</span>
                <span>
                  完整试卷 <strong className="text-accent-600">{stats.total_tests}</strong> 套
                </span>
                <span aria-hidden="true" className="text-ink-300">/</span>
                <span>
                  真题库 <strong className="text-emerald-600">{stats.total_questions.toLocaleString()}</strong> 题
                </span>
                <span aria-hidden="true" className="text-ink-300">/</span>
                <span className="font-semibold text-violet-600">C1–C21 FULL SYNC</span>
              </>
            ) : (
              <>
                <span>剑雅 C1–C21 + 9 分达人全覆盖</span>
                <span aria-hidden="true" className="text-ink-300">/</span>
                <span>官方 1:1 机考界面</span>
                <span aria-hidden="true" className="text-ink-300">/</span>
                <span className="font-semibold text-accent-600">刘夏来听阅语料库</span>
              </>
            )}
          </div>

          {/* Signature Dual Pill CTAs */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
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

        {/* Bespoke Multi-Device Scientific Glass Telemetry Centerpiece */}
        <div className="mx-auto mt-10 max-w-[840px] sm:mt-12">
          <div className="relative mx-auto flex flex-col items-center justify-center gap-4 sm:block sm:h-[364px]">
            {/* Rear Warm-Solar & Cobalt Multi-Hue Companion Module */}
            <div
              aria-hidden="true"
              className="hidden sm:flex sm:absolute sm:left-[8%] sm:top-4 sm:h-[312px] sm:w-[216px] sm:flex-col sm:justify-between sm:rounded-[28px] sm:border sm:border-accent-200/85 sm:bg-gradient-to-br sm:from-[#fff7ed] sm:via-[#ffffff] sm:to-[#eff6ff] sm:p-5 sm:text-left sm:text-ink-900 sm:shadow-[0_24px_56px_rgba(15,31,61,0.09)]"
            >
              <div className="grid w-[82px] grid-cols-2 gap-2 rounded-2xl border border-hairline/80 bg-white/85 p-2 shadow-inner backdrop-blur-md">
                <span className="h-7 w-7 rounded-full border border-brand-200 bg-gradient-to-br from-[#ffffff] to-[#dbeafe]" />
                <span className="h-7 w-7 rounded-full border border-emerald-200 bg-gradient-to-br from-[#ffffff] to-[#d1fae5]" />
                <span className="h-7 w-7 rounded-full border border-violet-200 bg-gradient-to-br from-[#ffffff] to-[#ede9fe]" />
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#f97316] to-[#ea580c] font-mono text-[9px] font-bold text-white shadow-xs">
                  9.0
                </span>
              </div>
              <div className="w-[120px]">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-600">
                  SYS // CD-IELTS
                </div>
                <div className="mt-1 text-[14px] font-semibold leading-snug tracking-tight text-ink-900">
                  点对点
                  <br />
                  精密机考引擎
                </div>
              </div>
            </div>

            {/* Foreground Wide Frosted-Glass Scientific Workspace Console */}
            <div className="relative z-10 w-full max-w-[552px] rounded-[28px] border-[4px] border-white bg-white/95 p-4 text-left ring-1 ring-hairline shadow-[0_28px_70px_rgba(15,31,61,0.11)] backdrop-blur-xl sm:absolute sm:right-[9%] sm:top-8 sm:p-5">
              {/* Top Mini Telemetry Bar */}
              <div className="flex items-center justify-between border-b border-hairline/80 pb-2.5 text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-[#0066ff] to-[#f97316] shadow-[0_0_8px_rgba(249,115,22,0.45)]" />
                  <span className="font-semibold text-ink-900">Cambridge 21 · Test 1</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-brand-200/80 bg-brand-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-brand-700">
                    54:20
                  </span>
                  <span className="rounded-full bg-gradient-to-r from-[#f97316] to-[#ea580c] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    Band 8.0
                  </span>
                </div>
              </div>

              {/* Split Workspace Body */}
              <div className="mt-3.5 grid gap-3 sm:grid-cols-12">
                {/* Left Pane: Luminous Reading & Warm Highlighting Preview */}
                <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-[#ecfdf5]/70 via-[#ffffff] to-[#eff6ff]/70 p-4 text-ink-900 sm:col-span-6">
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-emerald-700">
                    <span>READING PASSAGE 1</span>
                    <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[9.5px] text-emerald-700">
                      Highlight On
                    </span>
                  </div>
                  <div className="mt-2.5 text-[13px] font-semibold leading-snug text-ink-900">
                    Urban Microclimates & Sustainable Architecture
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-ink-600">
                    Researchers observed that{' '}
                    <span className="rounded bg-amber-200/80 px-1 font-semibold text-ink-900">
                      vegetated facades
                    </span>{' '}
                    reduce peak thermal loads across dense metropolitan corridors.
                  </p>
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-hairline bg-white/95 px-3 py-1.5 font-mono text-[10px] text-ink-700">
                    <span>Q1–Q13 已答 11/13</span>
                    <span className="font-bold text-emerald-600">85%</span>
                  </div>
                </div>

                {/* Right Pane: Corpus + Multi-Color Category Tiles */}
                <div className="flex flex-col justify-between gap-2.5 sm:col-span-6">
                  <div className="rounded-2xl border border-hairline/90 bg-surface-alt p-3.5">
                    <div className="flex items-center justify-between text-[10px] text-ink-500">
                      <span className="font-semibold text-ink-900">雅思语料库 · 精听词卡</span>
                      <span className="font-mono font-semibold text-accent-600">UK 🔊</span>
                    </div>
                    <div className="mt-1.5 text-[16px] font-semibold tracking-tight text-ink-900">
                      accommodation
                    </div>
                    <div className="font-mono text-[11px] text-ink-500">/əˌkɒm.əˈdeɪ.ʃən/ · n. 住宿</div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-medium">
                    <div className="flex items-center justify-between rounded-xl border border-brand-200/80 bg-brand-50 px-3 py-2 text-brand-700">
                      <span>剑雅听力</span>
                      <span className="font-mono">C1–21</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-accent-200/80 bg-accent-50 px-3 py-2 text-accent-700">
                      <span>高频机经</span>
                      <span className="font-mono">20P</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50 px-3 py-2 text-emerald-700">
                      <span>口语模考</span>
                      <span className="font-mono">P1–P3</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-violet-200/80 bg-violet-50 px-3 py-2 text-violet-700">
                      <span>写作范文</span>
                      <span className="font-mono">T1/T2</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. Luminous High-Science Module Carousel Strip
         ===================================================================== */}
      <section
        aria-label="核心学习模块精选"
        data-testid="home-editorial-carousel"
        className="relative mt-4 w-full bg-white"
        onMouseEnter={() => setIsCarouselHovered(true)}
        onMouseLeave={() => setIsCarouselHovered(false)}
      >
        {/* Top-Right Frosted Glass Play/Pause & Navigation Controls */}
        <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
          <button
            type="button"
            aria-label="上一项"
            onClick={() => scrollToSlide(activeSlide - 1)}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-brand-200/80 bg-white/90 text-ink-800 shadow-sm backdrop-blur-md transition hover:border-brand-600 hover:bg-brand-600 hover:text-white sm:flex"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="下一项"
            onClick={() => scrollToSlide(activeSlide + 1)}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-brand-200/80 bg-white/90 text-ink-800 shadow-sm backdrop-blur-md transition hover:border-brand-600 hover:bg-brand-600 hover:text-white sm:flex"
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
            className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-200/80 bg-white/95 text-brand-600 shadow-sm backdrop-blur-md transition hover:border-brand-600 hover:bg-brand-600 hover:text-white"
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

        {/* Crisp Luminous Scientific Panels */}
        <div
          ref={trackRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-3.5 pb-1"
        >
          {CAROUSEL_ITEMS.map((item, idx) => (
            <Link
              key={item.id}
              ref={(el) => {
                cardRefs.current[idx] = el
              }}
              to={item.to}
              onClick={() => setActiveSlide(idx)}
              className={`group relative flex min-h-[308px] w-[82vw] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[26px] px-7 pb-7 pt-8 text-center text-ink-900 shadow-[0_8px_28px_rgba(15,60,140,0.05)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_rgba(0,102,255,0.11)] sm:w-[46vw] lg:w-[31vw] xl:w-[27vw] ${item.bgClass}`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${item.accentLine}`}
              />
              <div>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.12em] ${item.badgeClass}`}
                >
                  {item.eyebrow}
                </span>
                <h2 className="mt-2.5 text-[24px] font-semibold tracking-[-0.02em] text-ink-900">
                  {item.title}
                </h2>
                <p className="mt-1 text-[14px] text-ink-600">{item.subtitle}</p>
              </div>
              {item.renderVisual()}
            </Link>
          ))}
        </div>

        {/* Centered Luminous Capsule + Dot Pagination Strip */}
        <div
          data-testid="carousel-dots"
          className="flex items-center justify-center gap-2 bg-white py-5"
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
                  active
                    ? 'w-8 bg-gradient-to-r from-[#0066ff] to-[#f97316]'
                    : 'w-2 bg-slate-200 hover:bg-brand-400'
                }`}
              />
            )
          })}
        </div>
      </section>

      {/* =====================================================================
          3. Asymmetric Split Feature Band (Crystalline Glass Stack + Studio)
         ===================================================================== */}
      <section
        data-testid="home-split-feature"
        className="sci-grid-bg w-full overflow-hidden border-y border-hairline/80 bg-gradient-to-b from-[#f8fafc] via-[#ffffff] to-[#ffffff] px-5 py-16 sm:px-8 sm:py-20 lg:py-24"
      >
        <div className="mx-auto grid max-w-[1160px] items-center gap-12 lg:grid-cols-12">
          {/* Left: Layered Multi-Hue Four-Skill Fanned Composition */}
          <div className="relative mx-auto flex h-[340px] w-full max-w-[480px] items-end justify-center sm:h-[400px] lg:col-span-7">
            {/* Fanned Card 1: Emerald Mint (Speaking) */}
            <div
              aria-hidden="true"
              className="absolute right-[10%] top-[2%] h-[200px] w-[142px] rotate-[6deg] rounded-[20px] border border-emerald-200/90 bg-gradient-to-br from-[#ecfdf5] to-[#a7f3d0] p-3.5 shadow-[0_12px_30px_rgba(16,185,129,0.12)] sm:h-[224px] sm:w-[162px]"
            >
              <span className="block h-3 w-3 rounded-full bg-emerald-500/45" />
              <div className="mt-16 text-right text-[11px] font-semibold text-emerald-900">口语题库</div>
            </div>

            {/* Fanned Card 2: Electric Violet (Writing) */}
            <div
              aria-hidden="true"
              className="absolute right-[21%] top-[8%] h-[200px] w-[142px] -rotate-[12deg] rounded-[20px] border border-violet-200/90 bg-gradient-to-br from-[#f5f3ff] to-[#ddd6fe] p-3.5 shadow-[0_12px_30px_rgba(124,58,237,0.12)] sm:h-[224px] sm:w-[162px]"
            >
              <span className="block h-3 w-3 rounded-full bg-violet-500/45" />
              <div className="mt-16 text-right text-[11px] font-semibold text-violet-900">写作范文</div>
            </div>

            {/* Fanned Card 3: Solar Amber-Orange (Reading) */}
            <div
              aria-hidden="true"
              className="absolute left-[22%] top-[18%] h-[200px] w-[144px] -rotate-[32deg] rounded-[20px] border border-accent-200/90 bg-gradient-to-br from-[#fff7ed] to-[#fed7aa] p-3.5 shadow-[0_14px_32px_rgba(249,115,22,0.14)] sm:h-[224px] sm:w-[164px]"
            >
              <span className="block h-3 w-3 rounded-full bg-accent-500/50" />
              <div className="mt-16 text-right text-[11px] font-semibold text-accent-700">阅读真题</div>
            </div>

            {/* Fanned Card 4: Electric Cobalt Gradient (Listening) */}
            <div
              aria-hidden="true"
              className="absolute left-[13%] top-[34%] h-[190px] w-[142px] -rotate-[52deg] rounded-[20px] border border-white/30 bg-gradient-to-br from-[#0066ff] to-[#0ea5e9] p-3.5 shadow-[0_16px_36px_rgba(0,102,255,0.25)] sm:h-[214px] sm:w-[162px]"
            >
              <span className="block h-3 w-3 rounded-full bg-white/40" />
              <div className="mt-14 text-right text-[11px] font-semibold text-white">听力语料</div>
            </div>

            {/* Foreground Upright Studio Tablet */}
            <div className="relative z-10 w-[294px] sm:w-[348px]">
              {/* Precision Stylus */}
              <div
                aria-hidden="true"
                className="mx-auto mb-1.5 h-2 w-[156px] rounded-full border border-hairline bg-gradient-to-r from-[#dbeafe] via-white to-[#ffedd5] shadow-xs"
              />
              {/* Silver-White Glass Screen Frame */}
              <div className="rounded-[22px] border-[5px] border-[#e2e8f0] bg-white p-3 text-left shadow-[0_24px_56px_rgba(15,31,61,0.12)]">
                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-7 rounded-xl bg-gradient-to-br from-[#0066ff] via-[#3b82f6] to-[#f97316] p-3 text-white">
                    <div className="font-mono text-[9px] font-semibold tracking-wider text-white/90">
                      IELTS CORPUS LAB
                    </div>
                    <div className="mt-1.5 text-[15px] font-bold leading-tight tracking-tight">
                      听阅语料库
                      <br />
                      与审题训练
                    </div>
                    <div className="mt-3 flex gap-1">
                      <span className="h-1.5 w-8 rounded-full bg-white" />
                      <span className="h-1.5 w-6 rounded-full bg-amber-200" />
                      <span className="h-1.5 w-10 rounded-full bg-white/45" />
                    </div>
                  </div>
                  <div className="col-span-5 flex flex-col justify-between rounded-xl border border-hairline bg-surface-alt p-2.5 text-ink-900">
                    <div>
                      <div className="text-[9px] font-semibold text-ink-500">今日目标</div>
                      <div className="mt-0.5 font-mono text-[16px] font-bold text-accent-600">120 词</div>
                    </div>
                    <div className="space-y-1">
                      <div className="rounded-md bg-brand-50 px-1.5 py-1 text-[9px] font-medium text-brand-700">
                        错词本已同步
                      </div>
                      <div className="rounded-md bg-emerald-50 px-1.5 py-1 text-[9px] font-medium text-emerald-700">
                        审题通关 9/9
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {/* Sleek Angled Dock */}
              <div
                aria-hidden="true"
                className="mx-auto -mt-1 h-7 w-[96%] rounded-b-2xl border-t border-hairline bg-gradient-to-b from-[#f8fafc] to-[#e2e8f0] shadow-[0_14px_26px_rgba(15,31,61,0.10)]"
                style={{ transform: 'perspective(360px) rotateX(28deg)' }}
              />
            </div>
          </div>

          {/* Right: Crisp Scientific Editorial Typography + Dual Pill CTAs */}
          <div className="text-center lg:col-span-5">
            <span className="inline-block rounded-full border border-accent-200 bg-accent-50 px-3 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent-600">
              // CORE VOCABULARY ENGINE
            </span>
            <h2 className="mt-3 text-[38px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink-900 sm:text-[48px]">
              雅思语料库
            </h2>
            <p className="mx-auto mt-3.5 max-w-[380px] text-[18px] leading-[1.45] text-ink-700 sm:text-[21px]">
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
          4. 2-Column Luminous High-Science Bento Grid (All 8 Categories)
         ===================================================================== */}
      <section
        aria-label="全科题库与服务导航"
        data-testid="home-promo-grid"
        className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-4 bg-white p-4 md:grid-cols-2 lg:p-6"
      >
        {PROMO_TILES.map((tile) => {
          const style = VARIANT_STYLES[tile.variant]
          return (
            <article
              key={tile.id}
              className={`relative flex min-h-[420px] flex-col justify-between overflow-hidden rounded-[28px] px-6 pb-8 pt-10 text-center text-ink-900 shadow-[0_10px_30px_rgba(15,60,140,0.05)] transition-shadow duration-300 hover:shadow-[0_18px_44px_rgba(0,102,255,0.10)] sm:min-h-[450px] sm:px-10 sm:pt-12 ${style.surface}`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${style.topBar}`}
              />
              <div className="mx-auto max-w-[440px]">
                <p
                  className={`inline-block rounded-full border px-3 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] ${style.eyebrow}`}
                >
                  {tile.eyebrow}
                </p>
                <h2 className="mt-3 text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] text-ink-900 sm:text-[36px]">
                  {tile.title}
                </h2>
                <p className="mt-2.5 text-[15px] leading-[1.5] text-ink-600 sm:text-[16.5px]">
                  {tile.subtitle}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to={tile.primaryCta.to}
                    className={`${style.primaryBtn} px-5 py-2 text-[14px]`}
                  >
                    {tile.primaryCta.label}
                  </Link>
                  {'to' in tile.secondaryCta ? (
                    <Link
                      to={tile.secondaryCta.to}
                      className="apple-pill-outline px-5 py-2 text-[14px]"
                    >
                      {tile.secondaryCta.label}
                    </Link>
                  ) : (() => {
                    const action = tile.secondaryCta.action
                    return (
                      <button
                        type="button"
                        onClick={() => handleTileAction(action)}
                        className="apple-pill-outline px-5 py-2 text-[14px]"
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
