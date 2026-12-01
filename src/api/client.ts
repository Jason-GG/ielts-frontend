import type {
  BookGroup,
  CorpusChapter,
  CorpusStatusCounts,
  CorpusTestRecord,
  CorpusTestRecordItem,
  CorpusWord,
  ExamTestDetail,
  JijingPartsCatalogResponse,
  ListeningTrainingGradedItem,
  ListeningTrainingGroup,
  ListeningTrainingModule,
  ListeningTrainingQuestion,
  ListeningTrainingRecord,
  MembershipTier,
  PlatformUser,
  ProgressStatus,
  SpeakingQuestion,
  SubmitExamResponse,
  UserMembership,
  WordBook,
} from '../types'
import type { SpecialtySeries } from '../data/corpus'
import type { WritingPaper } from '../data/questionBanks'

const TOKEN_KEY = 'ielts_auth_token'
const API_BASE = import.meta.env.VITE_API_BASE || ''

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const method = (init?.method || 'GET').toUpperCase()
  const url = `${API_BASE}${path}`
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
  console.info(`[IELTS API ->] ${method} ${url}`)

  const res = await fetch(url, {
    ...init,
    headers,
  })
  const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
  if (!res.ok) {
    console.error(`[IELTS API <-] ${res.status} ${method} ${url} (${elapsedMs}ms)`)
    let errMsg = `请求失败 (${res.status})`
    try {
      const errBody = await res.json()
      if (errBody?.detail) {
        errMsg = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail)
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg)
  }
  console.info(`[IELTS API <-] ${res.status} ${method} ${url} (${elapsedMs}ms)`)
  return res.json() as Promise<T>
}

