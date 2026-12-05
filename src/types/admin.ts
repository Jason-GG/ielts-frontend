export type AdminRole = 'admin' | 'campus_admin' | 'tutor'

export type AdminModuleKey =
  | 'clazz'
  | 'teacher'
  | 'student'
  | 'record'
  | 'homework'
  | 'paper'
  | 'schoolExam'
  | 'campus'
  | 'licensePool'
  | 'mockQuota'
  | 'branding'

export interface TeacherPermissions {
  can_authorize: boolean
  can_add_student: boolean
  can_manage_papers: boolean
}

export interface StudentSkillScores {
  overall?: number | null
  listening?: number | null
  reading?: number | null
  writing?: number | null
  speaking?: number | null
}

export interface StudentAiPermissions {
  speaking_ai: boolean
  writing_ai: boolean
}

export interface HomeworkControls {
  show_correct_answer: boolean
  show_explanation: boolean
  show_transcript: boolean
  anti_cheat_screen_switch: boolean
}

export interface SchoolExamControls {
  show_correct_answer: boolean
  show_explanation: boolean
  show_transcript: boolean
}

export interface AdminUserProfile {
  id: number
  username: string
  display_name: string
  role: string
  phone?: string | null
  email?: string | null
  institution_id?: number | null
  institution_name?: string | null
  permissions?: TeacherPermissions
  is_active?: boolean
}

export interface AdminInstitution {
  id: number
  name: string
  code: string
  contact_name: string
  contact_phone: string
  contact_email?: string | null
  status: 'active' | 'disabled'
  teacher_count: number
  student_count: number
  class_count: number
  license_total: number
  license_used: number
  mock_quota_total: number
  mock_quota_used: number
  notes?: string | null
  created_at: string
}

export interface AdminBranding {
  institution_id?: number | null
  brand_name: string
  subtitle: string
  logo_url: string
  favicon_url: string
  footer_text: string
  custom_domain: string
  sidebar_promo_enabled: boolean
  sidebar_promo_title: string
  sidebar_promo_desc: string
  sidebar_promo_link: string
  sidebar_promo_cta?: string
  updated_at?: string | null
}

export interface AdminMeResponse {
  user: AdminUserProfile
  institution?: AdminInstitution | null
  institutions?: AdminInstitution[]
  branding?: AdminBranding | null
}

export interface AdminDashboardSummary {
  total_classes: number
  total_teachers: number
  total_students: number
  authorized_students: number
  unauthorized_students: number
  expired_students: number
  total_records: number
  total_homework: number
  homework_completion_rate: number
  total_papers: number
  total_school_exams: number
  license_total: number
  license_used: number
  license_remaining: number
  mock_quota_total: number
  mock_quota_used: number
  mock_quota_remaining: number
  institution_count: number
}

export interface AdminClassTeacherRef {
  id: number
  display_name: string
  username?: string
}

export interface AdminClass {
  id: number
  institution_id?: number | null
  name: string
  description: string
  status: 'active' | 'dissolved' | 'archived'
  teacher_ids: number[]
  teachers: AdminClassTeacherRef[]
  student_count: number
  created_at: string
  updated_at?: string | null
}

export interface AdminClassMember {
  id: number
  username: string
  display_name: string
  english_name?: string | null
  phone?: string | null
  email?: string | null
  target_band: number
  auth_status: 'authorized' | 'unauthorized' | 'expired'
  auth_expires_at?: string | null
  joined_at?: string | null
  attempt_count?: number
  status: 'active' | 'disabled'
}

export interface AdminClassDetail {
  clazz: AdminClass
  students: AdminClassMember[]
  total_students: number
}

export interface AdminTeacher {
  id: number
  institution_id?: number | null
  username: string
  display_name: string
  phone?: string | null
  email?: string | null
  role: 'campus_admin' | 'tutor' | string
  status: 'active' | 'disabled'
  is_active: boolean
  permissions: TeacherPermissions
  class_count: number
  student_count: number
  created_at: string
}

export type StudentAuthStatus = 'authorized' | 'unauthorized' | 'expired'

export interface AdminStudent {
  id: number
  institution_id?: number | null
  username: string
  display_name: string
  english_name?: string | null
  phone?: string | null
  email?: string | null
  target_band: number
  base_scores?: StudentSkillScores
  target_scores?: StudentSkillScores
  ai_permissions?: StudentAiPermissions
  status: 'active' | 'disabled'
  is_active: boolean
  auth_status: StudentAuthStatus
  auth_expires_at?: string | null
  license_batch_id?: number | null
  teacher_id?: number | null
  teacher_ids?: number[]
  teacher_name?: string | null
  teachers?: Array<{ id: number; display_name: string; username?: string }>
  class_ids: number[]
  class_names: string[]
  attempt_count: number
  avg_band?: number | null
  last_login_at?: string | null
  last_active_at?: string | null
  notes?: string | null
  created_at: string
}

