export type ProgressStatus = '未开始' | '练习中' | '已完成'

export interface FilterGroup {
  label: string
  options: string[]
}

export interface QuestionItem {
  id: string
  label: string
  type?: string
  scene?: string
  status: ProgressStatus
  testId?: number
  sectionId?: number
  audioExists?: boolean
}

export interface TestGroup {
  id: string
  testId?: number
  title: string
  parts: {
    id: string
    sectionId?: number
    title: string
    scene?: string
    items: QuestionItem[]
  }[]
}

export interface BookGroup {
  id: string
  bookNumber?: number
  title: string
  subtitle: string
  tests: TestGroup[]
}

export interface CorpusChapter {
  id: string
  title: string
  theme: string
  tooltip: string
  totalWords?: number
  masteredWords?: number
  learningWords?: number
  progressPercent?: number
}

export interface WordBook {
  id: string
  chapterId?: string
  category?: string
  seriesId?: string | null
  seriesTitle?: string | null
  title: string
  tag: string
  bandTag?: string | null
  rationale: string
  note?: string | null
  total: number
  seededCount?: number
  mastered: number
  learning: number
  overTarget?: number
  unlearned?: number
  targetAccuracy: number
  myAccuracy?: number | null
  recentTestCount?: number
  lastTestAt?: string | null
  isHero?: boolean
}

export interface ReadingSentenceCategory {
  value: string
  label: string
  hint?: string
}

export interface ReadingSentencePhrase {
  id: string
  text: string
  meaning_zh: string
  category: string
}

export interface ReadingParagraphSentence {
  id: string
  text_en: string
  text_zh: string
  is_topic: boolean
}

export interface ReadingParagraphHeadingOption {
  id: string
  text_en: string
  text_zh: string
  is_correct: boolean
}

export interface CorpusWordExtra {
  question_mode?:
    | 'ch2_paraphrase'
    | 'ch3_audio_choice'
    | 'read_vocab_choice'
    | 'read_paraphrase'
    | 'read_tfng_exam'
    | 'read_sentence_split'
    | 'read_paragraph_heading'
  pos?: string
  source?: string
  exam_point?: string
  audio_text?: string
  prompt_en?: string
  options?: string[]
  correct_option?: string
  explanation_zh?: string
  context_hint?: string
  scene?: string
  options_zh?: string[]
  correct_meaning_zh?: string
  // F/NG judgment fields
  passage_en?: string
  passage_zh?: string
  statement_en?: string
  statement_zh?: string
  key_evidence?: string
  // Long sentence意群 split fields
  sentence_en?: string
  sentence_zh?: string
  whole_sentence_hint?: string
  categories?: ReadingSentenceCategory[]
  phrases?: ReadingSentencePhrase[]
  // Paragraph heading analysis fields
  paragraph_hint?: string
  sentences?: ReadingParagraphSentence[]
  headings?: ReadingParagraphHeadingOption[]
}

export interface CorpusWord {
  id: number
  book_id: string
  book_title?: string
  chapter_id?: string
  word: string
  phonetic?: string | null
  meaning_zh: string
  example_sentence?: string | null
  source_section_id?: number | null
  extra_json?: CorpusWordExtra
  progress_status?: 'unlearned' | 'learning' | 'over_target' | 'mastered'
  correct_count?: number
  wrong_count?: number
  in_error_book?: boolean
}

export interface CorpusStatusCounts {
  all: number
  unlearned: number
  learning: number
  over_target: number
  mastered: number
}

export interface CorpusTestRecordItem {
  word_id: number
  word: string
  phonetic?: string | null
  meaning_zh: string
  example_sentence?: string | null
  user_spelling: string
  expected_answer?: string
  is_correct: boolean
}

export interface CorpusTestRecord {
  id: number | string
  book_id: string
  scope: 'resume' | 'all' | 'learned'
  word_count: number
  correct_count: number
  accuracy: number
  duration_seconds: number
  created_at: string
  items: CorpusTestRecordItem[]
}

export interface ListeningTrainingOption {
  id: string
  text: string
  pos: string
  definition_zh: string
  is_correct: boolean
  error_reason?: string
}

export interface ListeningTrainingQuestion {
  id: number
  module_id: string
  code: string
  stem_source: string
  word_limit: string
  stem_content: string
  stem_definition: string
  prompt_question?: string
  keywords: string[]
  prediction_hint: string
  options: ListeningTrainingOption[]
  explanation_zh: string
  audio_text?: string | null
  progress_status?: 'new' | 'learning' | 'mastered'
  correct_count?: number
  wrong_count?: number
  in_review?: boolean
  last_selected_ids?: string[]
  last_result_status?: number
}

export interface ListeningTrainingModule {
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
  masteredCount: number
  learningCount: number
  newCount: number
  todayReviewCount: number
  progressPercent: number
  myAccuracy?: number | null
  recentRecordCount?: number
  lastPracticedAt?: string | null
}

export interface ListeningTrainingGroup {
  id: string
  title: string
  intro: string
  modules: ListeningTrainingModule[]
}

export interface ListeningTrainingOptionVerdict {
  id: string
  text: string
  pos: string
  definition_zh: string
  is_correct: boolean
  error_reason?: string
  state: 'correct' | 'wrong' | 'missed' | 'unselected'
}

