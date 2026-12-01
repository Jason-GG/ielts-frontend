import type { ExamQuestion, ExamQuestionGroup, ExamSection, ExamTestDetail } from '../../types'

export type ExamContrast = 'default' | 'high-contrast' | 'yellow-on-black'
export type ExamTextSize = 'standard' | 'large' | 'xlarge'
export type ExamSkillSubject = 'listening' | 'reading' | 'writing' | 'speaking'

export function resolveSectionSubject(
  section?: ExamSection | null,
  exam?: ExamTestDetail | null,
): ExamSkillSubject {
  const raw = (section?.section_subject || exam?.module || exam?.subject || '').toLowerCase()
  if (raw.includes('listen') || raw.includes('听力')) return 'listening'
  if (raw.includes('read') || raw.includes('阅读')) return 'reading'
  if (raw.includes('writ') || raw.includes('写作')) return 'writing'
  if (raw.includes('speak') || raw.includes('口语')) return 'speaking'
  return 'reading'
}

export function getSectionSkillMeta(subject?: string | null): {
  subject: ExamSkillSubject
  en: string
  zh: string
  shortEn: string
} {
  const raw = (subject || '').toLowerCase()
  if (raw.includes('listen') || raw.includes('听力')) {
    return { subject: 'listening', en: 'Listening', zh: '听力', shortEn: 'L' }
  }
  if (raw.includes('read') || raw.includes('阅读')) {
    return { subject: 'reading', en: 'Reading', zh: '阅读', shortEn: 'R' }
  }
  if (raw.includes('writ') || raw.includes('写作')) {
    return { subject: 'writing', en: 'Writing', zh: '写作', shortEn: 'W' }
  }
  return { subject: 'speaking', en: 'Speaking', zh: '口语', shortEn: 'S' }
}

export function isSectionWritingTask(section: ExamSection, examIsWriting = false): boolean {
  if (section.section_subject === 'writing') return true
  if (section.section_subject === 'listening' || section.section_subject === 'reading') return false
  const onlyQuestion =
    section.groups.length === 1 && section.groups[0].questions.length === 1
      ? section.groups[0].questions[0]
      : null
  if (!onlyQuestion) return false
  if (examIsWriting) return true
  return (
    onlyQuestion.question_type === 'essay' ||
    onlyQuestion.question_type === 'speaking_prompt' ||
    (onlyQuestion.prompt_text || '').toUpperCase().includes('WRITING TASK')
  )
}

export interface TextHighlight {
  id: string
  blockId: string
  sectionId: number
  start: number
  end: number
  text: string
  color: 'yellow' | 'green' | 'blue'
  noteId?: string
  createdAt: number
}

export interface ExamNote {
  id: string
  sectionId: number
  sectionLabel: string
  quote?: string
  content: string
  highlightId?: string
  createdAt: number
}

export interface InlineBlankSegment {
  type: 'text' | 'blank'
  text?: string
  questionNumber?: number
}

export interface NoteSubgroup {
  heading: string | null
  questions: ExamQuestion[]
}

/**
 * Determine official CD IELTS countdown duration (seconds) based on module and single-section vs full-test mode.
 */