export interface AdminStudentCounts {
  all: number
  authorized: number
  unauthorized: number
  expired: number
}

export interface StudentTrendSeries {
  name: string
  points: Array<number | null>
}

export interface StudentWeeklyBankRow {
  subject: string
  part: string
  attempts: number
  questions: number
  avg_accuracy: number
  avg_duration: number
}

export interface StudentCorpusRecord {
  id?: number
  book_id: string
  book_title: string
  subject: string
  word_count: number
  correct_count: number
  accuracy: number
  duration_seconds: number
  created_at: string
}

export interface StudentAnalyticsBundle {
  weeks: string[]
  part_trends: StudentTrendSeries[]
  question_type_trends: StudentTrendSeries[]
  this_week_bank: StudentWeeklyBankRow[]
  this_week_corpus: StudentCorpusRecord[]
}

export interface AdminStudentProfile {
  student: AdminStudent
  classes: Array<{ id: number; name: string }>
  teachers: Array<{ id: number; display_name: string }>
  recent_records: AdminRecord[]
  mock_records: AdminRecord[]
  homework: StudentHomeworkItem[]
  corpus_records: StudentCorpusRecord[]
  analytics: StudentAnalyticsBundle
}

export interface AdminRecord {
  id: number
  student_id: number
  student_name: string
  student_username?: string
  student_english_name?: string | null
  class_names: string[]
  test_id?: number | null
  section_id?: number | null
  section_number?: number | null
  part_label?: string
  test_title: string
  subject: 'listening' | 'reading' | 'writing' | 'speaking' | 'mixed' | string
  record_kind?: 'practice' | 'mock' | string
  practice_type?: 'single_part' | 'single_subject' | 'three_subjects' | string
  source_type?: 'cambridge' | 'jijing' | string
  scene?: string | null
  question_type?: string | null
  speaking_part?: string | null
  speaking_topic?: string | null
  audio_url?: string | null
  mock_exam_name?: string | null
  writing_status?: string | null
  writing_dimensions?: Record<string, number>
  score: number
  total_questions: number
  accuracy: number
  band_score: number | null
  teacher_band_score?: number | null
  teacher_feedback?: string | null
  graded_by?: string | null
  graded_at?: string | null
  duration_seconds: number
  submitted_at: string
}

export interface AdminRecordSheetItem {
  question_id: number
  question_number: number
  question_type?: string
  prompt_text: string
  user_answer: string
  correct_answer: string
  is_correct: boolean | null
  word_count?: number | null
  explanation_zh?: string | null
}

export interface AdminRecordSheet {
  record: AdminRecord
  items: AdminRecordSheetItem[]
}

export interface HomeworkResourceOption {
  resource_type: 'test' | 'corpus_book' | 'listening_training' | 'custom_paper' | string
  resource_id: string
  title: string
  subject: string
  category?: string
  subtitle?: string
  test_id?: number | null
  section_id?: number | null
  total_words?: number
  question_count?: number
}

export interface AdminHomework {
  id: number
  institution_id?: number | null
  title: string
  description: string
  subject: string
  homework_category: 'bank' | 'corpus'
  homework_type: string
  exam_category?: string
  corpus_subject?: string | null
  controls: HomeworkControls
  resource_type: string
  resource_id: string
  resource_title: string
  teacher_id?: number | null
  teacher_name?: string | null
  target_type: 'class' | 'students' | string
  target_class_ids: number[]
  target_class_names: string[]
  target_student_ids: number[]
  due_at?: string | null
  status: 'active' | 'closed' | 'draft' | string
  total_assigned: number
  completed_count: number
  graded_count: number
  total_screen_switches: number
  created_at: string
}

export interface AdminHomeworkSubmission {
  id: number
  homework_id: number
  student_id: number
  student_name: string
  student_english_name?: string | null
  student_username?: string
  class_name?: string | null
  status: 'pending' | 'in_progress' | 'submitted' | 'graded' | string
  score?: number | null
  accuracy?: number | null
  band_score?: number | null
  screen_switch_count: number
  lock_count: number
  progress_percent: number
  teacher_comment?: string | null
  submitted_at?: string | null
  graded_at?: string | null
  attempt_id?: number | null
}

export interface AdminHomeworkSummary {
  total: number
  not_started: number
  in_progress: number
  completed: number
  overdue_unsubmitted: number
  total_screen_switches: number
}

