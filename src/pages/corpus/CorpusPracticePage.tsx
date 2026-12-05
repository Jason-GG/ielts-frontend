import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { Modal } from '../../components/common/Modal'
import { CircularAccuracyRing } from '../../components/corpus/CircularAccuracyRing'
import { WritingRulesModal } from '../../components/corpus/CorpusModals'
import {
  buildTestRecordCsv,
  CORPUS_SCOPE_LABELS,
  detectQuestionMode,
  formatDurationClock,
  getWordAudioText,
  loadDailyPlanCount,
  normalizeCorpusAnswer,
  playWordPronunciation,
  resolveIntervalSeconds,
  saveDailyPlanCount,
  saveGuestTestRecord,
  stopWordPronunciation,
  type CorpusAccent,
  type CorpusIntervalOption,
  type CorpusTestScope,
} from '../../components/corpus/corpusUtils'
import { useAuth } from '../../context/AuthContext'
import type { CorpusTestRecord, CorpusTestRecordItem, CorpusWord } from '../../types'

interface LocalAttempt {
  word_id: number
  user_spelling: string
  selected_option?: string | null
  is_correct: boolean
}

const SPEED_OPTIONS = [0.5, 0.8, 1.0, 1.25, 1.5, 2.0]
const REPEAT_OPTIONS = [1, 2, 3, 4, 5]

