import type { ExamSection, SubmitExamResponse } from '../../types'
import { countWords, getSectionSkillMeta, isSectionWritingTask, type FlatQuestionRef } from './examTypes'

const SKILL_BADGE_CLASSES: Record<string, string> = {
  listening: 'bg-[#0066ff] text-white',
  reading: 'bg-[#0891b2] text-white',
  writing: 'bg-[#4f46e5] text-white',
  speaking: 'bg-[#0284c7] text-white',
}

interface ExamBottomNavProps {
  sections: ExamSection[]
  flatQuestions: FlatQuestionRef[]
  activeSecIdx: number
  activeQuestionKey: string | null
  answers: Record<string, string>
  flaggedKeys: Set<string>
  resultByQuestionKey: Record<string, SubmitExamResponse['question_results'][number]>
  isWriting: boolean
  onSelectSection: (secIdx: number) => void
  onSelectQuestion: (ref: FlatQuestionRef) => void
  onPrevQuestion: () => void
  onNextQuestion: () => void
  onToggleFlagCurrent: () => void
  canGoPrev: boolean
  canGoNext: boolean
}

export function ExamBottomNav({
  sections,
  flatQuestions,
  activeSecIdx,
  activeQuestionKey,
  answers,
  flaggedKeys,
  resultByQuestionKey,
  isWriting,
  onSelectSection,
  onSelectQuestion,
  onPrevQuestion,
  onNextQuestion,
  onToggleFlagCurrent,
  canGoPrev,
  canGoNext,
}: ExamBottomNavProps) {
  const isCurrentFlagged = activeQuestionKey ? flaggedKeys.has(activeQuestionKey) : false
  const activeSection = sections[activeSecIdx]
  const activeSecIsWriting = activeSection ? isSectionWritingTask(activeSection, isWriting) : isWriting

  return (
    <footer
      className="relative flex h-[54px] shrink-0 items-center justify-between border-t px-2 sm:px-4 select-none"
      style={{
        backgroundColor: 'var(--exam-bar-bg)',
        borderColor: 'var(--exam-border)',
        color: 'var(--exam-text)',
      }}
    >
      {/* Official CD IELTS Floating Bottom-Right Prev / Next Navigation Arrows */}
      {flatQuestions.length > 1 && (
        <div className="pointer-events-none absolute -top-12 right-4 z-20 flex items-center gap-2">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={onPrevQuestion}
            aria-label="Previous question"
            title="上一题 (Alt + ←)"
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-md border border-[#bfdbfe] bg-white/95 text-[#0052cc] shadow-[0_6px_18px_rgba(0,102,255,0.14)] backdrop-blur-md transition hover:border-[#0066ff] hover:bg-[#0066ff] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M19 12H5" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
          </button>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={onNextQuestion}
            aria-label="Next question"
            title="下一题 (Alt + →)"
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-md border border-[#bfdbfe] bg-white/95 text-[#0052cc] shadow-[0_6px_18px_rgba(0,102,255,0.14)] backdrop-blur-md transition hover:border-[#0066ff] hover:bg-[#0066ff] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M5 12h14" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </div>
      )}

      {/* Parts & Expanded Active Part Question Palette */}
      <div className="exam-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1 pr-2">
        {sections.map((sec, idx) => {
          const secQuestions = flatQuestions.filter((q) => q.sectionIdx === idx)
          const secAnsweredCount = secQuestions.filter((q) => String(answers[q.answerKey] || '').trim().length > 0).length
          const isActive = idx === activeSecIdx
          const secIsWriting = isSectionWritingTask(sec, isWriting)
          const skillMeta = sec.section_subject ? getSectionSkillMeta(sec.section_subject) : null
          const skillBadgeClass = skillMeta ? SKILL_BADGE_CLASSES[skillMeta.subject] || 'bg-slate-700 text-white' : ''
          const tabHeading = skillMeta
            ? `${skillMeta.en}`
            : `Part ${sec.section_number}`

          if (!isActive) {
            // Official IELTS collapsed Part summary: "Part 2   0 of 10" or "[Reading] 0 of 13"
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSelectSection(idx)}
                className="flex shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition hover:opacity-90"
                style={{
                  borderColor: 'var(--exam-border)',
                  backgroundColor: 'var(--exam-subtle-bg)',
                  color: 'var(--exam-text)',
                }}
              >
                {skillMeta ? (
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${skillBadgeClass}`}>
                    {skillMeta.en}
                  </span>
                ) : (
                  <span className="font-bold">{tabHeading}</span>
                )}
                {skillMeta && <span className="font-semibold">{sec.section_subject_label || skillMeta.zh}</span>}
                <span className="text-[11px] opacity-75">
                  {secIsWriting && secQuestions.length === 1
                    ? `${countWords(answers[secQuestions[0].answerKey] || '')} words`
                    : `${secAnsweredCount} of ${secQuestions.length}`}
                </span>
              </button>
            )
          }

          // Active Part expands inline into numbered question squares
          return (
            <div
              key={sec.id}
              className="flex shrink-0 items-center gap-2 rounded-md border px-2.5 py-1"
              style={{
                borderColor: 'var(--exam-border-strong)',
                backgroundColor: 'var(--exam-pane-bg)',
              }}
            >
              {skillMeta ? (
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${skillBadgeClass}`}>
                    {skillMeta.en}
                  </span>
                  <span className="text-xs font-extrabold">{sec.section_subject_label || skillMeta.zh}</span>
                </span>
              ) : (
                <span className="shrink-0 text-xs font-extrabold">{tabHeading}</span>
              )}

              {secIsWriting && secQuestions.length === 1 ? (
                <button
                  type="button"
                  onClick={() => onSelectQuestion(secQuestions[0])}
                  className="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold"
                  style={{
                    borderColor: 'var(--exam-accent)',
                    backgroundColor: 'var(--exam-accent-soft)',
                  }}
                >
                  <span>{sec.jijing_part_label || `Task ${sec.section_number}`}</span>
                  <span className="text-[11px] opacity-80">
                    ({countWords(answers[secQuestions[0].answerKey] || '')} words)
                  </span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  {secQuestions.map((ref) => {
                    const isAnswered = String(answers[ref.answerKey] || '').trim().length > 0
                    const isFocused = activeQuestionKey === ref.answerKey
                    const isFlagged = flaggedKeys.has(ref.answerKey)
                    const qr =
                      resultByQuestionKey[`id_${ref.question.id}`] ??
                      resultByQuestionKey[`num_${ref.displayNumber}`]

                    let borderCol = 'var(--exam-border)'
                    let bgCol = 'var(--exam-pane-bg)'
                    let textCol = 'var(--exam-text)'

                    if (qr) {
                      borderCol = qr.is_correct ? '#16a34a' : '#dc2626'
                      bgCol = qr.is_correct ? 'rgba(22, 163, 74, 0.14)' : 'rgba(220, 38, 38, 0.14)'
                    } else if (isFocused) {
                      borderCol = 'var(--exam-accent)'
                      bgCol = 'var(--exam-accent-soft)'
                    }

                    return (
                      <button
                        key={ref.answerKey}
                        type="button"
                        onClick={() => onSelectQuestion(ref)}
                        aria-label={`Question ${ref.displayNumber}${isAnswered ? ', answered' : ''}${isFlagged ? ', flagged for review' : ''}`}
                        title={`第 ${ref.displayNumber} 题${isAnswered ? '（已答）' : '（未答）'}${isFlagged ? ' · 已标记检查' : ''}`}
                        className={`relative flex h-7 min-w-[28px] items-center justify-center rounded-[4px] border px-1 text-xs transition ${
                          isFocused ? 'font-extrabold ring-2 ring-[#0071e3]/35' : 'font-medium hover:opacity-85'
                        }`}
                        style={{
                          borderColor: borderCol,
                          backgroundColor: bgCol,
                          color: textCol,
                        }}
                      >
                        {/* Official CD IELTS solid top/bottom bar indicator for answered questions */}
                        {isAnswered && !qr && (
                          <span
                            className="absolute inset-x-0.5 top-0 h-[3px] rounded-t-[2px]"
                            style={{ backgroundColor: 'var(--exam-q-answered)' }}
                          />
                        )}
                        <span>{ref.displayNumber}</span>
                        {/* Bookmark / Review flag badge */}
                        {isFlagged && (
                          <span
                            aria-hidden="true"
                            className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500 ring-1 ring-white"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Right: Review Flag Toggle for Active Question */}
      <div className="flex shrink-0 items-center gap-2 pl-2">
        {activeQuestionKey && !activeSecIsWriting && (
          <button
            type="button"
            onClick={onToggleFlagCurrent}
            title="标记当前题以便交卷前复查"
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition ${
              isCurrentFlagged ? 'border-amber-500 bg-amber-50 text-amber-800' : 'hover:opacity-85'
            }`}
            style={
              isCurrentFlagged
                ? undefined
                : {
                    borderColor: 'var(--exam-border)',
                    backgroundColor: 'var(--exam-subtle-bg)',
                  }
            }
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill={isCurrentFlagged ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            <span className="hidden sm:inline">{isCurrentFlagged ? '已标记' : '标记'}</span>
          </button>
        )}
      </div>
    </footer>
  )
}