export interface AdminHomeworkDetailBundle {
  homework: AdminHomework
  submissions: AdminHomeworkSubmission[]
  summary: AdminHomeworkSummary
}

export interface StudentHomeworkItem {
  id: number
  homework_id: number
  title: string
  description?: string
  subject: string
  homework_category?: string
  homework_type?: string
  resource_type: string
  resource_id: string
  resource_title: string
  teacher_name?: string | null
  class_name?: string | null
  due_at?: string | null
  status: 'pending' | 'in_progress' | 'submitted' | 'graded' | string
  score?: number | null
  accuracy?: number | null
  band_score?: number | null
  screen_switch_count?: number
  progress_percent?: number
  teacher_comment?: string | null
  submitted_at?: string | null
  test_id?: number | null
  section_id?: number | null
}

export interface AdminPaperSectionOption {
  id: number
  test_id: number
  test_title: string
  book_title: string
  subject: 'listening' | 'reading' | 'writing' | string
  section_number: number
  title: string
  question_count: number
}

export interface AdminPaperTestUnit {
  name: string
  enabled: boolean
  section_ids: number[]
}

export interface AdminPaper {
  id: number
  institution_id?: number | null
  title: string
  description: string
  paper_mode: 'three_subjects' | 'single'
  exam_type: 'Academic' | 'General' | string
  subject: string
  test_name: string
  tests: AdminPaperTestUnit[]
  section_ids: number[]
  sections: AdminPaperSectionOption[]
  total_questions: number
  is_enabled: boolean
  creator_name?: string | null
  created_at: string
  updated_at?: string | null
}

export interface AdminSchoolExam {
  id: number
  institution_id?: number | null
  title: string
  exam_type: 'Academic' | 'General' | 'full_mock' | 'listening' | 'reading' | 'writing' | 'placement' | string
  subject: string
  source_type: string
  content_mode: string
  paper_id?: number | null
  test_id?: number | null
  paper_title: string
  target_class_ids: number[]
  target_class_names: string[]
  start_time?: string | null
  end_time?: string | null
  duration_minutes: number
  anti_cheat_enabled: boolean
  lock_on_switch_limit: boolean
  switch_limit: number
  controls: SchoolExamControls
  status: 'draft' | 'scheduled' | 'published' | 'ongoing' | 'completed' | 'closed' | string
  candidate_count: number
  completed_count: number
  avg_band?: number | null
  creator_name?: string | null
  notes?: string | null
  created_at: string
}

export interface AdminSchoolExamCandidate {
  id: number
  student_id: number
  student_name: string
  student_english_name?: string | null
  student_username?: string
  class_name?: string | null
  status: 'registered' | 'not_started' | 'in_progress' | 'submitted' | 'graded' | string
  screen_switch_count: number
  lock_count: number
  listening_score?: number | null
  listening_total?: number | null
  listening_band?: number | null
  reading_score?: number | null
  reading_total?: number | null
  reading_band?: number | null
  writing_band?: number | null
  speaking_band?: number | null
  overall_band?: number | null
  started_at?: string | null
  submitted_at?: string | null
}

export interface AdminLicenseBatch {
  id: number
  institution_id?: number | null
  institution_name?: string | null
  batch_name: string
  pool_type: 'exclusive' | 'shared' | string
  pool_category: 'shared' | 'exclusive'
  membership_tier?: string
  source?: string
  total_seats: number
  used_seats: number
  unactivated_count: number
  duration_days: number
  expires_at?: string | null
  status: 'active' | 'exhausted' | 'expired' | 'disabled' | string
  effective_status: 'active' | 'exhausted' | 'expired' | 'disabled' | string
  notes?: string | null
  created_at: string
}

export interface AdminLicenseCategoryStats {
  total: number
  authorized: number
  unauthorized: number
  unactivated: number
  active_batches: number
  expired_batches: number
}

export interface AdminLicensePoolSummary {
  total_count: number
  used_count: number
  remaining_count: number
  available_count: number
  active_batches: number
  expired_batches: number
  shared: AdminLicenseCategoryStats
  exclusive: AdminLicenseCategoryStats
}

export interface AdminMockQuotaBatch {
  id: number
  institution_id?: number | null
  institution_name?: string | null
  batch_name: string
  source?: string
  total_quota: number
  used_quota: number
  expires_at?: string | null
  status: 'active' | 'exhausted' | 'expired' | 'disabled' | string
  notes?: string | null
  created_at: string
}

export interface BatchImportStudentRow {
  display_name: string
  english_name?: string
  username: string
  phone?: string
  email?: string
  password?: string
  target_band?: number
}