export function getExamDurationSeconds(exam: ExamTestDetail, isSingleSection: boolean): number {
  const mod = (exam.module || exam.subject || '').toLowerCase()
  if (exam.is_mixed_exam || mod === 'mixed') {
    const total = (exam.sections || []).reduce((acc, s) => {
      const subj = (s.section_subject || '').toLowerCase()
      if (subj === 'listening') return acc + 10 * 60
      if (subj === 'reading') return acc + 20 * 60
      if (subj === 'writing') {
        const titleUpper = (s.title || '').toUpperCase()
        const firstPromptUpper = (s.groups?.[0]?.questions?.[0]?.prompt_text || '').toUpperCase()
        const isTask2 = s.section_number === 2 || titleUpper.includes('TASK 2') || firstPromptUpper.includes('TASK 2')
        return acc + (isTask2 ? 40 * 60 : 20 * 60)
      }
      return acc + 15 * 60
    }, 0)
    return total > 0 ? total : 60 * 60
  }
  if (mod.includes('listen') || mod.includes('听力')) {
    return isSingleSection ? 10 * 60 : 30 * 60
  }
  if (mod.includes('read') || mod.includes('阅读')) {
    return isSingleSection ? 20 * 60 : 60 * 60
  }
  if (mod.includes('writ') || mod.includes('写作')) {
    if (isSingleSection && exam.sections.length === 1) {
      const s = exam.sections[0]
      const titleUpper = (s.title || '').toUpperCase()
      const firstPromptUpper = (s.groups[0]?.questions[0]?.prompt_text || '').toUpperCase()
      if (s.section_number === 2 || titleUpper.includes('TASK 2') || firstPromptUpper.includes('TASK 2')) {
        return 40 * 60
      }
      return 20 * 60
    }
    return 60 * 60
  }
  if (mod.includes('speak') || mod.includes('口语')) {
    return 15 * 60
  }
  return Math.max(15 * 60, exam.sections.length * 15 * 60)
}

export function getModuleLabelZh(exam: ExamTestDetail, activeSection?: ExamSection | null): string {
  const mod = (exam.module || exam.subject || '').toLowerCase()
  if (exam.is_mixed_exam || mod === 'mixed') {
    if (activeSection?.section_subject) {
      const zh = activeSection.section_subject_label || getSectionSkillMeta(activeSection.section_subject).zh
      return `综合 · ${zh}`
    }
    return '三科综合'
  }
  if (mod.includes('listen') || mod.includes('听力')) return '听力'
  if (mod.includes('read') || mod.includes('阅读')) return '阅读'
  if (mod.includes('writ') || mod.includes('写作')) return '写作'
  if (mod.includes('speak') || mod.includes('口语')) return '口语'
  return '模考'
}

export function formatTimeMMSS(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatCountdownLabel(remainingSeconds: number, showExactSeconds: boolean): string {
  const safe = Math.max(0, Math.floor(remainingSeconds))
  if (showExactSeconds || safe < 60) {
    return `${formatTimeMMSS(safe)} remaining`
  }
  const mins = Math.ceil(safe / 60)
  return `${mins} minute${mins === 1 ? '' : 's'} remaining`
}

export function countWords(text: string): number {
  return (text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
}

/**
 * Official IELTS passages only display paragraph labels when lettered (A, B, C...) or Roman numerals (I, II...)
 * or explicit Section/Paragraph headers. Hide purely numeric ingestion indices ("1", "2", "3").
 */
export function isDisplayableParagraphLabel(label?: string | null): boolean {
  if (!label) return false
  const trimmed = label.trim()
  if (!trimmed) return false
  if (/^\d+$/.test(trimmed)) return false
  return true
}

/**
 * Strip duplicate leading question numbers from prompts like "17 Prepping an actor" or "15. Exhibition".
 */
export function stripLeadingQuestionNumber(prompt: string, questionNumber: number): string {
  if (!prompt) return ''
  const escaped = String(questionNumber).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`^\\s*${escaped}(?:\\.|\\)|:|\\s)+\\s*`)
  return prompt.replace(re, '').trim()
}

/**
 * Parse inline blank placeholders in prompt text or table/form cells:
 *   - "[1] ........................" or "[1] _____" or "[1]"
 *   - "{{1}}"
 *   - "{{blank}}" (maps to fallbackQuestionNumber)
 */
export function parseInlineBlanks(text: string, fallbackQuestionNumber?: number): InlineBlankSegment[] {
  if (!text) return []
  const tokenRegex = /(\{\{\d+\}\}|\{\{blank\}\}|\[\d+\](?:\s*(?:\.{3,}|_{3,}|…+))?)/gi
  const segments: InlineBlankSegment[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: text.slice(lastIndex, match.index) })
    }
    const token = match[0]
    let qNum: number | undefined
    const braceMatch = token.match(/^\{\{(\d+)\}\}$/)
    const bracketMatch = token.match(/^\[(\d+)\]/)
    if (braceMatch) {
      qNum = Number(braceMatch[1])
    } else if (bracketMatch) {
      qNum = Number(bracketMatch[1])
    } else if (/^\{\{blank\}\}$/i.test(token)) {
      qNum = fallbackQuestionNumber
    }

    if (qNum !== undefined && Number.isFinite(qNum)) {
      segments.push({ type: 'blank', questionNumber: qNum })
    } else {
      segments.push({ type: 'text', text: token })
    }
    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIndex) })
  }

  return segments
}

