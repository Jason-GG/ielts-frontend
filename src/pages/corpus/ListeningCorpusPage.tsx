import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { CircularAccuracyRing } from '../../components/corpus/CircularAccuracyRing'
import { CorpusSubNav } from '../../components/corpus/CorpusSubNav'
import {
  PreTestScopeModal,
  StudyGuideModal,
  TargetBandModal,
  TestRecordsModal,
  WritingRulesModal,
} from '../../components/corpus/CorpusModals'
import { CorpusWordListPanel } from '../../components/corpus/CorpusWordListPanel'
import {
  computeTargetAccuracyForBand,
  getWordAudioText,
  loadGuestTargetBand,
  playWordPronunciation,
  saveGuestTargetBand,
  type CorpusIntervalOption,
  type CorpusTestScope,
} from '../../components/corpus/corpusUtils'
import { useAuth } from '../../context/AuthContext'
import {
  LISTENING_CHAPTERS,
  LISTENING_WORD_BOOKS,
  SPECIALTY_SERIES,
  STUDY_GUIDE_STEPS,
  type SpecialtySeries,
  type SpecialtySeriesCard,
} from '../../data/corpus'
import type { CorpusChapter, CorpusWord, WordBook } from '../../types'

type Mode = 'test' | 'learn'

export function ListeningCorpusPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, updateTargetBand } = useAuth()

  const initialChapter = searchParams.get('chapter') || LISTENING_CHAPTERS[0].id
  const initialMode: Mode = searchParams.get('mode') === 'learn' ? 'learn' : 'test'

  const [chapters, setChapters] = useState<CorpusChapter[]>(LISTENING_CHAPTERS)
  const [chapter, setChapter] = useState<string>(initialChapter)
  const [mode, setMode] = useState<Mode>(initialMode)
  const [wordBooks, setWordBooks] = useState<WordBook[]>(LISTENING_WORD_BOOKS)
  const [specialtySeries, setSpecialtySeries] = useState<SpecialtySeries[]>(SPECIALTY_SERIES)
  const [studyGuideSteps, setStudyGuideSteps] = useState(STUDY_GUIDE_STEPS)
  const [seriesTab, setSeriesTab] = useState<string>(SPECIALTY_SERIES[0].id)
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<CorpusWord[]>([])
  const [expandedBookId, setExpandedBookId] = useState<string | null>(null)

  const [guideOpen, setGuideOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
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
    api
      .getListeningCorpus(activeChapter, searchKw)
      .then((res) => {
        if (res.chapters.length > 0) setChapters(res.chapters)
        setWordBooks(res.wordBooks)
        setSpecialtySeries(res.specialtySeries)
        if (res.studyGuideSteps?.length) setStudyGuideSteps(res.studyGuideSteps)
        setSearchResults(res.searchResults)
        if (activeChapter === 'chapter-1' && res.specialtySeries.length > 0) {
          setSeriesTab((prev) =>
            res.specialtySeries.some((s) => s.id === prev) ? prev : res.specialtySeries[0].id,
          )
        }
      })
      .catch(() => {})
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

  function launchBook(book: {
    id: string
    title: string
    chapterId?: string
    total: number
    mastered?: number
    learning?: number
    overTarget?: number
  }) {
    const chId = book.chapterId || chapter
    // Chapter 1 Test mode opens the pre-test scope modal first (matches ielts.itongzhuo.com)
    if (chId === 'chapter-1' && mode === 'test') {
      const learnedCount = (book.mastered || 0) + (book.learning || 0) + (book.overTarget || 0)
      setPreTestBook({
        id: book.id,
        title: book.title,
        total: book.total,
        learnedCount,
      })
      return
    }
    navigate(`/corpus/listening/practice/${encodeURIComponent(book.id)}?mode=${mode}&chapter=${chId}`)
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
    navigate(`/corpus/listening/practice/${encodeURIComponent(targetId)}?${qs.toString()}`)
  }

  function toggleWordList(bookId: string) {
    setExpandedBookId((prev) => (prev === bookId ? null : bookId))
  }

  const activeChapter = chapters.find((c) => c.id === chapter) ?? chapters[0]

  // Chapter 1 groupings
  const heroBook = useMemo(
    () => wordBooks.find((b) => b.id === 'high-frequency' || b.isHero),
    [wordBooks],
  )
  const secondaryCh1Books = useMemo(
    () => wordBooks.filter((b) => b.id !== 'high-frequency' && b.id !== 'error-book' && !b.isHero),
    [wordBooks],
  )
  const errorBook = useMemo(() => wordBooks.find((b) => b.id === 'error-book'), [wordBooks])
  const activeCh1Series = specialtySeries.find((s) => s.id === seriesTab) ?? specialtySeries[0]

  // Chapter 2 groupings
  const ch2ExamPointBook = useMemo(() => wordBooks.find((b) => b.id === 'ch2-distractor'), [wordBooks])
  const ch2ParaphraseBooks = useMemo(
    () => wordBooks.filter((b) => b.id === 'ch2-synonym' || b.id === 'ch2-synonym-sentence'),
    [wordBooks],
  )
  const ch2DrillSeries = useMemo(
    () => specialtySeries.find((s) => s.id === 'ch2-intensive') ?? specialtySeries[0],
    [specialtySeries],
  )

  // Chapter 3 groupings
  const ch3CoreBooks = useMemo(() => wordBooks, [wordBooks])
  const ch3SceneSeries = useMemo(
    () => specialtySeries.find((s) => s.id === 'ch3-scenes'),
    [specialtySeries],
  )
  const ch3SentenceSeries = useMemo(
    () => specialtySeries.find((s) => s.id === 'ch3-sentences'),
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
            {mastered} / {book.total} 词 ({pct}%)
          </span>
        </div>
        <div className="mb-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0066ff] to-[#f97316] transition-all duration-300"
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
      <Breadcrumb current="刘夏来雅思听力语料库" />
      <CorpusSubNav active="listening" />

      {/* 3 Horizontal Top Chapter Cards (Reference: ielts.itongzhuo.com) */}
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
                          ? 'bg-gradient-to-br from-[#0066ff] to-[#f97316] text-white shadow-xs'
                          : 'bg-brand-50 text-brand-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-base font-extrabold tracking-tight text-ink-900">{c.title}</span>
                  </div>
                  {active ? (
                    <span className="rounded-full bg-accent-500 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      当前训练
                    </span>
                  ) : (
                    <span className="text-[11px] text-ink-400 group-hover:text-brand-600">点击切换 ›</span>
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
                    {c.masteredWords ?? 0} / {c.totalWords ?? 0} 词 ({pct}%)
                  </span>
                </div>
                <div
                  className={`h-1.5 w-full overflow-hidden rounded-full ${
                    active ? 'bg-brand-100' : 'bg-slate-100'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      active ? 'bg-gradient-to-r from-[#0066ff] to-[#f97316]' : 'bg-slate-400'
                    }`}
                    style={{ width: `${Math.max(active ? 4 : 0, pct)}%` }}
                  />
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Mode Switcher + Target Band Prompt + Writing Rules + Study Guide + Search */}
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
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
          >
            <span>🎯</span>
            {effectiveTargetBand ? (
              <span>
                目标分 <strong>{effectiveTargetBand.toFixed(1)}</strong> · 修改
              </span>
            ) : (
              <span>去填写目标分 ›</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-ink-400/20 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-brand-600/40 hover:text-brand-600"
          >
            📝 了解书写规范
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-3 py-1.5 text-xs font-medium text-accent-600 hover:bg-accent-100"
          >
            💡 高效刷词指南 ›
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && refreshCorpus(chapter, search)}
            placeholder={`搜索 ${activeChapter.title} 单词或中文释义`}
            className="w-56 rounded-full border border-ink-400/25 bg-slate-50 px-3.5 py-1.5 text-xs focus:border-brand-600 focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => refreshCorpus(chapter, search)}
            className="rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
          >
            搜索
          </button>
        </div>
      </div>

      {/* Search Results Drawer */}
      {searchResults.length > 0 && (
        <div className="mb-5 rounded-2xl border border-brand-600/30 bg-surface p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-800">
              全局语料库搜索结果（共 {searchResults.length} 词）
            </span>
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setSearchResults([])
              }}
              className="text-brand-600 hover:underline"
            >
              清除搜索
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {searchResults.map((w) => (
              <div
                key={w.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-ink-400/15 bg-slate-50/70 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-ink-900">{w.word}</span>
                    {w.phonetic && <span className="text-[11px] text-ink-400">{w.phonetic}</span>}
                  </div>
                  <div className="mt-0.5 text-ink-600">{w.meaning_zh}</div>
                  {w.book_title && (
                    <span className="mt-1 inline-block rounded bg-white px-1.5 py-0.5 text-[10px] text-ink-400 ring-1 ring-ink-400/15">
                      {w.book_title}
                    </span>
                  )}
                </div>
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
                  title="播放英音"
                  className="shrink-0 rounded-full bg-white px-2 py-1 text-[11px] text-ink-600 ring-1 ring-ink-400/20 hover:text-brand-600"
                >
                  🔊
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== CHAPTER 1 LAYOUT ==================== */}
      {chapter === 'chapter-1' && (
        <div className="space-y-6">
          {/* HOT! Full-Width Hero Card (高频答案词) */}
          {heroBook && (
            <div>
              <div className="relative overflow-hidden rounded-2xl border border-brand-600/30 bg-gradient-to-r from-brand-50/60 via-white to-white p-6 shadow-sm">
                <div className="absolute left-0 top-0 rounded-br-xl bg-brand-600 px-3 py-1 text-[11px] font-extrabold tracking-wider text-white">
                  HOT! 明星词书
                </div>
                <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-extrabold text-ink-900">{heroBook.title}</h3>
                      <span className="rounded-full bg-brand-600/10 px-2.5 py-0.5 text-xs font-semibold text-brand-600">
                        {heroBook.tag}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-ink-600">
                        共 {heroBook.total} 词
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-600">{heroBook.rationale}</p>

                    <div className="mt-4 max-w-xl">
                      {mode === 'learn' ? (
                        renderStatusStrip(heroBook)
                      ) : (
                        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-600">
                          <span className="rounded-lg bg-white px-3 py-1.5 ring-1 ring-ink-400/15">
                            建议先测一遍筛出盲区词，再针对性进入学习模式
                          </span>
                          {(heroBook.recentTestCount ?? 0) > 0 && (
                            <span className="text-ink-500">已完成 {heroBook.recentTestCount} 次测试</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 lg:shrink-0">
                    {mode === 'test' && (
                      <CircularAccuracyRing
                        accuracy={heroBook.myAccuracy}
                        targetAccuracy={computeTargetAccuracyForBand(
                          heroBook.id,
                          heroBook.targetAccuracy,
                          effectiveTargetBand,
                        )}
                        size={86}
                        strokeWidth={7}
                      />
                    )}
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => launchBook(heroBook)}
                        className="rounded-full bg-brand-600 px-7 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-500"
                      >
                        {mode === 'test' ? '开始测试' : '开始学习'}
                      </button>
                      <div className="flex items-center justify-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleWordList(heroBook.id)}
                          className="font-medium text-ink-600 hover:text-brand-600"
                        >
                          {expandedBookId === heroBook.id ? '收起词表详情 ▲' : '展开词表详情 ▼'}
                        </button>
                        <span className="text-ink-300">|</span>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordsBook({
                              id: heroBook.id,
                              title: heroBook.title,
                              targetAccuracy: heroBook.targetAccuracy,
                            })
                          }
                          className="font-medium text-brand-600 hover:underline"
                        >
                          查看我的测试记录
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {expandedBookId === heroBook.id && (
                <CorpusWordListPanel
                  bookId={heroBook.id}
                  bookTitle={heroBook.title}
                  onClose={() => setExpandedBookId(null)}
                  onStartPractice={() => launchBook(heroBook)}
                />
              )}
            </div>
          )}

          {/* Secondary Main Books (基础 / 进阶 / 短语) */}
          <div className="grid gap-4 lg:grid-cols-3">
            {secondaryCh1Books.map((book) => {
              const targetAcc = computeTargetAccuracyForBand(book.id, book.targetAccuracy, effectiveTargetBand)
              return (
                <div key={book.id} className="flex flex-col">
                  <div className="flex flex-1 flex-col justify-between rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs transition hover:shadow-md">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-base font-bold text-ink-900">{book.title}</h4>
                          <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-ink-600">
                            {book.tag}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-ink-500">{book.total} 词</span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-ink-600">{book.rationale}</p>

                      <div className="mt-4">
                        {mode === 'test' ? (
                          <div className="flex items-center justify-between rounded-xl bg-slate-50/80 px-4 py-3">
                            <div className="text-xs">
                              <div className="text-ink-500">目标正确率</div>
                              <div className="mt-0.5 text-base font-extrabold text-ink-900">{targetAcc}%</div>
                              {!effectiveTargetBand && (
                                <button
                                  type="button"
                                  onClick={() => setBandModalOpen(true)}
                                  className="mt-1 text-[11px] font-medium text-brand-600 hover:underline"
                                >
                                  去填写目标分 ›
                                </button>
                              )}
                            </div>
                            <CircularAccuracyRing
                              accuracy={book.myAccuracy}
                              targetAccuracy={targetAcc}
                              size={68}
                              strokeWidth={6}
                            />
                          </div>
                        ) : (
                          renderStatusStrip(book)
                        )}
                      </div>
                    </div>

                    <div className="mt-4 border-t border-ink-400/10 pt-3">
                      <button
                        type="button"
                        onClick={() => launchBook(book)}
                        className="w-full rounded-full bg-brand-600 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"
                      >
                        {mode === 'test' ? '开始测试' : '开始学习'}
                      </button>
                      <div className="mt-2.5 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() => toggleWordList(book.id)}
                          className="text-ink-500 hover:text-brand-600"
                        >
                          {expandedBookId === book.id ? '收起词表 ▲' : '展开词表详情 ▼'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordsBook({
                              id: book.id,
                              title: book.title,
                              targetAccuracy: targetAcc,
                            })
                          }
                          className="text-brand-600 hover:underline"
                        >
                          查看我的测试记录
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Expanded Word List for any Secondary Book or Specialty Card */}
          {expandedBookId &&
            expandedBookId !== heroBook?.id &&
            expandedBookId !== errorBook?.id && (() => {
              const targetSecondary = secondaryCh1Books.find((b) => b.id === expandedBookId)
              const targetSpec = specialtySeries
                .flatMap((s) => s.cards)
                .find((c) => c.id === expandedBookId)
              const title = targetSecondary?.title || targetSpec?.title || expandedBookId
              const total = targetSecondary?.total ?? targetSpec?.count ?? 0
              return (
                <CorpusWordListPanel
                  bookId={expandedBookId}
                  bookTitle={title}
                  onClose={() => setExpandedBookId(null)}
                  onStartPractice={() =>
                    launchBook({
                      id: expandedBookId,
                      title,
                      total,
                      mastered: targetSecondary?.mastered ?? targetSpec?.mastered,
                      learning: targetSecondary?.learning ?? targetSpec?.learning,
                    })
                  }
                />
              )
            })()}

          {/* 错词本 Banner */}
          {errorBook && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-brand-600/45 bg-brand-50/70 px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-brand-700">
                      ⚡ {errorBook.title} · 当前待消灭 {errorBook.total} 词
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-brand-600 ring-1 ring-brand-600/25">
                      目标正确率 {errorBook.targetAccuracy}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-600">{errorBook.rationale}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleWordList(errorBook.id)}
                    className="rounded-full border border-brand-600/35 bg-white px-3.5 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-600/5"
                  >
                    {expandedBookId === errorBook.id ? '收起错词表 ▲' : '展开词表详情 ▼'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRecordsBook({
                        id: errorBook.id,
                        title: errorBook.title,
                        targetAccuracy: errorBook.targetAccuracy,
                      })
                    }
                    className="rounded-full border border-ink-400/20 bg-white px-3.5 py-1.5 text-xs font-medium text-ink-700 hover:bg-slate-50"
                  >
                    测试记录
                  </button>
                  <button
                    type="button"
                    onClick={() => launchBook(errorBook)}
                    className="rounded-full bg-brand-600 px-5 py-1.5 text-xs font-semibold text-white hover:bg-brand-500"
                  >
                    {mode === 'test' ? '开始测试' : '开始学习'}
                  </button>
                </div>
              </div>

              {expandedBookId === errorBook.id && (
                <CorpusWordListPanel
                  bookId={errorBook.id}
                  bookTitle={errorBook.title}
                  onClose={() => setExpandedBookId(null)}
                  onStartPractice={() => launchBook(errorBook)}
                />
              )}
            </div>
          )}

          {/* 专项答案词 (4 Series Tabs + 15 Cards) */}
          {activeCh1Series && (
            <section className="rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-ink-900">
                  <span className="h-4 w-1 rounded-full bg-brand-600" />
                  专项答案词
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-600">
                    #高频易错必刷
                  </span>
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  {specialtySeries.map((series) => {
                    const active = series.id === activeCh1Series.id
                    return (
                      <button
                        key={series.id}
                        type="button"
                        onClick={() => setSeriesTab(series.id)}
                        className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                          active
                            ? 'bg-brand-600 text-white shadow-xs'
                            : 'bg-slate-100 text-ink-600 hover:bg-slate-200'
                        }`}
                      >
                        {series.title}
                        {series.id === 'plural' && (
                          <span className={`ml-1 text-[10px] ${active ? 'text-[#80c0ff]' : 'text-brand-600'}`}>
                            HOT
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {activeCh1Series.cards.map((card) => (
                  <SpecialtyDrillCard
                    key={card.id}
                    card={card}
                    mode={mode}
                    expanded={expandedBookId === card.id}
                    onToggleWords={() => toggleWordList(card.id)}
                    onOpenRecords={() =>
                      setRecordsBook({
                        id: card.id,
                        title: `${activeCh1Series.title} · ${card.title}`,
                        targetAccuracy: card.targetAccuracy ?? 95,
                      })
                    }
                    onStart={() =>
                      launchBook({
                        id: card.id,
                        title: `${activeCh1Series.title} · ${card.title}`,
                        chapterId: 'chapter-1',
                        total: card.count,
                        mastered: card.mastered,
                        learning: card.learning,
                        overTarget: card.overTarget,
                      })
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== CHAPTER 2 LAYOUT ==================== */}
      {chapter === 'chapter-2' && (
        <div className="space-y-6">
          {/* 1) 考点词替换训练 */}
          {ch2ExamPointBook && (
            <section>
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink-900">
                <span className="h-4 w-1 rounded-full bg-brand-600" />
                考点词替换训练
                <span className="text-xs font-normal text-ink-400">听音频原句 · 识别考点类型 · 3 选 1 英语同义替换</span>
              </h3>
              <div className="rounded-2xl border border-brand-600/25 bg-gradient-to-r from-brand-50/50 via-white to-white p-5 shadow-xs">
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        核心必修
                      </span>
                      <h4 className="text-lg font-extrabold text-ink-900">{ch2ExamPointBook.title}</h4>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-ink-600">
                        {ch2ExamPointBook.total} 题
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-600">{ch2ExamPointBook.rationale}</p>
                    <div className="mt-3 max-w-xl">
                      {mode === 'learn' ? (
                        renderStatusStrip(ch2ExamPointBook)
                      ) : (
                        <span className="inline-block rounded-lg bg-amber-50 px-3 py-1 text-xs text-amber-800">
                          💡 题型：听音 + 考点提示（转折修正/时间变更/否定排除）+ 3 个英文替换选项
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-5">
                    {mode === 'test' && (
                      <CircularAccuracyRing
                        accuracy={ch2ExamPointBook.myAccuracy}
                        targetAccuracy={ch2ExamPointBook.targetAccuracy}
                        size={78}
                      />
                    )}
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => launchBook(ch2ExamPointBook)}
                        className="rounded-full bg-brand-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-brand-500"
                      >
                        开始考点替换训练 ›
                      </button>
                      <div className="flex items-center justify-center gap-3 text-[11px]">
                        <button
                          type="button"
                          onClick={() => toggleWordList(ch2ExamPointBook.id)}
                          className="text-ink-500 hover:text-brand-600"
                        >
                          {expandedBookId === ch2ExamPointBook.id ? '收起词表 ▲' : '展开词表详情 ▼'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordsBook({
                              id: ch2ExamPointBook.id,
                              title: ch2ExamPointBook.title,
                              targetAccuracy: ch2ExamPointBook.targetAccuracy,
                            })
                          }
                          className="text-brand-600 hover:underline"
                        >
                          测试记录
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {expandedBookId === ch2ExamPointBook.id && (
                <CorpusWordListPanel
                  bookId={ch2ExamPointBook.id}
                  bookTitle={ch2ExamPointBook.title}
                  onClose={() => setExpandedBookId(null)}
                  onStartPractice={() => launchBook(ch2ExamPointBook)}
                />
              )}
            </section>
          )}

          {/* 2) 同义替换训练 [词-词 / 词-句] */}
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink-900">
              <span className="h-4 w-1 rounded-full bg-brand-600" />
              同义替换训练
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                词-词替换 / 词-句替换
              </span>
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              {ch2ParaphraseBooks.map((book) => (
                <div
                  key={book.id}
                  className="flex flex-col justify-between rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          {book.id === 'ch2-synonym' ? '词-词' : '词-句'}
                        </span>
                        <h4 className="text-base font-bold text-ink-900">{book.title}</h4>
                      </div>
                      <span className="text-xs font-semibold text-ink-500">{book.total} 题</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-600">{book.rationale}</p>
                    <div className="mt-4">
                      {mode === 'test' ? (
                        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
                          <span className="text-xs text-ink-600">{book.note || '剑雅高频同义改写配对'}</span>
                          <CircularAccuracyRing
                            accuracy={book.myAccuracy}
                            targetAccuracy={book.targetAccuracy}
                            size={66}
                          />
                        </div>
                      ) : (
                        renderStatusStrip(book)
                      )}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-ink-400/10 pt-3">
                    <div className="flex gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleWordList(book.id)}
                        className="text-ink-500 hover:text-brand-600"
                      >
                        {expandedBookId === book.id ? '收起词表 ▲' : '展开词表 ▼'}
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
                        className="text-brand-600 hover:underline"
                      >
                        测试记录
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => launchBook(book)}
                      className="rounded-full bg-brand-600 px-5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      开始替换训练 ›
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {expandedBookId &&
              ch2ParaphraseBooks.some((b) => b.id === expandedBookId) && (() => {
                const tb = ch2ParaphraseBooks.find((b) => b.id === expandedBookId)!
                return (
                  <CorpusWordListPanel
                    bookId={tb.id}
                    bookTitle={tb.title}
                    onClose={() => setExpandedBookId(null)}
                    onStartPractice={() => launchBook(tb)}
                  />
                )
              })()}
          </section>

          {/* 3) 考点精听训练 (6专项) */}
          {ch2DrillSeries && (
            <section className="rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs">
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink-900">
                <span className="h-4 w-1 rounded-full bg-amber-500" />
                考点精听训练
                <span className="text-xs font-normal text-ink-400">6 大雅思高频出题逻辑专项突破</span>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ch2DrillSeries.cards.map((card) => (
                  <SpecialtyDrillCard
                    key={card.id}
                    card={card}
                    mode={mode}
                    expanded={expandedBookId === card.id}
                    onToggleWords={() => toggleWordList(card.id)}
                    onOpenRecords={() =>
                      setRecordsBook({
                        id: card.id,
                        title: `考点精听 · ${card.title}`,
                        targetAccuracy: card.targetAccuracy ?? 90,
                      })
                    }
                    onStart={() =>
                      launchBook({
                        id: card.id,
                        title: card.title,
                        chapterId: 'chapter-2',
                        total: card.count,
                        mastered: card.mastered,
                        learning: card.learning,
                      })
                    }
                  />
                ))}
              </div>
              {expandedBookId &&
                ch2DrillSeries.cards.some((c) => c.id === expandedBookId) && (() => {
                  const tc = ch2DrillSeries.cards.find((c) => c.id === expandedBookId)!
                  return (
                    <CorpusWordListPanel
                      bookId={tc.id}
                      bookTitle={tc.title}
                      onClose={() => setExpandedBookId(null)}
                      onStartPractice={() =>
                        launchBook({ id: tc.id, title: tc.title, chapterId: 'chapter-2', total: tc.count })
                      }
                    />
                  )
                })()}
            </section>
          )}
        </div>
      )}

      {/* ==================== CHAPTER 3 LAYOUT ==================== */}
      {chapter === 'chapter-3' && (
        <div className="space-y-6">
          {/* 1) 核心词 + 地图题核心词 + 核心语块训练 */}
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink-900">
              <span className="h-4 w-1 rounded-full bg-brand-600" />
              核心辨音词书
              <span className="text-xs font-normal text-ink-400">听音识词 · 可点开 💡 语境提示 · 4 选 1 中文词义</span>
            </h3>
            <div className="grid gap-4 lg:grid-cols-3">
              {ch3CoreBooks.map((book) => (
                <div
                  key={book.id}
                  className="flex flex-col justify-between rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-ink-900">{book.title}</h4>
                        <span className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                          {book.tag}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-ink-500">{book.total} 词</span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-ink-600">{book.rationale}</p>
                    <div className="mt-4">
                      {mode === 'test' ? (
                        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
                          <div className="text-xs text-ink-600">
                            <div>目标正确率</div>
                            <div className="text-base font-extrabold text-ink-900">{book.targetAccuracy}%</div>
                          </div>
                          <CircularAccuracyRing
                            accuracy={book.myAccuracy}
                            targetAccuracy={book.targetAccuracy}
                            size={66}
                          />
                        </div>
                      ) : (
                        renderStatusStrip(book)
                      )}
                    </div>
                  </div>
                  <div className="mt-4 border-t border-ink-400/10 pt-3">
                    <button
                      type="button"
                      onClick={() => launchBook(book)}
                      className="w-full rounded-full bg-brand-600 py-2 text-xs font-semibold text-white hover:bg-brand-500"
                    >
                      开始听音识词 ›
                    </button>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleWordList(book.id)}
                        className="text-ink-500 hover:text-brand-600"
                      >
                        {expandedBookId === book.id ? '收起词表 ▲' : '展开词表详情 ▼'}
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
                        className="text-brand-600 hover:underline"
                      >
                        测试记录
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {expandedBookId &&
              ch3CoreBooks.some((b) => b.id === expandedBookId) && (() => {
                const tb = ch3CoreBooks.find((b) => b.id === expandedBookId)!
                return (
                  <CorpusWordListPanel
                    bookId={tb.id}
                    bookTitle={tb.title}
                    onClose={() => setExpandedBookId(null)}
                    onStartPractice={() => launchBook(tb)}
                  />
                )
              })()}
          </section>

          {/* 2) 10-Scene 雅思听力场景词 */}
          {ch3SceneSeries && (
            <section className="rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs">
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink-900">
                <span className="h-4 w-1 rounded-full bg-brand-600" />
                雅思听力场景词（10 大高频场景）
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {ch3SceneSeries.cards.map((card, idx) => (
                  <div
                    key={card.id}
                    className="flex flex-col justify-between rounded-xl border border-ink-400/15 bg-slate-50/60 p-3.5 transition hover:border-brand-600/45 hover:bg-white hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-ink-400">
                        <span className="font-semibold text-brand-600">Scene {idx + 1}</span>
                        <span>{card.count} 词</span>
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-ink-900">{card.title}</h4>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-ink-500">
                        <span>已掌握 {card.mastered ?? 0}</span>
                        {card.myAccuracy !== null && card.myAccuracy !== undefined && (
                          <span className="font-semibold text-emerald-600">{card.myAccuracy}%</span>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-ink-400/10 pt-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleWordList(card.id)}
                        className="text-ink-500 hover:text-brand-600"
                      >
                        {expandedBookId === card.id ? '收起' : '词表'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          launchBook({
                            id: card.id,
                            title: card.title,
                            chapterId: 'chapter-3',
                            total: card.count,
                          })
                        }
                        className="font-semibold text-brand-600 hover:underline"
                      >
                        听音选义 ›
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {expandedBookId &&
                ch3SceneSeries.cards.some((c) => c.id === expandedBookId) && (() => {
                  const tc = ch3SceneSeries.cards.find((c) => c.id === expandedBookId)!
                  return (
                    <CorpusWordListPanel
                      bookId={tc.id}
                      bookTitle={`场景词 · ${tc.title}`}
                      onClose={() => setExpandedBookId(null)}
                      onStartPractice={() =>
                        launchBook({ id: tc.id, title: tc.title, chapterId: 'chapter-3', total: tc.count })
                      }
                    />
                  )
                })()}
            </section>
          )}

          {/* 3) 10-Scene 语句精听训练 */}
          {ch3SentenceSeries && (
            <section className="rounded-2xl border border-ink-400/15 bg-surface p-5 shadow-xs">
              <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink-900">
                <span className="h-4 w-1 rounded-full bg-emerald-500" />
                语句精听训练（10 大场景真题长句）
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {ch3SentenceSeries.cards.map((card, idx) => (
                  <div
                    key={card.id}
                    className="flex flex-col justify-between rounded-xl border border-ink-400/15 bg-emerald-50/30 p-3.5 transition hover:border-emerald-400 hover:bg-white hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-ink-400">
                        <span className="font-semibold text-emerald-700">精听 {idx + 1}</span>
                        <span>{card.count} 句</span>
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-ink-900">{card.title}</h4>
                      <p className="mt-1 text-[11px] text-ink-500">{card.note || '整句听音辨义'}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-ink-400/10 pt-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleWordList(card.id)}
                        className="text-ink-500 hover:text-emerald-700"
                      >
                        {expandedBookId === card.id ? '收起' : '句库'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          launchBook({
                            id: card.id,
                            title: `${card.title} · 语句精听`,
                            chapterId: 'chapter-3',
                            total: card.count,
                          })
                        }
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        开始精听 ›
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {expandedBookId &&
                ch3SentenceSeries.cards.some((c) => c.id === expandedBookId) && (() => {
                  const tc = ch3SentenceSeries.cards.find((c) => c.id === expandedBookId)!
                  return (
                    <CorpusWordListPanel
                      bookId={tc.id}
                      bookTitle={`语句精听 · ${tc.title}`}
                      onClose={() => setExpandedBookId(null)}
                      onStartPractice={() =>
                        launchBook({ id: tc.id, title: tc.title, chapterId: 'chapter-3', total: tc.count })
                      }
                    />
                  )
                })()}
            </section>
          )}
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
        onStartTest={(bookId) => {
          const found =
            wordBooks.find((b) => b.id === bookId) ||
            specialtySeries.flatMap((s) => s.cards).find((c) => c.id === bookId)
          launchBook({
            id: bookId,
            title: found?.title || bookId,
            chapterId: chapter,
            total: found ? ('total' in found ? found.total : found.count) : 20,
            mastered: found?.mastered,
            learning: found?.learning,
          })
        }}
      />
      <WritingRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <TargetBandModal
        open={bandModalOpen}
        currentBand={effectiveTargetBand}
        onClose={() => setBandModalOpen(false)}
        onSave={handleSaveTargetBand}
      />
      <StudyGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} steps={studyGuideSteps} />
    </div>
  )
}

function SpecialtyDrillCard({
  card,
  mode,
  expanded,
  onToggleWords,
  onOpenRecords,
  onStart,
}: {
  card: SpecialtySeriesCard
  mode: Mode
  expanded: boolean
  onToggleWords: () => void
  onOpenRecords: () => void
  onStart: () => void
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-ink-400/15 bg-slate-50/50 p-4 transition hover:border-brand-600/45 hover:bg-white hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-ink-900">{card.title}</span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-ink-500 ring-1 ring-ink-400/15">
              {card.count} 词
            </span>
          </div>
          {card.note && <p className="mt-1 text-xs text-ink-500">{card.note}</p>}
          {mode === 'learn' && (
            <p className="mt-2 text-[11px] text-ink-400">
              已掌握 <strong className="text-emerald-600">{card.mastered ?? 0}</strong> / {card.count}
            </p>
          )}
        </div>
        {mode === 'test' && (
          <CircularAccuracyRing
            accuracy={card.myAccuracy}
            targetAccuracy={card.targetAccuracy ?? 95}
            size={50}
            strokeWidth={4}
            compact
          />
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-ink-400/10 pt-2.5 text-xs">
        <div className="flex items-center gap-2.5 text-[11px]">
          <button type="button" onClick={onToggleWords} className="text-ink-500 hover:text-brand-600">
            {expanded ? '收起词表' : '词表'}
          </button>
          <button type="button" onClick={onOpenRecords} className="text-brand-600 hover:underline">
            记录
          </button>
        </div>
        <button
          type="button"
          onClick={onStart}
          className="rounded-full bg-brand-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-brand-700"
        >
          {mode === 'test' ? '测试 ›' : '学习 ›'}
        </button>
      </div>
    </div>
  )
}