export function CorpusPracticePage() {
  const { bookId = '' } = useParams<{ bookId: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const mode: 'learn' | 'test' = searchParams.get('mode') === 'learn' ? 'learn' : 'test'
  const chapterParam = searchParams.get('chapter') || 'chapter-1'
  const scopeParam = (searchParams.get('scope') as CorpusTestScope) || 'resume'
  const urlLimit = Number(searchParams.get('limit') || '0')
  const urlInterval = (searchParams.get('interval') as CorpusIntervalOption) || 'auto'

  const [dailyPlan, setDailyPlan] = useState<number>(() =>
    urlLimit > 0 ? urlLimit : loadDailyPlanCount(bookId, 20),
  )
  const [editingPlan, setEditingPlan] = useState(false)
  const [planDraft, setPlanDraft] = useState(String(dailyPlan))

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [bookMeta, setBookMeta] = useState<{
    id: string
    chapterId: string
    title: string
    tag: string
    targetAccuracy: number
    rationale: string
    totalWords: number
  } | null>(null)
  const [words, setWords] = useState<CorpusWord[]>([])

  // Audio controls
  const [accent, setAccent] = useState<CorpusAccent>('uk')
  const [repeats, setRepeats] = useState<number>(1)
  const [speed, setSpeed] = useState<number>(1.0)
  const [volume, setVolume] = useState<number>(0.9)
  const [isPlaying, setIsPlaying] = useState(false)

  // Session state
  const [started, setStarted] = useState<boolean>(mode === 'learn')
  const [paused, setPaused] = useState(false)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [inputValue, setInputValue] = useState('')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [attempts, setAttempts] = useState<Record<number, LocalAttempt>>({})

  // Ch.1 Learn instant feedback & auto-advance countdown
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean
    submitted: string
    expected: string
    countdown: number | null
  } | null>(null)
  const [autoAdvancePaused, setAutoAdvancePaused] = useState(false)

  // Ch.1 Test interval timer
  const [intervalOpt, setIntervalOpt] = useState<CorpusIntervalOption>(urlInterval)
  const [wordCountdown, setWordCountdown] = useState<number | null>(null)

  // Ch.3 clickable context hint
  const [showContextHint, setShowContextHint] = useState(false)

  // Fullscreen & modals
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [exitSummaryOpen, setExitSummaryOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [finalReport, setFinalReport] = useState<{
    record: CorpusTestRecord
    persisted: boolean
  } | null>(null)
  const [onlyWrongReport, setOnlyWrongReport] = useState(false)

  const inputRef = useRef<HTMLInputElement | null>(null)
  const inputValRef = useRef(inputValue)
  inputValRef.current = inputValue

  const questionMode = useMemo(
    () => detectQuestionMode(bookMeta?.chapterId || chapterParam, bookId, words),
    [bookMeta?.chapterId, chapterParam, bookId, words],
  )
  const effectiveChapter = bookMeta?.chapterId || chapterParam
  const currentWord = words[currentIdx] ?? null
  const hasFinalReport = Boolean(finalReport)

  // Fetch words for book
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    const reqLimit = mode === 'test' ? (urlLimit > 0 ? urlLimit : 30) : dailyPlan
    api
      .getCorpusBookWords(bookId, {
        limit: Math.min(2000, Math.max(5, reqLimit)),
        scope: mode === 'test' ? scopeParam : 'resume',
      })
      .then((res) => {
        if (cancelled) return
        setBookMeta(res.book)
        setWords(res.words)
        setCurrentIdx(0)
        setAttempts({})
        setFeedback(null)
        setInputValue('')
        setShowContextHint(false)
        setFinalReport(null)
        // Chapter 2/3 & Ch.1 Learn enter directly; Ch.1 Test starts with a clean click-to-begin screen
        const detected = detectQuestionMode(res.book.chapterId, res.book.id, res.words)
        setStarted(!(detected === 'ch1_dictation' && mode === 'test'))
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : '加载词书失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      stopWordPronunciation()
    }
  }, [bookId, mode, scopeParam, urlLimit, dailyPlan])

  // Track fullscreen status
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  // Session elapsed timer
  useEffect(() => {
    if (!started || paused || Boolean(finalReport) || loading || words.length === 0) return
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [started, paused, finalReport, loading, words.length])

  // Play pronunciation for a word
  const playWord = useCallback(
    (w: CorpusWord | null, overrideRepeats?: number) => {
      if (!w) return
      const text = getWordAudioText(w)
      playWordPronunciation({
        text,
        audioUrl: api.getCorpusAudioUrl(text, accent),
        accent,
        rate: speed,
        volume,
        repeats: overrideRepeats ?? (mode === 'test' && questionMode === 'ch1_dictation' ? 1 : repeats),
        onStart: () => setIsPlaying(true),
        onComplete: () => setIsPlaying(false),
      })
    },
    [accent, speed, volume, repeats, mode, questionMode],
  )

  // Auto-play audio when moving to a new word once session is started
  useEffect(() => {
    if (!started || paused || hasFinalReport || !currentWord) return
    setShowContextHint(false)
    playWord(currentWord)
    if (questionMode === 'ch1_dictation') {
      window.setTimeout(() => inputRef.current?.focus(), 40)
    }
  }, [currentIdx, started, paused, hasFinalReport, currentWord?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Submit full session to backend & build report
  const finishAndSubmitSession = useCallback(
    async (
      finalAttemptsMap: Record<number, LocalAttempt>,
      opts?: { openReport?: boolean; saveRecord?: boolean },
    ) => {
      if (submitting) return
      const attemptedEntries = Object.values(finalAttemptsMap)
      if (attemptedEntries.length === 0) {
        navigate(`/corpus/listening?chapter=${encodeURIComponent(effectiveChapter)}&mode=${mode}`)
        return
      }
      setSubmitting(true)
      stopWordPronunciation()
      try {
        const shouldSaveRecord = opts?.saveRecord ?? mode === 'test'
        const payloadItems = attemptedEntries.map((a) => ({
          word_id: a.word_id,
          user_spelling: a.user_spelling,
          selected_option: a.selected_option ?? undefined,
        }))
        const res = await api.submitCorpusPractice(bookId, mode, payloadItems, {
          scope: scopeParam,
          duration_seconds: elapsedSeconds,
          save_record: shouldSaveRecord,
        })
        const builtRecord: CorpusTestRecord = {
          id: res.record_id ?? `local-${Date.now()}`,
          book_id: bookId,
          scope: scopeParam,
          word_count: res.total,
          correct_count: res.correct,
          accuracy: res.accuracy,
          duration_seconds: elapsedSeconds,
          created_at: res.created_at || new Date().toISOString(),
          items: res.results,
        }
        if (!user && shouldSaveRecord) {
          saveGuestTestRecord(bookId, builtRecord)
        }
        if (opts?.openReport !== false) {
          setFinalReport({ record: builtRecord, persisted: res.persisted })
          setExitSummaryOpen(false)
        } else {
          navigate(`/corpus/listening?chapter=${encodeURIComponent(effectiveChapter)}&mode=${mode}`)
        }
      } catch {
        // Build local fallback report so user never loses work
        const items: CorpusTestRecordItem[] = attemptedEntries.map((a) => {
          const w = words.find((item) => item.id === a.word_id)
          return {
            word_id: a.word_id,
            word: w?.word || '',
            phonetic: w?.phonetic,
            meaning_zh: w?.meaning_zh || '',
            example_sentence: w?.example_sentence,
            user_spelling: a.selected_option ?? a.user_spelling,
            expected_answer:
              w?.extra_json?.correct_option || w?.extra_json?.correct_meaning_zh || w?.word || '',
            is_correct: a.is_correct,
          }
        })
        const correctCnt = items.filter((i) => i.is_correct).length
        const acc = Math.round((correctCnt / Math.max(1, items.length)) * 100)
        const fallbackRecord: CorpusTestRecord = {
          id: `local-${Date.now()}`,
          book_id: bookId,
          scope: scopeParam,
          word_count: items.length,
          correct_count: correctCnt,
          accuracy: acc,
          duration_seconds: elapsedSeconds,
          created_at: new Date().toISOString(),
          items,
        }
        saveGuestTestRecord(bookId, fallbackRecord)
        setFinalReport({ record: fallbackRecord, persisted: false })
        setExitSummaryOpen(false)
      } finally {
        setSubmitting(false)
      }
    },
    [bookId, effectiveChapter, elapsedSeconds, mode, navigate, scopeParam, submitting, user, words],
  )

  // Advance to next word or finish
  const advanceToNextWord = useCallback(
    (updatedMap?: Record<number, LocalAttempt>) => {
      const mapToUse = updatedMap ?? attempts
      setFeedback(null)
      setAutoAdvancePaused(false)
      setInputValue('')
      setShowContextHint(false)
      if (currentIdx + 1 >= words.length) {
        void finishAndSubmitSession(mapToUse, {
          openReport: true,
          saveRecord: mode === 'test' || questionMode !== 'ch1_dictation',
        })
      } else {
        setCurrentIdx((i) => i + 1)
      }
    },
    [attempts, currentIdx, finishAndSubmitSession, mode, questionMode, words.length],
  )

  // Ch.1 Learn mode auto-advance countdown after feedback banner
  useEffect(() => {
    if (!feedback || feedback.countdown === null || autoAdvancePaused || paused) return
    if (feedback.countdown <= 0) {
      advanceToNextWord()
      return
    }
    const id = window.setTimeout(() => {
      setFeedback((prev) => (prev && prev.countdown !== null ? { ...prev, countdown: prev.countdown - 1 } : prev))
    }, 1000)
    return () => window.clearTimeout(id)
  }, [feedback, autoAdvancePaused, paused, advanceToNextWord])

  // Ch.1 Test mode per-word interval countdown
  useEffect(() => {
    if (questionMode !== 'ch1_dictation' || mode !== 'test' || !started || paused || hasFinalReport || !currentWord) {
      setWordCountdown(null)
      return
    }
    const initialSecs = resolveIntervalSeconds(intervalOpt, currentWord.word)
    setWordCountdown(initialSecs)
  }, [questionMode, mode, started, paused, hasFinalReport, currentWord?.id, intervalOpt]) // eslint-disable-line react-hooks/exhaustive-deps

  const commitTestDictationWord = useCallback(
    (typedVal: string) => {
      if (!currentWord) return
      const isCorrect = normalizeCorpusAnswer(typedVal) === normalizeCorpusAnswer(currentWord.word)
      const nextMap: Record<number, LocalAttempt> = {
        ...attempts,
        [currentWord.id]: {
          word_id: currentWord.id,
          user_spelling: typedVal.trim(),
          is_correct: isCorrect,
        },
      }
      setAttempts(nextMap)
      advanceToNextWord(nextMap)
    },
    [advanceToNextWord, attempts, currentWord],
  )

  useEffect(() => {
    if (
      questionMode !== 'ch1_dictation' ||
      mode !== 'test' ||
      !started ||
      paused ||
      hasFinalReport ||
      wordCountdown === null
    ) {
      return
    }
    if (wordCountdown <= 0) {
      commitTestDictationWord(inputValRef.current)
      return
    }
    const id = window.setTimeout(() => {
      setWordCountdown((s) => (s !== null ? s - 1 : null))
    }, 1000)
    return () => window.clearTimeout(id)
  }, [questionMode, mode, started, paused, hasFinalReport, wordCountdown, commitTestDictationWord])

  // Ch.1 Learn check spelling
  const handleCheckLearnSpelling = useCallback(() => {
    if (!currentWord) return
    if (feedback) {
      advanceToNextWord()
      return
    }
    const submitted = inputValue.trim()
    const isCorrect = normalizeCorpusAnswer(submitted) === normalizeCorpusAnswer(currentWord.word)
    const nextMap: Record<number, LocalAttempt> = {
      ...attempts,
      [currentWord.id]: {
        word_id: currentWord.id,
        user_spelling: submitted,
        is_correct: isCorrect,
      },
    }
    setAttempts(nextMap)
    setAutoAdvancePaused(false)
    setFeedback({
      isCorrect,
      submitted,
      expected: currentWord.word,
      countdown: isCorrect ? 2 : 4,
    })
  }, [advanceToNextWord, attempts, currentWord, feedback, inputValue])

  // Ch.2 / Ch.3 choice selection or "不熟悉，看答案"
  const handleSelectChoice = useCallback(
    (chosenOption: string | null) => {
      if (!currentWord || feedback) return
      const expected =
        questionMode === 'ch2_paraphrase'
          ? currentWord.extra_json?.correct_option || currentWord.word
          : currentWord.extra_json?.correct_meaning_zh || currentWord.meaning_zh
      const isCorrect =
        chosenOption !== null &&
        (chosenOption === expected || normalizeCorpusAnswer(chosenOption) === normalizeCorpusAnswer(expected))
      const nextMap: Record<number, LocalAttempt> = {
        ...attempts,
        [currentWord.id]: {
          word_id: currentWord.id,
          user_spelling: chosenOption ?? '',
          selected_option: chosenOption ?? '',
          is_correct: isCorrect,
        },
      }
      setAttempts(nextMap)
      setAutoAdvancePaused(false)
      setFeedback({
        isCorrect,
        submitted: chosenOption ?? '不熟悉（查看答案）',
        expected,
        countdown: isCorrect ? 2 : null,
      })
    },
    [attempts, currentWord, feedback, questionMode],
  )

  const handleGoPrevious = useCallback(() => {
    if (currentIdx <= 0) return
    setFeedback(null)
    setAutoAdvancePaused(false)
    const prevIdx = currentIdx - 1
    const prevWord = words[prevIdx]
    setCurrentIdx(prevIdx)
    setInputValue(prevWord ? attempts[prevWord.id]?.user_spelling || '' : '')
  }, [attempts, currentIdx, words])

  // Global keyboard shortcuts (Tab replay, Ctrl/Cmd+ArrowUp previous, Enter submit/next, 1-4 choice)
  useEffect(() => {
    if (!started || paused || Boolean(finalReport) || exitSummaryOpen || rulesOpen) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Tab') {
        e.preventDefault()
        playWord(currentWord, 1)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowUp') {
        e.preventDefault()
        if (questionMode === 'ch1_dictation' && mode === 'learn') {
          handleGoPrevious()
        }
        return
      }
      if (e.key === 'Enter') {
        if (questionMode === 'ch1_dictation') {
          e.preventDefault()
          if (mode === 'learn') {
            handleCheckLearnSpelling()
          } else {
            commitTestDictationWord(inputValRef.current)
          }
        } else if (feedback) {
          e.preventDefault()
          advanceToNextWord()
        }
        return
      }
      if (questionMode !== 'ch1_dictation' && !feedback && currentWord) {
        const opts =
          questionMode === 'ch2_paraphrase'
            ? currentWord.extra_json?.options || []
            : currentWord.extra_json?.options_zh || []
        const num = Number(e.key)
        if (num >= 1 && num <= opts.length) {
          e.preventDefault()
          handleSelectChoice(opts[num - 1])
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    started,
    paused,
    finalReport,
    exitSummaryOpen,
    rulesOpen,
    playWord,
    currentWord,
    questionMode,
    mode,
    handleGoPrevious,
    handleCheckLearnSpelling,
    commitTestDictationWord,
    feedback,
    advanceToNextWord,
    handleSelectChoice,
  ])

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
  }

  // Live 10-word accuracy calculation for Ch.1 Test Mode
  const liveTestStats = useMemo(() => {
    const list = Object.values(attempts)
    const count = list.length
    const correct = list.filter((a) => a.is_correct).length
    const milestoneCount = Math.floor(count / 10) * 10
    const milestoneSlice = milestoneCount > 0 ? list.slice(0, milestoneCount) : []
    const milestoneAcc =
      milestoneSlice.length > 0
        ? Math.round((milestoneSlice.filter((a) => a.is_correct).length / milestoneSlice.length) * 100)
        : null
    const liveAcc = count > 0 ? Math.round((correct / count) * 100) : null
    return { count, correct, milestoneCount, milestoneAcc, liveAcc }
  }, [attempts])

  const backUrl = `/corpus/listening?chapter=${encodeURIComponent(effectiveChapter)}&mode=${mode}`

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-alt text-sm text-ink-500">
        正在加载《{bookId}》语料库词条与音频配置...
      </div>
    )
  }

  if (errorMsg || !bookMeta || words.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface-alt p-6 text-center">
        <div className="max-w-md rounded-2xl border border-ink-400/15 bg-white p-8 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">
            {errorMsg || (scopeParam === 'learned' ? '暂无已学习的单词可测试' : '当前词书暂无可练习词条')}
          </h2>
          <p className="mt-2 text-xs text-ink-500">
            {scopeParam === 'learned'
              ? '请先在学习模式完成部分词条，或选择“接着上次进度测试 / 测试整本”。'
              : '请返回听力语料库选择其他词书。'}
          </p>
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="mt-5 rounded-full bg-brand-600 px-6 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            返回听力语料库
          </button>
        </div>
      </div>
    )
  }

  // ==================== FINAL REPORT SCREEN ====================
  if (finalReport) {
    const rec = finalReport.record
    const wrongCount = rec.word_count - rec.correct_count
    const displayedItems = onlyWrongReport ? rec.items.filter((i) => !i.is_correct) : rec.items
    const passed = rec.accuracy >= bookMeta.targetAccuracy

    return (
      <div className="min-h-screen bg-surface-alt pb-12">
        <header className="sticky top-0 z-20 border-b border-ink-400/15 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="text-xs font-semibold text-ink-600 hover:text-brand-600"
            >
              ← 返回刘夏来雅思听力语料库
            </button>
            <span className="text-sm font-bold text-ink-900">
              {bookMeta.title} · {mode === 'test' ? '测试成绩报告' : '本轮学习结算'}
            </span>
            <button
              type="button"
              onClick={() => {
                const csv = buildTestRecordCsv(rec, bookMeta.title, onlyWrongReport)
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = `${bookMeta.title}-${onlyWrongReport ? '错词' : '报告'}.csv`
                a.click()
                URL.revokeObjectURL(url)
              }}
              className="rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
            >
              导出 CSV
            </button>
          </div>
        </header>

        <main className="mx-auto mt-6 max-w-5xl px-6">
          <div className="rounded-2xl border border-ink-400/15 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-6">
                <CircularAccuracyRing
                  accuracy={rec.accuracy}
                  targetAccuracy={bookMeta.targetAccuracy}
                  size={104}
                  strokeWidth={8}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-extrabold text-ink-900">
                      {passed ? '🎉 达标通过！' : '💪 继续加油，错词已加入复习队列'}
                    </h1>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-600">
                    答对 <strong className="text-emerald-600">{rec.correct_count}</strong> 词 · 错误{' '}
                    <strong className="text-rose-600">{wrongCount}</strong> 词 · 总计 {rec.word_count} 词 · 用时{' '}
                    {formatDurationClock(rec.duration_seconds)}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-400">
                    {finalReport.persisted
                      ? '已同步保存至账号测试记录与错词本（保留最近 10 次记录）'
                      : '当前为游客模式，已保存在本机浏览器测试记录中（登录后云端同步）'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {wrongCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const wrongIds = new Set(rec.items.filter((i) => !i.is_correct).map((i) => i.word_id))
                      const wrongSubset = words.filter((w) => wrongIds.has(w.id))
                      if (wrongSubset.length > 0) {
                        setWords(wrongSubset)
                        setCurrentIdx(0)
                        setAttempts({})
                        setFeedback(null)
                        setInputValue('')
                        setElapsedSeconds(0)
                        setFinalReport(null)
                        setStarted(true)
                      }
                    }}
                    className="rounded-full border border-brand-600 bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-600 hover:bg-brand-600 hover:text-white"
                  >
                    重练本轮 {wrongCount} 个错词
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate(backUrl)}
                  className="rounded-full bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-500"
                >
                  返回语料库主页
                </button>
              </div>
            </div>

            <div className="mt-6 border-t border-ink-400/15 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink-900">逐词作答明细</h2>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-ink-400/20 px-3 py-1 text-xs text-ink-700">
                  <input
                    type="checkbox"
                    checked={onlyWrongReport}
                    onChange={(e) => setOnlyWrongReport(e.target.checked)}
                    className="accent-brand-600"
                  />
                  仅看错词 ({wrongCount})
                </label>
              </div>

              <div className="overflow-x-auto rounded-xl border border-ink-400/15">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-ink-400/15 bg-slate-50 text-[11px] text-ink-400">
                    <tr>
                      <th className="w-12 px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">标准答案</th>
                      <th className="px-3 py-2.5">你的作答</th>
                      <th className="px-3 py-2.5">释义 / 语境</th>
                      <th className="w-24 px-3 py-2.5 text-right">判定</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-400/10">
                    {displayedItems.map((it, idx) => (
                      <tr key={`${it.word_id}-${idx}`} className={it.is_correct ? '' : 'bg-rose-50/45'}>
                        <td className="px-3 py-2.5 text-ink-400">{idx + 1}</td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              playWordPronunciation({
                                text: it.word,
                                audioUrl: api.getCorpusAudioUrl(it.word, accent),
                                accent,
                              })
                            }
                            className="font-bold text-ink-900 hover:text-brand-600"
                          >
                            🔊 {it.expected_answer || it.word}
                          </button>
                          {it.phonetic && <span className="ml-1.5 text-[11px] text-ink-400">{it.phonetic}</span>}
                        </td>
                        <td className={`px-3 py-2.5 font-mono ${it.is_correct ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {it.user_spelling || '（未填）'}
                        </td>
                        <td className="px-3 py-2.5 text-ink-600">{it.meaning_zh}</td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {it.is_correct ? (
                            <span className="text-emerald-600">✓ 正确</span>
                          ) : (
                            <span className="text-rose-600">✗ 错误</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // ==================== ACTIVE WORKSPACE ====================
  const progressPct = Math.round(((currentIdx + 1) / Math.max(1, words.length)) * 100)
  const ch2Options = currentWord?.extra_json?.options || []
  const ch3Options = currentWord?.extra_json?.options_zh || []

  return (
    <div className="flex min-h-screen flex-col bg-surface-alt text-ink-900">
      {/* Top Bar */}
      <header className="apple-glass-nav sticky top-0 z-30 border-b border-hairline/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (Object.keys(attempts).length > 0) {
                  setExitSummaryOpen(true)
                } else {
                  stopWordPronunciation()
                  navigate(backUrl)
                }
              }}
              className="shrink-0 rounded-full border border-ink-400/20 px-3 py-1 text-xs font-medium text-ink-600 hover:border-brand-600 hover:text-brand-600"
            >
              ← 返回
            </button>
            <div className="min-w-0 truncate">
              <span className="text-sm font-extrabold text-ink-900">{bookMeta.title}</span>
              <span className="ml-2 rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                {questionMode === 'ch1_dictation'
                  ? mode === 'test'
                    ? `拼写测试 · ${CORPUS_SCOPE_LABELS[scopeParam]}`
                    : '听写学习'
                  : questionMode === 'ch2_paraphrase'
                    ? '考点替换训练'
                    : '听音识词训练'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {/* Editable Daily Plan in Ch.1 Learn Mode */}
            {questionMode === 'ch1_dictation' && mode === 'learn' && (
              <div className="flex items-center gap-1 rounded-full border border-ink-400/20 bg-slate-50 px-3 py-1">
                <span className="text-ink-500">今日计划学习</span>
                {editingPlan ? (
                  <>
                    <input
                      type="number"
                      min={5}
                      max={200}
                      value={planDraft}
                      onChange={(e) => setPlanDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const v = Math.min(200, Math.max(5, Number(planDraft) || 20))
                          setDailyPlan(v)
                          saveDailyPlanCount(bookId, v)
                          setEditingPlan(false)
                        }
                      }}
                      className="w-12 rounded border border-brand-600 bg-white px-1 text-center font-bold text-ink-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const v = Math.min(200, Math.max(5, Number(planDraft) || 20))
                        setDailyPlan(v)
                        saveDailyPlanCount(bookId, v)
                        setEditingPlan(false)
                      }}
                      className="font-semibold text-brand-600"
                    >
                      确定
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPlanDraft(String(dailyPlan))
                      setEditingPlan(true)
                    }}
                    className="font-bold text-brand-600 hover:underline"
                    title="点击修改今日计划学习词数"
                  >
                    {dailyPlan} 词 ✎
                  </button>
                )}
              </div>
            )}

            {/* Live 10-word Accuracy Badge in Ch.1 Test Mode */}
            {questionMode === 'ch1_dictation' && mode === 'test' && started && (
              <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700 sm:flex">
                <span>
                  {liveTestStats.milestoneAcc !== null
                    ? `前 ${liveTestStats.milestoneCount} 词正确率：${liveTestStats.milestoneAcc}%`
                    : liveTestStats.liveAcc !== null
                      ? `实时正确率：${liveTestStats.liveAcc}%（满10词刷新里程碑）`
                      : '每 10 词自动刷新正确率'}
                </span>
              </div>
            )}

            <span className="rounded-full bg-slate-100 px-3 py-1 font-mono font-semibold text-ink-700">
              ⏱ {formatDurationClock(elapsedSeconds)}
            </span>

            <span className="font-semibold text-ink-700">
              {currentIdx + 1} / {words.length}
            </span>

            {questionMode === 'ch1_dictation' && mode === 'learn' && (
              <button
                type="button"
                onClick={toggleFullscreen}
                className="hidden rounded-full border border-ink-400/20 px-3 py-1 text-ink-600 hover:bg-slate-50 sm:inline-block"
              >
                {isFullscreen ? '退出全屏' : '⛶ 全屏听写'}
              </button>
            )}

            {questionMode === 'ch1_dictation' && mode === 'test' && started && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!paused) stopWordPronunciation()
                    setPaused((p) => !p)
                  }}
                  className="rounded-full border border-ink-400/25 px-3 py-1 font-medium text-ink-700 hover:bg-slate-50"
                >
                  {paused ? '▶ 继续' : '⏸ 暂停'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const currentMap =
                      currentWord && inputValRef.current.trim() && !attempts[currentWord.id]
                        ? {
                            ...attempts,
                            [currentWord.id]: {
                              word_id: currentWord.id,
                              user_spelling: inputValRef.current.trim(),
                              is_correct:
                                normalizeCorpusAnswer(inputValRef.current) ===
                                normalizeCorpusAnswer(currentWord.word),
                            },
                          }
                        : attempts
                    void finishAndSubmitSession(currentMap, { openReport: true, saveRecord: true })
                  }}
                  className="rounded-full bg-brand-600 px-3.5 py-1 font-semibold text-white hover:bg-brand-500"
                >
                  结束本轮测试
                </button>
              </>
            )}

            {!(questionMode === 'ch1_dictation' && mode === 'test') && (
              <button
                type="button"
                onClick={() => setExitSummaryOpen(true)}
                className="rounded-full bg-brand-600 px-3.5 py-1 font-semibold text-white hover:bg-brand-700"
              >
                退出并结算
              </button>
            )}
          </div>
        </div>
        {/* Slim Progress Track */}
        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-brand-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Audio & Dictation Controls Strip */}
      <div className="border-b border-ink-400/10 bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            {/* Accent Toggle */}
            <div className="inline-flex rounded-full border border-ink-400/20 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setAccent('uk')}
                className={`rounded-full px-2.5 py-1 font-medium transition ${
                  accent === 'uk' ? 'bg-brand-600 text-white' : 'text-ink-600'
                }`}
              >
                英音 UK
              </button>
              <button
                type="button"
                onClick={() => setAccent('us')}
                className={`rounded-full px-2.5 py-1 font-medium transition ${
                  accent === 'us' ? 'bg-brand-600 text-white' : 'text-ink-600'
                }`}
              >
                美音 US
              </button>
            </div>

            {/* Repeat selector (Learn & Ch2/Ch3) */}
            {!(questionMode === 'ch1_dictation' && mode === 'test') && (
              <label className="flex items-center gap-1.5 text-ink-600">
                <span>重复</span>
                <select
                  value={repeats}
                  onChange={(e) => setRepeats(Number(e.target.value))}
                  className="rounded-lg border border-ink-400/25 bg-white px-2 py-1 text-xs font-medium text-ink-800 focus:border-brand-600 focus:outline-none"
                >
                  {REPEAT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n} 次
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Playback speed */}
            <label className="flex items-center gap-1.5 text-ink-600">
              <span>倍速</span>
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="rounded-lg border border-ink-400/25 bg-white px-2 py-1 text-xs font-medium text-ink-800 focus:border-brand-600 focus:outline-none"
              >
                {SPEED_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {Number.isInteger(r) ? r.toFixed(1) : String(r)}X
                  </option>
                ))}
              </select>
            </label>

            {/* Volume slider */}
            <label className="flex items-center gap-1.5 text-ink-600">
              <span>🔊</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-20 accent-brand-600"
              />
            </label>

            {/* Interval Selector for Ch.1 Test Mode */}
            {questionMode === 'ch1_dictation' && mode === 'test' && (
              <label className="flex items-center gap-1.5 text-ink-600">
                <span>切词间隔</span>
                <select
                  value={intervalOpt}
                  onChange={(e) => setIntervalOpt(e.target.value as CorpusIntervalOption)}
                  className="rounded-lg border border-ink-400/25 bg-white px-2.5 py-1 text-xs font-medium text-ink-800 focus:border-brand-600 focus:outline-none"
                >
                  <option value="auto">根据单词长度调整（推荐）</option>
                  <option value="3">3s</option>
                  <option value="5">5s</option>
                  <option value="7">7s</option>
                  <option value="9">9s</option>
                  <option value="unlimited">不限时</option>
                </select>
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="text-ink-500 hover:text-brand-600"
          >
            📝 了解书写规范
          </button>
        </div>
      </div>

      {/* Main Interactive Workspace */}
      <main
        onClick={(e) => {
          if (
            questionMode === 'ch1_dictation' &&
            started &&
            !paused &&
            e.target === e.currentTarget
          ) {
            playWord(currentWord, 1)
            inputRef.current?.focus()
          }
        }}
        className="relative flex flex-1 flex-col items-center justify-center px-4 py-10"
      >
        {/* Pause Overlay */}
        {paused && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 backdrop-blur-xs">
            <div className="rounded-2xl bg-white p-8 text-center shadow-2xl">
              <div className="text-3xl">⏸</div>
              <h2 className="mt-2 text-lg font-bold text-ink-900">测试已暂停</h2>
              <p className="mt-1 text-xs text-ink-500">当前进度：第 {currentIdx + 1} / {words.length} 词</p>
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="mt-5 rounded-full bg-brand-600 px-7 py-2.5 text-xs font-bold text-white hover:bg-brand-500"
              >
                ▶ 继续听写测试
              </button>
            </div>
          </div>
        )}

        {/* Pre-Start Ready Screen for Ch.1 Test Mode */}
        {questionMode === 'ch1_dictation' && mode === 'test' && !started && (
          <div className="w-full max-w-xl rounded-3xl border border-ink-400/15 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-3xl text-brand-600">
              🎧
            </div>
            <h1 className="mt-4 text-xl font-extrabold text-ink-900">
              {bookMeta.title} · 定时听写测试准备就绪
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-ink-600">
              测试范围：<strong>{CORPUS_SCOPE_LABELS[scopeParam]}</strong> · 共{' '}
              <strong>{words.length}</strong> 词 · 音频口音：<strong>{accent === 'uk' ? '英音 UK' : '美音 US'}</strong>
            </p>
            <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-left text-xs text-ink-600">
              <ul className="space-y-1">
                <li>• 点击开始后系统将自动连续播报单词音频并启动间隔倒计时。</li>
                <li>• 输入完成后按 <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-ink-400/25">Enter</kbd> 可立即跳至下一词，按 <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-ink-400/25">Tab</kbd> 重播当前音频。</li>
                <li>• 每完成 10 词顶部实时刷新阶段正确率，测试结束生成完整错词报告。</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="mt-6 rounded-full bg-brand-600 px-10 py-3 text-sm font-bold text-white shadow-md hover:bg-brand-500"
            >
              点击开始播放并听写 ›
            </button>
          </div>
        )}

        {/* ==================== MODE A & B: CHAPTER 1 DICTATION CANVAS ==================== */}
        {questionMode === 'ch1_dictation' && started && currentWord && (
          <div className="w-full max-w-3xl">
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  playWord(currentWord, 1)
                  inputRef.current?.focus()
                }
              }}
              className="rounded-3xl border border-ink-400/15 bg-white px-6 py-10 text-center shadow-sm sm:px-12"
            >
              {/* Speaker Button + Playing Wave */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => {
                    playWord(currentWord, 1)
                    inputRef.current?.focus()
                  }}
                  className={`flex h-20 w-20 items-center justify-center rounded-full text-3xl transition ${
                    isPlaying
                      ? 'scale-105 bg-brand-600 text-white shadow-lg ring-8 ring-brand-600/20'
                      : 'bg-brand-50 text-brand-600 hover:bg-brand-600 hover:text-white'
                  }`}
                  title="点击播放发音 (Tab)"
                >
                  🔊
                </button>
                <p className="mt-3 text-xs text-ink-400">
                  {isPlaying ? '正在播报发音...' : '点击播放 / 空白处开始听写'}
                </p>

                {/* Timed Test Interval Bar */}
                {mode === 'test' && (
                  <div className="mt-4 flex items-center gap-2 text-xs">
                    {wordCountdown !== null ? (
                      <>
                        <span className="rounded-full bg-brand-50 px-3 py-1 font-mono font-bold text-brand-600">
                          ⏳ 剩余 {wordCountdown}s 自动下一词
                        </span>
                        <span className="text-ink-400">（按 Enter 立即切词）</span>
                      </>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-ink-600">
                        不限时模式 · 输入后按 Enter 进入下一词
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Giant Centered Spelling Input */}
              <div className="mx-auto mt-8 max-w-xl">
                <input
                  ref={inputRef}
                  value={inputValue}
                  disabled={mode === 'learn' && Boolean(feedback)}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="听音输入英文拼写..."
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="w-full border-b-2 border-ink-400/35 bg-transparent pb-3 text-center font-mono text-3xl font-bold tracking-wide text-ink-900 placeholder:text-xl placeholder:font-normal placeholder:text-ink-300 focus:border-brand-600 focus:outline-none sm:text-4xl"
                />

                {/* Action buttons */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {mode === 'learn' ? (
                    <>
                      <button
                        type="button"
                        disabled={currentIdx <= 0}
                        onClick={handleGoPrevious}
                        className="rounded-full border border-ink-400/25 px-4 py-2 text-xs font-medium text-ink-600 hover:bg-slate-50 disabled:opacity-35"
                      >
                        ↑ 上一词
                      </button>
                      <button
                        type="button"
                        onClick={handleCheckLearnSpelling}
                        className="rounded-full bg-brand-600 px-8 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-500"
                      >
                        {feedback ? '下一词 (Enter) ›' : inputValue.trim() ? '核对拼写 (Enter)' : '不会 / 看答案 (Enter)'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => commitTestDictationWord(inputValue)}
                      className="rounded-full bg-brand-600 px-8 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                    >
                      下一词 (Enter) ›
                    </button>
                  )}
                </div>
              </div>

              {/* Instant Red/Green Feedback Banner in Ch.1 Learn Mode */}
              {mode === 'learn' && feedback && (
                <div
                  className={`mx-auto mt-7 max-w-2xl rounded-2xl border p-5 text-left transition ${
                    feedback.isCorrect
                      ? 'border-emerald-200 bg-emerald-50/80'
                      : 'border-rose-200 bg-rose-50/85'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${
                          feedback.isCorrect ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      >
                        {feedback.isCorrect ? '✓' : '✗'}
                      </span>
                      <span
                        className={`text-sm font-extrabold ${
                          feedback.isCorrect ? 'text-emerald-800' : 'text-rose-800'
                        }`}
                      >
                        {feedback.isCorrect ? '拼写正确！' : '拼写有误，已收录至错词本'}
                      </span>
                    </div>

                    {feedback.countdown !== null && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-ink-600">
                          {autoAdvancePaused ? '已暂停自动切换' : `${feedback.countdown}s 后自动下一词`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAutoAdvancePaused((p) => !p)}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink-700 ring-1 ring-ink-400/20"
                        >
                          {autoAdvancePaused ? '恢复' : '停留'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-baseline gap-3">
                    <span className="font-mono text-2xl font-extrabold text-ink-900">
                      {currentWord.word}
                    </span>
                    {currentWord.phonetic && (
                      <span className="text-sm text-ink-500">{currentWord.phonetic}</span>
                    )}
                    {!feedback.isCorrect && feedback.submitted && (
                      <span className="text-xs text-rose-600 line-through">你的拼写：{feedback.submitted}</span>
                    )}
                  </div>
                  <div className="mt-1.5 text-sm font-medium text-ink-800">{currentWord.meaning_zh}</div>
                  {currentWord.example_sentence && (
                    <div className="mt-1.5 text-xs text-ink-600">例句：{currentWord.example_sentence}</div>
                  )}
                </div>
              )}

              {/* Keyboard Shortcuts Footer Hint */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4 border-t border-ink-400/10 pt-4 text-[11px] text-ink-400">
                {mode === 'learn' && (
                  <span>
                    <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-ink-600">Ctrl/Cmd + ↑</kbd> 上一词
                  </span>
                )}
                <span>
                  <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-ink-600">Tab</kbd> 重播发音
                </span>
                <span>
                  <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-ink-600">Enter</kbd>{' '}
                  {mode === 'learn' ? '核对 / 下一词' : '提交并下一词'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ==================== MODE C: CHAPTER 2 PARAPHRASE & EXAM POINT ==================== */}
        {questionMode === 'ch2_paraphrase' && currentWord && (
          <div className="w-full max-w-2xl rounded-3xl border border-ink-400/15 bg-white p-7 shadow-sm sm:p-10">
            <div className="flex flex-col items-center text-center">
              <button
                type="button"
                onClick={() => playWord(currentWord, 1)}
                className={`flex h-20 w-20 items-center justify-center rounded-full text-3xl transition ${
                  isPlaying
                    ? 'scale-105 bg-brand-600 text-white shadow-lg ring-8 ring-brand-600/20'
                    : 'bg-brand-50 text-brand-600 hover:bg-brand-600 hover:text-white'
                }`}
              >
                🔊
              </button>
              <p className="mt-2.5 text-xs text-ink-400">
                点击重播原句音频（快捷键 Tab）· 请选出与音频含义一致的同义替换
              </p>

              {/* 💡 考点：<类型> */}
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-800">
                <span>💡 考点：{currentWord.extra_json?.exam_point || '同义替换'}</span>
              </div>

              {currentWord.extra_json?.prompt_en && (
                <div className="mt-3 text-base font-bold text-ink-900">
                  题干线索：<span className="text-brand-600">{currentWord.extra_json.prompt_en}</span>
                </div>
              )}
            </div>

            {/* 3 English Paraphrase Options */}
            <div className="mt-7 space-y-3">
              {ch2Options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx)
                const isExpected = feedback && opt === feedback.expected
                const isWrongSelected = feedback && !feedback.isCorrect && opt === feedback.submitted
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => handleSelectChoice(opt)}
                    className={`flex w-full items-center gap-3.5 rounded-2xl border px-5 py-4 text-left text-sm font-semibold transition ${
                      isExpected
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                        : isWrongSelected
                          ? 'border-rose-400 bg-rose-50 text-rose-900'
                          : 'border-ink-400/20 bg-slate-50/50 text-ink-800 hover:border-brand-600 hover:bg-brand-50'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isExpected
                          ? 'bg-emerald-500 text-white'
                          : isWrongSelected
                            ? 'bg-rose-500 text-white'
                            : 'bg-white text-ink-700 ring-1 ring-ink-400/25'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {!feedback && <span className="text-[11px] text-ink-400">按 {idx + 1}</span>}
                  </button>
                )
              })}
            </div>

            {/* 不熟悉，看答案 */}
            {!feedback ? (
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => handleSelectChoice(null)}
                  className="rounded-full border border-ink-400/25 px-5 py-1.5 text-xs font-medium text-ink-500 hover:border-brand-600 hover:text-brand-600"
                >
                  不熟悉，看答案
                </button>
              </div>
            ) : (
              <div
                className={`mt-6 rounded-2xl border p-4 text-xs leading-relaxed ${
                  feedback.isCorrect
                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                    : 'border-rose-200 bg-rose-50/85 text-rose-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <strong className="text-sm">
                    {feedback.isCorrect ? '✓ 替换识别正确！' : `✗ 正确答案：${feedback.expected}`}
                  </strong>
                  <button
                    type="button"
                    onClick={() => advanceToNextWord()}
                    className="rounded-full bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    下一题 (Enter) ›
                  </button>
                </div>
                <p className="mt-2 font-medium text-ink-900">
                  原文：{currentWord.extra_json?.audio_text || currentWord.example_sentence}
                </p>
                <p className="mt-1 text-ink-700">
                  核心词：<strong>{currentWord.word}</strong> {currentWord.phonetic || ''} · {currentWord.meaning_zh}
                </p>
                {currentWord.extra_json?.explanation_zh && (
                  <p className="mt-1 text-ink-600">解析：{currentWord.extra_json.explanation_zh}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== MODE D: CHAPTER 3 AUDIO RECOGNITION ==================== */}
        {questionMode === 'ch3_audio_choice' && currentWord && (
          <div className="w-full max-w-2xl rounded-3xl border border-ink-400/15 bg-white p-7 shadow-sm sm:p-10">
            <div className="flex flex-col items-center text-center">
              {currentWord.extra_json?.scene && (
                <span className="mb-3 rounded-full bg-brand-50 px-3 py-0.5 text-[11px] font-semibold text-brand-700">
                  {currentWord.extra_json.scene}
                </span>
              )}
              <button
                type="button"
                onClick={() => playWord(currentWord, 1)}
                className={`flex h-20 w-20 items-center justify-center rounded-full text-3xl transition ${
                  isPlaying
                    ? 'scale-105 bg-brand-600 text-white shadow-lg ring-8 ring-brand-600/20'
                    : 'bg-brand-50 text-brand-600 hover:bg-brand-600 hover:text-white'
                }`}
              >
                🔊
              </button>
              <p className="mt-2.5 text-xs text-ink-400">
                听音选出最准确的中文释义（Tab 重播 · 快捷键 1–4 选答案）
              </p>

              {/* Clickable 💡 语境 hint */}
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setShowContextHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <span>💡 语境</span>
                  <span className="text-[11px] opacity-80">{showContextHint ? '（点击隐藏）' : '（点击查看提示）'}</span>
                </button>
                {showContextHint && (
                  <div className="mt-2.5 rounded-xl bg-amber-50/70 px-4 py-2.5 text-xs text-ink-700">
                    {currentWord.extra_json?.context_hint || currentWord.example_sentence || '请结合音频语调判断词义'}
                  </div>
                )}
              </div>
            </div>

            {/* 4 Chinese Meaning Options */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {ch3Options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx)
                const isExpected = feedback && opt === feedback.expected
                const isWrongSelected = feedback && !feedback.isCorrect && opt === feedback.submitted
                return (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => handleSelectChoice(opt)}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition ${
                      isExpected
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                        : isWrongSelected
                          ? 'border-rose-400 bg-rose-50 text-rose-900'
                          : 'border-ink-400/20 bg-slate-50/50 text-ink-800 hover:border-brand-600 hover:bg-brand-50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isExpected
                          ? 'bg-emerald-500 text-white'
                          : isWrongSelected
                            ? 'bg-rose-500 text-white'
                            : 'bg-white text-ink-700 ring-1 ring-ink-400/25'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="leading-snug">{opt}</span>
                  </button>
                )
              })}
            </div>

            {!feedback ? (
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => handleSelectChoice(null)}
                  className="rounded-full border border-ink-400/25 px-5 py-1.5 text-xs font-medium text-ink-500 hover:border-brand-600 hover:text-brand-600"
                >
                  不熟悉，看答案
                </button>
              </div>
            ) : (
              <div
                className={`mt-6 rounded-2xl border p-4 text-xs leading-relaxed ${
                  feedback.isCorrect
                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                    : 'border-rose-200 bg-rose-50/85 text-rose-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <strong className="text-sm">
                    {feedback.isCorrect ? '✓ 辨音准确！' : `✗ 正确词义：${feedback.expected}`}
                  </strong>
                  <button
                    type="button"
                    onClick={() => advanceToNextWord()}
                    className="rounded-full bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    下一题 (Enter) ›
                  </button>
                </div>
                <p className="mt-2 font-mono text-sm font-bold text-ink-900">
                  {currentWord.extra_json?.audio_text || currentWord.word}{' '}
                  {currentWord.phonetic && <span className="font-sans text-xs font-normal text-ink-500">{currentWord.phonetic}</span>}
                </p>
                <p className="mt-1 text-ink-700">中文：{currentWord.meaning_zh}</p>
                {currentWord.example_sentence && (
                  <p className="mt-1 text-ink-600">语境：{currentWord.example_sentence}</p>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Exit Summary Modal */}
      <Modal
        open={exitSummaryOpen}
        onClose={() => setExitSummaryOpen(false)}
        title="退出本轮练习 · 进度结算"
        widthClass="max-w-md"
      >
        <div className="space-y-4 text-xs text-ink-700">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3.5 text-center">
            <div>
              <div className="text-ink-400">已练词数</div>
              <div className="mt-1 text-lg font-extrabold text-ink-900">{liveTestStats.count}</div>
            </div>
            <div>
              <div className="text-ink-400">正确率</div>
              <div className="mt-1 text-lg font-extrabold text-emerald-600">
                {liveTestStats.liveAcc !== null ? `${liveTestStats.liveAcc}%` : '--'}
              </div>
            </div>
            <div>
              <div className="text-ink-400">学习用时</div>
              <div className="mt-1 text-lg font-extrabold text-ink-900">{formatDurationClock(elapsedSeconds)}</div>
            </div>
          </div>
          <p className="text-ink-500">
            退出前可保存本轮已练词条的掌握进度（拼错的词会自动加入错词本以便明日巩固）。
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExitSummaryOpen(false)}
              className="rounded-full border border-ink-400/25 px-4 py-1.5 text-xs text-ink-600"
            >
              继续练习
            </button>
            <button
              type="button"
              onClick={() => {
                stopWordPronunciation()
                navigate(backUrl)
              }}
              className="rounded-full border border-ink-400/25 px-4 py-1.5 text-xs text-ink-600 hover:bg-slate-50"
            >
              不保存直接退出
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void finishAndSubmitSession(attempts, {
                  openReport: liveTestStats.count > 0,
                  saveRecord: mode === 'test',
                })
              }
              className="rounded-full bg-brand-600 px-5 py-1.5 text-xs font-semibold text-white hover:bg-brand-500"
            >
              {submitting ? '保存中...' : '保存并查看总结'}
            </button>
          </div>
        </div>
      </Modal>

      <WritingRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  )
}