export function hasInlineBlankToken(text: string): boolean {
  return parseInlineBlanks(text).some((seg) => seg.type === 'blank')
}

/**
 * Collect all question numbers embedded via {{N}} or [N]... inside table/form rows.
 */
export function collectEmbeddedBlankNumbers(group: ExamQuestionGroup): Set<number> {
  const nums = new Set<number>()
  const sc = group.shared_content_json
  if (!sc || !Array.isArray(sc.rows)) return nums

  for (const row of sc.rows) {
    if (Array.isArray(row)) {
      for (const cell of row) {
        for (const seg of parseInlineBlanks(String(cell))) {
          if (seg.type === 'blank' && seg.questionNumber !== undefined) {
            nums.add(seg.questionNumber)
          }
        }
      }
    } else if (row && typeof row === 'object') {
      const txt = String(row.text || '')
      for (const seg of parseInlineBlanks(txt)) {
        if (seg.type === 'blank' && seg.questionNumber !== undefined) {
          nums.add(seg.questionNumber)
        }
      }
    }
  }
  return nums
}

/**
 * Group note-completion / fill-in-blank questions that share a "Subheading — detail..." prefix.
 * If the prefix duplicates the group's own title (e.g., "General information"), suppress the repeated heading.
 */
export function groupNotesBySubheading(questions: ExamQuestion[], groupTitle?: string | null): NoteSubgroup[] {
  const cleanTitle = (groupTitle || '')
    .replace(/\s*\(Questions?\s*\d+\s*[–-]\s*\d+\)\s*/i, '')
    .trim()
    .toLowerCase()

  const groups: NoteSubgroup[] = []

  for (const q of questions) {
    const rawPrompt = q.prompt_text || ''
    const dashMatch = rawPrompt.match(/^([^—–\n]{2,90}?)\s+[—–]\s+([\s\S]+)$/)

    let heading: string | null = null
    let body = rawPrompt

    if (dashMatch) {
      const candidateHeading = dashMatch[1].trim()
      body = dashMatch[2].trim()
      if (candidateHeading.toLowerCase() !== cleanTitle) {
        heading = candidateHeading
      }
    }

    const normalizedQ: ExamQuestion = {
      ...q,
      prompt_text: body,
    }

    const last = groups[groups.length - 1]
    if (last && last.heading === heading) {
      last.questions.push(normalizedQ)
    } else {
      groups.push({ heading, questions: [normalizedQ] })
    }
  }

  return groups
}

/**
 * Detect multi-select IELTS question groups like "Choose TWO letters, A–E" where N consecutive questions
 * share the exact same set of letter options.
 */
export function getMultiSelectConfig(group: ExamQuestionGroup): {
  requiredCount: number
  options: Array<{ key: string; text: string }>
  stem: string
} | null {
  const instr = group.instructions || ''
  const wordMatch = instr.match(/Choose\s+(TWO|THREE|FOUR|FIVE|2|3|4|5)\s+letters?/i)
  if (!wordMatch) return null

  const wordMap: Record<string, number> = {
    TWO: 2,
    THREE: 3,
    FOUR: 4,
    FIVE: 5,
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
  }
  const requiredCount = wordMap[wordMatch[1].toUpperCase()]
  if (!requiredCount || group.questions.length !== requiredCount) return null

  const firstOpts = (group.questions[0]?.options_json || []).filter(
    (o): o is { key: string; text: string } => Boolean(o.key && o.text),
  )
  if (firstOpts.length < requiredCount + 1) return null

  const firstKeys = firstOpts.map((o) => o.key).join('|')
  const allMatch = group.questions.every((q) => {
    const opts = (q.options_json || []).filter((o) => o.key && o.text)
    return opts.map((o) => o.key).join('|') === firstKeys
  })
  if (!allMatch) return null

  // Clean stem from instructions or first question prompt
  const rawPrompt = group.questions[0].prompt_text || ''
  const cleanedPrompt = rawPrompt
    .replace(/\s*\(Choice\s+\d+\s+of\s+\d+[^)]*\)\s*/gi, '')
    .trim()

  // Prefer the actual question sentence inside instructions if present (e.g. "Which TWO ...?")
  const questionInInstr = instr.replace(/^Choose\s+(?:TWO|THREE|FOUR|FIVE|\d+)\s+letters?[^.]*\.\s*/i, '').trim()
  const stem = questionInInstr.length >= 12 ? questionInInstr : cleanedPrompt || instr

  return { requiredCount, options: firstOpts, stem }
}