export interface ListeningTrainingGradedItem {
  question_id: number
  code: string
  stem_source: string
  stem_content: string
  selected_option_ids: string[]
  correct_option_ids: string[]
  result_status: 1 | 2 | 3
  is_correct: boolean
  explanation_zh: string
  prediction_hint: string
  option_verdicts: ListeningTrainingOptionVerdict[]
}

export interface ListeningTrainingRecord {
  id: number | string
  module_id: string
  mode: 'learn' | 'exam'
  question_count: number
  correct_count: number
  partial_count: number
  accuracy: number
  duration_seconds: number
  created_at: string
  items: ListeningTrainingGradedItem[]
}

export interface SpeakingQuestion {
  id: string
  numericId?: number
  code?: string
  module: 'Part 1' | 'Part 2' | 'Part 3'
  topic: string
  tag?: string
  title: string
  isNew: boolean
  subQuestions?: string[]
  sampleAnswer?: string
}

export interface MembershipPlan {
  term: string
  price: string
  days?: number
  amount_cny?: number
  note?: string
}

export interface MembershipTier {
  id: string
  name: string
  description: string
  plans: MembershipPlan[]
}

export interface UserMembership {
  id: number
  tier_id: string
  tier_name: string
  plan_term: string
  amount_cny: number
  status: string
  starts_at: string
  expires_at: string
}

export interface PlatformUser {
  id: number
  username: string
  phone?: string | null
  email?: string | null
  display_name: string
  role: string
  target_band: number
  memberships: UserMembership[]
  is_vip: boolean
}

export interface ExamQuestion {
  id: number
  test_id?: number
  section_id: number
  group_id: number
  question_number: number
  display_number?: number
  question_type: string
  prompt_text: string
  options_json: Array<{ key?: string; text?: string; min_words?: number; task_type?: string }>
  points: number
  correct_answer?: string
  accepted_answers?: string[]
  explanation_zh?: string
}

export interface ExamQuestionGroup {
  id: number
  section_id: number
  group_order: number
  question_start: number
  question_end: number
  group_type: string
  instructions: string
  group_title?: string | null
  shared_content_json?: {
    headers?: string[]
    rows?: Array<string[] | { label?: string; text?: string }>
    example?: { label?: string; value?: string }
    box_options?: Array<{ key: string; text: string }>
    passage_title?: string
    passage_subtitle?: string
    passage_paragraphs?: Array<{ label?: string; text: string }>
  }
  diagram_url?: string | null
  questions: ExamQuestion[]
}

export type JijingSkillSubject = 'listening' | 'reading' | 'writing'

export interface JijingPartSkillItem {
  id: number
  rank: number
  subject: JijingSkillSubject
  title: string
  part: string
  scene: string
  questionType: string
  questionCount: number
  testId: number | null
  sectionId: number | null
  hitFrequency: number
  status: ProgressStatus
}

export interface JijingExamPart {
  partNumber: number
  label: string
  title: string
  hitFrequency: number
  totalQuestions: number
  listening: JijingPartSkillItem
  reading: JijingPartSkillItem
  writing: JijingPartSkillItem
  completedSubjects: number
  totalSubjects: number
  status: ProgressStatus
}

export interface JijingPartsCatalogResponse {
  totalParts: number
  completedParts: number
  totalItems: number
  completedItems: number
  updatedAt: string
  parts: JijingExamPart[]
}

export interface ExamSubjectBreakdown {
  subject: JijingSkillSubject
  label: string
  section_id: number
  test_id: number
  title: string
  score: number
  total_questions: number
  band_score: number
  word_count?: number | null
  min_words?: number | null
  evaluation_tier: string
  evaluation_feedback: string
}

export interface ExamSection {
  id: number
  test_id?: number
  section_number: number
  section_subject?: 'listening' | 'reading' | 'writing' | 'speaking'
  section_subject_label?: string
  jijing_item_id?: number
  jijing_item_title?: string
  jijing_part_label?: string
  title?: string | null
  exam_dates?: string | null
  audio_exists?: boolean
  audio_stream_url: string
  page_image_urls: string[]
  groups: ExamQuestionGroup[]
}

export interface ExamTestDetail {
  id: number
  part_number?: number
  book_id?: number
  book_number?: number
  book_code?: string
  book_title?: string
  test_number?: number
  title: string
  module?: 'listening' | 'reading' | 'writing' | 'speaking' | 'mixed'
  subject?: string
  is_mixed_exam?: boolean
  total_questions: number
  sections: ExamSection[]
  saved_draft?: {
    answers_json: Record<string, string>
    elapsed_seconds: number
    updated_at: string
  } | null
}

export interface GradedQuestionResult {
  question_id: number
  question_number: number
  user_answer: string
  correct_answer: string
  accepted_answers: string[]
  is_correct: boolean
  explanation_zh: string
}

export interface SubmitExamResponse {
  attempt_id?: number | null
  attempt_ids?: number[]
  part_number?: number
  set_id?: number
  submitted_at?: string
  test_id?: number
  test_title?: string
  title?: string
  score: number
  total_questions: number
  band_score: number
  evaluation_tier: string
  evaluation_feedback: string
  question_results: GradedQuestionResult[]
  subject_breakdown?: ExamSubjectBreakdown[]
  sections_review?: Array<{
    id: number
    section_number: number
    title?: string
    section_subject?: string
    section_subject_label?: string
    transcript_html?: string | null
  }>
}
