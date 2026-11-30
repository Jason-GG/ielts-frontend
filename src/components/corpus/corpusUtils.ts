import type {
  CorpusTestRecord,
  CorpusWord,
  ListeningTrainingGradedItem,
  ListeningTrainingQuestion,
  ListeningTrainingRecord,
} from '../../types'

export type CorpusAccent = 'uk' | 'us'
export type CorpusTestScope = 'resume' | 'all' | 'learned'
export type CorpusIntervalOption = 'auto' | '3' | '5' | '7' | '9' | 'unlimited'

export const CORPUS_SCOPE_LABELS: Record<CorpusTestScope, string> = {
  resume: '接着上次进度测试',
  all: '测试整本',
  learned: '只测试我已学习的单词',
}

export const CORPUS_STATUS_LABELS: Record<'all' | 'unlearned' | 'learning' | 'over_target' | 'mastered', string> = {
  all: '全部',
  unlearned: '未学习',
  learning: '学习中',
  over_target: '超标',
  mastered: '已掌握',
}

export function normalizeCorpusAnswer(raw: string): string {
  if (!raw) return ''
  return raw
    .trim()
    .toLowerCase()
    .replace(/^['"]+|['".;:,]+$/g, '')
    .trim()
    .replace(/\s+/g, ' ')
}

export function getAutoIntervalSeconds(word: string): number {
  const len = (word || '').trim().length
  if (len <= 4) return 4
  if (len <= 8) return 6
  if (len <= 12) return 8
  return 10
}

export function resolveIntervalSeconds(option: CorpusIntervalOption, word: string): number | null {
  if (option === 'unlimited') return null
  if (option === 'auto') return getAutoIntervalSeconds(word)
  const parsed = Number(option)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function computeTargetAccuracyForBand(
  bookId: string,
  baseTarget: number,
  targetBand?: number | null,
): number {
  if (bookId === 'high-frequency') return 95
  if (bookId === 'error-book') return 98
  if (!targetBand || !Number.isFinite(targetBand)) return baseTarget
  if (bookId === 'basic') {
    if (targetBand >= 7.5) return 96
    if (targetBand >= 6.5) return 92
    return 88
  }
  if (bookId === 'advanced') {
    if (targetBand >= 8.0) return 92
    if (targetBand >= 7.0) return 88
    return 80
  }
  if (bookId === 'phrase') {
    if (targetBand >= 7.5) return 93
    if (targetBand >= 6.5) return 88
    return 82
  }
  return baseTarget
}

export function detectQuestionMode(
  chapterId: string | undefined,
  bookId: string,
  words: CorpusWord[],
): 'ch1_dictation' | 'ch2_paraphrase' | 'ch3_audio_choice' {
  const firstExtra = words[0]?.extra_json?.question_mode
  if (firstExtra === 'ch2_paraphrase') return 'ch2_paraphrase'
  if (firstExtra === 'ch3_audio_choice') return 'ch3_audio_choice'
  if (chapterId === 'chapter-2' || bookId.startsWith('ch2-')) return 'ch2_paraphrase'
  if (chapterId === 'chapter-3' || bookId.startsWith('ch3-')) return 'ch3_audio_choice'
  return 'ch1_dictation'
}

export type ReadingQuestionMode =
  | 'read_vocab_choice'
  | 'read_paraphrase'
  | 'read_tfng_exam'
  | 'read_sentence_split'
  | 'read_paragraph_heading'

export function detectReadingQuestionMode(
  bookId: string,
  words: CorpusWord[],
): ReadingQuestionMode {
  const firstExtra = words[0]?.extra_json?.question_mode
  if (
    firstExtra === 'read_vocab_choice' ||
    firstExtra === 'read_paraphrase' ||
    firstExtra === 'read_tfng_exam' ||
    firstExtra === 'read_sentence_split' ||
    firstExtra === 'read_paragraph_heading'
  ) {
    return firstExtra
  }
  if (bookId === 'read-ch2-tfng') return 'read_tfng_exam'
  if (bookId === 'read-ch2-exam-keyword' || bookId === 'read-ch2-synonym') return 'read_paraphrase'
  if (bookId === 'read-ch3-long-sentence') return 'read_sentence_split'
  if (bookId === 'read-ch3-paragraph-heading') return 'read_paragraph_heading'
  return 'read_vocab_choice'
}

export function gradeListeningTrainingLocal(
  question: ListeningTrainingQuestion,
  selectedOptionIds: string[],
): ListeningTrainingGradedItem {
  const selectedSet = new Set(selectedOptionIds.map((x) => x.trim()).filter(Boolean))
  const correctIds = question.options.filter((o) => o.is_correct).map((o) => o.id)
  const correctSet = new Set(correctIds)

  const exactMatch =
    correctSet.size > 0 &&
    selectedSet.size === correctSet.size &&
    [...correctSet].every((id) => selectedSet.has(id))
  const hasAnyCorrect = [...selectedSet].some((id) => correctSet.has(id))
  const result_status: 1 | 2 | 3 = exactMatch ? 1 : hasAnyCorrect ? 3 : 2

  return {
    question_id: question.id,
    code: question.code,
    stem_source: question.stem_source,
    stem_content: question.stem_content,
    selected_option_ids: [...selectedSet].sort(),
    correct_option_ids: [...correctSet].sort(),
    result_status,
    is_correct: result_status === 1,
    explanation_zh: question.explanation_zh,
    prediction_hint: question.prediction_hint,
    option_verdicts: question.options.map((o) => {
      const isSel = selectedSet.has(o.id)
      const state =
        isSel && o.is_correct
          ? 'correct'
          : isSel && !o.is_correct
            ? 'wrong'
            : !isSel && o.is_correct
              ? 'missed'
              : 'unselected'
      return {
        id: o.id,
        text: o.text,
        pos: o.pos,
        definition_zh: o.definition_zh,
        is_correct: o.is_correct,
        error_reason: o.error_reason,
        state,
      }
    }),
  }
}

export function getWordAudioText(word: CorpusWord): string {
  const extraAudio = word.extra_json?.audio_text
  if (extraAudio && extraAudio.trim()) return extraAudio.trim()
  return word.word
}

export function buildTestRecordCsv(record: CorpusTestRecord, bookTitle: string, onlyWrong: boolean): string {
  const rows = onlyWrong ? record.items.filter((it) => !it.is_correct) : record.items
  const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`
  const header = ['词书', '测试时间', '序号', '单词/题干', '音标', '中文释义', '你的作答', '标准答案', '结果']
  const lines = [header.map(escapeCsv).join(',')]
  rows.forEach((it, idx) => {
    lines.push(
      [
        bookTitle,
        record.created_at,
        String(idx + 1),
        it.word,
        it.phonetic || '',
        it.meaning_zh,
        it.user_spelling || '（未填）',
        it.expected_answer || it.word,
        it.is_correct ? '正确' : '错误',
      ]
        .map(escapeCsv)
        .join(','),
    )
  })
  return `\uFEFF${lines.join('\n')}`
}

const GUEST_RECORDS_PREFIX = 'ielts_corpus_guest_records_v1_'
const GUEST_TRAINING_RECORDS_PREFIX = 'ielts_corpus_guest_lt_records_v1_'
const GUEST_BAND_KEY = 'ielts_corpus_guest_target_band'
const DAILY_PLAN_PREFIX = 'ielts_corpus_daily_plan_'

export function loadGuestTrainingRecords(moduleId: string): ListeningTrainingRecord[] {
  try {
    const raw = localStorage.getItem(`${GUEST_TRAINING_RECORDS_PREFIX}${moduleId}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, 10) : []
  } catch {
    return []
  }
}

export function saveGuestTrainingRecord(moduleId: string, record: ListeningTrainingRecord): void {
  try {
    const prev = loadGuestTrainingRecords(moduleId)
    const next = [record, ...prev].slice(0, 10)
    localStorage.setItem(`${GUEST_TRAINING_RECORDS_PREFIX}${moduleId}`, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

export function loadGuestTestRecords(bookId: string): CorpusTestRecord[] {
  try {
    const raw = localStorage.getItem(`${GUEST_RECORDS_PREFIX}${bookId}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, 10) : []
  } catch {
    return []
  }
}

export function saveGuestTestRecord(bookId: string, record: CorpusTestRecord): void {
  try {
    const prev = loadGuestTestRecords(bookId)
    const next = [record, ...prev].slice(0, 10)
    localStorage.setItem(`${GUEST_RECORDS_PREFIX}${bookId}`, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

export function loadGuestTargetBand(): number | null {
  try {
    const raw = localStorage.getItem(GUEST_BAND_KEY)
    if (!raw) return null
    const val = Number(raw)
    return Number.isFinite(val) && val >= 4 && val <= 9 ? val : null
  } catch {
    return null
  }
}

export function saveGuestTargetBand(band: number): void {
  try {
    localStorage.setItem(GUEST_BAND_KEY, String(band))
  } catch {
    // ignore storage errors
  }
}

export function loadDailyPlanCount(bookId: string, fallback = 20): number {
  try {
    const raw = localStorage.getItem(`${DAILY_PLAN_PREFIX}${bookId}`)
    const val = Number(raw)
    return Number.isFinite(val) && val >= 5 && val <= 200 ? val : fallback
  } catch {
    return fallback
  }
}

export function saveDailyPlanCount(bookId: string, count: number): void {
  try {
    localStorage.setItem(`${DAILY_PLAN_PREFIX}${bookId}`, String(count))
  } catch {
    // ignore storage errors
  }
}

// Single managed pronunciation player supporting UK/US backend MP3 proxy + repeat + rate + volume + WebSpeech fallback
let activeAudioEl: HTMLAudioElement | null = null
let activePlaySeq = 0
let activeRepeatTimer: number | null = null

export function stopWordPronunciation(): void {
  activePlaySeq += 1
  if (activeRepeatTimer !== null) {
    window.clearTimeout(activeRepeatTimer)
    activeRepeatTimer = null
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause()
      activeAudioEl.currentTime = 0
    } catch {
      // ignore
    }
    activeAudioEl = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // ignore
    }
  }
}

export function playWordPronunciation(params: {
  text: string
  audioUrl: string
  accent: CorpusAccent
  rate?: number
  volume?: number
  repeats?: number
  onStart?: () => void
  onComplete?: () => void
}): void {
  stopWordPronunciation()
  const seq = activePlaySeq
  const rate = Math.min(2.0, Math.max(0.5, params.rate ?? 1.0))
  const volume = Math.min(1.0, Math.max(0.0, params.volume ?? 0.9))
  const repeats = Math.min(5, Math.max(1, Math.round(params.repeats ?? 1)))

  params.onStart?.()

  let remaining = repeats

  const speakFallback = () => {
    if (seq !== activePlaySeq) return
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      params.onComplete?.()
      return
    }
    try {
      const utter = new SpeechSynthesisUtterance(params.text)
      utter.lang = params.accent === 'us' ? 'en-US' : 'en-GB'
      utter.rate = rate
      utter.volume = volume
      utter.onend = () => {
        if (seq !== activePlaySeq) return
        remaining -= 1
        if (remaining > 0) {
          activeRepeatTimer = window.setTimeout(speakFallback, 450)
        } else {
          params.onComplete?.()
        }
      }
      utter.onerror = () => {
        if (seq === activePlaySeq) params.onComplete?.()
      }
      window.speechSynthesis.speak(utter)
    } catch {
      params.onComplete?.()
    }
  }

  const playOnce = () => {
    if (seq !== activePlaySeq) return
    const audio = new Audio(params.audioUrl)
    activeAudioEl = audio
    audio.playbackRate = rate
    audio.volume = volume
    audio.onended = () => {
      if (seq !== activePlaySeq) return
      remaining -= 1
      if (remaining > 0) {
        activeRepeatTimer = window.setTimeout(playOnce, 450)
      } else {
        params.onComplete?.()
      }
    }
    audio.onerror = () => {
      if (seq !== activePlaySeq) return
      speakFallback()
    }
    const playPromise = audio.play()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (seq !== activePlaySeq) return
        speakFallback()
      })
    }
  }

  playOnce()
}
