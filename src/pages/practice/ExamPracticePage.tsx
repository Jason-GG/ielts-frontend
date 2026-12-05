import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import { ExamBottomNav } from '../../components/exam/ExamBottomNav'
import {
  ExamNotesDrawer,
  ExamOptionsModal,
  ExamPauseOverlay,
  ExamScoreModal,
  ExamSubmitConfirmModal,
} from '../../components/exam/ExamOverlays'
import {
  ExamQuestionGroups,
  ReadingPassagePane,
  WritingEditorPane,
  WritingPromptPane,
} from '../../components/exam/ExamQuestionGroups'
import { ExamSplitPane } from '../../components/exam/ExamSplitPane'
import { ExamTopBar } from '../../components/exam/ExamTopBar'
import {
  extractSafeParagraphs,
  flattenExamQuestions,
  getExamDurationSeconds,
  getModuleLabelZh,
  resolveSectionSubject,
  type ExamContrast,
  type ExamNote,
  type ExamTextSize,
  type FlatQuestionRef,
  type TextHighlight,
} from '../../components/exam/examTypes'
import { LoginModal } from '../../components/membership/LoginModal'
import { useAuth } from '../../context/AuthContext'
import type { ExamTestDetail, SubmitExamResponse } from '../../types'

interface ExamPracticePageProps {
  isGeneratedSet?: boolean
  isJijingPart?: boolean
}

function readStoredContrast(): ExamContrast {
  try {
    const val = localStorage.getItem('ielts_exam_contrast')
    if (val === 'default' || val === 'high-contrast' || val === 'yellow-on-black') return val
  } catch {
    // ignore storage errors
  }
  return 'default'
}

function readStoredTextSize(): ExamTextSize {
  try {
    const val = localStorage.getItem('ielts_exam_text_size')
    if (val === 'standard' || val === 'large' || val === 'xlarge') return val
  } catch {
    // ignore storage errors
  }
  return 'standard'
}