/**
 * Determine whether a group should render as an Official IELTS Radio Grid Matrix (rows = questions, cols = A-G / A-I).
 */
export function getRadioMatrixConfig(group: ExamQuestionGroup): {
  columns: Array<{ key: string; label: string }>
} | null {
  const gType = (group.group_type || '').toLowerCase()
  const sc = group.shared_content_json
  if (sc?.box_options && sc.box_options.length > 0) return null
  if (group.questions.length === 0) return null

  const firstOpts = (group.questions[0].options_json || []).filter(
    (o): o is { key: string; text: string } => Boolean(o.key),
  )
  if (firstOpts.length < 3 || firstOpts.length > 12) return null

  const firstKeys = firstOpts.map((o) => o.key).join('|')
  const sameOptionsAcrossGroup = group.questions.every((q) => {
    const opts = (q.options_json || []).filter((o) => o.key)
    return opts.map((o) => o.key).join('|') === firstKeys
  })
  if (!sameOptionsAcrossGroup) return null

  const keysAreShortLetters = firstOpts.every((o) => /^[A-Z]$/i.test(o.key.trim()))
  const textsAreGenericLocations = firstOpts.every((o) =>
    /^(?:section\s+[a-z]|paragraph\s+[a-z]|location\s+[a-z](?:\s+on\s+map)?|[a-z])$/i.test((o.text || '').trim()),
  )

  if (
    keysAreShortLetters &&
    (gType === 'matching_information' ||
      gType === 'map_labelling' ||
      gType === 'diagram_labelling' ||
      textsAreGenericLocations)
  ) {
    return {
      columns: firstOpts.map((o) => ({ key: o.key.trim(), label: o.key.trim() })),
    }
  }

  return null
}

/**
 * Extract shared drag-and-drop word-bank options for matching_features, matching, matching_headings,
 * matching_sentence_endings, classification, and summary_completion with box_options.
 */
export function getWordBankConfig(group: ExamQuestionGroup): {
  options: Array<{ key: string; text: string }>
  allowReuse: boolean
  isSummaryProse: boolean
} | null {
  const gType = (group.group_type || '').toLowerCase()
  const sc = group.shared_content_json
  const instr = group.instructions || ''
  const allowReuse = /use\s+any\s+(?:letter|option|heading|name)\s+more\s+than\s+once/i.test(instr)

  if (sc?.box_options && sc.box_options.length > 0) {
    const isSummaryProse =
      gType.includes('summary') || group.questions.some((q) => hasInlineBlankToken(q.prompt_text || ''))
    return {
      options: sc.box_options,
      allowReuse,
      isSummaryProse,
    }
  }

  // Also detect matching_headings / matching_features / matching_sentence_endings / classification
  // where options are duplicated on each question's options_json instead of sc.box_options.
  if (
    (gType.includes('matching') || gType.includes('classification') || gType.includes('sentence_endings')) &&
    gType !== 'matching_information' &&
    group.questions.length > 0
  ) {
    const firstOpts = (group.questions[0].options_json || []).filter(
      (o): o is { key: string; text: string } => Boolean(o.key && o.text),
    )
    if (firstOpts.length >= 2) {
      const firstKeys = firstOpts.map((o) => o.key).join('|')
      const allSame = group.questions.every((q) => {
        const opts = (q.options_json || []).filter((o) => o.key && o.text)
        return opts.map((o) => o.key).join('|') === firstKeys
      })
      const hasDescriptiveText = firstOpts.some(
        (o) => !/^(?:section\s+[a-z]|paragraph\s+[a-z]|location\s+[a-z].*|[a-z])$/i.test(o.text.trim()),
      )
      if (allSame && hasDescriptiveText) {
        return {
          options: firstOpts,
          allowReuse,
          isSummaryProse: false,
        }
      }
    }
  }

  return null
}