export const api = {
  // Home & Health
  getHomeSummary: () =>
    apiRequest<{
      stats: {
        total_books: number
        total_tests: number
        total_sections: number
        total_questions: number
        speaking_topics_count: number
        corpus_words_count: number
        total_attempts: number
      }
      cambridgeBooksRange: string
      nineScoreBooksRange: string
    }>('/api/home/summary'),

  // Auth & Membership
  register: (payload: {
    username: string
    password: string
    display_name?: string
    phone?: string
    email?: string
    target_band?: number
  }) =>
    apiRequest<{ token: string; user: PlatformUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { account: string; password: string }) =>
    apiRequest<{ token: string; user: PlatformUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoWechatLogin: () =>
    apiRequest<{ token: string; user: PlatformUser }>('/api/auth/demo-wechat-login', {
      method: 'POST',
    }),

  getMe: () => apiRequest<{ user: PlatformUser }>('/api/auth/me'),

  updateTargetBand: (target_band: number) =>
    apiRequest<{ status: string; target_band: number }>('/api/auth/target-band', {
      method: 'PUT',
      body: JSON.stringify({ target_band }),
    }),

  logout: () => apiRequest<{ status: string }>('/api/auth/logout', { method: 'POST' }),

  getMembershipTiers: () =>
    apiRequest<{ tiers: MembershipTier[]; activeMemberships: UserMembership[] }>('/api/memberships/tiers'),

  subscribeMembership: (tier_id: string, plan_term: string) =>
    apiRequest<{ status: string; memberships: UserMembership[] }>('/api/memberships/subscribe', {
      method: 'POST',
      body: JSON.stringify({ tier_id, plan_term }),
    }),

  createBooking: (payload: {
    service_type: 'speaking_mock' | 'self_study_camp' | 'tutor_onboarding'
    plan_name?: string
    contact_name: string
    contact_info: string
    notes?: string
  }) =>
    apiRequest<{ status: string; booking: { id: number; service_type: string } }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Question Banks
  getListeningBank: (params?: { type?: string; scene?: string; progress?: string }) => {
    const qs = new URLSearchParams()
    if (params?.type) qs.set('type', params.type)
    if (params?.scene) qs.set('scene', params.scene)
    if (params?.progress) qs.set('progress', params.progress)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiRequest<{ books: BookGroup[]; types: string[]; scenes: string[] }>(
      `/api/question-banks/listening${suffix}`,
    )
  },

  getReadingBank: (variant: 'A' | 'G', params?: { type?: string; scene?: string; progress?: string }) => {
    const qs = new URLSearchParams({ variant })
    if (params?.type) qs.set('type', params.type)
    if (params?.scene) qs.set('scene', params.scene)
    if (params?.progress) qs.set('progress', params.progress)
    return apiRequest<{ books: BookGroup[]; types: string[]; scenes: string[] | null }>(
      `/api/question-banks/reading?${qs.toString()}`,
    )
  },

  getWritingBank: (variant: 'A' | 'G', typeFilter = '全部') => {
    const qs = new URLSearchParams({ variant, type: typeFilter })
    return apiRequest<{ papers: WritingPaper[]; types: string[] }>(
      `/api/question-banks/writing?${qs.toString()}`,
    )
  },

  getDictationBank: (tab: 'cambridge' | 'nine_score' | 'bookmarks') =>
    apiRequest<{
      books: Array<{
        id: string
        bookNumber: number
        title: string
        tests: Array<{
          id: string
          testId: number
          title: string
          sections: Array<{
            sectionId: number
            sectionNumber: number
            title: string
            audioStreamUrl: string
            audioExists: boolean
            bookmarked: boolean
          }>
        }>
      }>
      bookmarkedSectionIds: number[]
    }>(`/api/question-banks/dictation?tab=${tab}`),

  toggleBookmark: (target_type: string, target_id: number) =>
    apiRequest<{ status: string; bookmarked: boolean }>('/api/bookmarks/toggle', {
      method: 'POST',
      body: JSON.stringify({ target_type, target_id }),
    }),

  // Jijing & Sets
  getJijingParts: () => apiRequest<JijingPartsCatalogResponse>('/api/jijing/parts'),

  getJijingPartExamDetail: (partNumber: number) =>
    apiRequest<ExamTestDetail>(`/api/jijing/parts/${partNumber}`),

  submitJijingPartExam: (
    partNumber: number,
    payload: {
      answers: Record<string, string>
      duration_seconds?: number
      student_name?: string
    },
  ) =>
    apiRequest<SubmitExamResponse>(`/api/jijing/parts/${partNumber}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getJijingRanking: (subject: 'listening' | 'reading' | 'writing') =>
    apiRequest<{
      subject: string
      total: number
      completedCount: number
      updatedAt: string
      items: Array<{
        id: number
        rank: number
        title: string
        part: string
        scene: string
        questionType?: string
        testId: number | null
        sectionId: number | null
        status: ProgressStatus
      }>
    }>(`/api/jijing/${subject}`),

  getPracticeSets: (category: string) =>
    apiRequest<{
      category: string
      books: Array<{
        id: string
        title: string
        tests: Array<{
          id: string
          title: string
          subjects: Array<{
            subject: string
            label: string
            testId: number | null
            status: ProgressStatus
            isSpeakingMock?: boolean
          }>
        }>
      }>
    }>(`/api/sets?category=${encodeURIComponent(category)}`),

  generateMockSet: (subject: '听力' | '阅读') =>
    apiRequest<{
      set: {
        id: number
        subject: string
        title: string
        sectionIds: number[]
        status: ProgressStatus
        score: number | null
        total_questions: number
        band_score: number | null
        created_at: string
      }
    }>('/api/sets/generate', {
      method: 'POST',
      body: JSON.stringify({ subject }),
    }),

  getGeneratedSets: () =>
    apiRequest<{
      sets: Array<{
        id: number
        subject: string
        title: string
        sectionIds: number[]
        status: ProgressStatus
        score: number | null
        total_questions: number
        band_score: number | null
        created_at: string
      }>
    }>('/api/sets/generated'),

  getGeneratedSetDetail: (setId: number) => apiRequest<ExamTestDetail>(`/api/sets/generated/${setId}`),

  submitGeneratedSet: (setId: number, answers: Record<string, string>) =>
    apiRequest<SubmitExamResponse>(`/api/sets/generated/${setId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  // Corpus
  getListeningCorpus: (chapter = 'chapter-1', search = '') => {
    const qs = new URLSearchParams({ chapter })
    if (search.trim()) qs.set('search', search.trim())
    return apiRequest<{
      chapters: CorpusChapter[]
      wordBooks: WordBook[]
      specialtySeries: SpecialtySeries[]
      studyGuideSteps: Array<{ step: number; title: string; body: string }>
      searchResults: CorpusWord[]
      targetBand?: number | null
    }>(`/api/corpus/listening?${qs.toString()}`)
  },

  getReadingCorpus: (chapter = 'read-chapter-1', search = '') => {
    const qs = new URLSearchParams({ chapter })
    if (search.trim()) qs.set('search', search.trim())
    return apiRequest<{
      chapters: CorpusChapter[]
      wordBooks: WordBook[]
      specialtySeries: SpecialtySeries[]
      studyGuideSteps: Array<{ step: number; title: string; body: string }>
      searchResults: CorpusWord[]
      targetBand?: number | null
    }>(`/api/corpus/reading?${qs.toString()}`)
  },

  getCorpusBookWords: (
    bookId: string,
    params:
      | number
      | {
          limit?: number
          offset?: number
          status?: 'all' | 'unlearned' | 'learning' | 'over_target' | 'mastered'
          scope?: 'resume' | 'all' | 'learned'
          search?: string
        } = 20,
  ) => {
    const qs = new URLSearchParams()
    if (typeof params === 'number') {
      qs.set('limit', String(params))
    } else {
      if (params.limit !== undefined) qs.set('limit', String(params.limit))
      if (params.offset !== undefined) qs.set('offset', String(params.offset))
      if (params.status) qs.set('status', params.status)
      if (params.scope) qs.set('scope', params.scope)
      if (params.search && params.search.trim()) qs.set('search', params.search.trim())
    }
    return apiRequest<{
      book: {
        id: string
        chapterId: string
        subject?: string
        title: string
        tag: string
        targetAccuracy: number
        rationale: string
        totalWords: number
      }
      words: CorpusWord[]
      total: number
      counts: CorpusStatusCounts
    }>(`/api/corpus/books/${encodeURIComponent(bookId)}/words?${qs.toString()}`)
  },

  submitCorpusPractice: (
    bookId: string,
    mode: 'test' | 'learn',
    items: Array<{
      word_id: number
      user_spelling: string
      selected_option?: string | null
      self_marked_known?: boolean
      structured_answer?: Record<string, unknown>
    }>,
    options?: {
      scope?: 'resume' | 'all' | 'learned'
      duration_seconds?: number
      save_record?: boolean
    },
  ) =>
    apiRequest<{
      book_id: string
      mode: string
      scope: 'resume' | 'all' | 'learned'
      record_id: number | null
      created_at: string | null
      duration_seconds: number
      correct: number
      total: number
      accuracy: number
      persisted: boolean
      results: CorpusTestRecordItem[]
    }>(`/api/corpus/books/${encodeURIComponent(bookId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({
        mode,
        scope: options?.scope ?? 'resume',
        duration_seconds: options?.duration_seconds ?? 0,
        save_record: options?.save_record,
        items,
      }),
    }),

  getCorpusBookRecords: (bookId: string, limit = 10) =>
    apiRequest<{
      book_id: string
      book_title: string
      targetAccuracy: number
      records: CorpusTestRecord[]
    }>(`/api/corpus/books/${encodeURIComponent(bookId)}/records?limit=${limit}`),

  // Listening Audit Training (雅思语料库-审题训练)
  getListeningTraining: () =>
    apiRequest<{
      groups: ListeningTrainingGroup[]
      totalQuestions: number
      masteredQuestions: number
      learningQuestions: number
      progressPercent: number
      tipsGuide: Array<{ step: number; title: string; body: string }>
      targetBand?: number | null
    }>('/api/corpus/listening-training'),

  getListeningTrainingQuestions: (
    moduleId: string,
    params?: { scope?: 'resume' | 'all' | 'review' | 'completed'; limit?: number },
  ) => {
    const qs = new URLSearchParams()
    if (params?.scope) qs.set('scope', params.scope)
    if (params?.limit) qs.set('limit', String(params.limit))
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiRequest<{
      module: Omit<
        ListeningTrainingModule,
        'masteredCount' | 'learningCount' | 'newCount' | 'todayReviewCount' | 'progressPercent'
      >
      questions: ListeningTrainingQuestion[]
      counts: { all: number; new: number; learning: number; mastered: number; review: number }
    }>(`/api/corpus/listening-training/modules/${encodeURIComponent(moduleId)}/questions${suffix}`)
  },

  submitListeningTraining: (
    moduleId: string,
    payload: {
      mode: 'learn' | 'exam'
      duration_seconds: number
      save_record?: boolean
      items: Array<{ question_id: number; selected_option_ids: string[]; in_review?: boolean }>
    },
  ) =>
    apiRequest<{
      module_id: string
      mode: 'learn' | 'exam'
      record_id: number | null
      created_at: string | null
      duration_seconds: number
      correct: number
      partial: number
      total: number
      accuracy: number
      persisted: boolean
      results: ListeningTrainingGradedItem[]
    }>(`/api/corpus/listening-training/modules/${encodeURIComponent(moduleId)}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getListeningTrainingRecords: (moduleId: string, limit = 10) =>
    apiRequest<{
      module_id: string
      module_title: string
      targetAccuracy: number
      records: ListeningTrainingRecord[]
    }>(`/api/corpus/listening-training/modules/${encodeURIComponent(moduleId)}/records?limit=${limit}`),

  toggleListeningTrainingReview: (moduleId: string, question_id: number, in_review: boolean) =>
    apiRequest<{
      module_id: string
      question_id: number
      in_review: boolean
      persisted: boolean
    }>(`/api/corpus/listening-training/modules/${encodeURIComponent(moduleId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ question_id, in_review }),
    }),

  clearListeningTrainingProgress: (moduleId: string) =>
    apiRequest<{ module_id: string; cleared: number; persisted: boolean }>(
      `/api/corpus/listening-training/modules/${encodeURIComponent(moduleId)}/progress`,
      { method: 'DELETE' },
    ),

  getCorpusAudioUrl: (word: string, accent: 'uk' | 'us' = 'uk') =>
    `${API_BASE}/api/corpus/audio?word=${encodeURIComponent(word)}&accent=${accent}`,

  // Speaking
  getSpeakingQuestions: (params?: { module?: string; tag?: string; topic?: string; q?: string }) => {
    const qs = new URLSearchParams()
    if (params?.module) qs.set('module', params.module)
    if (params?.tag) qs.set('tag', params.tag)
    if (params?.topic) qs.set('topic', params.topic)
    if (params?.q) qs.set('q', params.q)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiRequest<{
      questions: SpeakingQuestion[]
      modules: Array<'Part 1' | 'Part 2' | 'Part 3'>
      tags: string[]
      topics: string[]
    }>(`/api/speaking/questions${suffix}`)
  },

  createSpeakingSet: (question_ids: string[], title?: string) =>
    apiRequest<{
      status: string
      set: {
        id: number
        title: string
        createdAt: string
        questions: Array<{
          id: number
          module: string
          topic: string
          title: string
          sub_questions_json: string[]
          sample_answer: string
        }>
      }
    }>('/api/speaking/sets', {
      method: 'POST',
      body: JSON.stringify({ question_ids, title }),
    }),

  // Core Exam Runner
  getTestDetail: (testId: number, sectionId?: number | null) => {
    const qs = new URLSearchParams()
    if (sectionId) qs.set('section_id', String(sectionId))
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiRequest<ExamTestDetail>(`/api/tests/${testId}${suffix}`)
  },

  saveTestDraft: (testId: number, payload: { section_id?: number | null; elapsed_seconds: number; answers: Record<string, string> }) =>
    apiRequest<{ status: string }>(`/api/tests/${testId}/draft`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitTestAttempt: (
    testId: number,
    payload: {
      student_name?: string
      mode?: string
      section_id?: number | null
      duration_seconds: number
      answers: Record<string, string>
    },
  ) =>
    apiRequest<SubmitExamResponse>(`/api/tests/${testId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}
