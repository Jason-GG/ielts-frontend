import { useState, type DragEvent } from 'react'
import type { ExamQuestion, ExamQuestionGroup, ExamSection, SubmitExamResponse } from '../../types'
import { HighlightableText } from './HighlightableText'
import {
  cleanGroupTitle,
  collectEmbeddedBlankNumbers,
  countWords,
  getMultiSelectConfig,
  getRadioMatrixConfig,
  getWordBankConfig,
  groupNotesBySubheading,
  hasInlineBlankToken,
  isDisplayableParagraphLabel,
  normalizeTfngOptionLabel,
  parseInlineBlanks,
  stripLeadingQuestionNumber,
  type TextHighlight,
} from './examTypes'

const TFNG_FALLBACK = [
  { key: 'TRUE', text: 'TRUE' },
  { key: 'FALSE', text: 'FALSE' },
  { key: 'NOT GIVEN', text: 'NOT GIVEN' },
]

const YNNG_FALLBACK = [
  { key: 'YES', text: 'YES' },
  { key: 'NO', text: 'NO' },
  { key: 'NOT GIVEN', text: 'NOT GIVEN' },
]

export interface HighlightCallbacks {
  highlights: TextHighlight[]
  onAddHighlight: (payload: {
    blockId: string
    sectionId: number
    start: number
    end: number
    text: string
    openNote?: boolean
  }) => void
  onRemoveHighlight: (highlightId: string) => void
  onInspectHighlightNote: (hl: TextHighlight) => void
}

/* ============================================================================
   Reading Passage Pane (Left side of Reading Split Pane)
   ============================================================================ */
interface ReadingPassagePaneProps extends HighlightCallbacks {
  sectionId: number
  partNumber: number
  skillBadge?: string | null
  title: string
  subtitle?: string | null
  paragraphs: Array<{ label?: string | null; text: string }>
}

export function ReadingPassagePane({
  sectionId,
  partNumber,
  skillBadge,
  title,
  subtitle,
  paragraphs,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
  onInspectHighlightNote,
}: ReadingPassagePaneProps) {
  return (
    <article
      className="px-6 py-5 sm:px-8 sm:py-6"
      style={{
        fontSize: 'var(--exam-passage-size)',
        lineHeight: 'var(--exam-line-height)',
        color: 'var(--exam-text)',
      }}
    >
      <div
        className="mb-4 flex flex-wrap items-center gap-2 rounded border px-4 py-2.5 text-xs"
        style={{
          backgroundColor: 'var(--exam-header-band)',
          borderColor: 'var(--exam-border)',
          color: 'var(--exam-text-muted)',
        }}
      >
        {skillBadge && (
          <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {skillBadge}
          </span>
        )}
        <span className="font-bold" style={{ color: 'var(--exam-text)' }}>
          Passage {partNumber}
        </span>
        {subtitle ? <span>{subtitle}</span> : <span>Read the text and answer the questions on the right.</span>}
      </div>

      <h2 className="mb-4 text-xl font-bold tracking-tight" style={{ color: 'var(--exam-text)' }}>
        <HighlightableText
          blockId={`sec-${sectionId}-title`}
          sectionId={sectionId}
          text={title}
          highlights={highlights}
          onAddHighlight={onAddHighlight}
          onRemoveHighlight={onRemoveHighlight}
          onInspectHighlightNote={onInspectHighlightNote}
        />
      </h2>

      <div className="space-y-4">
        {paragraphs.map((p, idx) => {
          const showLabel = isDisplayableParagraphLabel(p.label)
          const cleanLabel = (p.label || '').trim()
          return (
            <div key={idx} className={showLabel ? 'flex items-start gap-3' : ''}>
              {showLabel && (
                <span className="mt-0.5 shrink-0 font-bold select-none" style={{ color: 'var(--exam-text)' }}>
                  {cleanLabel.endsWith('.') ? cleanLabel : `${cleanLabel}.`}
                </span>
              )}
              <HighlightableText
                as="p"
                blockId={`sec-${sectionId}-p-${idx}`}
                sectionId={sectionId}
                text={p.text}
                highlights={highlights}
                onAddHighlight={onAddHighlight}
                onRemoveHighlight={onRemoveHighlight}
                onInspectHighlightNote={onInspectHighlightNote}
                className="min-w-0 flex-1"
              />
            </div>
          )
        })}
      </div>
    </article>
  )
}

/* ============================================================================
   Writing / Speaking Split Workspace (Left: Task Prompt & Chart, Right: Full-height Editor)
   ============================================================================ */
interface WritingPaneProps extends HighlightCallbacks {
  section: ExamSection
  question: ExamQuestion
  answerKey: string
  value: string
  disabled: boolean
  resultItem?: SubmitExamResponse['question_results'][number]
  onChange: (val: string) => void
  onFocusQuestion: () => void
  onZoomImage: (url: string) => void
}