export function ExamPracticePage({ isGeneratedSet = false, isJijingPart = false }: ExamPracticePageProps) {
  const { testId, setId, partNumber } = useParams<{ testId?: string; setId?: string; partNumber?: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, loginOpen, openLoginModal, closeLoginModal } = useAuth()

  const sectionIdParam = searchParams.get('sectionId')
  const numericSectionId = sectionIdParam ? Number(sectionIdParam) : null
  const usesQuestionIdKey = isGeneratedSet || isJijingPart

  const [exam, setExam] = useState<ExamTestDetail | null>(null)
  const [activeSecIdx, setActiveSecIdx] = useState(0)
  const [activeQuestionKey, setActiveQuestionKey] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [flaggedKeys, setFlaggedKeys] = useState<Set<string>>(() => new Set())
  const [elapsed, setElapsed] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [examRunId, setExamRunId] = useState(0)
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [toastNotice, setToastNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SubmitExamResponse | null>(null)

  // Official CD IELTS Display Options
  const [contrast, setContrast] = useState<ExamContrast>(readStoredContrast)
  const [textSize, setTextSize] = useState<ExamTextSize>(readStoredTextSize)

  // Modals & Drawers
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false)
  const [guestExitOpen, setGuestExitOpen] = useState(false)
  const [scoreModalOpen, setScoreModalOpen] = useState(false)
  const [scoreModalTab, setScoreModalTab] = useState<'score' | 'transcript'>('score')
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null)

  // Highlights & Notes
  const [highlights, setHighlights] = useState<TextHighlight[]>([])
  const [notes, setNotes] = useState<ExamNote[]>([])
  const [pendingQuote, setPendingQuote] = useState<{ text: string; highlightId?: string } | null>(null)

  // Pending scroll target when jumping to a question in another section
  const pendingScrollIdRef = useRef<number | null>(null)

  const storageKey = useMemo(
    () =>
      `ielts_exam_annotations_${
        isJijingPart
          ? `jijing_part_${partNumber}`
          : isGeneratedSet
            ? `gen_${setId}`
            : `test_${testId}_${numericSectionId ?? 'full'}`
      }`,
    [isJijingPart, partNumber, isGeneratedSet, setId, testId, numericSectionId],
  )

  function showToast(msg: string) {
    setToastNotice(msg)
    window.setTimeout(() => {
      setToastNotice((cur) => (cur === msg ? null : cur))
    }, 3200)
  }

  // Persist display preferences
  useEffect(() => {
    try {
      localStorage.setItem('ielts_exam_contrast', contrast)
    } catch {
      // ignore
    }
  }, [contrast])

  useEffect(() => {
    try {
      localStorage.setItem('ielts_exam_text_size', textSize)
    } catch {
      // ignore
    }
  }, [textSize])

  // Online / offline status listener for top-bar Wi-Fi indicator
  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  // Load exam detail
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setResult(null)
    setIsPaused(false)
    setScoreModalOpen(false)
    setSubmitConfirmOpen(false)
    setFlaggedKeys(new Set())

    // Restore session highlights & notes
    try {
      const raw = sessionStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as { highlights?: TextHighlight[]; notes?: ExamNote[] }
        setHighlights(Array.isArray(parsed.highlights) ? parsed.highlights : [])
        setNotes(Array.isArray(parsed.notes) ? parsed.notes : [])
      } else {
        setHighlights([])
        setNotes([])
      }
    } catch {
      setHighlights([])
      setNotes([])
    }

    const promise = isJijingPart
      ? api.getJijingPartExamDetail(Number(partNumber))
      : isGeneratedSet
        ? api.getGeneratedSetDetail(Number(setId))
        : api.getTestDetail(Number(testId), numericSectionId)

    promise
      .then((data) => {
        if (cancelled) return
        setExam(data)
        setActiveSecIdx(0)
        setExamRunId((n) => n + 1)
        const flat = flattenExamQuestions(data.sections, usesQuestionIdKey)
        setActiveQuestionKey(flat[0]?.answerKey ?? null)
        if (data.saved_draft?.answers_json) {
          setAnswers(data.saved_draft.answers_json)
          setElapsed(data.saved_draft.elapsed_seconds || 0)
        } else {
          setAnswers({})
          setElapsed(0)
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : '加载试卷失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [testId, setId, partNumber, numericSectionId, isGeneratedSet, isJijingPart, usesQuestionIdKey, storageKey])

  // Save highlights/notes to sessionStorage
  useEffect(() => {
    if (!exam) return
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ highlights, notes }))
    } catch {
      // ignore
    }
  }, [highlights, notes, storageKey, exam])

  // Active timer (pauses cleanly when paused or after submission)
  useEffect(() => {
    if (!exam || result || isPaused) return
    const timer = window.setInterval(() => setElapsed((prev) => prev + 1), 1000)
    return () => window.clearInterval(timer)
  }, [exam, result, isPaused])

  const flatQuestions = useMemo(
    () => (exam ? flattenExamQuestions(exam.sections, usesQuestionIdKey) : []),
    [exam, usesQuestionIdKey],
  )

  const activeSection = exam?.sections[activeSecIdx] ?? exam?.sections[0]

  const totalDurationSeconds = useMemo(
    () => (exam ? getExamDurationSeconds(exam, Boolean(numericSectionId) || exam.sections.length === 1) : 60 * 60),
    [exam, numericSectionId],
  )

  const remainingSeconds = Math.max(0, totalDurationSeconds - elapsed)

  const passageData = useMemo(() => {
    if (!activeSection) return null
    for (const g of activeSection.groups) {
      if (g.shared_content_json?.passage_paragraphs && g.shared_content_json.passage_paragraphs.length > 0) {
        return {
          title: g.shared_content_json.passage_title || activeSection.title || 'Reading Passage',
          subtitle: g.shared_content_json.passage_subtitle,
          paragraphs: g.shared_content_json.passage_paragraphs,
        }
      }
    }
    return null
  }, [activeSection])

  const activeTranscriptReview = useMemo(() => {
    if (!result?.sections_review || !activeSection) return null
    if (exam?.is_mixed_exam && activeSection.section_subject !== 'listening') {
      const listeningRev = result.sections_review.find(
        (s) => s.section_subject === 'listening' && Boolean(s.transcript_html),
      )
      if (listeningRev) return listeningRev
    }
    return (
      result.sections_review.find((s) => s.id === activeSection.id) ??
      result.sections_review[activeSecIdx] ??
      result.sections_review[0] ??
      null
    )
  }, [result, activeSection, activeSecIdx, exam?.is_mixed_exam])

  const activeTranscriptParagraphs = useMemo(
    () => (activeTranscriptReview?.transcript_html ? extractSafeParagraphs(activeTranscriptReview.transcript_html) : []),
    [activeTranscriptReview],
  )

  const resultByQuestionKey = useMemo(() => {
    const map: Record<string, SubmitExamResponse['question_results'][number]> = {}
    if (!result) return map
    for (const qr of result.question_results) {
      map[`id_${qr.question_id}`] = qr
      map[`num_${qr.question_number}`] = qr
    }
    return map
  }, [result])

  const scrollAndFocusQuestion = useCallback((questionId: number) => {
    const el = document.querySelector<HTMLElement>(`[data-question-anchor="q-${questionId}"]`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el.focus({ preventScroll: true })
    }
  }, [])

  // Complete deferred scroll after section switch renders
  useEffect(() => {
    if (pendingScrollIdRef.current !== null) {
      const targetId = pendingScrollIdRef.current
      pendingScrollIdRef.current = null
      window.requestAnimationFrame(() => scrollAndFocusQuestion(targetId))
    }
  }, [activeSecIdx, scrollAndFocusQuestion])

  const handleSelectQuestion = useCallback(
    (ref: FlatQuestionRef) => {
      setActiveQuestionKey(ref.answerKey)
      if (ref.sectionIdx !== activeSecIdx) {
        pendingScrollIdRef.current = ref.question.id
        setActiveSecIdx(ref.sectionIdx)
      } else {
        scrollAndFocusQuestion(ref.question.id)
      }
    },
    [activeSecIdx, scrollAndFocusQuestion],
  )

  const handleSelectSection = useCallback(
    (secIdx: number) => {
      setActiveSecIdx(secIdx)
      const firstInSec = flatQuestions.find((q) => q.sectionIdx === secIdx)
      if (firstInSec) {
        setActiveQuestionKey(firstInSec.answerKey)
      }
    },
    [flatQuestions],
  )

  const currentFlatIndex = useMemo(() => {
    if (!activeQuestionKey) return 0
    const idx = flatQuestions.findIndex((q) => q.answerKey === activeQuestionKey)
    return idx >= 0 ? idx : 0
  }, [flatQuestions, activeQuestionKey])

  const handlePrevQuestion = useCallback(() => {
    if (currentFlatIndex > 0) {
      handleSelectQuestion(flatQuestions[currentFlatIndex - 1])
    }
  }, [currentFlatIndex, flatQuestions, handleSelectQuestion])

  const handleNextQuestion = useCallback(() => {
    if (currentFlatIndex < flatQuestions.length - 1) {
      handleSelectQuestion(flatQuestions[currentFlatIndex + 1])
    }
  }, [currentFlatIndex, flatQuestions, handleSelectQuestion])

  // Keyboard shortcuts: Alt+Left / Alt+Right for prev/next question, Escape closes lightbox/modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomImageUrl) setZoomImageUrl(null)
        else if (optionsOpen) setOptionsOpen(false)
        else if (submitConfirmOpen) setSubmitConfirmOpen(false)
        else if (guestExitOpen) setGuestExitOpen(false)
        return
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        handlePrevQuestion()
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        handleNextQuestion()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoomImageUrl, optionsOpen, submitConfirmOpen, guestExitOpen, handlePrevQuestion, handleNextQuestion])

  function setAnswer(key: string, val: string) {
    setAnswers((prev) => ({ ...prev, [key]: val }))
  }

  function handleToggleFlagCurrent() {
    if (!activeQuestionKey) return
    setFlaggedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(activeQuestionKey)) next.delete(activeQuestionKey)
      else next.add(activeQuestionKey)
      return next
    })
  }

  function handleExitBack() {
    if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/')
    }
  }

  async function handleSaveAndExit() {
    if (!exam || usesQuestionIdKey) {
      handleExitBack()
      return
    }
    if (!user) {
      setGuestExitOpen(true)
      return
    }
    setSavingDraft(true)
    try {
      await api.saveTestDraft(exam.id, {
        section_id: numericSectionId,
        elapsed_seconds: elapsed,
        answers,
      })
      showToast('草稿已保存，正在返回题库...')
      window.setTimeout(() => handleExitBack(), 450)
    } catch (e) {
      showToast(e instanceof Error ? `暂存失败：${e.message}` : '暂存失败，请稍后重试')
    } finally {
      setSavingDraft(false)
    }
  }

  async function handleSubmitExam() {
    if (!exam) return
    setSubmitting(true)
    setError(null)
    try {
      const res = isJijingPart
        ? await api.submitJijingPartExam(Number(partNumber), {
            answers,
            duration_seconds: elapsed,
            student_name: user?.display_name || 'Student',
          })
        : isGeneratedSet
          ? await api.submitGeneratedSet(exam.id, answers)
          : await api.submitTestAttempt(exam.id, {
              student_name: user?.display_name || 'Student',
              mode: numericSectionId ? 'section_practice' : 'full_test',
              section_id: numericSectionId,
              duration_seconds: elapsed,
              answers,
            })
      setResult(res)
      setSubmitConfirmOpen(false)
      setIsPaused(false)
      setScoreModalTab('score')
      setScoreModalOpen(true)
    } catch (e) {
      showToast(e instanceof Error ? e.message : '交卷失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAutoAdvanceListeningSection = useCallback(
    (nextSecIdx: number) => {
      if (!exam) return
      const curSec = exam.sections[activeSecIdx]
      const nextSec = exam.sections[nextSecIdx]
      if (!nextSec) return
      handleSelectSection(nextSecIdx)
      const curLabel = curSec ? `Part ${curSec.section_number}` : '当前部分'
      const nextLabel = `Part ${nextSec.section_number}`
      setToastNotice(`${curLabel} 音频播放完毕，已自动切换至 ${nextLabel}`)
      window.setTimeout(() => {
        setToastNotice((cur) =>
          cur === `${curLabel} 音频播放完毕，已自动切换至 ${nextLabel}` ? null : cur,
        )
      }, 3200)
    },
    [exam, activeSecIdx, handleSelectSection],
  )

  function handleRestartExam() {
    setResult(null)
    setScoreModalOpen(false)
    setAnswers({})
    setFlaggedKeys(new Set())
    setElapsed(0)
    setIsPaused(false)
    setActiveSecIdx(0)
    setActiveQuestionKey(flatQuestions[0]?.answerKey ?? null)
    setExamRunId((n) => n + 1)
  }

  // Highlight & Note callbacks
  function handleAddHighlight(payload: {
    blockId: string
    sectionId: number
    start: number
    end: number
    text: string
    openNote?: boolean
  }) {
    const id = `hl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const nextHl: TextHighlight = {
      id,
      blockId: payload.blockId,
      sectionId: payload.sectionId,
      start: payload.start,
      end: payload.end,
      text: payload.text,
      color: 'yellow',
      createdAt: Date.now(),
    }
    setHighlights((prev) => [...prev, nextHl])
    if (payload.openNote) {
      setPendingQuote({ text: payload.text, highlightId: id })
      setNotesOpen(true)
    }
  }

  function handleRemoveHighlight(highlightId: string) {
    setHighlights((prev) => prev.filter((h) => h.id !== highlightId))
  }

  function handleInspectHighlightNote(hl: TextHighlight) {
    setPendingQuote({ text: hl.text, highlightId: hl.id })
    setNotesOpen(true)
  }

  function handleAddNote(content: string, quote?: string, highlightId?: string) {
    if (!activeSection) return
    const secLabel = activeSection.section_subject_label
      ? `${activeSection.section_subject_label} · ${activeSection.jijing_part_label || `Part ${activeSection.section_number}`}`
      : `Part ${activeSection.section_number}`
    const nextNote: ExamNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sectionId: activeSection.id,
      sectionLabel: secLabel,
      quote,
      content,
      highlightId,
      createdAt: Date.now(),
    }
    setNotes((prev) => [nextNote, ...prev])
  }

  function handleDeleteNote(noteId: string) {
    setNotes((prev) => prev.filter((n) => n.id !== noteId))
  }

  const themeClass =
    contrast === 'high-contrast'
      ? 'exam-theme-high-contrast'
      : contrast === 'yellow-on-black'
        ? 'exam-theme-yellow-on-black'
        : ''

  const textSizeClass =
    textSize === 'large'
      ? 'exam-text-large'
      : textSize === 'xlarge'
        ? 'exam-text-xlarge'
        : 'exam-text-standard'

  if (loading) {
    return (
      <div className="exam-shell flex h-screen w-screen flex-col items-center justify-center gap-3">
        <div className="inline-flex items-center gap-2">
          <span className="rounded-full bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] px-3 py-1 font-mono text-sm font-bold tracking-wider text-white">IELTS</span>
          <span className="text-sm font-semibold">Computer-Delivered Exam</span>
        </div>
        <p className="text-xs text-slate-500">正在加载真题试卷与多媒体资源...</p>
      </div>
    )
  }

  if (error || !exam || !activeSection) {
    return (
      <div className="exam-shell flex h-screen w-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-7 text-center shadow-lg">
          <p className="text-sm font-medium text-rose-600">{error || '未找到对应试卷'}</p>
          <button
            type="button"
            onClick={handleExitBack}
            className="mt-4 rounded-full bg-[#0066ff] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#0052cc]"
          >
            返回题库列表
          </button>
        </div>
      </div>
    )
  }

  const activeSubject = resolveSectionSubject(activeSection, exam)
  const isListening = activeSubject === 'listening'
  const isWriting = activeSubject === 'writing'
  const isSpeaking = activeSubject === 'speaking'

  const singleEssayQuestion =
    (isWriting || isSpeaking) && activeSection.groups.length === 1 && activeSection.groups[0].questions.length === 1
      ? activeSection.groups[0].questions[0]
      : activeSection.groups.length === 1 &&
          activeSection.groups[0].questions.length === 1 &&
          (activeSection.groups[0].questions[0].question_type === 'essay' ||
            activeSection.groups[0].questions[0].question_type === 'speaking_prompt' ||
            (activeSection.groups[0].questions[0].prompt_text || '').toUpperCase().includes('WRITING TASK'))
        ? activeSection.groups[0].questions[0]
        : null

  const essayAnswerKey = singleEssayQuestion
    ? usesQuestionIdKey
      ? `qid_${singleEssayQuestion.id}`
      : String(singleEssayQuestion.question_number)
    : null

  const activeSectionLabel = activeSection.section_subject_label
    ? `${activeSection.section_subject_label} · ${activeSection.jijing_part_label || `Part ${activeSection.section_number}`}`
    : `Part ${activeSection.section_number}`

  const highlightCallbacks = {
    highlights,
    onAddHighlight: handleAddHighlight,
    onRemoveHighlight: handleRemoveHighlight,
    onInspectHighlightNote: handleInspectHighlightNote,
  }

  return (
    <div className={`exam-shell ${themeClass} ${textSizeClass} flex h-screen w-screen flex-col overflow-hidden`}>
      {/* Fixed ~56px Official CD IELTS Top Bar */}
      <ExamTopBar
        exam={exam}
        activeSection={activeSection}
        activeSecIdx={activeSecIdx}
        audioRestartNonce={examRunId}
        user={user}
        isListening={isListening}
        isGeneratedSet={usesQuestionIdKey}
        remainingSeconds={remainingSeconds}
        isPaused={isPaused}
        isOnline={isOnline}
        submitting={submitting}
        savingDraft={savingDraft}
        result={result}
        notesBadgeCount={notes.length + highlights.length}
        hasTranscript={activeTranscriptParagraphs.length > 0}
        onTogglePause={() => setIsPaused((p) => !p)}
        onRequestSubmit={() => setSubmitConfirmOpen(true)}
        onSaveAndExit={handleSaveAndExit}
        onExitDirectly={handleExitBack}
        onRestartExam={handleRestartExam}
        onAutoAdvanceListeningSection={handleAutoAdvanceListeningSection}
        onOpenOptions={() => setOptionsOpen(true)}
        onToggleNotes={() => setNotesOpen((v) => !v)}
        onOpenScoreModal={() => {
          setScoreModalTab('score')
          setScoreModalOpen(true)
        }}
        onOpenTranscriptModal={() => {
          setScoreModalTab('transcript')
          setScoreModalOpen(true)
        }}
      />

      {/* Ephemeral Toast Notification */}
      {toastNotice && (
        <div className="fixed left-1/2 top-[64px] z-50 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] px-4 py-2 text-xs font-medium text-white shadow-[0_10px_28px_rgba(0,102,255,0.28)]">
          {toastNotice}
        </div>
      )}

      {/* Full-Height Main Exam Workspace */}
      <main className="flex min-h-0 flex-1 overflow-hidden">
        {singleEssayQuestion && essayAnswerKey ? (
          /* Writing / Speaking: Resizable Split Pane (Prompt + Chart Left | Full-Height Editor Right) */
          <ExamSplitPane
            initialLeftPercent={46}
            left={
              <WritingPromptPane
                section={activeSection}
                question={singleEssayQuestion}
                onZoomImage={(url) => setZoomImageUrl(url)}
                {...highlightCallbacks}
              />
            }
            right={
              <WritingEditorPane
                section={activeSection}
                question={singleEssayQuestion}
                value={answers[essayAnswerKey] || ''}
                disabled={Boolean(result)}
                resultItem={
                  resultByQuestionKey[`id_${singleEssayQuestion.id}`] ??
                  resultByQuestionKey[`num_${singleEssayQuestion.display_number ?? singleEssayQuestion.question_number}`]
                }
                onChange={(val) => setAnswer(essayAnswerKey, val)}
                onFocusQuestion={() => setActiveQuestionKey(essayAnswerKey)}
              />
            }
          />
        ) : passageData ? (
          /* Reading: Resizable Split Pane (Passage Left | Question Groups Right) */
          <ExamSplitPane
            initialLeftPercent={50}
            left={
              <ReadingPassagePane
                sectionId={activeSection.id}
                partNumber={activeSection.section_number}
                skillBadge={activeSection.section_subject === 'reading' ? 'Reading · 阅读' : null}
                title={passageData.title}
                subtitle={passageData.subtitle}
                paragraphs={passageData.paragraphs}
                {...highlightCallbacks}
              />
            }
            right={
              <ExamQuestionGroups
                section={activeSection}
                isGeneratedSet={usesQuestionIdKey}
                answers={answers}
                activeQuestionKey={activeQuestionKey}
                result={result}
                resultByQuestionKey={resultByQuestionKey}
                onAnswerChange={setAnswer}
                onFocusQuestion={setActiveQuestionKey}
                onZoomImage={(url) => setZoomImageUrl(url)}
                {...highlightCallbacks}
              />
            }
          />
        ) : (
          /* Listening / Standalone Questions: Clean Full-Height Scrollable Sheet */
          <div
            className="exam-scroll h-full w-full overflow-y-auto"
            style={{ backgroundColor: 'var(--exam-pane-bg)' }}
          >
            <div className="mx-auto max-w-4xl">
              <ExamQuestionGroups
                section={activeSection}
                isGeneratedSet={usesQuestionIdKey}
                answers={answers}
                activeQuestionKey={activeQuestionKey}
                result={result}
                resultByQuestionKey={resultByQuestionKey}
                onAnswerChange={setAnswer}
                onFocusQuestion={setActiveQuestionKey}
                onZoomImage={(url) => setZoomImageUrl(url)}
                {...highlightCallbacks}
              />
            </div>
          </div>
        )}
      </main>

      {/* Fixed ~54px Official CD IELTS Bottom Navigation Bar + Floating ← / → Arrows */}
      <ExamBottomNav
        sections={exam.sections}
        flatQuestions={flatQuestions}
        activeSecIdx={activeSecIdx}
        activeQuestionKey={activeQuestionKey}
        answers={answers}
        flaggedKeys={flaggedKeys}
        resultByQuestionKey={resultByQuestionKey}
        isWriting={Boolean(singleEssayQuestion)}
        onSelectSection={handleSelectSection}
        onSelectQuestion={handleSelectQuestion}
        onPrevQuestion={handlePrevQuestion}
        onNextQuestion={handleNextQuestion}
        onToggleFlagCurrent={handleToggleFlagCurrent}
        canGoPrev={currentFlatIndex > 0}
        canGoNext={currentFlatIndex < flatQuestions.length - 1}
      />

      {/* Pause Overlay */}
      <ExamPauseOverlay
        open={isPaused}
        remainingSeconds={remainingSeconds}
        elapsedSeconds={elapsed}
        onResume={() => setIsPaused(false)}
      />

      {/* Options Modal (Contrast / Text Size / Instructions) */}
      <ExamOptionsModal
        open={optionsOpen}
        contrast={contrast}
        textSize={textSize}
        moduleLabel={getModuleLabelZh(exam, activeSection)}
        onChangeContrast={setContrast}
        onChangeTextSize={setTextSize}
        onClose={() => setOptionsOpen(false)}
      />

      {/* Pre-Submit Confirmation Modal */}
      <ExamSubmitConfirmModal
        open={submitConfirmOpen}
        flatQuestions={flatQuestions}
        answers={answers}
        flaggedKeys={flaggedKeys}
        submitting={submitting}
        onJumpToQuestion={handleSelectQuestion}
        onConfirmSubmit={handleSubmitExam}
        onClose={() => setSubmitConfirmOpen(false)}
      />

      {/* Notes & Highlights Slide-over Drawer */}
      <ExamNotesDrawer
        open={notesOpen}
        notes={notes}
        highlights={highlights}
        pendingQuote={pendingQuote}
        activeSectionLabel={activeSectionLabel}
        onClearPendingQuote={() => setPendingQuote(null)}
        onAddNote={handleAddNote}
        onDeleteNote={handleDeleteNote}
        onRemoveHighlight={handleRemoveHighlight}
        onClose={() => setNotesOpen(false)}
      />

      {/* Post-Submit Score Report & Transcript Modal */}
      <ExamScoreModal
        open={scoreModalOpen}
        activeTab={scoreModalTab}
        onChangeTab={setScoreModalTab}
        result={result}
        activeSectionTitle={
          activeTranscriptReview?.title || activeSection.title || activeSectionLabel
        }
        transcriptParagraphs={activeTranscriptParagraphs}
        onRestart={handleRestartExam}
        onClose={() => setScoreModalOpen(false)}
      />

      {/* Guest Save-and-Exit Prompt (ensures guests can either sign in to save draft OR exit directly) */}
      {guestExitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setGuestExitOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border bg-white p-5 text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold">退出考试 · Save &amp; Exit</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              登录后可将当前做题进度保存为云端草稿（题库列表自动标记为「练习中」）。您也可以直接返回题库列表。
            </p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setGuestExitOpen(false)}
                className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
              >
                继续答题
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuestExitOpen(false)
                  handleExitBack()
                }}
                className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
              >
                直接退出
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuestExitOpen(false)
                  openLoginModal()
                }}
                className="rounded-full bg-[#0071e3] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#0077ed]"
              >
                登录并保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zoomable Image Lightbox (Writing charts & Listening maps) */}
      {zoomImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomImageUrl(null)}
        >
          <div className="relative max-h-[92vh] max-w-[92vw]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomImageUrl(null)}
              aria-label="Close zoomed image"
              className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-900 shadow-lg hover:bg-slate-100"
            >
              ✕
            </button>
            <img
              src={zoomImageUrl}
              alt="Enlarged Exam Visual"
              className="max-h-[90vh] max-w-[90vw] rounded-lg bg-white object-contain p-2 shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Login Modal mounted inside Exam Shell since ExamPracticePage renders outside <Layout> */}
      <LoginModal open={loginOpen} onClose={closeLoginModal} />
    </div>
  )
}
