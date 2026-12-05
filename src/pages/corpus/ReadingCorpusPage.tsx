import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Modal } from '../../components/common/Modal'
import { CircularAccuracyRing } from '../../components/corpus/CircularAccuracyRing'
import {
  PreTestScopeModal,
  StudyGuideModal,
  TargetBandModal,
  TestRecordsModal,
} from '../../components/corpus/CorpusModals'
import { CorpusSubNav } from '../../components/corpus/CorpusSubNav'
import { CorpusWordListPanel } from '../../components/corpus/CorpusWordListPanel'
import {
  getWordAudioText,
  loadGuestTargetBand,
  playWordPronunciation,
  saveGuestTargetBand,
  type CorpusIntervalOption,
  type CorpusTestScope,
} from '../../components/corpus/corpusUtils'
import { useAuth } from '../../context/AuthContext'
import {
  READING_CHAPTERS,
  READING_STUDY_GUIDE_STEPS,
  type SpecialtySeries,
} from '../../data/corpus'
import type { CorpusChapter, CorpusWord, WordBook } from '../../types'

type Mode = 'test' | 'learn'

export function ReadingCorpusPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, updateTargetBand } = useAuth()

  const initialChapter = searchParams.get('chapter') || READING_CHAPTERS[0].id
  const initialMode: Mode = searchParams.get('mode') === 'learn' ? 'learn' : 'test'

  const [chapters, setChapters] = useState<CorpusChapter[]>(READING_CHAPTERS)
  const [chapter, setChapter] = useState<string>(initialChapter)
  const [mode, setMode] = useState<Mode>(initialMode)
  const [wordBooks, setWordBooks] = useState<WordBook[]>([])
  const [specialtySeries, setSpecialtySeries] = useState<SpecialtySeries[]>([])
  const [studyGuideSteps, setStudyGuideSteps] = useState(READING_STUDY_GUIDE_STEPS)
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<CorpusWord[]>([])
  const [expandedBookId, setExpandedBookId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [guideOpen, setGuideOpen] = useState(false)
  const [tfngTipsOpen, setTfngTipsOpen] = useState(false)
  const [headingTipsOpen, setHeadingTipsOpen] = useState(false)
  const [bandModalOpen, setBandModalOpen] = useState(false)
  const [guestBand, setGuestBand] = useState<number | null>(() => loadGuestTargetBand())

  const [preTestBook, setPreTestBook] = useState<{
    id: string
    title: string
    total: number
    learnedCount: number
  } | null>(null)
  const [recordsBook, setRecordsBook] = useState<{
    id: string
    title: string
    targetAccuracy: number
  } | null>(null)

  const effectiveTargetBand = user?.target_band ?? guestBand

  const refreshCorpus = useCallback((activeChapter: string, searchKw = '') => {
    setLoading(true)
    api
      .getReadingCorpus(activeChapter, searchKw)
      .then((res) => {
        if (res.chapters.length > 0) setChapters(res.chapters)
        setWordBooks(res.wordBooks)
        setSpecialtySeries(res.specialtySeries)
        if (res.studyGuideSteps?.length) setStudyGuideSteps(res.studyGuideSteps)
        setSearchResults(res.searchResults)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refreshCorpus(chapter)
    setExpandedBookId(null)
  }, [chapter, user?.id, refreshCorpus])

  function handleSelectChapter(nextChapter: string) {
    setChapter(nextChapter)
    setSearchParams({ chapter: nextChapter, mode }, { replace: true })
  }

  function handleSelectMode(nextMode: Mode) {
    setMode(nextMode)
    setSearchParams({ chapter, mode: nextMode }, { replace: true })
  }

  async function handleSaveTargetBand(band: number) {
    if (user) {
      await updateTargetBand(band)
    } else {
      saveGuestTargetBand(band)
      setGuestBand(band)
    }
    refreshCorpus(chapter, search)
  }

  function launchBook(
    book: {
      id: string
      title: string
      chapterId?: string
      total: number
      mastered?: number
      learning?: number
      overTarget?: number
    },
    overrideMode?: Mode,
  ) {
    const chId = book.chapterId || chapter
    const runMode = overrideMode ?? mode
    if (chId === 'read-chapter-1' && runMode === 'test') {
      const learnedCount = (book.mastered || 0) + (book.learning || 0) + (book.overTarget || 0)
      setPreTestBook({
        id: book.id,
        title: book.title,
        total: book.total,
        learnedCount,
      })
      return
    }
    navigate(`/corpus/reading/practice/${encodeURIComponent(book.id)}?mode=${runMode}&chapter=${chId}`)
  }

  function handleStartPreTest(opts: { scope: CorpusTestScope; limit: number; interval: CorpusIntervalOption }) {
    if (!preTestBook) return
    const targetId = preTestBook.id
    setPreTestBook(null)
    const qs = new URLSearchParams({
      mode: 'test',
      chapter,
      scope: opts.scope,
      limit: String(opts.limit),
      interval: opts.interval,
    })
    navigate(`/corpus/reading/practice/${encodeURIComponent(targetId)}?${qs.toString()}`)
  }

  function toggleWordList(bookId: string) {
    setExpandedBookId((prev) => (prev === bookId ? null : bookId))
  }

  const heroBook = useMemo(
    () => wordBooks.find((b) => b.id === 'read-core-words' || b.isHero),
    [wordBooks],
  )
  const chunkBook = useMemo(() => wordBooks.find((b) => b.id === 'read-core-chunks'), [wordBooks])
  const errorBook = useMemo(() => wordBooks.find((b) => b.id === 'read-error-book'), [wordBooks])
  const sceneSeries = useMemo(
    () => specialtySeries.find((s) => s.id === 'read-scenes') ?? specialtySeries[0],
    [specialtySeries],
  )

  const renderStatusStrip = (book: WordBook) => {
    const total = Math.max(1, book.total)
    const mastered = book.mastered || 0
    const learning = book.learning || 0
    const overTarget = book.overTarget || 0
    const unlearned = book.unlearned ?? Math.max(0, book.total - mastered - learning - overTarget)
    const pct = Math.min(100, Math.round((mastered / total) * 100))

    return (
      <div>
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="text-ink-500">掌握进度</span>
          <span className="font-semibold text-ink-800">
            {mastered} / {book.total} 项 ({pct}%)
          </span>
        </div>
        <div className="mb-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#10b981] to-[#0066ff] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">未学习 {unlearned}</span>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">学习中 {learning}</span>
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-600">超标 {overTarget}</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">已掌握 {mastered}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="pb-6">
      <Breadcrumb current="刘夏来雅思阅读语料库" />
      <CorpusSubNav active="reading" />

      {/* 3 Horizontal Top Chapter Cards matching ielts.itongzhuo.com */}
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        {chapters.map((c, idx) => {
          const active = c.id === chapter
          const pct = c.progressPercent ?? 0
          return (
            <button
              key={c.id}
              type="button"
              title={c.tooltip}
              onClick={() => handleSelectChapter(c.id)}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 text-left transition ${
                active
                  ? 'sci-banner text-ink-900 ring-2 ring-brand-500/45'
                  : 'border border-hairline/90 bg-surface text-ink-800 shadow-xs hover:border-brand-400/60 hover:shadow-md'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold ${
                        active
                          ? 'bg-gradient-to-br from-[#10b981] to-[#059669] text-white shadow-xs'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-base font-extrabold tracking-tight text-ink-900">{c.title}</span>
                  </div>
                  {active ? (
                    <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      当前训练
                    </span>
                  ) : (
                    <span className="text-[11px] text-ink-400 group-hover:text-emerald-600">点击切换 ›</span>
                  )}
                </div>
                <div className="mt-2 text-sm font-semibold text-ink-900">
                  {c.theme}
                </div>
                <p
                  className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
                    active ? 'text-ink-600' : 'text-ink-500'
                  }`}
                >
                  {c.tooltip}
                </p>
              </div>

              <div className="mt-4">
                <div
                  className={`mb-1 flex items-center justify-between font-mono text-[11px] ${
                    active ? 'text-brand-700' : 'text-ink-500'
                  }`}
                >
                  <span>章节掌握度</span>
                  <span>
                    {c.masteredWords ?? 0} / {c.totalWords ?? 0} 项 ({pct}%)
                  </span>
                </div>
                <div
                  className={`h-1.5 w-full overflow-hidden rounded-full ${
                    active ? 'bg-brand-100' : 'bg-slate-100'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      active ? 'bg-gradient-to-r from-[#10b981] to-[#0066ff]' : 'bg-slate-400'
                    }`}
                    style={{ width: `${Math.max(active ? 4 : 0, pct)}%` }}
                  />
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Mode Switcher + Target Band + Study Guide + Search */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-400/15 bg-surface px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-full bg-slate-100 p-1 text-sm">
            <button
              type="button"
              onClick={() => handleSelectMode('test')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                mode === 'test'
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              测试模式
            </button>
            <button
              type="button"
              onClick={() => handleSelectMode('learn')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                mode === 'learn'
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              学习模式
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBandModalOpen(true)}
            className="rounded-full border border-amber-300/70 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            {effectiveTargetBand ? `目标分 ${effectiveTargetBand.toFixed(1)} · 修改` : '去填写目标分'}
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="rounded-full border border-ink-400/20 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-brand-600/40 hover:text-brand-600"
          >
            📖 阅读语料库学习指南
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') refreshCorpus(chapter, search)
            }}
            placeholder="搜索阅读语料库词汇 / 释义..."
            className="w-56 rounded-full border border-ink-400/25 bg-white px-3.5 py-1.5 text-xs focus:border-brand-600 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => refreshCorpus(chapter, search)}
            className="rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            搜索
          </button>
          {searchResults.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setSearchResults([])
              }}
              className="rounded-full border border-ink-400/20 px-2.5 py-1.5 text-xs text-ink-500 hover:bg-slate-50"
            >
              清空
            </button>
          )}
        </div>
      </div>

      {/* Global Reading Corpus Search Results */}
      {searchResults.length > 0 && (
        <div className="mb-5 rounded-2xl border border-ink-400/15 bg-surface p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink-900">
              阅读语料库搜索结果（共 {searchResults.length} 项）
            </h3>
            <span className="text-xs text-ink-400">点击发音图标试听，点击词书直达练习</span>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {searchResults.map((w) => (
              <div
                key={`${w.book_id}-${w.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-ink-400/15 bg-slate-50/60 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const txt = getWordAudioText(w)
                        playWordPronunciation({
                          text: txt,
                          audioUrl: api.getCorpusAudioUrl(txt, 'uk'),
                          accent: 'uk',
                        })
                      }}
                      className="rounded-full bg-white px-2 py-0.5 text-xs text-brand-600 shadow-2xs hover:bg-brand-50"
                      title="播放英音"
                    >
                      🔊
                    </button>
                    <span className="truncate text-sm font-bold text-ink-900">{w.word}</span>
                    {w.phonetic && <span className="text-xs text-ink-400">{w.phonetic}</span>}
                  </div>
                  <div className="mt-1 truncate text-xs text-ink-600">{w.meaning_zh}</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/corpus/reading/practice/${encodeURIComponent(w.book_id)}?mode=learn&chapter=${w.chapter_id || chapter}`,
                    )
                  }
                  className="shrink-0 rounded-full border border-brand-600/30 bg-white px-3 py-1 text-[11px] font-semibold text-brand-600 hover:bg-brand-600 hover:text-white"
                >
                  {w.book_title || w.book_id} ›
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && wordBooks.length === 0 ? (
        <div className="rounded-2xl border border-ink-400/15 bg-surface p-12 text-center text-sm text-ink-500">
          正在加载刘夏来雅思阅读语料库…
        </div>
      ) : null}

      {/* =====================================================================
          CHAPTER 1: 阅读核心词 + 核心语块 + 阅读错词本 + 10大阅读场景词
         ===================================================================== */}
      {chapter === 'read-chapter-1' && (
        <div className="space-y-6">
          {/* Hero Book: 阅读核心词训练 */}
          {heroBook && (
            <div>
              <div className="relative overflow-hidden rounded-3xl border border-brand-600/25 bg-gradient-to-br from-brand-50/60 via-white to-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-6">
                  <div className="max-w-2xl flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-600 px-3 py-0.5 text-[11px] font-bold text-white">
                        HOT! 明星词书
                      </span>
                      <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        必修
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        A1~B2 · 进阶
                      </span>
                    </div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-ink-900">
                      {heroBook.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-ink-600">{heroBook.rationale}</p>

                    <div className="pt-1">{renderStatusStrip(heroBook)}</div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => launchBook(heroBook)}
                        className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-500"
                      >
                        {mode === 'test' ? '开始看词识义测试' : '开始学习核心词'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWordList(heroBook.id)}
                        className="rounded-full border border-ink-400/25 bg-white px-4 py-2 text-xs font-semibold text-ink-700 hover:border-brand-600/40 hover:text-brand-600"
                      >
                        {expandedBookId === heroBook.id ? '收起词表' : '展开词表详情'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRecordsBook({
                            id: heroBook.id,
                            title: heroBook.title,
                            targetAccuracy: heroBook.targetAccuracy,
                          })
                        }
                        className="rounded-full border border-ink-400/20 bg-white px-4 py-2 text-xs font-semibold text-ink-600 hover:bg-slate-50"
                      >
                        查看我的测试记录 {heroBook.recentTestCount ? `(${heroBook.recentTestCount})` : ''}
                      </button>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-brand-600/15 bg-white/90 px-6 py-4 shadow-2xs">
                    <CircularAccuracyRing
                      accuracy={heroBook.myAccuracy}
                      targetAccuracy={heroBook.targetAccuracy}
                      size={112}
                    />
                  </div>
                </div>
              </div>

              {expandedBookId === heroBook.id && (
                <CorpusWordListPanel
                  bookId={heroBook.id}
                  bookTitle={heroBook.title}
                  onClose={() => setExpandedBookId(null)}
                  onStartPractice={(bid) =>
                    navigate(`/corpus/reading/practice/${encodeURIComponent(bid)}?mode=${mode}&chapter=${chapter}`)
                  }
                />
              )}
            </div>
          )}

          {/* Secondary Row: 阅读核心语块训练 + 阅读错词本 */}
          <div className="grid gap-4 md:grid-cols-2">
            {[chunkBook, errorBook].filter(Boolean).map((book) => {
              if (!book) return null
              const isErr = book.category === 'error_book'
              return (
                <div key={book.id}>
                  <div className="flex h-full flex-col justify-between rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs transition hover:border-brand-600/35 hover:shadow-md">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                isErr
                                  ? 'bg-rose-50 text-rose-600'
                                  : 'bg-brand-50 text-brand-700'
                              }`}
                            >
                              {book.tag}
                            </span>
                            {book.bandTag && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-ink-600">
                                {book.bandTag}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-lg font-extrabold text-ink-900">{book.title}</h3>
                        </div>
                        <CircularAccuracyRing
                          accuracy={book.myAccuracy}
                          targetAccuracy={book.targetAccuracy}
                          size={72}
                        />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-ink-500">{book.rationale}</p>
                      <div className="mt-4">{renderStatusStrip(book)}</div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-ink-400/10 pt-4">
                      <button
                        type="button"
                        onClick={() => launchBook(book)}
                        className="rounded-full bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
                      >
                        {mode === 'test' ? '开始测试' : '开始学习'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWordList(book.id)}
                        className="rounded-full border border-ink-400/20 px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-brand-600/40 hover:text-brand-600"
                      >
                        {expandedBookId === book.id ? '收起词表' : '展开词表详情'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRecordsBook({
                            id: book.id,
                            title: book.title,
                            targetAccuracy: book.targetAccuracy,
                          })
                        }
                        className="rounded-full border border-ink-400/15 px-3 py-1.5 text-xs text-ink-500 hover:bg-slate-50"
                      >
                        测试记录
                      </button>
                    </div>
                  </div>
                  {expandedBookId === book.id && (
                    <CorpusWordListPanel
                      bookId={book.id}
                      bookTitle={book.title}
                      onClose={() => setExpandedBookId(null)}
                      onStartPractice={(bid) =>
                        navigate(
                          `/corpus/reading/practice/${encodeURIComponent(bid)}?mode=${mode}&chapter=${chapter}`,
                        )
                      }
                    />
                  )}
                </div>
              )
            })}
          </div>

          {/* 10 Reading Scene Word Books */}
          {sceneSeries && (
            <div className="rounded-3xl border border-ink-400/15 bg-surface p-6 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-extrabold text-ink-900">{sceneSeries.title}</h3>
                    <span className="rounded-full bg-surface-alt px-2.5 py-0.5 text-[11px] font-medium text-ink-700">
                      针对性练习 · 10大高频场景
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">
                    做题时如果看不明白某个场景的文章，或者某个场景正确率特别低，就来针对性刷完对应场景词再去做同场景真题。
                  </p>
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                {sceneSeries.cards.map((card) => {
                  const pct = card.count > 0 ? Math.round(((card.mastered || 0) / card.count) * 100) : 0
                  return (
                    <div
                      key={card.id}
                      className="flex flex-col justify-between rounded-2xl border border-ink-400/15 bg-slate-50/60 p-4 transition hover:border-brand-600/40 hover:bg-white hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-brand-600">
                            {card.note || '场景词'}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-600">
                            {card.count} 词
                          </span>
                        </div>
                        <div className="mt-2 text-sm font-bold text-ink-900">{card.title}</div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-500">
                          {card.rationale}
                        </p>
                      </div>

                      <div className="mt-3 space-y-2.5">
                        <div>
                          <div className="mb-1 flex justify-between text-[10px] text-ink-500">
                            <span>已掌握 {card.mastered || 0}/{card.count}</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-brand-600"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              launchBook({
                                id: card.id,
                                title: card.title,
                                chapterId: card.chapterId,
                                total: card.count,
                                mastered: card.mastered,
                                learning: card.learning,
                                overTarget: card.overTarget,
                              })
                            }
                            className="flex-1 rounded-full bg-brand-600 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-700"
                          >
                            {mode === 'test' ? '测试' : '学习'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWordList(card.id)}
                            className="rounded-full border border-ink-400/20 bg-white px-2.5 py-1.5 text-[11px] text-ink-600 hover:text-brand-600"
                          >
                            词表
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {expandedBookId && sceneSeries.cards.some((c) => c.id === expandedBookId) && (
                <CorpusWordListPanel
                  bookId={expandedBookId}
                  bookTitle={sceneSeries.cards.find((c) => c.id === expandedBookId)?.title || expandedBookId}
                  onClose={() => setExpandedBookId(null)}
                  onStartPractice={(bid) =>
                    navigate(`/corpus/reading/practice/${encodeURIComponent(bid)}?mode=${mode}&chapter=${chapter}`)
                  }
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          CHAPTER 2: 考点词替换训练 / 同义替换训练 / 判断题考点识别（F/NG）
         ===================================================================== */}
      {chapter === 'read-chapter-2' && (
        <div className="space-y-4">
          {wordBooks.map((book) => {
            const isHot = book.id === 'read-ch2-exam-keyword'
            const isTfng = book.id === 'read-ch2-tfng'
            return (
              <div key={book.id}>
                <div
                  className={`rounded-3xl border p-6 shadow-xs transition hover:shadow-md ${
                    isHot
                      ? 'border-brand-600/30 bg-gradient-to-r from-brand-50/60 via-white to-white'
                      : 'border-ink-400/15 bg-surface'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-6">
                    <div className="max-w-2xl flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {isHot && (
                          <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                            必修 · HOT明星词书
                          </span>
                        )}
                        {!isHot && (
                          <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            {isTfng ? '考点 · 针对性训练' : '必修 · 基础替换'}
                          </span>
                        )}
                        {book.bandTag && (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            目标分 {book.bandTag}
                          </span>
                        )}
                        {isTfng && (
                          <button
                            type="button"
                            onClick={() => setTfngTipsOpen(true)}
                            className="text-xs font-semibold text-brand-600 underline-offset-2 hover:underline"
                          >
                            不知道如何找考点？查看 F/NG 技巧 ›
                          </button>
                        )}
                      </div>

                      <h3 className="text-xl font-extrabold text-ink-900">{book.title}</h3>
                      <p className="text-xs leading-relaxed text-ink-600">{book.rationale}</p>
                      <div className="pt-1">{renderStatusStrip(book)}</div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-3">
                      <CircularAccuracyRing
                        accuracy={book.myAccuracy}
                        targetAccuracy={book.targetAccuracy}
                        size={86}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => launchBook(book, 'learn')}
                          className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-500"
                        >
                          开始学习
                        </button>
                        <button
                          type="button"
                          onClick={() => launchBook(book, 'test')}
                          className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700"
                        >
                          计时测评
                        </button>
                        {!isTfng && (
                          <button
                            type="button"
                            onClick={() => toggleWordList(book.id)}
                            className="rounded-full border border-ink-400/20 bg-white px-3.5 py-2 text-xs font-medium text-ink-700 hover:border-brand-600/40 hover:text-brand-600"
                          >
                            {expandedBookId === book.id ? '收起词表' : '展开词表详情'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setRecordsBook({
                              id: book.id,
                              title: book.title,
                              targetAccuracy: book.targetAccuracy,
                            })
                          }
                          className="rounded-full border border-ink-400/15 bg-white px-3.5 py-2 text-xs text-ink-600 hover:bg-slate-50"
                        >
                          测试记录
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {expandedBookId === book.id && (
                  <CorpusWordListPanel
                    bookId={book.id}
                    bookTitle={book.title}
                    onClose={() => setExpandedBookId(null)}
                    onStartPractice={(bid) =>
                      navigate(`/corpus/reading/practice/${encodeURIComponent(bid)}?mode=learn&chapter=${chapter}`)
                    }
                  />
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* =====================================================================
          CHAPTER 3: 长难句拆分训练 / 标题题段落结构分析
         ===================================================================== */}
      {chapter === 'read-chapter-3' && (
        <div className="grid gap-5 md:grid-cols-2">
          {wordBooks.map((book) => {
            const isHeading = book.id === 'read-ch3-paragraph-heading'
            const pct = book.total > 0 ? Math.round(((book.mastered || 0) / book.total) * 100) : 0
            return (
              <div
                key={book.id}
                className="flex flex-col justify-between rounded-3xl border border-ink-400/15 bg-surface p-6 shadow-xs transition hover:border-brand-600/35 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-brand-600/10 px-2.5 py-0.5 text-[11px] font-bold text-brand-600">
                        针对性训练 · 精读
                      </span>
                      <span className="rounded-full bg-surface-alt px-2.5 py-0.5 text-[11px] font-medium text-ink-700">
                        {isHeading ? '基础分 ≥ 7分' : '意群拆分'}
                      </span>
                    </div>
                    <CircularAccuracyRing
                      accuracy={book.myAccuracy}
                      targetAccuracy={book.targetAccuracy}
                      size={70}
                    />
                  </div>

                  <h3 className="text-xl font-extrabold text-ink-900">{book.title}</h3>
                  <p className="text-xs leading-relaxed text-ink-600">{book.rationale}</p>

                  {isHeading ? (
                    <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-ink-600">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink-800">两步闯关训练法：</span>
                        <button
                          type="button"
                          onClick={() => setHeadingTipsOpen(true)}
                          className="font-semibold text-brand-600 hover:underline"
                        >
                          不知道怎么找段落中心句？
                        </button>
                      </div>
                      <p className="mt-1.5 leading-relaxed">
                        ① 先从段落各句中点选出中心句（支持单句或双中心句） → ② 根据段落逻辑匹配最精准的 List of Headings 标题。
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-ink-600">
                      <div className="font-bold text-ink-800">意群拆解训练法：</div>
                      <p className="mt-1.5 leading-relaxed">
                        告别逐词硬译！拖拽或点选每个意群卡片放入【主干】与【次要信息】结构框，随时可查看“大白话提示”与中英对照拆解。
                      </p>
                    </div>
                  )}

                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-ink-500">
                      <span>已掌握 {book.mastered || 0} / {book.total} 题</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-ink-400/10 pt-4">
                  <button
                    type="button"
                    onClick={() => launchBook(book, 'learn')}
                    className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-500"
                  >
                    开始学习
                  </button>
                  <button
                    type="button"
                    onClick={() => launchBook(book, 'test')}
                    className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700"
                  >
                    专项测评
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRecordsBook({
                        id: book.id,
                        title: book.title,
                        targetAccuracy: book.targetAccuracy,
                      })
                    }
                    className="rounded-full border border-ink-400/20 px-3.5 py-2 text-xs text-ink-600 hover:bg-slate-50"
                  >
                    测评记录
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modals */}
      <PreTestScopeModal
        open={Boolean(preTestBook)}
        book={preTestBook}
        onClose={() => setPreTestBook(null)}
        onStart={handleStartPreTest}
      />
      <TestRecordsModal
        open={Boolean(recordsBook)}
        book={recordsBook}
        isAuthenticated={Boolean(user)}
        onClose={() => setRecordsBook(null)}
        onStartTest={(bid) => {
          setRecordsBook(null)
          navigate(`/corpus/reading/practice/${encodeURIComponent(bid)}?mode=test&chapter=${chapter}`)
        }}
      />
      <StudyGuideModal
        open={guideOpen}
        steps={studyGuideSteps}
        onClose={() => setGuideOpen(false)}
      />
      <TargetBandModal
        open={bandModalOpen}
        currentBand={effectiveTargetBand}
        onClose={() => setBandModalOpen(false)}
        onSave={handleSaveTargetBand}
      />

      {/* F/NG Strategy Modal */}
      <Modal
        open={tfngTipsOpen}
        onClose={() => setTfngTipsOpen(false)}
        title="判断题考点识别（FALSE vs NOT GIVEN）核心法则"
        widthClass="max-w-lg"
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-700">
          <div className="rounded-xl bg-rose-50 p-3.5">
            <div className="font-bold text-rose-700">何时判 FALSE（明确矛盾）：</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>原文和题干在数量绝对词（all/every vs only part）、比较方向（less vs more）、因果方向、时间先后或否定词上构成直接冲突。</li>
              <li>原文说“仅能推测（speculate/may）”，题干说“已确凿证明（proved）”。</li>
            </ul>
          </div>
          <div className="rounded-xl bg-amber-50 p-3.5">
            <div className="font-bold text-amber-800">何时判 NOT GIVEN（信息缺失）：</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>原文提到了两个对象，但没有在题干所问的维度（如价格、频率、排名）上做比较。</li>
              <li>题干加入了原文从未提及的动机原因、未来计划或人物个人经历。</li>
            </ul>
          </div>
        </div>
      </Modal>

      {/* Paragraph Heading Strategy Modal */}
      <Modal
        open={headingTipsOpen}
        onClose={() => setHeadingTipsOpen(false)}
        title="如何快速找出段落中心句（List of Headings）"
        widthClass="max-w-lg"
      >
        <div className="space-y-2.5 text-xs leading-relaxed text-ink-700">
          <p className="rounded-xl bg-slate-50 p-3">
            <strong>1. 先扫转折信号：</strong>段落中间一旦出现 <code className="font-bold">However / Yet / Nevertheless</code>，前文多为铺垫，转折句极大概率是中心句。
          </p>
          <p className="rounded-xl bg-slate-50 p-3">
            <strong>2. 识别“首句总起 + 举例”：</strong>若第 2 句开始出现具体实验、人名或年份例证，首句即中心句，切忌选只覆盖单一例子的标题。
          </p>
          <p className="rounded-xl bg-slate-50 p-3">
            <strong>3. 留意“分总尾句”与“问答句”：</strong>多国案例并列时盯紧尾句 <code className="font-bold">Taken together / Collectively</code>；段内有问句时重点看紧随其后的回答句。
          </p>
        </div>
      </Modal>
    </div>
  )
}