export function WritingPromptPane({
  section,
  question,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
  onInspectHighlightNote,
  onZoomImage,
}: Omit<WritingPaneProps, 'answerKey' | 'value' | 'disabled' | 'resultItem' | 'onChange' | 'onFocusQuestion'>) {
  const firstGroup = section.groups[0]
  const taskHeading =
    section.title ||
    (question.prompt_text.toUpperCase().includes('TASK 2') ? 'WRITING TASK 2' : `WRITING TASK ${section.section_number}`)
  const images = [
    ...(firstGroup?.diagram_url ? [firstGroup.diagram_url] : []),
    ...(section.page_image_urls || []).filter((u) => u !== firstGroup?.diagram_url),
  ]

  return (
    <div
      className="px-6 py-5 sm:px-7 sm:py-6"
      style={{
        fontSize: 'var(--exam-passage-size)',
        lineHeight: 'var(--exam-line-height)',
        color: 'var(--exam-text)',
      }}
    >
      <div
        className="mb-4 rounded border px-4 py-3"
        style={{
          backgroundColor: 'var(--exam-header-band)',
          borderColor: 'var(--exam-border)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {section.section_subject === 'writing' && (
            <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              Writing · 写作
            </span>
          )}
          <div className="text-sm font-extrabold tracking-wide">{taskHeading}</div>
        </div>
        {firstGroup?.instructions && (
          <p className="mt-1 text-xs" style={{ color: 'var(--exam-text-muted)' }}>
            {firstGroup.instructions}
          </p>
        )}
      </div>

      <div
        className="rounded border p-4 whitespace-pre-line"
        style={{
          borderColor: 'var(--exam-border)',
          backgroundColor: 'var(--exam-pane-bg)',
        }}
      >
        <HighlightableText
          as="div"
          blockId={`writing-q-${question.id}`}
          sectionId={section.id}
          text={question.prompt_text}
          highlights={highlights}
          onAddHighlight={onAddHighlight}
          onRemoveHighlight={onRemoveHighlight}
          onInspectHighlightNote={onInspectHighlightNote}
        />
      </div>

      {images.length > 0 && (
        <div className="mt-4 space-y-3">
          {images.slice(0, 2).map((imgUrl) => (
            <div
              key={imgUrl}
              className="rounded border p-2.5"
              style={{
                borderColor: 'var(--exam-border)',
                backgroundColor: 'var(--exam-subtle-bg)',
              }}
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px]" style={{ color: 'var(--exam-text-muted)' }}>
                <span>题目图表参考（点击图片可放大）</span>
              </div>
              <button
                type="button"
                onClick={() => onZoomImage(imgUrl)}
                className="block w-full cursor-zoom-in overflow-hidden rounded bg-white"
              >
                <img
                  src={imgUrl}
                  alt={taskHeading}
                  className="mx-auto max-h-[420px] w-auto object-contain"
                  onError={(e) => {
                    const parent = e.currentTarget.closest('div')
                    if (parent) parent.style.display = 'none'
                  }}
                />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function WritingEditorPane({
  section,
  question,
  value,
  disabled,
  resultItem,
  onChange,
  onFocusQuestion,
}: Pick<WritingPaneProps, 'section' | 'question' | 'value' | 'disabled' | 'resultItem' | 'onChange' | 'onFocusQuestion'>) {
  const wc = countWords(value)
  const promptUpper = (question.prompt_text || '').toUpperCase()
  const isSpeaking = question.question_type === 'speaking_prompt' || promptUpper.startsWith('PART ')
  const minWords = isSpeaking ? 30 : section.section_number === 2 || promptUpper.includes('TASK 2') ? 250 : 150

  return (
    <div className="flex h-full min-h-[380px] flex-col p-5 sm:p-6">
      <div className="mb-2 flex items-center justify-between text-xs" style={{ color: 'var(--exam-text-muted)' }}>
        <span className="font-semibold" style={{ color: 'var(--exam-text)' }}>
          {isSpeaking ? 'Speaking Outline / Notes' : `Part ${section.section_number} Essay Response`}
        </span>
        <span>Target: ≥ {minWords} words</span>
      </div>

      <textarea
        data-question-anchor={`q-${question.id}`}
        disabled={disabled}
        value={value}
        onFocus={onFocusQuestion}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        placeholder={isSpeaking ? 'Type your speaking notes and key expressions here...' : 'Type your essay here...'}
        className="exam-scroll min-h-[260px] flex-1 resize-none rounded border p-4 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
        style={{
          fontSize: 'var(--exam-font-size)',
          backgroundColor: 'var(--exam-input-bg)',
          borderColor: 'var(--exam-input-border)',
          color: 'var(--exam-text)',
        }}
      />

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pr-24 text-xs">
        <span className="font-semibold" style={{ color: 'var(--exam-text)' }}>
          Word count: <span className={wc >= minWords ? 'text-emerald-600' : ''}>{wc}</span>
        </span>
        <span style={{ color: 'var(--exam-text-muted)' }}>
          {wc >= minWords ? `✓ 已达到 ${minWords} 词建议要求` : `还差 ${Math.max(0, minWords - wc)} 词达到建议下限`}
        </span>
      </div>

      {resultItem && (
        <div className="mt-4 rounded border border-blue-300 bg-blue-50/80 p-3.5 text-xs text-slate-800">
          <div className="font-bold text-blue-900">批改反馈与参考解析：</div>
          <p className="mt-1 whitespace-pre-line leading-relaxed">{resultItem.explanation_zh}</p>
        </div>
      )}
    </div>
  )
}

/* ============================================================================
   Main Question Groups Renderer (Listening & Reading)
   ============================================================================ */
interface ExamQuestionGroupsProps extends HighlightCallbacks {
  section: ExamSection
  isGeneratedSet: boolean
  answers: Record<string, string>
  activeQuestionKey: string | null
  result: SubmitExamResponse | null
  resultByQuestionKey: Record<string, SubmitExamResponse['question_results'][number]>
  onAnswerChange: (answerKey: string, value: string) => void
  onFocusQuestion: (answerKey: string) => void
  onZoomImage: (url: string) => void
}

export function ExamQuestionGroups({
  section,
  isGeneratedSet,
  answers,
  activeQuestionKey,
  result,
  resultByQuestionKey,
  highlights,
  onAddHighlight,
  onRemoveHighlight,
  onInspectHighlightNote,
  onAnswerChange,
  onFocusQuestion,
  onZoomImage,
}: ExamQuestionGroupsProps) {
  // For drag-and-drop visual highlight on drop zones
  const [dragOverKey, setDragOverKey] = useState<string | null>(null)
  // Selected drop zone for click-to-assign accessibility
  const [selectedDropKey, setSelectedDropKey] = useState<string | null>(null)

  function getAnswerKey(q: ExamQuestion): string {
    return isGeneratedSet ? `qid_${q.id}` : String(q.question_number)
  }

  function getQuestionResult(q: ExamQuestion) {
    const qLabel = q.display_number ?? q.question_number
    return resultByQuestionKey[`id_${q.id}`] ?? resultByQuestionKey[`num_${qLabel}`]
  }

  function renderGradedFeedback(q: ExamQuestion, compact = false) {
    const qr = getQuestionResult(q)
    if (!qr) return null
    return (
      <div
        className={`mt-2 rounded border px-3 py-1.5 text-xs ${
          qr.is_correct ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900' : 'border-rose-300 bg-rose-50/70 text-rose-900'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold">
            {compact ? `Q${q.display_number ?? q.question_number} ` : ''}
            {qr.is_correct ? '✓ 正确' : `✗ 你的答案：${qr.user_answer || '（未作答）'}`}
          </span>
          <span className="font-semibold text-blue-800">标准答案：{qr.correct_answer}</span>
        </div>
        {qr.explanation_zh && <p className="mt-1 text-[11px] text-slate-700">解析：{qr.explanation_zh}</p>}
      </div>
    )
  }

  /**
   * Official CD IELTS inline rectangular input with centered bold question number placeholder.
   */
  function renderInlineInput(q: ExamQuestion | undefined, fallbackNum: number) {
    const aKey = q ? getAnswerKey(q) : String(fallbackNum)
    const qLabel = q ? (q.display_number ?? q.question_number) : fallbackNum
    const qr = q ? getQuestionResult(q) : resultByQuestionKey[`num_${fallbackNum}`]
    const isFocused = activeQuestionKey === aKey
    const val = answers[aKey] || ''

    let borderColor = 'var(--exam-input-border)'
    let bgColor = 'var(--exam-input-bg)'
    if (qr) {
      borderColor = qr.is_correct ? '#16a34a' : '#dc2626'
      bgColor = qr.is_correct ? 'rgba(22,163,74,0.10)' : 'rgba(220,38,38,0.10)'
    } else if (isFocused) {
      borderColor = 'var(--exam-accent)'
    }

    return (
      <span className="mx-1 inline-flex items-center align-baseline">
        <input
          type="text"
          data-question-anchor={q ? `q-${q.id}` : `qnum-${fallbackNum}`}
          data-answer-key={aKey}
          aria-label={`Question ${qLabel}`}
          disabled={Boolean(result)}
          value={val}
          onFocus={() => onFocusQuestion(aKey)}
          onChange={(e) => onAnswerChange(aKey, e.target.value)}
          placeholder={String(qLabel)}
          autoComplete="off"
          spellCheck={false}
          className={`inline-block h-[27px] w-32 rounded-[3px] border px-2 text-center font-medium transition placeholder:font-bold placeholder:opacity-75 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30 sm:w-36 ${
            val ? 'text-left' : 'text-center'
          }`}
          style={{
            fontSize: '0.94em',
            borderColor,
            backgroundColor: bgColor,
            color: 'var(--exam-text)',
          }}
        />
        {qr && !qr.is_correct && (
          <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
            {qr.correct_answer}
          </span>
        )}
      </span>
    )
  }

  /**
   * Render prose / cell text with inline rectangular blanks OR inline dashed word-bank drop zones.
   */
  function renderTextWithBlanks(
    blockId: string,
    text: string,
    groupQuestions: ExamQuestion[],
    fallbackQuestion?: ExamQuestion,
    wordBankOptions?: Array<{ key: string; text: string }>,
  ) {
    const byNum: Record<number, ExamQuestion> = {}
    for (const q of groupQuestions) {
      byNum[q.question_number] = q
    }
    const segments = parseInlineBlanks(text, fallbackQuestion?.question_number)

    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return (
          <HighlightableText
            key={idx}
            blockId={`${blockId}-seg-${idx}`}
            sectionId={section.id}
            text={seg.text || ''}
            highlights={highlights}
            onAddHighlight={onAddHighlight}
            onRemoveHighlight={onRemoveHighlight}
            onInspectHighlightNote={onInspectHighlightNote}
          />
        )
      }

      const qNum = seg.questionNumber!
      const qObj = byNum[qNum] ?? fallbackQuestion
      if (wordBankOptions && qObj) {
        return (
          <span key={idx} className="mx-1 inline-flex align-middle">
            {renderDropZone(qObj, wordBankOptions, true)}
          </span>
        )
      }
      return <span key={idx}>{renderInlineInput(qObj, qNum)}</span>
    })
  }

  /**
   * Official CD IELTS dashed drop zone ([ 17 ]) supporting HTML5 Drag-and-Drop + Click-to-Assign.
   */
  function renderDropZone(
    q: ExamQuestion,
    options: Array<{ key: string; text: string }>,
    inlineMode = false,
  ) {
    const aKey = getAnswerKey(q)
    const qLabel = q.display_number ?? q.question_number
    const val = (answers[aKey] || '').trim()
    const matchedOpt = options.find((o) => o.key.toUpperCase() === val.toUpperCase())
    const qr = getQuestionResult(q)
    const isDragOver = dragOverKey === aKey
    const isSelectedTarget = selectedDropKey === aKey || activeQuestionKey === aKey

    function handleDragOver(e: DragEvent<HTMLDivElement>) {
      if (result) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      if (dragOverKey !== aKey) setDragOverKey(aKey)
    }

    function handleDrop(e: DragEvent<HTMLDivElement>) {
      if (result) return
      e.preventDefault()
      setDragOverKey(null)
      const optKey = e.dataTransfer.getData('text/plain').trim()
      if (optKey) {
        onAnswerChange(aKey, optKey)
        onFocusQuestion(aKey)
        setSelectedDropKey(null)
      }
    }

    let borderStyle = 'border-dashed'
    let borderColor = isDragOver || isSelectedTarget ? 'var(--exam-accent)' : 'var(--exam-border-strong)'
    let bgColor = isDragOver ? 'var(--exam-accent-soft)' : 'var(--exam-input-bg)'
    if (val) {
      borderStyle = 'border-solid'
      bgColor = 'var(--exam-accent-soft)'
    }
    if (qr) {
      borderStyle = 'border-solid'
      borderColor = qr.is_correct ? '#16a34a' : '#dc2626'
      bgColor = qr.is_correct ? 'rgba(22,163,74,0.12)' : 'rgba(220,38,38,0.12)'
    }

    return (
      <div
        data-question-anchor={`q-${q.id}`}
        data-answer-key={aKey}
        tabIndex={result ? -1 : 0}
        role="button"
        aria-label={`Drop zone for Question ${qLabel}${val ? `, current answer ${val}` : ''}`}
        onClick={() => {
          if (result) return
          onFocusQuestion(aKey)
          setSelectedDropKey((prev) => (prev === aKey ? null : aKey))
        }}
        onKeyDown={(e) => {
          if (result) return
          if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault()
            onAnswerChange(aKey, '')
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={() => {
          if (dragOverKey === aKey) setDragOverKey(null)
        }}
        onDrop={handleDrop}
        className={`inline-flex min-h-[30px] items-center justify-between gap-1.5 rounded-[4px] border px-2.5 py-0.5 text-xs transition ${borderStyle} ${
          inlineMode ? 'min-w-[120px]' : 'min-w-[165px] max-w-[340px]'
        } ${isSelectedTarget && !result ? 'ring-2 ring-[#0071e3]/30' : ''} ${result ? '' : 'cursor-pointer'}`}
        style={{
          borderColor,
          backgroundColor: bgColor,
          color: 'var(--exam-text)',
        }}
      >
        {val ? (
          <>
            <span className="truncate font-semibold">
              <span className="mr-1 font-extrabold">{matchedOpt ? matchedOpt.key : val}</span>
              {matchedOpt && <span className="font-normal">{matchedOpt.text}</span>}
            </span>
            {!result && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onAnswerChange(aKey, '')
                }}
                aria-label={`Clear Question ${qLabel}`}
                className="ml-1 shrink-0 rounded px-1 text-[11px] opacity-65 hover:bg-black/10 hover:opacity-100"
              >
                ×
              </button>
            )}
          </>
        ) : (
          <span className="w-full text-center font-bold opacity-70">{qLabel}</span>
        )}
      </div>
    )
  }

  /**
   * Render draggable & clickable Word Bank option chips.
   */
  function renderWordBankChips(
    group: ExamQuestionGroup,
    options: Array<{ key: string; text: string }>,
    allowReuse: boolean,
  ) {
    const usedKeys = new Set(
      group.questions.map((q) => (answers[getAnswerKey(q)] || '').trim().toUpperCase()).filter(Boolean),
    )

    function assignChipByClick(optKey: string) {
      if (result) return
      // Prefer explicitly clicked drop zone if it belongs to this group, otherwise active question if in this group, otherwise first blank in this group
      const groupKeys = group.questions.map((q) => getAnswerKey(q))
      let targetKey: string | null = null
      if (selectedDropKey && groupKeys.includes(selectedDropKey)) {
        targetKey = selectedDropKey
      } else if (activeQuestionKey && groupKeys.includes(activeQuestionKey)) {
        targetKey = activeQuestionKey
      } else {
        targetKey = groupKeys.find((k) => !(answers[k] || '').trim()) ?? groupKeys[0] ?? null
      }
      if (!targetKey) return

      onAnswerChange(targetKey, optKey)
      onFocusQuestion(targetKey)

      // Advance selection to the next unanswered question in the same group for fast click workflow
      const idx = groupKeys.indexOf(targetKey)
      const nextEmpty = groupKeys.slice(idx + 1).find((k) => !(answers[k] || '').trim())
      setSelectedDropKey(nextEmpty ?? null)
    }

    return (
      <div
        className="mt-4 rounded border p-3.5"
        style={{
          borderColor: 'var(--exam-border)',
          backgroundColor: 'var(--exam-subtle-bg)',
        }}
      >
        <div className="mb-2 flex items-center justify-between text-xs" style={{ color: 'var(--exam-text-muted)' }}>
          <span className="font-bold" style={{ color: 'var(--exam-text)' }}>
            选项词库（拖拽至上方虚线框，或先点虚线框再点击选项）
          </span>
          {allowReuse && <span className="text-[11px] font-medium">可重复使用选项</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const isUsed = !allowReuse && usedKeys.has(opt.key.toUpperCase())
            return (
              <button
                key={opt.key}
                type="button"
                draggable={!result}
                disabled={Boolean(result)}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', opt.key)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                onClick={() => assignChipByClick(opt.key)}
                className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-left text-xs shadow-xs transition ${
                  result ? 'cursor-default' : 'cursor-grab active:cursor-grabbing hover:border-[#0071e3]'
                } ${isUsed ? 'opacity-50' : ''}`}
                style={{
                  backgroundColor: 'var(--exam-chip-bg)',
                  borderColor: 'var(--exam-chip-border)',
                  color: 'var(--exam-text)',
                }}
              >
                <span className="font-extrabold">{opt.key}.</span>
                <span>{opt.text}</span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  /**
   * Render a single question group using Official CD IELTS formatting.
   */
  function renderGroup(group: ExamQuestionGroup) {
    const sc = group.shared_content_json
    const gType = (group.group_type || '').toLowerCase()
    const hasTable = Boolean(sc?.headers && Array.isArray(sc.rows))
    const hasFormRows = Boolean(!sc?.headers && Array.isArray(sc?.rows))
    const cleanTitle = cleanGroupTitle(group.group_title)

    const multiSelect = getMultiSelectConfig(group)
    const radioMatrix = !hasTable && !hasFormRows ? getRadioMatrixConfig(group) : null
    const wordBank = !hasTable && !hasFormRows && !radioMatrix ? getWordBankConfig(group) : null

    // If Table or Form completion embeds blanks inline, only render questions NOT already embedded!
    const embeddedBlankNums = hasTable || hasFormRows ? collectEmbeddedBlankNumbers(group) : new Set<number>()
    const remainingQuestions =
      hasTable || hasFormRows
        ? group.questions.filter((q) => !embeddedBlankNums.has(q.question_number))
        : group.questions

    const isPureFillInBlankGroup =
      !hasTable &&
      !hasFormRows &&
      !multiSelect &&
      !radioMatrix &&
      !wordBank &&
      group.questions.every((q) => q.question_type === 'fill_in_blank' || (!q.options_json?.length && hasInlineBlankToken(q.prompt_text)))

    // Extract TFNG / YNNG legend once for group header if present
    let tfngLegend: Array<{ key: string; desc: string }> = []
    if (gType.includes('true_false') || gType.includes('yes_no')) {
      const sampleOpts = group.questions[0]?.options_json || []
      tfngLegend = sampleOpts
        .map((o) => {
          const norm = normalizeTfngOptionLabel(o.key || '', o.text || '')
          return norm.legend ? { key: norm.shortLabel, desc: norm.legend } : null
        })
        .filter((x): x is { key: string; desc: string } => Boolean(x))
    }

    return (
      <section
        key={group.id}
        className="border-b pb-6 last:border-b-0"
        style={{
          borderColor: 'var(--exam-border)',
          fontSize: 'var(--exam-font-size)',
          lineHeight: 'var(--exam-line-height)',
          color: 'var(--exam-text)',
        }}
      >
        {/* Official CD IELTS Group Header */}
        <div className="mb-3">
          {(() => {
            const displayStart = group.questions[0]?.display_number ?? group.question_start
            const displayEnd = group.questions[group.questions.length - 1]?.display_number ?? group.question_end
            return (
              <h3 className="text-[15px] font-bold" style={{ color: 'var(--exam-text)' }}>
                Questions {displayStart}
                {displayEnd > displayStart ? `–${displayEnd}` : ''}
              </h3>
            )
          })()}
          {group.instructions && (
            <p className="mt-1 text-[13px] italic" style={{ color: 'var(--exam-text-muted)' }}>
              <HighlightableText
                blockId={`grp-${group.id}-instr`}
                sectionId={section.id}
                text={group.instructions}
                highlights={highlights}
                onAddHighlight={onAddHighlight}
                onRemoveHighlight={onRemoveHighlight}
                onInspectHighlightNote={onInspectHighlightNote}
              />
            </p>
          )}
          {tfngLegend.length > 0 && (
            <div
              className="mt-2.5 grid gap-1 rounded border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--exam-border)',
                backgroundColor: 'var(--exam-subtle-bg)',
              }}
            >
              {tfngLegend.map((item) => (
                <div key={item.key} className="flex gap-2">
                  <span className="w-24 shrink-0 font-bold">{item.key}</span>
                  <span style={{ color: 'var(--exam-text-muted)' }}>{item.desc}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Diagram / Map Image (click to zoom) */}
        {group.diagram_url && (
          <div
            className="mb-4 rounded border p-3"
            style={{
              borderColor: 'var(--exam-border)',
              backgroundColor: 'var(--exam-subtle-bg)',
            }}
          >
            <button
              type="button"
              onClick={() => onZoomImage(group.diagram_url!)}
              className="block w-full cursor-zoom-in rounded bg-white p-1"
              title="点击放大查看图片"
            >
              <img
                src={group.diagram_url}
                alt={cleanTitle || 'Question Diagram'}
                className="mx-auto max-h-80 object-contain"
                onError={(e) => {
                  const box = e.currentTarget.closest('div')
                  if (box) box.style.display = 'none'
                }}
              />
            </button>
          </div>
        )}

        {/* 1. Structured Table Completion (NO duplicate cards below!) */}
        {hasTable && sc?.headers && sc.rows && (
          <div className="mb-2">
            {cleanTitle && <div className="mb-2 text-sm font-bold">{cleanTitle}</div>}
            <div className="overflow-x-auto rounded border" style={{ borderColor: 'var(--exam-border-strong)' }}>
              <table className="w-full border-collapse text-left text-[13.5px]">
                <thead>
                  <tr style={{ backgroundColor: 'var(--exam-header-band)' }}>
                    {sc.headers.map((h, hi) => (
                      <th
                        key={hi}
                        className="border-b border-r px-3 py-2 font-bold last:border-r-0"
                        style={{ borderColor: 'var(--exam-border)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(sc.rows as string[][]).map((row, ri) => (
                    <tr
                      key={ri}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--exam-border)' }}
                    >
                      {Array.isArray(row) &&
                        row.map((cell, ci) => (
                          <td
                            key={ci}
                            className="border-r px-3 py-2.5 align-top whitespace-pre-line last:border-r-0"
                            style={{ borderColor: 'var(--exam-border)' }}
                          >
                            {renderTextWithBlanks(`grp-${group.id}-t-${ri}-${ci}`, String(cell), group.questions)}
                          </td>
                        ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result && embeddedBlankNums.size > 0 && (
              <div className="mt-3 space-y-1.5">
                {group.questions
                  .filter((q) => embeddedBlankNums.has(q.question_number))
                  .map((q) => (
                    <div key={q.id}>{renderGradedFeedback(q, true)}</div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* 2. Form Completion Key-Value Rows (NO duplicate cards below!) */}
        {hasFormRows && sc?.rows && (
          <div className="mb-2">
            <div
              className="rounded border p-4"
              style={{
                borderColor: 'var(--exam-border-strong)',
                backgroundColor: 'var(--exam-pane-bg)',
              }}
            >
              {cleanTitle && <div className="mb-3 border-b pb-2 text-center text-sm font-bold" style={{ borderColor: 'var(--exam-border)' }}>{cleanTitle}</div>}
              {sc.example && (
                <div
                  className="mb-2.5 flex flex-wrap items-baseline gap-2 border-b pb-2 text-xs italic"
                  style={{ borderColor: 'var(--exam-border)', color: 'var(--exam-text-muted)' }}
                >
                  <span className="font-semibold">Example:</span>
                  <span>{sc.example.label}</span>
                  <span className="font-bold not-italic underline">{sc.example.value}</span>
                </div>
              )}
              <div className="space-y-2.5 text-[13.5px]">
                {(sc.rows as Array<{ label?: string; text?: string }>).map((r, idx) => (
                  <div key={idx} className="flex flex-wrap items-baseline gap-2">
                    {r.label && <span className="min-w-[140px] shrink-0 font-semibold">{r.label}</span>}
                    <div className="min-w-0 flex-1">
                      {renderTextWithBlanks(`grp-${group.id}-f-${idx}`, r.text || '', group.questions)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {result && embeddedBlankNums.size > 0 && (
              <div className="mt-3 space-y-1.5">
                {group.questions
                  .filter((q) => embeddedBlankNums.has(q.question_number))
                  .map((q) => (
                    <div key={q.id}>{renderGradedFeedback(q, true)}</div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* 3. Multi-Select Checkboxes ("Choose TWO / THREE letters, A–E") */}
        {multiSelect && (
          <div className="mt-2">
            <div className="mb-2.5 font-medium">
              <HighlightableText
                blockId={`grp-${group.id}-multi-stem`}
                sectionId={section.id}
                text={multiSelect.stem}
                highlights={highlights}
                onAddHighlight={onAddHighlight}
                onRemoveHighlight={onRemoveHighlight}
                onInspectHighlightNote={onInspectHighlightNote}
              />
            </div>
            {(() => {
              const requiredCount = multiSelect.requiredCount
              const multiOptions = multiSelect.options
              const qKeys = group.questions.map((q) => getAnswerKey(q))
              const selectedSet = new Set(
                qKeys.map((k) => (answers[k] || '').trim().toUpperCase()).filter(Boolean),
              )
              const atLimit = selectedSet.size >= requiredCount

              function toggleMultiOption(optKey: string) {
                if (result) return
                const upper = optKey.toUpperCase()
                const next = new Set(selectedSet)
                if (next.has(upper)) {
                  next.delete(upper)
                } else {
                  if (next.size >= requiredCount) return
                  next.add(upper)
                }
                const ordered = Array.from(next).sort()
                qKeys.forEach((k, i) => {
                  onAnswerChange(k, ordered[i] || '')
                })
                onFocusQuestion(qKeys[Math.min(Math.max(0, ordered.length - 1), qKeys.length - 1)])
              }

              return (
                <div
                  data-question-anchor={`q-${group.questions[0].id}`}
                  className="space-y-1.5"
                >
                  {multiOptions.map((opt) => {
                    const checked = selectedSet.has(opt.key.toUpperCase())
                    const disabledOpt = Boolean(result) || (!checked && atLimit)
                    return (
                      <label
                        key={opt.key}
                        className={`flex items-start gap-2.5 rounded px-2 py-1.5 transition ${
                          checked ? 'bg-[var(--exam-accent-soft)]' : 'hover:bg-[var(--exam-subtle-bg)]'
                        } ${disabledOpt ? 'cursor-not-allowed opacity-65' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabledOpt}
                          onChange={() => toggleMultiOption(opt.key)}
                          className="mt-1 h-4 w-4 shrink-0 rounded-[2px] accent-[#0071e3]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="mr-1.5 font-bold">{opt.key}</span>
                          <span>{opt.text}</span>
                        </span>
                      </label>
                    )
                  })}
                  <div className="pt-1 text-[11px]" style={{ color: 'var(--exam-text-muted)' }}>
                    已选择 {selectedSet.size} / {requiredCount} 项
                  </div>
                  {result && (
                    <div className="space-y-1 pt-1">
                      {group.questions.map((q) => (
                        <div key={q.id}>{renderGradedFeedback(q, true)}</div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        )}

        {/* 4. Official CD IELTS Radio Grid Matrix (Matching Information A–G / Map Labelling A–I) */}
        {radioMatrix && (
          <div className="mt-2 overflow-x-auto rounded border" style={{ borderColor: 'var(--exam-border-strong)' }}>
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr style={{ backgroundColor: 'var(--exam-header-band)' }}>
                  <th
                    className="border-b border-r px-3 py-2 text-left font-bold"
                    style={{ borderColor: 'var(--exam-border)' }}
                  >
                    {cleanTitle && !/^Questions?\s+\d+/i.test(cleanTitle) ? cleanTitle : 'Statement / Item'}
                  </th>
                  {radioMatrix.columns.map((col) => (
                    <th
                      key={col.key}
                      className="w-10 border-b border-r px-1.5 py-2 text-center font-bold last:border-r-0"
                      style={{ borderColor: 'var(--exam-border)' }}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {group.questions.map((q) => {
                  const aKey = getAnswerKey(q)
                  const qLabel = q.display_number ?? q.question_number
                  const val = (answers[aKey] || '').trim().toUpperCase()
                  const isFocused = activeQuestionKey === aKey
                  const qr = getQuestionResult(q)
                  const promptClean = stripLeadingQuestionNumber(q.prompt_text, q.question_number)

                  return (
                    <tr
                      key={q.id}
                      data-question-anchor={`q-${q.id}`}
                      onClick={() => onFocusQuestion(aKey)}
                      className="border-b last:border-b-0 transition"
                      style={{
                        borderColor: 'var(--exam-border)',
                        backgroundColor: qr
                          ? qr.is_correct
                            ? 'rgba(22,163,74,0.08)'
                            : 'rgba(220,38,38,0.08)'
                          : isFocused
                            ? 'var(--exam-accent-soft)'
                            : undefined,
                      }}
                    >
                      <td className="border-r px-3 py-2.5 align-middle" style={{ borderColor: 'var(--exam-border)' }}>
                        <div className="flex items-start gap-2">
                          <span className="shrink-0 font-bold">{qLabel}</span>
                          <div className="min-w-0 flex-1">
                            <HighlightableText
                              blockId={`q-${q.id}-matrix`}
                              sectionId={section.id}
                              text={promptClean}
                              highlights={highlights}
                              onAddHighlight={onAddHighlight}
                              onRemoveHighlight={onRemoveHighlight}
                              onInspectHighlightNote={onInspectHighlightNote}
                            />
                            {qr && (
                              <div className="mt-1 text-[11px]">
                                <span className={qr.is_correct ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                                  {qr.is_correct ? '✓ 正确' : `✗ 标准答案：${qr.correct_answer}`}
                                </span>
                                {qr.explanation_zh && (
                                  <span className="ml-2 opacity-80">{qr.explanation_zh}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      {radioMatrix.columns.map((col) => {
                        const checked = val === col.key.toUpperCase()
                        return (
                          <td
                            key={col.key}
                            onClick={(e) => {
                              e.stopPropagation()
                              if (result) return
                              onFocusQuestion(aKey)
                              onAnswerChange(aKey, col.key)
                            }}
                            className={`border-r px-1.5 py-2 text-center align-middle last:border-r-0 ${
                              result ? '' : 'cursor-pointer hover:bg-[var(--exam-subtle-bg)]'
                            }`}
                            style={{ borderColor: 'var(--exam-border)' }}
                          >
                            <input
                              type="radio"
                              name={`matrix_${aKey}`}
                              aria-label={`Question ${qLabel} Option ${col.key}`}
                              disabled={Boolean(result)}
                              checked={checked}
                              onChange={() => onAnswerChange(aKey, col.key)}
                              className="h-4 w-4 cursor-pointer accent-[#0071e3]"
                            />
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. Word Bank Drag-and-Drop / Click-to-Assign (Summary Word Bank & Matching Features/Headings/Endings) */}
        {wordBank && (
          <div className="mt-2">
            {wordBank.isSummaryProse ? (
              <div
                className="rounded border p-4 sm:p-5"
                style={{
                  borderColor: 'var(--exam-border-strong)',
                  backgroundColor: 'var(--exam-pane-bg)',
                }}
              >
                {cleanTitle && <h4 className="mb-3 text-center text-[15px] font-bold">{cleanTitle}</h4>}
                <div className="space-y-3 leading-8">
                  {group.questions.map((q) => (
                    <div key={q.id}>
                      {renderTextWithBlanks(
                        `q-${q.id}-wb-sum`,
                        q.prompt_text,
                        group.questions,
                        q,
                        wordBank.options,
                      )}
                      {renderGradedFeedback(q, true)}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {cleanTitle && !/^Questions?\s+\d+/i.test(cleanTitle) && (
                  <h4 className="text-sm font-bold">{cleanTitle}</h4>
                )}
                {group.questions.map((q) => {
                  const aKey = getAnswerKey(q)
                  const qLabel = q.display_number ?? q.question_number
                  const promptClean = stripLeadingQuestionNumber(q.prompt_text, q.question_number)
                  const isFocused = activeQuestionKey === aKey
                  return (
                    <div
                      key={q.id}
                      onClick={() => onFocusQuestion(aKey)}
                      className="rounded px-2 py-2 transition"
                      style={{
                        backgroundColor: isFocused ? 'var(--exam-accent-soft)' : undefined,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-[200px] flex-1 items-start gap-2">
                          <span className="shrink-0 font-bold">{qLabel}</span>
                          <HighlightableText
                            blockId={`q-${q.id}-wb-item`}
                            sectionId={section.id}
                            text={promptClean}
                            highlights={highlights}
                            onAddHighlight={onAddHighlight}
                            onRemoveHighlight={onRemoveHighlight}
                            onInspectHighlightNote={onInspectHighlightNote}
                            className="min-w-0 flex-1"
                          />
                        </div>
                        <div className="shrink-0">{renderDropZone(q, wordBank.options, false)}</div>
                      </div>
                      {renderGradedFeedback(q)}
                    </div>
                  )
                })}
              </div>
            )}

            {renderWordBankChips(group, wordBank.options, wordBank.allowReuse)}
          </div>
        )}

        {/* 6. Pure Fill-in-the-Blank Groups (Notes with Subheadings / Flowchart / Summary / Sentence / Short Answer) */}
        {isPureFillInBlankGroup && (
          <div className="mt-2">
            {gType === 'flowchart_completion' ? (
              <div className="space-y-1">
                {cleanTitle && <h4 className="mb-3 text-center text-sm font-bold">{cleanTitle}</h4>}
                {group.questions.map((q, idx) => (
                  <div key={q.id}>
                    <div
                      className="rounded border px-4 py-3 leading-8"
                      style={{
                        borderColor: 'var(--exam-border-strong)',
                        backgroundColor: 'var(--exam-pane-bg)',
                      }}
                    >
                      {hasInlineBlankToken(q.prompt_text) ? (
                        renderTextWithBlanks(`q-${q.id}-flow`, q.prompt_text, group.questions, q)
                      ) : (
                        <span>
                          <HighlightableText
                            blockId={`q-${q.id}-flow-txt`}
                            sectionId={section.id}
                            text={q.prompt_text}
                            highlights={highlights}
                            onAddHighlight={onAddHighlight}
                            onRemoveHighlight={onRemoveHighlight}
                            onInspectHighlightNote={onInspectHighlightNote}
                          />
                          {renderInlineInput(q, q.question_number)}
                        </span>
                      )}
                      {renderGradedFeedback(q)}
                    </div>
                    {idx < group.questions.length - 1 && (
                      <div className="py-1 text-center text-base font-bold opacity-55">↓</div>
                    )}
                  </div>
                ))}
              </div>
            ) : gType === 'summary_completion' ? (
              <div
                className="rounded border p-4 sm:p-5"
                style={{
                  borderColor: 'var(--exam-border-strong)',
                  backgroundColor: 'var(--exam-pane-bg)',
                }}
              >
                {cleanTitle && <h4 className="mb-3 text-center text-[15px] font-bold">{cleanTitle}</h4>}
                <div className="space-y-2.5 leading-8">
                  {group.questions.map((q) => (
                    <div key={q.id}>
                      {hasInlineBlankToken(q.prompt_text) ? (
                        renderTextWithBlanks(`q-${q.id}-sum`, q.prompt_text, group.questions, q)
                      ) : (
                        <span>
                          <HighlightableText
                            blockId={`q-${q.id}-sum-txt`}
                            sectionId={section.id}
                            text={q.prompt_text}
                            highlights={highlights}
                            onAddHighlight={onAddHighlight}
                            onRemoveHighlight={onRemoveHighlight}
                            onInspectHighlightNote={onInspectHighlightNote}
                          />
                          {renderInlineInput(q, q.question_number)}
                        </span>
                      )}
                      {renderGradedFeedback(q)}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Note Completion / Sentence Completion / Short Answer with Subheading Grouping */
              <div
                className="rounded border p-4 sm:p-5"
                style={{
                  borderColor: 'var(--exam-border)',
                  backgroundColor: 'var(--exam-pane-bg)',
                }}
              >
                {cleanTitle && !/^Questions?\s+\d+/i.test(cleanTitle) && (
                  <h4 className="mb-3 text-[15px] font-bold">{cleanTitle}</h4>
                )}
                <div className="space-y-4">
                  {groupNotesBySubheading(group.questions, group.group_title).map((sub, sIdx) => (
                    <div key={sIdx}>
                      {sub.heading && (
                        <h5 className="mb-1.5 text-[14px] font-bold" style={{ color: 'var(--exam-text)' }}>
                          {sub.heading}
                        </h5>
                      )}
                      <ul className="space-y-2.5 pl-1">
                        {sub.questions.map((q) => {
                          const hasToken = hasInlineBlankToken(q.prompt_text)
                          return (
                            <li key={q.id} className="leading-8">
                              <div className="flex items-baseline gap-2">
                                <span className="shrink-0 font-bold opacity-60">•</span>
                                <div className="min-w-0 flex-1">
                                  {hasToken ? (
                                    renderTextWithBlanks(`q-${q.id}-note`, q.prompt_text, group.questions, q)
                                  ) : (
                                    <span>
                                      <HighlightableText
                                        blockId={`q-${q.id}-note-txt`}
                                        sectionId={section.id}
                                        text={stripLeadingQuestionNumber(q.prompt_text, q.question_number)}
                                        highlights={highlights}
                                        onAddHighlight={onAddHighlight}
                                        onRemoveHighlight={onRemoveHighlight}
                                        onInspectHighlightNote={onInspectHighlightNote}
                                      />
                                      {renderInlineInput(q, q.question_number)}
                                    </span>
                                  )}
                                  {renderGradedFeedback(q)}
                                </div>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 7. Borderless Stacked Circular Radios (Single-Choice MCQ, TFNG, YNNG) & Any Fallback Questions */}
        {!multiSelect && !radioMatrix && !wordBank && !isPureFillInBlankGroup && remainingQuestions.length > 0 && (
          <div className="mt-2 space-y-5">
            {remainingQuestions.map((q) => {
              const aKey = getAnswerKey(q)
              const val = (answers[aKey] || '').trim()
              const qLabel = q.display_number ?? q.question_number
              const isFocused = activeQuestionKey === aKey
              const qType = (q.question_type || '').toLowerCase()

              let choiceOptions = (q.options_json || []).filter(
                (o): o is { key: string; text: string } => Boolean(o.key && o.text),
              )
              if (choiceOptions.length === 0 && (gType.includes('true_false') || qType.includes('true_false'))) {
                choiceOptions = TFNG_FALLBACK
              } else if (choiceOptions.length === 0 && (gType.includes('yes_no') || qType.includes('yes_no'))) {
                choiceOptions = YNNG_FALLBACK
              }

              const isTfng = gType.includes('true_false') || gType.includes('yes_no') || qType.includes('true_false') || qType.includes('yes_no')
              const promptClean = stripLeadingQuestionNumber(q.prompt_text, q.question_number)

              return (
                <div
                  key={q.id}
                  data-question-anchor={`q-${q.id}`}
                  onClick={() => onFocusQuestion(aKey)}
                  className="rounded px-2 py-1.5 transition"
                  style={{
                    backgroundColor: isFocused ? 'var(--exam-accent-soft)' : undefined,
                  }}
                >
                  <div className="flex items-start gap-2 font-medium">
                    <span className="shrink-0 font-bold">{qLabel}</span>
                    <div className="min-w-0 flex-1">
                      {choiceOptions.length === 0 && hasInlineBlankToken(promptClean) ? (
                        renderTextWithBlanks(`q-${q.id}-fb`, promptClean, group.questions, q)
                      ) : (
                        <HighlightableText
                          blockId={`q-${q.id}-stem`}
                          sectionId={section.id}
                          text={promptClean}
                          highlights={highlights}
                          onAddHighlight={onAddHighlight}
                          onRemoveHighlight={onRemoveHighlight}
                          onInspectHighlightNote={onInspectHighlightNote}
                        />
                      )}
                    </div>
                  </div>

                  {choiceOptions.length > 0 ? (
                    <div className="mt-2 space-y-1 pl-5">
                      {choiceOptions.map((opt) => {
                        const selected = val.toUpperCase() === opt.key.toUpperCase()
                        const norm = isTfng ? normalizeTfngOptionLabel(opt.key, opt.text) : null
                        return (
                          <label
                            key={opt.key}
                            className={`flex items-start gap-2.5 rounded px-2 py-1 transition ${
                              selected ? 'font-semibold' : 'hover:bg-[var(--exam-subtle-bg)]'
                            } ${result ? 'cursor-default' : 'cursor-pointer'}`}
                          >
                            <input
                              type="radio"
                              name={`q_${aKey}`}
                              disabled={Boolean(result)}
                              checked={selected}
                              onChange={() => {
                                onFocusQuestion(aKey)
                                onAnswerChange(aKey, opt.key)
                              }}
                              className="mt-1 h-4 w-4 shrink-0 accent-[#0071e3]"
                            />
                            <span className="min-w-0 flex-1">
                              {isTfng && norm ? (
                                <span>{norm.shortLabel}</span>
                              ) : (
                                <>
                                  <span className="mr-1.5 font-bold">{opt.key}</span>
                                  <span>{opt.text}</span>
                                </>
                              )}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  ) : !hasInlineBlankToken(promptClean) ? (
                    <div className="mt-2 pl-5">{renderInlineInput(q, q.question_number)}</div>
                  ) : null}

                  <div className="pl-5">{renderGradedFeedback(q)}</div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    )
  }

  // Fallback section scan images ONLY for map sections where NO group has its own diagram_url
  const hasGroupDiagram = section.groups.some((g) => Boolean(g.diagram_url))
  const isMapSection = section.groups.some((g) => (g.group_type || '').toLowerCase().includes('map'))
  const fallbackScanUrls =
    isMapSection && !hasGroupDiagram && section.page_image_urls ? section.page_image_urls.slice(0, 2) : []

  return (
    <div className="space-y-6 px-5 py-5 pb-16 sm:px-7 sm:py-6 sm:pb-20">
      {/* Official CD IELTS Part Header Band */}
      <div
        className="flex flex-wrap items-center gap-2 rounded border px-4 py-2.5 text-xs"
        style={{
          backgroundColor: 'var(--exam-header-band)',
          borderColor: 'var(--exam-border)',
          color: 'var(--exam-text-muted)',
        }}
      >
        {section.section_subject && (
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${
              section.section_subject === 'listening'
                ? 'bg-[#0071e3]'
                : section.section_subject === 'reading'
                  ? 'bg-emerald-600'
                  : 'bg-amber-600'
            }`}
          >
            {section.section_subject === 'listening'
              ? 'Listening · 听力'
              : section.section_subject === 'reading'
                ? 'Reading · 阅读'
                : 'Writing · 写作'}
          </span>
        )}
        <span className="font-bold" style={{ color: 'var(--exam-text)' }}>
          {section.jijing_part_label || `Part ${section.section_number}`}
        </span>
        {section.title && <span>{section.title}</span>}
      </div>

      {fallbackScanUrls.length > 0 && (
        <div
          className="rounded border p-3"
          style={{
            borderColor: 'var(--exam-border)',
            backgroundColor: 'var(--exam-subtle-bg)',
          }}
        >
          <div className="mb-1.5 text-xs font-semibold" style={{ color: 'var(--exam-text-muted)' }}>
            地图 / 题面图示（点击放大）：
          </div>
          <div className="flex flex-wrap gap-3">
            {fallbackScanUrls.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => onZoomImage(url)}
                className="cursor-zoom-in rounded bg-white p-1"
              >
                <img
                  src={url}
                  alt={section.title || 'Section Diagram'}
                  className="max-h-72 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {section.groups.map((group) => renderGroup(group))}
    </div>
  )
}
