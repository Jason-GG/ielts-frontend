import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { CircularAccuracyRing } from '../../components/corpus/CircularAccuracyRing'
import {
  buildTestRecordCsv,
  CORPUS_SCOPE_LABELS,
  detectReadingQuestionMode,
  formatDurationClock,
  getWordAudioText,
  playWordPronunciation,
  saveGuestTestRecord,
  stopWordPronunciation,
  type CorpusAccent,
  type CorpusTestScope,
  type ReadingQuestionMode,
} from '../../components/corpus/corpusUtils'
import { useAuth } from '../../context/AuthContext'
import type { CorpusTestRecord, CorpusWord } from '../../types'

interface AttemptDraft {
  word_id: number
  selected_option?: string
  self_marked_known?: boolean
  structured_answer?: Record<string, unknown>
  checked?: boolean
  is_correct?: boolean
}

export function ReadingCorpusPracticePage() {
  const { bookId = '' } = useParams<{ bookId: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const mode: 'learn' | 'test' = searchParams.get('mode') === 'learn' ? 'learn' : 'test'
  const chapterParam = searchParams.get('chapter') || 'read-chapter-1'
  const scopeParam = (searchParams.get('scope') as CorpusTestScope) || 'resume'
  const urlLimit = Number(searchParams.get('limit') || '0')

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
  const [currentIdx, setCurrentIdx] = useState(0)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [accent, setAccent] = useState<CorpusAccent>('uk')
  const [showTranslation, setShowTranslation] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [showExamPoint, setShowExamPoint] = useState(true)
  const [attempts, setAttempts] = useState<Record<number, AttemptDraft>>({})

  // Sentence-split state (per word_id)
  const [sentenceAssignments, setSentenceAssignments] = useState<Record<number, Record<string, string>>>({})
  const [activePhraseId, setActivePhraseId] = useState<string | null>(null)

  // Paragraph-heading 2-step state (per word_id)
  const [topicSelections, setTopicSelections] = useState<Record<number, string[]>>({})
  const [step1CheckedMap, setStep1CheckedMap] = useState<Record<number, boolean>>({})
  const [headingSelections, setHeadingSelections] = useState<Record<number, string>>({})

  const [submitting, setSubmitting] = useState(false)
  const [finalReport, setFinalReport] = useState<{
    record: CorpusTestRecord
    persisted: boolean
  } | null>(null)
  const [onlyWrongReport, setOnlyWrongReport] = useState(false)

  const questionMode: ReadingQuestionMode = useMemo(
    () => detectReadingQuestionMode(bookId, words),
    [bookId, words],
  )
  const currentWord = words[currentIdx] ?? null
  const currentDraft = currentWord ? attempts[currentWord.id] : undefined

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    const reqLimit = urlLimit > 0 ? urlLimit : 30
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
        setSentenceAssignments({})
        setTopicSelections({})
        setStep1CheckedMap({})
        setHeadingSelections({})
        setFinalReport(null)
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : '加载阅读语料库失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      stopWordPronunciation()
    }
  }, [bookId, mode, scopeParam, urlLimit])

  useEffect(() => {
    if (loading || finalReport) return
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(timer)
  }, [loading, finalReport])

  useEffect(() => {
    setShowHint(false)
    setActivePhraseId(null)
  }, [currentIdx])

  const backUrl = `/corpus/reading?chapter=${encodeURIComponent(bookMeta?.chapterId || chapterParam)}&mode=${mode}`

  const playAudio = useCallback(
    (w: CorpusWord, forceAccent?: CorpusAccent) => {
      const useAccent = forceAccent ?? accent
      const text = getWordAudioText(w)
      playWordPronunciation({
        text,
        audioUrl: api.getCorpusAudioUrl(text, useAccent),
        accent: useAccent,
      })
    },
    [accent],
  )

  function handleSelectChoice(w: CorpusWord, chosenValue: string) {
    const extra = w.extra_json || {}
    const expected =
      questionMode === 'read_vocab_choice'
        ? extra.correct_meaning_zh || w.meaning_zh
        : extra.correct_option || w.word
    const isCorrect =
      questionMode === 'read_tfng_exam'
        ? chosenValue.trim().toUpperCase() === expected.trim().toUpperCase()
        : chosenValue.trim() === expected.trim()

    setAttempts((prev) => ({
      ...prev,
      [w.id]: {
        word_id: w.id,
        selected_option: chosenValue,
        checked: mode === 'learn',
        is_correct: isCorrect,
      },
    }))
  }

  function handleMarkUnknown(w: CorpusWord) {
    setAttempts((prev) => ({
      ...prev,
      [w.id]: {
        word_id: w.id,
        selected_option: '',
        self_marked_known: false,
        checked: true,
        is_correct: false,
      },
    }))
  }

  function assignPhraseToCategory(wordId: number, phraseId: string, categoryValue: string) {
    if (attempts[wordId]?.checked && mode === 'learn') return
    setSentenceAssignments((prev) => ({
      ...prev,
      [wordId]: {
        ...(prev[wordId] || {}),
        [phraseId]: categoryValue,
      },
    }))
    setActivePhraseId(null)
  }

  function unassignPhrase(wordId: number, phraseId: string) {
    if (attempts[wordId]?.checked && mode === 'learn') return
    setSentenceAssignments((prev) => {
      const next = { ...(prev[wordId] || {}) }
      delete next[phraseId]
      return { ...prev, [wordId]: next }
    })
  }

  function resetSentenceSplit(wordId: number) {
    setSentenceAssignments((prev) => ({ ...prev, [wordId]: {} }))
    setAttempts((prev) => {
      const next = { ...prev }
      delete next[wordId]
      return next
    })
    setActivePhraseId(null)
  }

  function checkSentenceSplit(w: CorpusWord) {
    const phrases = w.extra_json?.phrases || []
    const currentMap = sentenceAssignments[w.id] || {}
    const isCorrect =
      phrases.length > 0 && phrases.every((p) => currentMap[p.id] === p.category)
    setAttempts((prev) => ({
      ...prev,
      [w.id]: {
        word_id: w.id,
        structured_answer: { assignments: currentMap },
        checked: true,
        is_correct: isCorrect,
      },
    }))
  }

  function toggleTopicSentence(wordId: number, sentenceId: string) {
    if (step1CheckedMap[wordId]) return
    setTopicSelections((prev) => {
      const cur = prev[wordId] || []
      const exists = cur.includes(sentenceId)
      return {
        ...prev,
        [wordId]: exists ? cur.filter((id) => id !== sentenceId) : [...cur, sentenceId],
      }
    })
  }

  function checkParagraphStep1(w: CorpusWord) {
    setStep1CheckedMap((prev) => ({ ...prev, [w.id]: true }))
  }

  function resetParagraphQuestion(wordId: number) {
    setTopicSelections((prev) => ({ ...prev, [wordId]: [] }))
    setStep1CheckedMap((prev) => ({ ...prev, [wordId]: false }))
    setHeadingSelections((prev) => {
      const next = { ...prev }
      delete next[wordId]
      return next
    })
    setAttempts((prev) => {
      const next = { ...prev }
      delete next[wordId]
      return next
    })
  }

  function selectParagraphHeading(w: CorpusWord, headingId: string) {
    setHeadingSelections((prev) => ({ ...prev, [w.id]: headingId }))
    const sentences = w.extra_json?.sentences || []
    const headings = w.extra_json?.headings || []
    const expectedTopics = new Set(sentences.filter((s) => s.is_topic).map((s) => s.id))
    const chosenTopics = new Set(topicSelections[w.id] || [])
    const topicsMatch =
      expectedTopics.size === chosenTopics.size &&
      [...expectedTopics].every((id) => chosenTopics.has(id))
    const correctHeadingId = headings.find((h) => h.is_correct)?.id || ''
    const isCorrect = topicsMatch && headingId === correctHeadingId

    setAttempts((prev) => ({
      ...prev,
      [w.id]: {
        word_id: w.id,
        structured_answer: {
          topic_sentence_ids: topicSelections[w.id] || [],
          heading_id: headingId,
        },
        checked: mode === 'learn',
        is_correct: isCorrect,
      },
    }))
  }

  const answeredCount = useMemo(() => {
    return words.filter((w) => {
      if (attempts[w.id]) return true
      if (questionMode === 'read_sentence_split') {
        const phrases = w.extra_json?.phrases || []
        const assigned = sentenceAssignments[w.id] || {}
        return phrases.length > 0 && phrases.every((p) => Boolean(assigned[p.id]))
      }
      if (questionMode === 'read_paragraph_heading') {
        return Boolean(headingSelections[w.id])
      }
      return false
    }).length
  }, [words, attempts, questionMode, sentenceAssignments, headingSelections])

  async function handleFinishAndSubmit() {
    if (submitting || words.length === 0) return
    setSubmitting(true)
    try {
      const payloadItems = words.map((w) => {
        const draft = attempts[w.id]
        if (questionMode === 'read_sentence_split') {
          return {
            word_id: w.id,
            user_spelling: '',
            structured_answer: { assignments: sentenceAssignments[w.id] || {} },
          }
        }
        if (questionMode === 'read_paragraph_heading') {
          return {
            word_id: w.id,
            user_spelling: '',
            structured_answer: {
              topic_sentence_ids: topicSelections[w.id] || [],
              heading_id: headingSelections[w.id] || '',
            },
          }
        }
        return {
          word_id: w.id,
          user_spelling: '',
          selected_option: draft?.selected_option ?? '',
          self_marked_known: draft?.self_marked_known,
        }
      })

      const res = await api.submitCorpusPractice(bookId, mode, payloadItems, {
        scope: scopeParam,
        duration_seconds: elapsedSeconds,
        save_record: true,
      })

      const record: CorpusTestRecord = {
        id: res.record_id ?? `guest-${Date.now()}`,
        book_id: bookId,
        scope: res.scope,
        word_count: res.total,
        correct_count: res.correct,
        accuracy: res.accuracy,
        duration_seconds: res.duration_seconds,
        created_at: res.created_at || new Date().toISOString(),
        items: res.results,
      }
      if (!user) {
        saveGuestTestRecord(bookId, record)
      }
      setFinalReport({ record, persisted: res.persisted })
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '提交练习失败')
    } finally {
      setSubmitting(false)
    }
  }

  function handleExportCsv() {
    if (!finalReport) return
    const csv = buildTestRecordCsv(
      finalReport.record,
      bookMeta?.title || bookId,
      onlyWrongReport,
    )
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${bookMeta?.title || bookId}-${onlyWrongReport ? '错题' : '全部'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-alt text-sm text-ink-600">
        正在加载刘夏来阅读语料库训练题集…
      </div>
    )
  }

  if (errorMsg || words.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface-alt p-6 text-center">
        <div className="rounded-2xl border border-ink-400/15 bg-white p-8 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">{errorMsg || '当前词书暂无可练习内容'}</h2>
          <p className="mt-2 text-xs text-ink-500">请返回刘夏来雅思阅读语料库选择其他词书或范围。</p>
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="mt-5 rounded-full bg-brand-600 px-6 py-2 text-xs font-bold text-white"
          >
            返回阅读语料库
          </button>
        </div>
      </div>
    )
  }

  // =========================================================================
  // Final Graded Report View
  // =========================================================================
  if (finalReport) {
    const rec = finalReport.record
    const targetAcc = bookMeta?.targetAccuracy ?? 90
    const passed = rec.accuracy >= targetAcc
    const displayedItems = onlyWrongReport ? rec.items.filter((i) => !i.is_correct) : rec.items

    return (
      <div className="min-h-screen bg-surface-alt px-4 py-8">
        <div className="mx-auto max-w-4xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-5">
              <CircularAccuracyRing accuracy={rec.accuracy} targetAccuracy={targetAcc} size={104} />
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {passed ? '🎉 已达标！' : `距达标线 ${targetAcc}% 还差 ${targetAcc - rec.accuracy}%`}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-ink-600">
                    {mode === 'test' ? `测评模式 · ${CORPUS_SCOPE_LABELS[rec.scope]}` : '学习模式总结'}
                  </span>
                </div>
                <h1 className="mt-2 text-xl font-extrabold text-ink-900">{bookMeta?.title}</h1>
                <p className="mt-1 text-xs text-ink-500">
                  答对 <strong className="text-emerald-700">{rec.correct_count}</strong> / {rec.word_count} 题 ·
                  用时 {formatDurationClock(rec.duration_seconds)} ·{' '}
                  {finalReport.persisted ? '成绩已同步云端与错词本' : '访客成绩已保存在本地记录'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="rounded-full border border-ink-400/20 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-slate-50"
              >
                导出 CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setFinalReport(null)
                  setCurrentIdx(0)
                  setAttempts({})
                  setSentenceAssignments({})
                  setTopicSelections({})
                  setStep1CheckedMap({})
                  setHeadingSelections({})
                  setElapsedSeconds(0)
                }}
                className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-500"
              >
                再练一轮
              </button>
              <button
                type="button"
                onClick={() => navigate(backUrl)}
                className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                返回阅读语料库
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink-900">逐题复盘清单</h2>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-600">
                <input
                  type="checkbox"
                  checked={onlyWrongReport}
                  onChange={(e) => setOnlyWrongReport(e.target.checked)}
                />
                仅看错题（{rec.items.filter((i) => !i.is_correct).length} 题）
              </label>
            </div>

            <div className="space-y-2.5">
              {displayedItems.length === 0 ? (
                <div className="rounded-xl bg-emerald-50 p-6 text-center text-sm font-semibold text-emerald-700">
                  全部答对，没有任何错题！
                </div>
              ) : (
                displayedItems.map((it, idx) => (
                  <div
                    key={`${it.word_id}-${idx}`}
                    className={`rounded-2xl border p-4 ${
                      it.is_correct
                        ? 'border-emerald-200/70 bg-emerald-50/30'
                        : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            it.is_correct ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {it.is_correct ? '正确' : '错题'}
                        </span>
                        <span className="text-sm font-bold text-ink-900">{it.word}</span>
                        {it.phonetic && <span className="text-xs text-ink-400">{it.phonetic}</span>}
                      </div>
                      <span className="text-xs text-ink-600">{it.meaning_zh}</span>
                    </div>
                    <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                      <div className="rounded-lg bg-white/80 px-3 py-1.5">
                        <span className="text-ink-400">你的作答：</span>
                        <span className={it.is_correct ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-600'}>
                          {it.user_spelling || '（未作答）'}
                        </span>
                      </div>
                      <div className="rounded-lg bg-white/80 px-3 py-1.5">
                        <span className="text-ink-400">标准答案：</span>
                        <span className="font-semibold text-ink-900">{it.expected_answer || it.word}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const extra = currentWord?.extra_json || {}
  const progressPct = Math.round(((currentIdx + 1) / Math.max(1, words.length)) * 100)

  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      {/* Distraction-free Top Exam/Practice Header */}
      <header className="apple-glass-nav sticky top-0 z-30 border-b border-hairline/70">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="rounded-full border border-ink-400/20 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-slate-50"
            >
              ← 返回
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold text-ink-900 sm:text-base">{bookMeta?.title}</h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    mode === 'test' ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700'
                  }`}
                >
                  {mode === 'test' ? '计时测评模式' : '学习精练模式'}
                </span>
              </div>
              <div className="text-[11px] text-ink-400">
                刘夏来雅思阅读语料库 · 已作答 {answeredCount} / {words.length} 题
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-ink-700">
              ⏱ {formatDurationClock(elapsedSeconds)}
            </span>

            {(questionMode === 'read_vocab_choice' || questionMode === 'read_paraphrase') && (
              <div className="hidden rounded-full border border-ink-400/20 bg-slate-50 p-0.5 text-[11px] sm:inline-flex">
                <button
                  type="button"
                  onClick={() => setAccent('uk')}
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    accent === 'uk' ? 'bg-brand-600 text-white' : 'text-ink-600'
                  }`}
                >
                  英音
                </button>
                <button
                  type="button"
                  onClick={() => setAccent('us')}
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    accent === 'us' ? 'bg-brand-600 text-white' : 'text-ink-600'
                  }`}
                >
                  美音
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleFinishAndSubmit}
              className="rounded-full bg-brand-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-brand-500 disabled:opacity-50"
            >
              {submitting ? '交卷中…' : mode === 'test' ? '交卷查看成绩' : '结束学习并结算'}
            </button>
          </div>
        </div>
        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-gradient-to-r from-brand-600 to-brand-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between px-4 py-6 sm:px-6">
        {currentWord && (
          <div className="space-y-5">
            {/* Quick Question Number Strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              {words.map((w, idx) => {
                const d = attempts[w.id]
                const isCur = idx === currentIdx
                let cls = 'bg-white text-ink-600 border-ink-400/20'
                if (isCur) cls = 'bg-brand-600 text-white border-brand-600'
                else if (d?.checked && d.is_correct) cls = 'bg-emerald-50 text-emerald-700 border-emerald-300'
                else if (d?.checked && !d.is_correct) cls = 'bg-rose-50 text-rose-600 border-rose-300'
                else if (d || headingSelections[w.id]) cls = 'bg-amber-50 text-amber-800 border-amber-300'
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-7 min-w-[28px] rounded-lg border px-2 text-xs font-semibold transition ${cls}`}
                  >
                    {idx + 1}
                  </button>
                )
              })}
            </div>

            {/* ===============================================================
                MODE A: Ch.1 看词识义 (read_vocab_choice)
               =============================================================== */}
            {questionMode === 'read_vocab_choice' && (
              <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-400">
                  <span>
                    第 {currentIdx + 1} / {words.length} 词
                    {extra.source ? ` · 来源：${extra.source}` : ''}
                    {extra.scene ? ` · ${extra.scene}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-ink-600 hover:bg-slate-200"
                  >
                    {showHint ? '隐藏语境例句' : '💡 查看例句提示'}
                  </button>
                </div>

                <div className="my-6 text-center">
                  <div className="inline-flex items-center gap-3">
                    <h2 className="text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
                      {currentWord.word}
                    </h2>
                    <button
                      type="button"
                      onClick={() => playAudio(currentWord)}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-lg text-brand-600 hover:bg-brand-600 hover:text-white"
                      title="播放发音"
                    >
                      🔊
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-2 text-sm text-ink-500">
                    {extra.pos && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-ink-700">
                        {extra.pos}
                      </span>
                    )}
                    {currentWord.phonetic && <span>{currentWord.phonetic}</span>}
                  </div>
                  {(showHint || currentDraft?.checked) && currentWord.example_sentence && (
                    <p className="mx-auto mt-4 max-w-2xl rounded-2xl bg-slate-50 px-4 py-3 text-sm italic text-ink-600">
                      “{currentWord.example_sentence}”
                    </p>
                  )}
                </div>

                <p className="mb-3 text-center text-xs font-medium text-ink-500">
                  请选出该词汇最准确的中文释义
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(extra.options_zh || []).map((opt, oi) => {
                    const isSelected = currentDraft?.selected_option === opt
                    const isCorrectOpt = opt === (extra.correct_meaning_zh || currentWord.meaning_zh)
                    let btnCls =
                      'border-ink-400/20 bg-white text-ink-800 hover:border-brand-600/50 hover:bg-brand-50/70'
                    if (currentDraft?.checked) {
                      if (isCorrectOpt) btnCls = 'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold'
                      else if (isSelected && !isCorrectOpt) btnCls = 'border-rose-500 bg-rose-50 text-rose-700'
                    } else if (isSelected) {
                      btnCls = 'border-brand-600 bg-brand-50 text-brand-600 font-bold'
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectChoice(currentWord, opt)}
                        className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-sm transition ${btnCls}`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-ink-600">
                          {String.fromCharCode(65 + oi)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    )
                  })}
                </div>

                {mode === 'learn' && !currentDraft?.checked && (
                  <div className="mt-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleMarkUnknown(currentWord)}
                      className="text-xs font-semibold text-ink-400 underline-offset-2 hover:text-brand-600 hover:underline"
                    >
                      不认识 / 模糊，直接看释义并记入错词本
                    </button>
                  </div>
                )}

                {currentDraft?.checked && (
                  <div
                    className={`mt-5 rounded-2xl p-4 text-xs ${
                      currentDraft.is_correct
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-rose-50 text-rose-800'
                    }`}
                  >
                    <strong>{currentDraft.is_correct ? '✅ 回答正确！' : '❌ 需加强记忆：'}</strong>
                    <span className="ml-1.5">
                      {currentWord.word} — {currentWord.meaning_zh}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* ===============================================================
                MODE B: Ch.2 考点词替换 & 同义替换 (read_paraphrase)
               =============================================================== */}
            {questionMode === 'read_paraphrase' && (
              <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-400">
                  <span>
                    第 {currentIdx + 1} / {words.length} 题
                    {extra.source ? ` · 真题来源：${extra.source}` : ''}
                  </span>
                  {extra.exam_point && (
                    <button
                      type="button"
                      onClick={() => setShowExamPoint((v) => !v)}
                      className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      {showExamPoint ? `💡 考点：${extra.exam_point}（点击隐藏）` : '💡 显示考点提示'}
                    </button>
                  )}
                </div>

                <div className="my-5 rounded-2xl bg-slate-50 p-5 text-center">
                  <div className="inline-flex items-center gap-2.5">
                    <h2 className="text-2xl font-extrabold text-ink-900">{currentWord.word}</h2>
                    <button
                      type="button"
                      onClick={() => playAudio(currentWord)}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-brand-600 shadow-2xs hover:bg-brand-600 hover:text-white"
                      title="播放发音"
                    >
                      🔊
                    </button>
                  </div>
                  {extra.prompt_en && (
                    <p className="mt-2.5 text-sm font-semibold text-ink-800">{extra.prompt_en}</p>
                  )}
                  <p className="mt-1.5 text-xs text-ink-500">
                    阅读题干关键词，选出原文中最匹配的同义替换表达
                  </p>
                </div>

                <div className="space-y-2.5">
                  {(extra.options || []).map((opt, oi) => {
                    const isSelected = currentDraft?.selected_option === opt
                    const isCorrectOpt = opt === extra.correct_option
                    let btnCls =
                      'border-ink-400/20 bg-white text-ink-800 hover:border-brand-600/50 hover:bg-brand-50/70'
                    if (currentDraft?.checked) {
                      if (isCorrectOpt) btnCls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold'
                      else if (isSelected && !isCorrectOpt) btnCls = 'border-rose-500 bg-rose-50 text-rose-700'
                    } else if (isSelected) {
                      btnCls = 'border-brand-600 bg-brand-50 text-brand-600 font-bold'
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectChoice(currentWord, opt)}
                        className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-sm transition ${btnCls}`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-ink-700">
                          {String.fromCharCode(65 + oi)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    )
                  })}
                </div>

                {currentDraft?.checked && (
                  <div className="mt-5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed">
                    <div
                      className={`font-bold ${
                        currentDraft.is_correct ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {currentDraft.is_correct ? '✅ 精准命中同义替换！' : `❌ 正确替换：${extra.correct_option}`}
                    </div>
                    {currentWord.example_sentence && (
                      <p className="italic text-ink-700">原文例句：{currentWord.example_sentence}</p>
                    )}
                    {extra.explanation_zh && <p className="text-ink-600">解析：{extra.explanation_zh}</p>}
                  </div>
                )}
              </div>
            )}

            {/* ===============================================================
                MODE C: Ch.2 判断题考点识别（F/NG） (read_tfng_exam)
               =============================================================== */}
            {questionMode === 'read_tfng_exam' && (
              <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink-500">
                    第 {currentIdx + 1} / {words.length} 题 · {extra.source || '剑雅阅读真题'}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="flex cursor-pointer items-center gap-1.5 text-ink-600">
                      <input
                        type="checkbox"
                        checked={showTranslation}
                        onChange={(e) => setShowTranslation(e.target.checked)}
                      />
                      显示中文释义
                    </label>
                    {extra.exam_point && (
                      <button
                        type="button"
                        onClick={() => setShowExamPoint((v) => !v)}
                        className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-800"
                      >
                        {showExamPoint ? `💡 考点：${extra.exam_point}` : '💡 考点提示'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Passage 原文句
                    </div>
                    <p className="text-sm leading-relaxed text-ink-900">{extra.passage_en}</p>
                    {(showTranslation || currentDraft?.checked) && extra.passage_zh && (
                      <p className="mt-2.5 border-t border-slate-200/70 pt-2 text-xs text-ink-500">
                        {extra.passage_zh}
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-brand-600/25 bg-brand-50/60 p-4">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-600">
                      Statement 题目陈述
                    </div>
                    <p className="text-sm font-semibold leading-relaxed text-ink-900">
                      {extra.statement_en}
                    </p>
                    {(showTranslation || currentDraft?.checked) && extra.statement_zh && (
                      <p className="mt-2.5 border-t border-brand-600/15 pt-2 text-xs text-ink-500">
                        {extra.statement_zh}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-6">
                  <p className="mb-3 text-center text-xs font-semibold text-ink-500">
                    请精准判断原文与题干关系（重点区分 FALSE 矛盾 vs NOT GIVEN 未提及）
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {(['TRUE', 'FALSE', 'NOT GIVEN'] as const).map((opt) => {
                      const isSelected = currentDraft?.selected_option === opt
                      const isCorrectOpt = opt === extra.correct_option
                      let cls =
                        'border-ink-400/20 bg-white text-ink-800 hover:border-brand-600 hover:bg-brand-50/70'
                      if (currentDraft?.checked) {
                        if (isCorrectOpt) cls = 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        else if (isSelected && !isCorrectOpt) cls = 'border-rose-500 bg-rose-50 text-rose-700'
                      } else if (isSelected) {
                        cls = 'border-brand-600 bg-brand-600 text-white'
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleSelectChoice(currentWord, opt)}
                          className={`rounded-2xl border-2 py-4 text-sm font-extrabold tracking-wide transition ${cls}`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {currentDraft?.checked && (
                  <div className="mt-5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed">
                    <div
                      className={`text-sm font-bold ${
                        currentDraft.is_correct ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {currentDraft.is_correct
                        ? `✅ 判断正确（${extra.correct_option}）！`
                        : `❌ 正确答案：${extra.correct_option}`}
                    </div>
                    {extra.key_evidence && (
                      <p className="font-semibold text-ink-800">核心对照定位：{extra.key_evidence}</p>
                    )}
                    {extra.explanation_zh && <p className="text-ink-600">{extra.explanation_zh}</p>}
                  </div>
                )}
              </div>
            )}

            {/* ===============================================================
                MODE D: Ch.3 长难句拆分训练 (read_sentence_split)
               =============================================================== */}
            {questionMode === 'read_sentence_split' && (
              <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink-500">
                    第 {currentIdx + 1} / {words.length} 句 · {extra.source}
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-ink-600">
                      <input
                        type="checkbox"
                        checked={showTranslation}
                        onChange={(e) => setShowTranslation(e.target.checked)}
                      />
                      中文释义
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      {showHint ? '隐藏大白话提示' : '💡 大白话提示'}
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-brand-200/85 bg-gradient-to-br from-[#eff6ff] via-[#f7fbff] to-[#ecfeff] p-5 text-ink-900 shadow-xs">
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                    // IELTS Academic Complex Sentence
                  </div>
                  <p className="mt-2 text-base font-medium leading-relaxed text-ink-900">{extra.sentence_en}</p>
                  {(showTranslation || currentDraft?.checked) && extra.sentence_zh && (
                    <p className="mt-2.5 border-t border-brand-200/70 pt-2.5 text-xs text-ink-600">
                      {extra.sentence_zh}
                    </p>
                  )}
                  {showHint && extra.whole_sentence_hint && (
                    <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-800">
                      {extra.whole_sentence_hint}
                    </p>
                  )}
                </div>

                {/* Unassigned Phrase Cards Pool */}
                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between text-xs text-ink-500">
                    <span>① 拖拽或点击下方【意群卡片】，放入对应的句子结构框：</span>
                    <button
                      type="button"
                      onClick={() => resetSentenceSplit(currentWord.id)}
                      className="font-semibold text-ink-500 hover:text-brand-600"
                    >
                      ↺ 重置拆解
                    </button>
                  </div>

                  <div className="flex min-h-[56px] flex-wrap gap-2.5 rounded-2xl border border-dashed border-ink-400/30 bg-slate-50/70 p-3">
                    {(extra.phrases || [])
                      .filter((p) => !(sentenceAssignments[currentWord.id] || {})[p.id])
                      .map((phrase) => {
                        const isPicked = activePhraseId === phrase.id
                        return (
                          <button
                            key={phrase.id}
                            type="button"
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData('text/plain', phrase.id)}
                            onClick={() => setActivePhraseId(isPicked ? null : phrase.id)}
                            className={`rounded-xl border px-3.5 py-2 text-left text-xs font-semibold shadow-2xs transition ${
                              isPicked
                                ? 'border-brand-600 bg-brand-600 text-white'
                                : 'border-ink-400/20 bg-white text-ink-800 hover:border-brand-600/60'
                            }`}
                          >
                            <div>{phrase.text}</div>
                            {showTranslation && (
                              <div className={`mt-0.5 text-[11px] ${isPicked ? 'text-white/80' : 'text-ink-400'}`}>
                                {phrase.meaning_zh}
                              </div>
                            )}
                          </button>
                        )
                      })}
                    {(extra.phrases || []).every((p) => Boolean((sentenceAssignments[currentWord.id] || {})[p.id])) && (
                      <span className="self-center text-xs text-emerald-700">
                        ✅ 全部意群卡片已归位！点击下方“核对答案”或继续下一题。
                      </span>
                    )}
                  </div>
                </div>

                {/* Target Structural Drop Zones */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {(extra.categories || []).map((cat) => {
                    const assignedPhrases = (extra.phrases || []).filter(
                      (p) => (sentenceAssignments[currentWord.id] || {})[p.id] === cat.value,
                    )
                    return (
                      <div
                        key={cat.value}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault()
                          const pid = e.dataTransfer.getData('text/plain')
                          if (pid) assignPhraseToCategory(currentWord.id, pid, cat.value)
                        }}
                        onClick={() => {
                          if (activePhraseId) {
                            assignPhraseToCategory(currentWord.id, activePhraseId, cat.value)
                          }
                        }}
                        className={`min-h-[96px] rounded-2xl border-2 p-3.5 transition ${
                          activePhraseId
                            ? 'cursor-pointer border-brand-600/50 bg-brand-50/70'
                            : 'border-ink-400/15 bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-ink-900">{cat.label}</span>
                          {activePhraseId && (
                            <span className="text-[10px] font-semibold text-brand-600">点击放入此处</span>
                          )}
                        </div>
                        {cat.hint && <p className="mt-0.5 text-[11px] text-ink-400">{cat.hint}</p>}

                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {assignedPhrases.length === 0 ? (
                            <span className="text-[11px] text-ink-400">将上方的意群卡片拖拽或点选至此</span>
                          ) : (
                            assignedPhrases.map((p) => {
                              const isRightSlot = p.category === cat.value
                              let chipCls = 'border-ink-400/20 bg-white text-ink-800'
                              if (currentDraft?.checked) {
                                chipCls = isRightSlot
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                                  : 'border-rose-500 bg-rose-50 text-rose-700'
                              }
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    unassignPhrase(currentWord.id, p.id)
                                  }}
                                  className={`rounded-xl border px-3 py-1.5 text-left text-xs font-semibold ${chipCls}`}
                                  title="点击移回待选池"
                                >
                                  {p.text}
                                  {!currentDraft?.checked && <span className="ml-1.5 text-ink-400">×</span>}
                                </button>
                              )
                            })
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {mode === 'learn' && !currentDraft?.checked && (
                  <div className="mt-5 flex justify-center">
                    <button
                      type="button"
                      onClick={() => checkSentenceSplit(currentWord)}
                      className="rounded-full bg-brand-600 px-7 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-500"
                    >
                      核对意群拆解
                    </button>
                  </div>
                )}

                {currentDraft?.checked && (
                  <div className="mt-5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed">
                    <div
                      className={`text-sm font-bold ${
                        currentDraft.is_correct ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {currentDraft.is_correct ? '🎉 意群拆解完全正确！' : '💡 拆解参考答案与解析：'}
                    </div>
                    <div className="space-y-1">
                      {(extra.phrases || []).map((p) => {
                        const catLabel =
                          (extra.categories || []).find((c) => c.value === p.category)?.label || p.category
                        return (
                          <div key={p.id} className="text-ink-700">
                            <span className="mr-2 rounded bg-white px-2 py-0.5 font-bold text-brand-600">
                              {catLabel}
                            </span>
                            <span className="font-medium">{p.text}</span>
                            <span className="ml-1.5 text-ink-400">（{p.meaning_zh}）</span>
                          </div>
                        )
                      })}
                    </div>
                    {extra.explanation_zh && <p className="pt-1 text-ink-600">{extra.explanation_zh}</p>}
                  </div>
                )}
              </div>
            )}

            {/* ===============================================================
                MODE E: Ch.3 标题题段落结构分析 (read_paragraph_heading)
               =============================================================== */}
            {questionMode === 'read_paragraph_heading' && (
              <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink-500">
                    第 {currentIdx + 1} / {words.length} 段 · {extra.source}
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-ink-600">
                      <input
                        type="checkbox"
                        checked={showTranslation}
                        onChange={(e) => setShowTranslation(e.target.checked)}
                      />
                      中文释义
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-800"
                    >
                      {showHint ? '隐藏结构提示' : '💡 段落结构提示'}
                    </button>
                    <button
                      type="button"
                      onClick={() => resetParagraphQuestion(currentWord.id)}
                      className="font-semibold text-ink-500 hover:text-brand-600"
                    >
                      ↺ 重做本题
                    </button>
                  </div>
                </div>

                {showHint && extra.paragraph_hint && (
                  <div className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                    提示：{extra.paragraph_hint}
                  </div>
                )}

                {/* Step 1: Select Topic Sentence(s) */}
                <div className="mt-5">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                      1
                    </span>
                    <h2 className="text-sm font-extrabold text-ink-900">
                      选出本段落的中心句（可能有多个）
                    </h2>
                  </div>

                  <div className="space-y-2.5">
                    {(extra.sentences || []).map((s, sIdx) => {
                      const chosen = (topicSelections[currentWord.id] || []).includes(s.id)
                      const step1Checked = Boolean(step1CheckedMap[currentWord.id])
                      let badge: { label: string; cls: string } | null = null
                      let cardCls = chosen
                        ? 'border-brand-600 bg-brand-50'
                        : 'border-ink-400/20 bg-slate-50/50 hover:border-brand-600/40'

                      if (step1Checked) {
                        if (chosen && s.is_topic) {
                          cardCls = 'border-emerald-500 bg-emerald-50/70'
                          badge = { label: '选对了', cls: 'bg-emerald-600 text-white' }
                        } else if (chosen && !s.is_topic) {
                          cardCls = 'border-rose-500 bg-rose-50/70'
                          badge = { label: '选错了', cls: 'bg-rose-600 text-white' }
                        } else if (!chosen && s.is_topic) {
                          cardCls = 'border-amber-500 bg-amber-50/70'
                          badge = { label: '漏选了', cls: 'bg-amber-600 text-white' }
                        }
                      }

                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleTopicSentence(currentWord.id, s.id)}
                          className={`relative flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${cardCls}`}
                        >
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-ink-700 shadow-2xs">
                            {sIdx + 1}
                          </span>
                          <div className="flex-1">
                            <p className="text-sm leading-relaxed text-ink-900">{s.text_en}</p>
                            {(showTranslation || step1Checked) && (
                              <p className="mt-1.5 text-xs text-ink-500">{s.text_zh}</p>
                            )}
                          </div>
                          {badge && (
                            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>

                  {!step1CheckedMap[currentWord.id] && (
                    <div className="mt-4 flex justify-center">
                      <button
                        type="button"
                        disabled={(topicSelections[currentWord.id] || []).length === 0}
                        onClick={() => checkParagraphStep1(currentWord)}
                        className="rounded-full bg-brand-600 px-6 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-40"
                      >
                        核对中心句并进入第 2 关
                      </button>
                    </div>
                  )}
                </div>

                {/* Step 2: Match List of Headings */}
                {(step1CheckedMap[currentWord.id] || mode === 'test') && (
                  <div className="mt-6 border-t border-ink-400/15 pt-5">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                        2
                      </span>
                      <h3 className="text-sm font-extrabold text-ink-900">
                        为上述段落匹配最合适的标题（List of Headings）
                      </h3>
                    </div>

                    <div className="space-y-2.5">
                      {(extra.headings || []).map((h) => {
                        const selected = headingSelections[currentWord.id] === h.id
                        const checked = Boolean(currentDraft?.checked)
                        let cls = selected
                          ? 'border-brand-600 bg-brand-50 font-semibold'
                          : 'border-ink-400/20 bg-white hover:border-brand-600/50'
                        if (checked) {
                          if (h.is_correct) cls = 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900'
                          else if (selected && !h.is_correct) cls = 'border-rose-500 bg-rose-50 text-rose-700'
                        }
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => selectParagraphHeading(currentWord, h.id)}
                            className={`w-full rounded-2xl border-2 px-4 py-3 text-left text-sm transition ${cls}`}
                          >
                            <div>{h.text_en}</div>
                            {(showTranslation || checked) && (
                              <div className="mt-1 text-xs font-normal text-ink-500">{h.text_zh}</div>
                            )}
                          </button>
                        )
                      })}
                    </div>

                    {currentDraft?.checked && extra.explanation_zh && (
                      <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-ink-700">
                        <div
                          className={`mb-1 font-bold ${
                            currentDraft.is_correct ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {currentDraft.is_correct
                            ? '🎉 两步全部通关！段落主旨把握极准！'
                            : '💡 段落结构解析：'}
                        </div>
                        <p>{extra.explanation_zh}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Bottom Prev / Next Navigation */}
        <div className="mt-6 flex items-center justify-between border-t border-ink-400/15 pt-4">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="rounded-full border border-ink-400/25 bg-white px-5 py-2 text-xs font-semibold text-ink-700 hover:bg-slate-50 disabled:opacity-40"
          >
            ← 上一题
          </button>

          <span className="text-xs font-semibold text-ink-500">
            {currentIdx + 1} / {words.length}
          </span>

          {currentIdx < words.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(words.length - 1, i + 1))}
              className="rounded-full bg-brand-600 px-6 py-2 text-xs font-bold text-white hover:bg-brand-700"
            >
              下一题 →
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinishAndSubmit}
              className="rounded-full bg-brand-600 px-6 py-2 text-xs font-bold text-white hover:bg-brand-500"
            >
              {submitting ? '提交中…' : '完成并提交成绩'}
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
