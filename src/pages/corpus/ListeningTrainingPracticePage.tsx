import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { CircularAccuracyRing } from '../../components/corpus/CircularAccuracyRing'
import {
  formatDurationClock,
  gradeListeningTrainingLocal,
  playWordPronunciation,
  saveGuestTrainingRecord,
  stopWordPronunciation,
  type CorpusAccent,
} from '../../components/corpus/corpusUtils'
import { useAuth } from '../../context/AuthContext'
import type {
  ListeningTrainingGradedItem,
  ListeningTrainingQuestion,
  ListeningTrainingRecord,
} from '../../types'

export function ListeningTrainingPracticePage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const mode: 'learn' | 'exam' = searchParams.get('mode') === 'exam' ? 'exam' : 'learn'
  const scopeParam = (searchParams.get('scope') as 'resume' | 'all' | 'review' | 'completed') || 'resume'

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [moduleMeta, setModuleMeta] = useState<{
    id: string
    groupId: string
    groupTitle: string
    title: string
    bandTag: string
    priorityTag: string
    trainingType: string
    promptInstruction: string
    rationale: string
    targetAccuracy: number
    totalCount: number
  } | null>(null)
  const [questions, setQuestions] = useState<ListeningTrainingQuestion[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [accent, setAccent] = useState<CorpusAccent>('uk')
  const [showDefinition, setShowDefinition] = useState(false)
  const [showHint, setShowHint] = useState(false)

  // Selected option IDs per question_id
  const [selectedMap, setSelectedMap] = useState<Record<number, string[]>>({})
  // Per-question checked verdict in Learn mode
  const [checkedMap, setCheckedMap] = useState<Record<number, ListeningTrainingGradedItem>>({})
  // Per-question review flag
  const [reviewMap, setReviewMap] = useState<Record<number, boolean>>({})

  const [submitting, setSubmitting] = useState(false)
  const [finalReport, setFinalReport] = useState<{
    record: ListeningTrainingRecord
    persisted: boolean
  } | null>(null)
  const [onlyWrongReport, setOnlyWrongReport] = useState(false)

  const currentQuestion = questions[currentIdx] ?? null
  const currentSelected = currentQuestion ? selectedMap[currentQuestion.id] || [] : []
  const currentChecked = currentQuestion ? checkedMap[currentQuestion.id] : undefined

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    api
      .getListeningTrainingQuestions(moduleId, { scope: scopeParam, limit: 50 })
      .then((res) => {
        if (cancelled) return
        setModuleMeta(res.module)
        setQuestions(res.questions)
        setCurrentIdx(0)
        setSelectedMap({})
        setCheckedMap({})
        const initRev: Record<number, boolean> = {}
        res.questions.forEach((q) => {
          if (q.in_review) initRev[q.id] = true
        })
        setReviewMap(initRev)
        setFinalReport(null)
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : '加载审题训练失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      stopWordPronunciation()
    }
  }, [moduleId, scopeParam])

  useEffect(() => {
    if (loading || finalReport) return
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(timer)
  }, [loading, finalReport])

  useEffect(() => {
    setShowHint(false)
  }, [currentIdx])

  const handlePlayStemAudio = useCallback(
    (q: ListeningTrainingQuestion) => {
      const txt = (q.audio_text || q.stem_content || '').replace(/_{2,}/g, 'blank').slice(0, 155)
      if (!txt.trim()) return
      playWordPronunciation({
        text: txt,
        audioUrl: api.getCorpusAudioUrl(txt, accent),
        accent,
      })
    },
    [accent],
  )

  function toggleOption(questionId: number, optionId: string) {
    if (mode === 'learn' && checkedMap[questionId]) return
    setSelectedMap((prev) => {
      const cur = prev[questionId] || []
      const exists = cur.includes(optionId)
      return {
        ...prev,
        [questionId]: exists ? cur.filter((id) => id !== optionId) : [...cur, optionId],
      }
    })
  }

  function handleCheckCurrentInLearnMode() {
    if (!currentQuestion) return
    const sel = selectedMap[currentQuestion.id] || []
    const graded = gradeListeningTrainingLocal(currentQuestion, sel)
    setCheckedMap((prev) => ({ ...prev, [currentQuestion.id]: graded }))
    if (graded.result_status !== 1) {
      setReviewMap((prev) => ({ ...prev, [currentQuestion.id]: true }))
    }
    // Persist single-question progress in background for logged-in users
    if (user) {
      api
        .submitListeningTraining(moduleId, {
          mode: 'learn',
          duration_seconds: elapsedSeconds,
          save_record: false,
          items: [{ question_id: currentQuestion.id, selected_option_ids: sel }],
        })
        .catch(() => {})
    }
  }

  function handleRetryCurrent() {
    if (!currentQuestion) return
    setCheckedMap((prev) => {
      const next = { ...prev }
      delete next[currentQuestion.id]
      return next
    })
    setSelectedMap((prev) => ({ ...prev, [currentQuestion.id]: [] }))
  }

  async function handleToggleReview(q: ListeningTrainingQuestion) {
    const nextVal = !reviewMap[q.id]
    setReviewMap((prev) => ({ ...prev, [q.id]: nextVal }))
    if (user) {
      api.toggleListeningTrainingReview(moduleId, q.id, nextVal).catch(() => {})
    }
  }

  const answeredCount = useMemo(
    () => questions.filter((q) => (selectedMap[q.id] || []).length > 0).length,
    [questions, selectedMap],
  )

  async function handleFinishAndSubmit() {
    if (submitting || questions.length === 0) return
    setSubmitting(true)
    try {
      const items = questions.map((q) => ({
        question_id: q.id,
        selected_option_ids: selectedMap[q.id] || [],
        in_review: reviewMap[q.id],
      }))
      const res = await api.submitListeningTraining(moduleId, {
        mode,
        duration_seconds: elapsedSeconds,
        save_record: true,
        items,
      })

      const record: ListeningTrainingRecord = {
        id: res.record_id ?? `guest-lt-${Date.now()}`,
        module_id: moduleId,
        mode: res.mode,
        question_count: res.total,
        correct_count: res.correct,
        partial_count: res.partial,
        accuracy: res.accuracy,
        duration_seconds: res.duration_seconds,
        created_at: res.created_at || new Date().toISOString(),
        items: res.results,
      }
      if (!user) {
        saveGuestTrainingRecord(moduleId, record)
      }
      setFinalReport({ record, persisted: res.persisted })
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '提交审题答卷失败')
    } finally {
      setSubmitting(false)
    }
  }

  // Keyboard Enter shortcut for Learn mode (check -> next)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || finalReport || !currentQuestion) return
      if (mode === 'learn') {
        if (!currentChecked) {
          if (currentSelected.length > 0) handleCheckCurrentInLearnMode()
        } else if (currentIdx < questions.length - 1) {
          setCurrentIdx((i) => i + 1)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-alt text-sm text-ink-600">
        正在加载听力审题训练题组…
      </div>
    )
  }

  if (errorMsg || questions.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface-alt p-6 text-center">
        <div className="rounded-2xl border border-ink-400/15 bg-white p-8 shadow-sm">
          <h2 className="text-lg font-bold text-ink-900">
            {errorMsg || (scopeParam === 'review' ? '当前没有待复习的错题！' : '暂无可用审题训练题目')}
          </h2>
          <p className="mt-2 text-xs text-ink-500">可返回审题训练列表选择全部题目重新训练。</p>
          <button
            type="button"
            onClick={() => navigate('/corpus/listening-training')}
            className="mt-5 rounded-full bg-brand-600 px-6 py-2 text-xs font-bold text-white"
          >
            返回雅思语料库-审题训练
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
    const targetAcc = moduleMeta?.targetAccuracy ?? 85
    const passed = rec.accuracy >= targetAcc
    const displayed = onlyWrongReport ? rec.items.filter((it) => !it.is_correct) : rec.items

    return (
      <div className="min-h-screen bg-surface-alt px-4 py-8">
        <div className="mx-auto max-w-4xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-5">
              <CircularAccuracyRing accuracy={rec.accuracy} targetAccuracy={targetAcc} size={104} />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {passed ? '✨ 审题能力已达标！' : `距达标线 ${targetAcc}% 还差 ${targetAcc - rec.accuracy}%`}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-ink-600">
                    {moduleMeta?.groupTitle} · {rec.mode === 'exam' ? '计时测试' : '学习结算'}
                  </span>
                </div>
                <h1 className="mt-2 text-xl font-extrabold text-ink-900">{moduleMeta?.title}</h1>
                <p className="mt-1 text-xs text-ink-500">
                  全对 <strong className="text-emerald-700">{rec.correct_count}</strong> 题 · 部分答对{' '}
                  <strong className="text-amber-700">{rec.partial_count}</strong> 题 · 共 {rec.question_count} 题 ·
                  用时 {formatDurationClock(rec.duration_seconds)} ·{' '}
                  {finalReport.persisted ? '进度已同步云端' : '访客成绩已保存在本地记录'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setFinalReport(null)
                  setCurrentIdx(0)
                  setSelectedMap({})
                  setCheckedMap({})
                  setElapsedSeconds(0)
                }}
                className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-500"
              >
                再来一轮
              </button>
              <button
                type="button"
                onClick={() => navigate('/corpus/listening-training')}
                className="rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                返回审题训练列表
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink-900">逐题审题解析与干扰项排除复盘</h2>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-600">
                <input
                  type="checkbox"
                  checked={onlyWrongReport}
                  onChange={(e) => setOnlyWrongReport(e.target.checked)}
                />
                仅看未全对题目（{rec.items.filter((i) => !i.is_correct).length} 题）
              </label>
            </div>

            <div className="space-y-4">
              {displayed.map((it, idx) => (
                <div
                  key={`${it.question_id}-${idx}`}
                  className={`rounded-2xl border p-4 ${
                    it.result_status === 1
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : it.result_status === 3
                        ? 'border-amber-200 bg-amber-50/30'
                        : 'border-rose-200 bg-rose-50/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${
                          it.result_status === 1
                            ? 'bg-emerald-600'
                            : it.result_status === 3
                              ? 'bg-amber-500'
                              : 'bg-rose-600'
                        }`}
                      >
                        {it.result_status === 1 ? '全对' : it.result_status === 3 ? '部分答对' : '未命中'}
                      </span>
                      <span className="text-xs font-semibold text-ink-500">{it.stem_source}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-ink-900">{it.stem_content}</p>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {it.option_verdicts.map((v) => {
                      let badgeText = ''
                      let badgeCls = ''
                      let boxCls = 'border-slate-200 bg-white text-ink-600'
                      if (v.state === 'correct') {
                        badgeText = '选对了'
                        badgeCls = 'bg-emerald-600 text-white'
                        boxCls = 'border-emerald-400 bg-emerald-50/80 text-emerald-900'
                      } else if (v.state === 'wrong') {
                        badgeText = '选错了'
                        badgeCls = 'bg-rose-600 text-white'
                        boxCls = 'border-rose-400 bg-rose-50/80 text-rose-900'
                      } else if (v.state === 'missed') {
                        badgeText = '漏选了'
                        badgeCls = 'bg-amber-500 text-white'
                        boxCls = 'border-amber-400 bg-amber-50/80 text-amber-900'
                      }
                      return (
                        <div key={v.id} className={`rounded-xl border p-2.5 text-xs ${boxCls}`}>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold">
                              {v.text}
                              {v.pos ? `（${v.pos}）` : ''}
                            </span>
                            {badgeText && (
                              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                                {badgeText}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-[11px] opacity-80">{v.definition_zh}</div>
                          {!v.is_correct && v.error_reason && (
                            <div className="mt-1 inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              错因：{v.error_reason}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  <p className="mt-3 rounded-xl bg-white/90 p-3 text-xs leading-relaxed text-ink-700">
                    <strong>审题解析：</strong>
                    {it.explanation_zh}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const progressPct = Math.round(((currentIdx + 1) / Math.max(1, questions.length)) * 100)
  const promptHeader = currentQuestion?.prompt_question || moduleMeta?.promptInstruction || '以下哪个词适合做答案？（可能有多个哦）'

  return (
    <div className="flex min-h-screen flex-col bg-surface-alt">
      {/* Distraction-free 100vh Top Bar */}
      <header className="apple-glass-nav sticky top-0 z-30 border-b border-hairline/70">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/corpus/listening-training')}
              className="rounded-full border border-ink-400/20 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-slate-50"
            >
              ← 返回
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold text-ink-900 sm:text-base">{moduleMeta?.title}</h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    mode === 'exam' ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700'
                  }`}
                >
                  {mode === 'exam' ? '计时审题测试' : '审题精练模式'}
                </span>
              </div>
              <div className="text-[11px] text-ink-400">
                雅思语料库-审题训练 · {moduleMeta?.groupTitle} · 已作答 {answeredCount} / {questions.length} 题
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-ink-700">
              ⏱ {formatDurationClock(elapsedSeconds)}
            </span>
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
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinishAndSubmit}
              className="rounded-full bg-brand-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-brand-500 disabled:opacity-50"
            >
              {submitting ? '交卷中…' : mode === 'exam' ? '提交审题试卷' : '结束学习'}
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

      {/* Main Stem + Multi-Select Option Stage */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between px-4 py-6 sm:px-6">
        {currentQuestion && (
          <div className="space-y-5">
            {/* Question Progress Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {questions.map((q, idx) => {
                const chk = checkedMap[q.id]
                const hasSel = (selectedMap[q.id] || []).length > 0
                const isCur = idx === currentIdx
                let cls = 'bg-white text-ink-600 border-ink-400/20'
                if (isCur) cls = 'bg-brand-600 text-white border-brand-600'
                else if (chk?.result_status === 1) cls = 'bg-emerald-50 text-emerald-700 border-emerald-300'
                else if (chk?.result_status === 3) cls = 'bg-amber-50 text-amber-800 border-amber-300'
                else if (chk?.result_status === 2) cls = 'bg-rose-50 text-rose-600 border-rose-300'
                else if (hasSel) cls = 'bg-brand-50 text-brand-700 border-brand-300'
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-7 min-w-[28px] rounded-lg border px-2 text-xs font-semibold transition ${cls}`}
                  >
                    {idx + 1}
                  </button>
                )
              })}
            </div>

            {/* Stem Area Card (matches stem_area from jumpListeningTraining.do) */}
            <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-400/10 pb-3.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-bold text-brand-600">
                    题目来源：{currentQuestion.stem_source}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePlayStemAudio(currentQuestion)}
                    className="rounded-full border border-ink-400/20 bg-slate-50 px-2.5 py-0.5 font-semibold text-ink-700 hover:border-brand-600/40 hover:text-brand-600"
                    title="试听题干语境音频"
                  >
                    🔊 听语境
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 font-medium text-ink-600">
                    <input
                      type="checkbox"
                      checked={showDefinition}
                      onChange={(e) => setShowDefinition(e.target.checked)}
                    />
                    中文释义
                  </label>
                  {mode === 'learn' && (
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      {showHint ? '隐藏预判提示' : '💡 审题线索'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleReview(currentQuestion)}
                    className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                      reviewMap[currentQuestion.id]
                        ? 'bg-amber-500 text-white'
                        : 'border border-ink-400/20 text-ink-500 hover:text-brand-600'
                    }`}
                  >
                    {reviewMap[currentQuestion.id] ? '★ 已加入复习' : '☆ 加入复习'}
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {currentQuestion.word_limit && (
                  <div className="inline-block rounded-lg bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] px-3 py-1 font-mono text-xs font-extrabold tracking-wide text-white">
                    {currentQuestion.word_limit}
                  </div>
                )}

                <p className="text-base font-bold leading-relaxed text-ink-900 sm:text-lg">
                  {currentQuestion.stem_content.split('________').map((part, i, arr) => (
                    <span key={i}>
                      {part}
                      {i < arr.length - 1 && (
                        <span className="mx-1 inline-block min-w-[96px] border-b-2 border-brand-600 px-2 text-center font-mono text-brand-600">
                          ________
                        </span>
                      )}
                    </span>
                  ))}
                </p>

                {(showDefinition || Boolean(currentChecked)) && currentQuestion.stem_definition && (
                  <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-ink-600">
                    {currentQuestion.stem_definition}
                  </p>
                )}

                {(showHint || Boolean(currentChecked)) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold">关键定位/考点信号：</span>
                      {currentQuestion.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-amber-900 shadow-2xs"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                    <p className="mt-1.5 leading-relaxed">{currentQuestion.prediction_hint}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Option Selection Area (matches stem_option_area from jumpListeningTraining.do) */}
            <div className="rounded-3xl border border-ink-400/15 bg-white p-6 shadow-sm sm:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                {!currentChecked ? (
                  <p className="text-sm font-bold text-ink-900">{promptHeader}</p>
                ) : currentChecked.result_status === 1 ? (
                  <p className="text-sm font-extrabold text-emerald-700">
                    ✨ 完美通关！审题能力超在线！
                  </p>
                ) : currentChecked.result_status === 3 ? (
                  <p className="text-sm font-extrabold text-amber-700">
                    👍 已经抓住正确答案啦！再注意一下漏选/错误选项，下次就能稳稳全对！
                  </p>
                ) : (
                  <p className="text-sm font-extrabold text-rose-600">
                    💪 没关系！正是查漏补缺的好机会！一定要认真看错误原因，学会干扰项排除！
                  </p>
                )}

                <span className="text-xs text-ink-400">
                  已选 <strong className="text-ink-800">{currentSelected.length}</strong> 项（支持多选）
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {currentQuestion.options.map((opt) => {
                  const isSelected = currentSelected.includes(opt.id)
                  const verdict = currentChecked?.option_verdicts.find((v) => v.id === opt.id)

                  let cardCls =
                    'border-ink-400/20 bg-white text-ink-800 hover:border-brand-600/60 hover:bg-brand-50/70'
                  let cornerBadge: { text: string; cls: string } | null = null

                  if (verdict) {
                    if (verdict.state === 'correct') {
                      cardCls = 'border-emerald-500 bg-emerald-50/70 text-emerald-900'
                      cornerBadge = { text: '选对了', cls: 'bg-emerald-600 text-white' }
                    } else if (verdict.state === 'wrong') {
                      cardCls = 'border-rose-500 bg-rose-50/70 text-rose-900'
                      cornerBadge = { text: '选错了', cls: 'bg-rose-600 text-white' }
                    } else if (verdict.state === 'missed') {
                      cardCls = 'border-amber-500 bg-amber-50/70 text-amber-900'
                      cornerBadge = { text: '漏选了', cls: 'bg-amber-500 text-white' }
                    } else {
                      cardCls = 'border-slate-200 bg-slate-50/60 text-ink-500'
                    }
                  } else if (isSelected) {
                    cardCls = 'border-brand-600 bg-brand-50 text-brand-600 ring-1 ring-brand-600/30'
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(currentChecked)}
                      onClick={() => toggleOption(currentQuestion.id, opt.id)}
                      className={`relative flex flex-col items-start rounded-2xl border-2 p-4 text-left transition ${cardCls}`}
                    >
                      {cornerBadge && (
                        <span
                          className={`absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${cornerBadge.cls}`}
                        >
                          {cornerBadge.text}
                        </span>
                      )}

                      <div className="pr-14 text-sm font-bold leading-snug">
                        {opt.text}
                        {opt.pos && (
                          <span className="ml-1.5 text-xs font-medium opacity-75">（{opt.pos}）</span>
                        )}
                      </div>

                      {Boolean(currentChecked) && (
                        <div className="mt-2 space-y-1.5 text-xs">
                          <div className="opacity-85">{opt.definition_zh}</div>
                          {!opt.is_correct && opt.error_reason && (
                            <span className="inline-block rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                              干扰项原因：{opt.error_reason}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Action Buttons for Learn Mode */}
              {mode === 'learn' && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {!currentChecked ? (
                    <button
                      type="button"
                      disabled={currentSelected.length === 0}
                      onClick={handleCheckCurrentInLearnMode}
                      className="rounded-full bg-brand-600 px-8 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-500 disabled:opacity-40"
                    >
                      核对审题答案（Enter）
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleRetryCurrent}
                        className="rounded-full border border-ink-400/25 bg-white px-5 py-2 text-xs font-semibold text-ink-700 hover:bg-slate-50"
                      >
                        ↺ 重做本题
                      </button>
                      {currentIdx < questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setCurrentIdx((i) => i + 1)}
                          className="rounded-full bg-brand-600 px-7 py-2 text-xs font-bold text-white hover:bg-brand-700"
                        >
                          下一题（Enter）→
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleFinishAndSubmit}
                          className="rounded-full bg-brand-600 px-7 py-2 text-xs font-bold text-white hover:bg-brand-500"
                        >
                          {submitting ? '结算中…' : '完成本轮训练并查看报告'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Explanation Panel in Learn Mode */}
              {currentChecked && (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-ink-700">
                  <div className="font-bold text-ink-900">📖 审题与干扰项排除精解</div>
                  <p className="mt-1.5">{currentQuestion.explanation_zh}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bottom Navigation Bar */}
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
            第 {currentIdx + 1} / {questions.length} 题
          </span>

          {currentIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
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
              {submitting ? '交卷中…' : '提交审题成绩'}
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