/**
 * Clean TFNG / YNNG radio option text to official concise labels while preserving legend explanations.
 */
export function normalizeTfngOptionLabel(key: string, text: string): { shortLabel: string; legend?: string } {
  const trimmedKey = (key || '').trim().toUpperCase()
  if (['TRUE', 'FALSE', 'NOT GIVEN', 'YES', 'NO'].includes(trimmedKey)) {
    const stripped = (text || '').replace(new RegExp(`^${trimmedKey}\\s*[—–:-]?\\s*`, 'i'), '').trim()
    return {
      shortLabel: trimmedKey,
      legend: stripped && stripped.toUpperCase() !== trimmedKey ? stripped : undefined,
    }
  }
  return { shortLabel: text }
}

/**
 * Clean group title by removing redundant trailing "(Questions X–Y)" when already displayed in header.
 */
export function cleanGroupTitle(title?: string | null): string {
  if (!title) return ''
  return title.replace(/\s*\(Questions?\s*\d+\s*[–-]\s*\d+\)\s*/i, '').trim()
}

/**
 * Extract all flat question entries across all sections for prev/next navigation and bottom bar indexing.
 */
export interface FlatQuestionRef {
  sectionIdx: number
  sectionId: number
  sectionNumber: number
  groupId: number
  question: ExamQuestion
  answerKey: string
  displayNumber: number
}

export function flattenExamQuestions(sections: ExamSection[], isGeneratedSet: boolean): FlatQuestionRef[] {
  const flat: FlatQuestionRef[] = []
  sections.forEach((sec, sectionIdx) => {
    for (const grp of sec.groups) {
      for (const q of grp.questions) {
        flat.push({
          sectionIdx,
          sectionId: sec.id,
          sectionNumber: sec.section_number,
          groupId: grp.id,
          question: q,
          answerKey: isGeneratedSet ? `qid_${q.id}` : String(q.question_number),
          displayNumber: q.display_number ?? q.question_number,
        })
      }
    }
  })
  return flat
}

/**
 * Merge overlapping/adjacent text highlight intervals for safe non-overlapping React range rendering.
 */
export interface RenderedTextSegment {
  text: string
  highlight?: TextHighlight
}

export function buildHighlightedSegments(text: string, highlights: TextHighlight[]): RenderedTextSegment[] {
  if (!text) return []
  if (!highlights || highlights.length === 0) {
    return [{ text }]
  }

  const sorted = [...highlights]
    .filter((h) => h.end > h.start && h.start < text.length && h.end > 0)
    .map((h) => ({
      ...h,
      start: Math.max(0, Math.min(text.length, h.start)),
      end: Math.max(0, Math.min(text.length, h.end)),
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end)

  const segments: RenderedTextSegment[] = []
  let cursor = 0

  for (const h of sorted) {
    if (h.end <= cursor) continue
    const segStart = Math.max(cursor, h.start)
    if (segStart > cursor) {
      segments.push({ text: text.slice(cursor, segStart) })
    }
    segments.push({ text: text.slice(segStart, h.end), highlight: h })
    cursor = h.end
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) })
  }

  return segments
}

/** Safely extract plain-text paragraphs from HTML transcript without dangerouslySetInnerHTML (XSS-safe). */
export function extractSafeParagraphs(html: string): string[] {
  if (!html) return []
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const blocks = Array.from(doc.body.querySelectorAll('p, li, div, h3, h4'))
      .map((el) => (el.textContent || '').trim())
      .filter(Boolean)
    if (blocks.length > 0) return blocks
    return (doc.body.textContent || '')
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)
  } catch {
    return html
      .replace(/<[^>]+>/g, '\n')
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
}
