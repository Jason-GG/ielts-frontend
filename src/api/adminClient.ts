import { getAuthToken } from './client'
import type {
  AdminBranding,
  AdminClass,
  AdminClassDetail,
  AdminClassMember,
  AdminDashboardSummary,
  AdminHomework,
  AdminHomeworkDetailBundle,
  AdminHomeworkSubmission,
  AdminInstitution,
  AdminLicenseBatch,
  AdminLicensePoolSummary,
  AdminMeResponse,
  AdminMockQuotaBatch,
  AdminPaper,
  AdminPaperSectionOption,
  AdminRecord,
  AdminRecordSheet,
  AdminRecordSheetItem,
  AdminRole,
  AdminSchoolExam,
  AdminSchoolExamCandidate,
  AdminStudent,
  AdminStudentCounts,
  AdminStudentProfile,
  AdminTeacher,
  AdminUserProfile,
  BatchImportStudentRow,
  HomeworkControls,
  HomeworkResourceOption,
  SchoolExamControls,
  StudentAiPermissions,
  StudentAuthStatus,
  StudentHomeworkItem,
  StudentSkillScores,
  TeacherPermissions,
} from '../types/admin'

const API_BASE = import.meta.env.VITE_API_BASE || ''

type RawObj = Record<string, unknown>

function asObj(value: unknown): RawObj {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as RawObj) : {}
}

function asStr(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return fallback
}

function asNullableStr(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  return asStr(value)
}

function asNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && !Number.isNaN(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (!Number.isNaN(parsed)) return parsed
  }
  return fallback
}

function asNullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isNaN(parsed) ? null : parsed
}

function asBool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string') {
    const lower = value.toLowerCase()
    if (lower === 'true' || lower === '1' || lower === 'active' || lower === 'enabled') return true
    if (lower === 'false' || lower === '0' || lower === 'disabled') return false
  }
  return fallback
}

function extractList(raw: unknown, keys: string[]): RawObj[] {
  if (Array.isArray(raw)) return raw.map(asObj)
  const obj = asObj(raw)
  for (const key of keys) {
    if (Array.isArray(obj[key])) {
      return (obj[key] as unknown[]).map(asObj)
    }
  }
  return []
}

function buildQueryString(params?: Record<string, string | number | boolean | null | undefined>): string {
  if (!params) return ''
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v))
    }
  }
  const str = qs.toString()
  return str ? `?${str}` : ''
}

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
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
  const res = await fetch(url, {
    ...init,
    headers,
  })

  if (!res.ok) {
    console.error(`[IELTS Admin API <-] ${res.status} ${method} ${url}`)
    let errMsg = `请求失败 (${res.status})`
    try {
      const body = await res.json()
      if (body?.detail) {
        errMsg = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
      } else if (body?.message) {
        errMsg = String(body.message)
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg)
  }

  if (res.status === 204) {
    return {} as T
  }
  return (await res.json()) as T
}

function normalizePermissions(raw: unknown): TeacherPermissions {
  const p = asObj(raw)
  return {
    can_authorize: asBool(p.can_authorize ?? p.authorize ?? p.canAuthorize, true),
    can_add_student: asBool(p.can_add_student ?? p.add_student ?? p.canAddStudent, true),
    can_manage_papers: asBool(p.can_manage_papers ?? p.manage_papers ?? p.canManagePapers, true),
  }
}

function normalizeInstitution(raw: RawObj): AdminInstitution {
  const statusStr = asStr(raw.status, asBool(raw.is_active, true) ? 'active' : 'disabled')
  return {
    id: asNum(raw.id),
    name: asStr(raw.name || raw.institution_name || raw.title, '未命名机构'),
    code: asStr(raw.code || raw.institution_code, `INST-${asNum(raw.id)}`),
    contact_name: asStr(raw.contact_name || raw.admin_name || raw.owner_name, ''),
    contact_phone: asStr(raw.contact_phone || raw.phone, ''),
    contact_email: asNullableStr(raw.contact_email || raw.email),
    status: statusStr === 'disabled' ? 'disabled' : 'active',
    teacher_count: asNum(raw.teacher_count ?? raw.teachers_count),
    student_count: asNum(raw.student_count ?? raw.students_count),
    class_count: asNum(raw.class_count ?? raw.classes_count),
    license_total: asNum(raw.license_total ?? raw.total_seats),
    license_used: asNum(raw.license_used ?? raw.used_seats),
    mock_quota_total: asNum(raw.mock_quota_total ?? raw.total_mock_quota),
    mock_quota_used: asNum(raw.mock_quota_used ?? raw.used_mock_quota),
    notes: asNullableStr(raw.notes || raw.description),
    created_at: asStr(raw.created_at),
  }
}

function normalizeBranding(raw: RawObj): AdminBranding {
  const promo = asObj(raw.sidebar_promo)
  return {
    institution_id: asNullableNum(raw.institution_id),
    brand_name: asStr(raw.brand_name || raw.site_name || raw.name, '点对点教学管理平台'),
    subtitle: asStr(raw.subtitle || raw.slogan, '专业雅思机构与教师教务工作台'),
    logo_url: asStr(raw.logo_url || raw.logo),
    favicon_url: asStr(raw.favicon_url || raw.favicon),
    footer_text: asStr(raw.footer_text || raw.copyright, '© 点对点英语学习网 · 教学管理平台'),
    custom_domain: asStr(raw.custom_domain || raw.domain),
    sidebar_promo_enabled: asBool(raw.sidebar_promo_enabled ?? raw.promo_enabled ?? promo.enabled, false),
    sidebar_promo_title: asStr(raw.sidebar_promo_title ?? raw.promo_title ?? promo.title, '2026 雅思冲刺班招生中'),
    sidebar_promo_desc: asStr(raw.sidebar_promo_desc ?? raw.promo_desc ?? promo.description ?? promo.desc, '名师 1v1 精批写作与口语模考，点击了解机构专属方案。'),
    sidebar_promo_link: asStr(raw.sidebar_promo_link ?? raw.promo_link ?? promo.link ?? promo.url),
    sidebar_promo_cta: asStr(raw.sidebar_promo_cta ?? raw.promo_cta ?? promo.cta, '了解详情'),
    updated_at: asNullableStr(raw.updated_at),
  }
}

function normalizeUserProfile(raw: RawObj): AdminUserProfile {
  return {
    id: asNum(raw.id),
    username: asStr(raw.username),
    display_name: asStr(raw.display_name || raw.name || raw.username, '管理员'),
    role: asStr(raw.role, 'tutor'),
    phone: asNullableStr(raw.phone),
    email: asNullableStr(raw.email),
    institution_id: asNullableNum(raw.institution_id ?? raw.campus_id),
    institution_name: asNullableStr(raw.institution_name ?? raw.campus_name),
    permissions: normalizePermissions(raw.permissions ?? raw.permissions_json),
    is_active: asBool(raw.is_active ?? (raw.status !== 'disabled'), true),
  }
}

function normalizeClass(raw: RawObj): AdminClass {
  const rawTeachers = Array.isArray(raw.teachers) ? raw.teachers.map(asObj) : []
  const teachers = rawTeachers.map((t) => ({
    id: asNum(t.id ?? t.teacher_id),
    display_name: asStr(t.display_name || t.name || t.username, '老师'),
    username: asStr(t.username),
  }))
  const teacherIds = Array.isArray(raw.teacher_ids)
    ? (raw.teacher_ids as unknown[]).map((id) => asNum(id)).filter((id) => id > 0)
    : teachers.map((t) => t.id).filter((id) => id > 0)
  const rawStatus = asStr(raw.status, 'active')
  return {
    id: asNum(raw.id),
    institution_id: asNullableNum(raw.institution_id),
    name: asStr(raw.name || raw.class_name, '未命名班级'),
    description: asStr(raw.description || raw.notes),
    status: rawStatus === 'dissolved' ? 'dissolved' : rawStatus === 'archived' ? 'archived' : 'active',
    teacher_ids: teacherIds,
    teachers,
    student_count: asNum(raw.student_count ?? raw.member_count ?? raw.students_count),
    created_at: asStr(raw.created_at),
    updated_at: asNullableStr(raw.updated_at),
  }
}

function normalizeAuthStatus(raw: RawObj): StudentAuthStatus {
  const val = asStr(raw.auth_status || raw.license_status || raw.authorization_status).toLowerCase()
  if (val === 'authorized' || val === 'active' || val === 'valid') return 'authorized'
  if (val === 'expired') return 'expired'
  if (val === 'unauthorized' || val === 'none' || val === 'revoked') return 'unauthorized'
  if (asBool(raw.is_authorized)) return 'authorized'
  return 'unauthorized'
}

function normalizeClassMember(raw: RawObj): AdminClassMember {
  const accStatus = asStr(raw.account_status || raw.status, asBool(raw.is_active, true) ? 'active' : 'disabled')
  const isActive = accStatus !== 'disabled' && accStatus !== 'inactive'
  return {
    id: asNum(raw.id ?? raw.student_id ?? raw.user_id),
    username: asStr(raw.username),
    display_name: asStr(raw.display_name || raw.name || raw.username, '学生'),
    english_name: asNullableStr(raw.english_name),
    phone: asNullableStr(raw.phone),
    email: asNullableStr(raw.email),
    target_band: asNum(raw.target_band, 7.0),
    auth_status: normalizeAuthStatus(raw),
    auth_expires_at: asNullableStr(raw.auth_expires_at ?? raw.license_expires_at ?? raw.expires_at),
    joined_at: asNullableStr(raw.joined_at ?? raw.created_at),
    attempt_count: asNum(raw.attempt_count ?? raw.records_count),
    status: isActive ? 'active' : 'disabled',
  }
}

function normalizeSkillScores(raw: unknown): StudentSkillScores {
  const o = asObj(raw)
  return {
    overall: asNullableNum(o.overall),
    listening: asNullableNum(o.listening),
    reading: asNullableNum(o.reading),
    writing: asNullableNum(o.writing),
    speaking: asNullableNum(o.speaking),
  }
}

function normalizeAiPermissions(raw: unknown): StudentAiPermissions {
  const o = asObj(raw)
  return {
    speaking_ai: asBool(o.speaking_ai, true),
    writing_ai: asBool(o.writing_ai, true),
  }
}

function normalizeTeacher(raw: RawObj): AdminTeacher {
  const accStatus = asStr(raw.account_status || raw.status, asBool(raw.is_active, true) ? 'active' : 'disabled')
  const isActive = accStatus !== 'disabled' && accStatus !== 'inactive'
  return {
    id: asNum(raw.id ?? raw.user_id),
    institution_id: asNullableNum(raw.institution_id),
    username: asStr(raw.username),
    display_name: asStr(raw.display_name || raw.name || raw.username, '教师'),
    phone: asNullableStr(raw.phone),
    email: asNullableStr(raw.email),
    role: asStr(raw.role, 'tutor'),
    status: isActive ? 'active' : 'disabled',
    is_active: isActive,
    permissions: normalizePermissions(raw.permissions ?? raw.permissions_json ?? raw),
    class_count: asNum(raw.class_count ?? raw.classes_count),
    student_count: asNum(raw.student_count ?? raw.students_count),
    created_at: asStr(raw.created_at),
  }
}

function normalizeStudent(raw: RawObj): AdminStudent {
  const accStatus = asStr(raw.account_status || raw.status, asBool(raw.is_active, true) ? 'active' : 'disabled')
  const isActive = accStatus !== 'disabled' && accStatus !== 'inactive'
  const rawClasses = Array.isArray(raw.classes) ? raw.classes.map(asObj) : []
  const rawTeachers = Array.isArray(raw.teachers) ? raw.teachers.map(asObj) : []
  const classIds = Array.isArray(raw.class_ids)
    ? (raw.class_ids as unknown[]).map((x) => asNum(x)).filter((x) => x > 0)
    : rawClasses.map((c) => asNum(c.id)).filter((x) => x > 0)
  const classNames = Array.isArray(raw.class_names)
    ? (raw.class_names as unknown[]).map((x) => asStr(x)).filter(Boolean)
    : rawClasses.map((c) => asStr(c.name)).filter(Boolean)
  const teachers = rawTeachers.map((t) => ({
    id: asNum(t.id),
    display_name: asStr(t.display_name || t.name || t.username, '老师'),
    username: asStr(t.username),
  }))
  const teacherIds = Array.isArray(raw.teacher_ids)
    ? (raw.teacher_ids as unknown[]).map((x) => asNum(x)).filter((x) => x > 0)
    : teachers.map((t) => t.id).filter((x) => x > 0)

  return {
    id: asNum(raw.id ?? raw.user_id ?? raw.student_id),
    institution_id: asNullableNum(raw.institution_id),
    username: asStr(raw.username),
    display_name: asStr(raw.display_name || raw.name || raw.username, '学生'),
    english_name: asNullableStr(raw.english_name),
    phone: asNullableStr(raw.phone),
    email: asNullableStr(raw.email),
    target_band: asNum(raw.target_band, 7.0),
    base_scores: normalizeSkillScores(raw.base_scores ?? raw.base_scores_json),
    target_scores: normalizeSkillScores(raw.target_scores ?? raw.target_scores_json),
    ai_permissions: normalizeAiPermissions(raw.ai_permissions ?? raw.ai_permissions_json),
    status: isActive ? 'active' : 'disabled',
    is_active: isActive,
    auth_status: normalizeAuthStatus(raw),
    auth_expires_at: asNullableStr(raw.auth_expires_at ?? raw.license_expires_at ?? raw.expires_at),
    license_batch_id: asNullableNum(raw.license_batch_id),
    teacher_id: asNullableNum(raw.teacher_id) ?? (teacherIds[0] ?? null),
    teacher_ids: teacherIds,
    teacher_name: asNullableStr(raw.teacher_name) ?? (teachers.length > 0 ? teachers.map((t) => t.display_name).join('、') : null),
    teachers,
    class_ids: classIds,
    class_names: classNames,
    attempt_count: asNum(raw.attempt_count ?? raw.records_count),
    avg_band: asNullableNum(raw.avg_band),
    last_login_at: asNullableStr(raw.last_login_at),
    last_active_at: asNullableStr(raw.last_active_at ?? raw.latest_attempt_at),
    notes: asNullableStr(raw.notes),
    created_at: asStr(raw.created_at),
  }
}

function normalizeRecord(raw: RawObj): AdminRecord {
  const score = asNum(raw.score ?? raw.correct_count)
  const total = asNum(raw.total_questions ?? raw.total, 0)
  const accuracy =
    raw.accuracy !== undefined && raw.accuracy !== null
      ? asNum(raw.accuracy)
      : total > 0
        ? Math.round((score / total) * 100)
        : 0
  const secNum = asNullableNum(raw.section_number)
  const rawDims = asObj(raw.writing_dimensions ?? raw.writing_dimensions_json)
  const dims: Record<string, number> = {}
  for (const [k, v] of Object.entries(rawDims)) {
    const n = asNullableNum(v)
    if (n !== null) dims[k] = n
  }
  return {
    id: asNum(raw.id ?? raw.attempt_id),
    student_id: asNum(raw.student_id ?? raw.user_id),
    student_name: asStr(raw.student_display_name || raw.student_name || raw.display_name || raw.username, '学生'),
    student_username: asStr(raw.student_username || raw.username),
    student_english_name: asNullableStr(raw.student_english_name),
    class_names: Array.isArray(raw.class_names)
      ? (raw.class_names as unknown[]).map((c) => asStr(c)).filter(Boolean)
      : raw.class_name
        ? [asStr(raw.class_name)]
        : [],
    test_id: asNullableNum(raw.test_id),
    section_id: asNullableNum(raw.section_id),
    section_number: secNum,
    part_label: asStr(raw.part_label || raw.speaking_part || (secNum ? `P${secNum}` : '整套')),
    test_title: asStr(raw.mock_exam_name || raw.test_title || raw.title || raw.paper_title, '雅思练习记录'),
    subject: asStr(raw.subject || raw.module, 'listening'),
    record_kind: asStr(raw.record_kind, 'practice'),
    practice_type: asStr(raw.practice_type, 'single_part'),
    source_type: asStr(raw.source_type, 'cambridge'),
    scene: asNullableStr(raw.scene),
    question_type: asNullableStr(raw.question_type),
    speaking_part: asNullableStr(raw.speaking_part),
    speaking_topic: asNullableStr(raw.speaking_topic),
    audio_url: asNullableStr(raw.audio_url),
    mock_exam_name: asNullableStr(raw.mock_exam_name),
    writing_status: asNullableStr(raw.writing_status),
    writing_dimensions: dims,
    score,
    total_questions: total,
    accuracy,
    band_score: asNullableNum(raw.band_score),
    teacher_band_score: asNullableNum(raw.teacher_band_score ?? raw.teacher_band ?? raw.graded_band_score),
    teacher_feedback: asNullableStr(raw.teacher_feedback ?? raw.feedback ?? raw.comment),
    graded_by: asNullableStr(raw.graded_by ?? raw.grader_name),
    graded_at: asNullableStr(raw.graded_at),
    duration_seconds: asNum(raw.duration_seconds),
    submitted_at: asStr(raw.submitted_at || raw.created_at),
  }
}

function normalizeHomework(raw: RawObj): AdminHomework {
  const targetClassIds = Array.isArray(raw.target_class_ids)
    ? (raw.target_class_ids as unknown[]).map((x) => asNum(x)).filter((x) => x > 0)
    : raw.class_id
      ? [asNum(raw.class_id)]
      : []
  const targetClassNames = Array.isArray(raw.target_class_names)
    ? (raw.target_class_names as unknown[]).map((x) => asStr(x)).filter(Boolean)
    : raw.class_name
      ? [asStr(raw.class_name)]
      : []
  const targetStudentIds = Array.isArray(raw.target_student_ids)
    ? (raw.target_student_ids as unknown[]).map((x) => asNum(x)).filter((x) => x > 0)
    : []
  const rawControls = asObj(raw.controls ?? raw.controls_json)
  const controls: HomeworkControls = {
    show_correct_answer: asBool(rawControls.show_correct_answer, true),
    show_explanation: asBool(rawControls.show_explanation, true),
    show_transcript: asBool(rawControls.show_transcript, true),
    anti_cheat_screen_switch: asBool(rawControls.anti_cheat_screen_switch, false),
  }
  const rType = asStr(raw.resource_type, 'test')
  const rawCat = asStr(raw.homework_category, rType === 'corpus_book' || rType === 'listening_training' ? 'corpus' : 'bank')

  return {
    id: asNum(raw.id),
    institution_id: asNullableNum(raw.institution_id),
    title: asStr(raw.title, '未命名作业'),
    description: asStr(raw.description || raw.instructions),
    subject: asStr(raw.subject, 'listening'),
    homework_category: rawCat === 'corpus' ? 'corpus' : 'bank',
    homework_type: asStr(raw.homework_type, rawCat === 'corpus' ? 'corpus_learn' : 'practice'),
    exam_category: asStr(raw.exam_category, 'Academic'),
    corpus_subject: asNullableStr(raw.corpus_subject),
    controls,
    resource_type: rType,
    resource_id: asStr(raw.resource_id ?? raw.test_id ?? raw.book_id),
    resource_title: asStr(raw.resource_title || raw.test_title || raw.title),
    teacher_id: asNullableNum(raw.teacher_id ?? raw.created_by),
    teacher_name: asNullableStr(raw.teacher_name ?? raw.creator_name),
    target_type: asStr(raw.target_type, targetClassIds.length > 0 ? 'class' : 'students'),
    target_class_ids: targetClassIds,
    target_class_names: targetClassNames,
    target_student_ids: targetStudentIds,
    due_at: asNullableStr(raw.due_at ?? raw.deadline),
    status: asStr(raw.status, 'active'),
    total_assigned: asNum(raw.total_assigned ?? raw.total_students ?? raw.submission_total),
    completed_count: asNum(raw.completed_count ?? raw.submitted_count),
    graded_count: asNum(raw.graded_count),
    total_screen_switches: asNum(raw.total_screen_switches),
    created_at: asStr(raw.created_at),
  }
}

function normalizeHomeworkSubmission(raw: RawObj): AdminHomeworkSubmission {
  return {
    id: asNum(raw.id ?? raw.submission_id),
    homework_id: asNum(raw.homework_id),
    student_id: asNum(raw.student_id ?? raw.user_id),
    student_name: asStr(raw.student_name || raw.display_name || raw.username, '学生'),
    student_english_name: asNullableStr(raw.student_english_name),
    student_username: asStr(raw.student_username || raw.username),
    class_name: asNullableStr(raw.class_name),
    status: asStr(raw.status, 'pending'),
    score: asNullableNum(raw.score),
    accuracy: asNullableNum(raw.accuracy),
    band_score: asNullableNum(raw.band_score),
    screen_switch_count: asNum(raw.screen_switch_count),
    lock_count: asNum(raw.lock_count),
    progress_percent: asNum(raw.progress_percent),
    teacher_comment: asNullableStr(raw.teacher_comment ?? raw.feedback ?? raw.comment),
    submitted_at: asNullableStr(raw.submitted_at),
    graded_at: asNullableStr(raw.graded_at),
    attempt_id: asNullableNum(raw.attempt_id),
  }
}

function normalizeStudentHomework(raw: RawObj): StudentHomeworkItem {
  return {
    id: asNum(raw.id ?? raw.submission_id),
    homework_id: asNum(raw.homework_id ?? raw.id),
    title: asStr(raw.title || raw.homework_title, '老师布置的作业'),
    description: asStr(raw.description || raw.instructions),
    subject: asStr(raw.subject, 'mixed'),
    resource_type: asStr(raw.resource_type, 'test'),
    resource_id: asStr(raw.resource_id ?? raw.test_id ?? raw.book_id),
    resource_title: asStr(raw.resource_title || raw.title),
    teacher_name: asNullableStr(raw.teacher_name),
    class_name: asNullableStr(raw.class_name),
    due_at: asNullableStr(raw.due_at ?? raw.deadline),
    status: asStr(raw.status, 'pending'),
    score: asNullableNum(raw.score),
    band_score: asNullableNum(raw.band_score),
    teacher_comment: asNullableStr(raw.teacher_comment ?? raw.feedback),
    submitted_at: asNullableStr(raw.submitted_at),
    test_id: asNullableNum(raw.test_id),
    section_id: asNullableNum(raw.section_id),
  }
}

function normalizePaperSection(raw: RawObj): AdminPaperSectionOption {
  return {
    id: asNum(raw.id ?? raw.section_id),
    test_id: asNum(raw.test_id),
    test_title: asStr(raw.test_title),
    book_title: asStr(raw.book_title),
    subject: asStr(raw.subject || raw.module, 'listening'),
    section_number: asNum(raw.section_number, 1),
    title: asStr(raw.title || raw.section_title, `Section ${asNum(raw.section_number, 1)}`),
    question_count: asNum(raw.question_count ?? raw.total_questions),
  }
}

function normalizePaper(raw: RawObj): AdminPaper {
  const sections = Array.isArray(raw.sections) ? raw.sections.map((s) => normalizePaperSection(asObj(s))) : []
  const sectionIds = Array.isArray(raw.section_ids)
    ? (raw.section_ids as unknown[]).map((x) => asNum(x)).filter((x) => x > 0)
    : sections.map((s) => s.id).filter((x) => x > 0)
  const rawTests = Array.isArray(raw.tests) ? raw.tests.map(asObj) : []
  const tests = rawTests.map((t, idx) => ({
    name: asStr(t.name, `Test ${idx + 1}`),
    enabled: asBool(t.enabled, true),
    section_ids: Array.isArray(t.section_ids) ? (t.section_ids as unknown[]).map((x) => asNum(x)) : sectionIds,
  }))
  const subj = asStr(raw.subject, 'mixed')
  const modeRaw = asStr(raw.paper_mode, subj === 'mixed' ? 'three_subjects' : 'single')
  return {
    id: asNum(raw.id),
    institution_id: asNullableNum(raw.institution_id),
    title: asStr(raw.title || raw.name, '自定义套题'),
    description: asStr(raw.description),
    paper_mode: modeRaw === 'three_subjects' ? 'three_subjects' : 'single',
    exam_type: asStr(raw.exam_type, 'Academic'),
    subject: subj,
    test_name: asStr(raw.test_name, tests[0]?.name || 'Test 1'),
    tests,
    section_ids: sectionIds,
    sections,
    total_questions: asNum(
      raw.total_questions,
      sections.reduce((acc, s) => acc + s.question_count, 0),
    ),
    is_enabled: asBool(raw.is_enabled ?? raw.is_active ?? (raw.status !== 'disabled' && raw.status !== 'archived'), true),
    creator_name: asNullableStr(raw.creator_name ?? raw.teacher_name),
    created_at: asStr(raw.created_at),
    updated_at: asNullableStr(raw.updated_at),
  }
}

function normalizeSchoolExam(raw: RawObj): AdminSchoolExam {
  const targetClassIds = Array.isArray(raw.target_class_ids)
    ? (raw.target_class_ids as unknown[]).map((x) => asNum(x)).filter((x) => x > 0)
    : Array.isArray(raw.class_ids)
      ? (raw.class_ids as unknown[]).map((x) => asNum(x)).filter((x) => x > 0)
      : []
  const rawClasses = Array.isArray(raw.classes) ? raw.classes.map(asObj) : []
  const targetClassNames = Array.isArray(raw.target_class_names)
    ? (raw.target_class_names as unknown[]).map((x) => asStr(x)).filter(Boolean)
    : Array.isArray(raw.class_names)
      ? (raw.class_names as unknown[]).map((x) => asStr(x)).filter(Boolean)
      : rawClasses.map((c) => asStr(c.name)).filter(Boolean)
  const rawCtrl = asObj(raw.controls ?? raw.controls_json)
  const controls: SchoolExamControls = {
    show_correct_answer: asBool(rawCtrl.show_correct_answer, true),
    show_explanation: asBool(rawCtrl.show_explanation, true),
    show_transcript: asBool(rawCtrl.show_transcript, true),
  }

  return {
    id: asNum(raw.id),
    institution_id: asNullableNum(raw.institution_id),
    title: asStr(raw.title || raw.name, '学校模考'),
    exam_type: asStr(raw.exam_type || raw.category, 'Academic'),
    subject: asStr(raw.subject, 'listening'),
    source_type: asStr(raw.source_type, 'cambridge'),
    content_mode: asStr(raw.content_mode, 'existing_set'),
    paper_id: asNullableNum(raw.paper_id),
    test_id: asNullableNum(raw.test_id),
    paper_title: asStr(raw.paper_title || raw.test_title || '标准模考试卷'),
    target_class_ids: targetClassIds,
    target_class_names: targetClassNames,
    start_time: asNullableStr(raw.start_time ?? raw.start_at ?? raw.starts_at),
    end_time: asNullableStr(raw.end_time ?? raw.end_at ?? raw.ends_at),
    duration_minutes: asNum(raw.duration_minutes, 60),
    anti_cheat_enabled: asBool(raw.anti_cheat_enabled, true),
    lock_on_switch_limit: asBool(raw.lock_on_switch_limit, true),
    switch_limit: asNum(raw.switch_limit, 25),
    controls,
    status: asStr(raw.status, 'scheduled'),
    candidate_count: asNum(raw.candidate_count ?? raw.total_candidates),
    completed_count: asNum(raw.completed_count ?? raw.submitted_count),
    avg_band: asNullableNum(raw.avg_band),
    creator_name: asNullableStr(raw.creator_name),
    notes: asNullableStr(raw.notes || raw.description),
    created_at: asStr(raw.created_at),
  }
}

function normalizeLicenseBatch(raw: RawObj): AdminLicenseBatch {
  const poolType = asStr(raw.pool_type || raw.batch_type || raw.type, 'shared')
  const poolCatRaw = asStr(raw.pool_category, poolType === 'exclusive' ? 'exclusive' : 'shared')
  const st = asStr(raw.status, 'active')
  return {
    id: asNum(raw.id),
    institution_id: asNullableNum(raw.institution_id),
    institution_name: asNullableStr(raw.institution_name),
    batch_name: asStr(raw.batch_name || raw.name || raw.title, `批次 #${asNum(raw.id)}`),
    pool_type: poolType,
    pool_category: poolCatRaw === 'exclusive' ? 'exclusive' : 'shared',
    membership_tier: asStr(raw.membership_tier, 'question-bank-vip'),
    source: asStr(raw.source, 'purchase'),
    total_seats: asNum(raw.total_seats ?? raw.total_count ?? raw.quota),
    used_seats: asNum(raw.used_seats ?? raw.used_count),
    unactivated_count: asNum(raw.unactivated_count),
    duration_days: asNum(raw.duration_days ?? raw.valid_days, 180),
    expires_at: asNullableStr(raw.expires_at ?? raw.valid_until),
    status: st,
    effective_status: asStr(raw.effective_status, st),
    notes: asNullableStr(raw.notes),
    created_at: asStr(raw.created_at),
  }
}

function normalizeMockQuotaBatch(raw: RawObj): AdminMockQuotaBatch {
  return {
    id: asNum(raw.id),
    institution_id: asNullableNum(raw.institution_id),
    institution_name: asNullableStr(raw.institution_name),
    batch_name: asStr(raw.batch_name || raw.name || raw.title, `模考批次 #${asNum(raw.id)}`),
    total_quota: asNum(raw.total_quota ?? raw.total_count ?? raw.quota),
    used_quota: asNum(raw.used_quota ?? raw.used_count),
    expires_at: asNullableStr(raw.expires_at ?? raw.valid_until),
    status: asStr(raw.status, 'active'),
    notes: asNullableStr(raw.notes),
    created_at: asStr(raw.created_at),
  }
}

export const adminApi = {
  // ===== Auth & Context =====
  demoLogin: async (role: AdminRole): Promise<{ token: string; user: AdminUserProfile }> => {
    const raw = asObj(
      await adminRequest('/api/admin/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role }),
      }),
    )
    return {
      token: asStr(raw.token),
      user: normalizeUserProfile(asObj(raw.user)),
    }
  },

  getMe: async (): Promise<AdminMeResponse> => {
    const raw = asObj(await adminRequest('/api/admin/me'))
    const userObj = raw.user ? asObj(raw.user) : raw
    const institutions = extractList(raw, ['institutions', 'campuses']).map(normalizeInstitution)
    return {
      user: normalizeUserProfile(userObj),
      institution: raw.institution ? normalizeInstitution(asObj(raw.institution)) : null,
      institutions,
      branding: raw.branding ? normalizeBranding(asObj(raw.branding)) : null,
    }
  },

  getDashboardSummary: async (institutionId?: number | null): Promise<AdminDashboardSummary> => {
    const qs = buildQueryString({ institution_id: institutionId ?? undefined })
    const raw = asObj(await adminRequest(`/api/admin/dashboard/summary${qs}`))
    const s = raw.summary ? asObj(raw.summary) : raw
    const licTotal = asNum(s.license_total ?? s.total_licenses)
    const licUsed = asNum(s.license_used ?? s.used_licenses)
    const mqTotal = asNum(s.mock_quota_total ?? s.total_mock_quota)
    const mqUsed = asNum(s.mock_quota_used ?? s.used_mock_quota)
    return {
      total_classes: asNum(s.total_classes ?? s.class_count),
      total_teachers: asNum(s.total_teachers ?? s.teacher_count),
      total_students: asNum(s.total_students ?? s.student_count),
      authorized_students: asNum(s.authorized_students),
      unauthorized_students: asNum(s.unauthorized_students),
      expired_students: asNum(s.expired_students),
      total_records: asNum(s.total_records ?? s.record_count ?? s.attempt_count),
      total_homework: asNum(s.total_homework ?? s.homework_count),
      homework_completion_rate: asNum(s.homework_completion_rate),
      total_papers: asNum(s.total_papers ?? s.paper_count),
      total_school_exams: asNum(s.total_school_exams ?? s.school_exam_count),
      license_total: licTotal,
      license_used: licUsed,
      license_remaining: asNum(s.license_remaining, Math.max(0, licTotal - licUsed)),
      mock_quota_total: mqTotal,
      mock_quota_used: mqUsed,
      mock_quota_remaining: asNum(s.mock_quota_remaining, Math.max(0, mqTotal - mqUsed)),
      institution_count: asNum(s.institution_count ?? s.total_institutions, 1),
    }
  },

  // ===== 班级管理 =====
  listClasses: async (params?: {
    q?: string
    teacher_id?: number
    status?: string
    institution_id?: number | null
  }): Promise<{ items: AdminClass[]; total: number }> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/classes${qs}`)
    const items = extractList(raw, ['items', 'classes', 'list', 'data']).map(normalizeClass)
    return { items, total: asNum(asObj(raw).total, items.length) }
  },

  createClass: async (payload: {
    name: string
    description?: string
    teacher_ids?: number[]
    institution_id?: number | null
  }): Promise<AdminClass> => {
    const raw = asObj(
      await adminRequest('/api/admin/classes', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeClass(asObj(raw.clazz ?? raw.class ?? raw.item ?? raw))
  },

  updateClass: async (
    id: number,
    payload: { name?: string; description?: string; teacher_ids?: number[]; status?: string },
  ): Promise<AdminClass> => {
    const raw = asObj(
      await adminRequest(`/api/admin/classes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeClass(asObj(raw.clazz ?? raw.class ?? raw.item ?? raw))
  },

  deleteClass: async (id: number): Promise<void> => {
    await adminRequest(`/api/admin/classes/${id}`, { method: 'DELETE' })
  },

  getClassDetail: async (
    id: number,
    params?: { q?: string; page?: number; page_size?: number },
  ): Promise<AdminClassDetail> => {
    const qs = buildQueryString(params)
    const raw = asObj(await adminRequest(`/api/admin/classes/${id}/detail${qs}`))
    const clazz = normalizeClass(asObj(raw.clazz ?? raw.class ?? raw))
    const students = extractList(raw, ['students', 'members', 'items']).map(normalizeClassMember)
    return {
      clazz,
      students,
      total_students: asNum(raw.total_students ?? raw.total, students.length),
    }
  },

  addClassStudents: async (id: number, studentIds: number[]): Promise<{ added: number }> => {
    const raw = asObj(
      await adminRequest(`/api/admin/classes/${id}/students`, {
        method: 'POST',
        body: JSON.stringify({ student_ids: studentIds }),
      }),
    )
    return { added: asNum(raw.added ?? raw.count, studentIds.length) }
  },

  removeClassStudent: async (classId: number, studentId: number): Promise<void> => {
    await adminRequest(`/api/admin/classes/${classId}/students/${studentId}`, { method: 'DELETE' })
  },

  // ===== 教师管理 =====
  listTeachers: async (params?: {
    q?: string
    status?: string
    institution_id?: number | null
  }): Promise<{ items: AdminTeacher[]; total: number }> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/teachers${qs}`)
    const items = extractList(raw, ['items', 'teachers', 'list', 'data']).map(normalizeTeacher)
    return { items, total: asNum(asObj(raw).total, items.length) }
  },

  createTeacher: async (payload: {
    username: string
    display_name: string
    password?: string
    phone?: string
    email?: string
    role?: string
    permissions?: Partial<TeacherPermissions>
    institution_id?: number | null
  }): Promise<{ teacher: AdminTeacher; temp_password?: string | null }> => {
    const raw = asObj(
      await adminRequest('/api/admin/teachers', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return {
      teacher: normalizeTeacher(asObj(raw.teacher ?? raw.item ?? raw)),
      temp_password: asNullableStr(raw.temp_password ?? raw.password ?? raw.initial_password),
    }
  },

  updateTeacher: async (
    id: number,
    payload: {
      display_name?: string
      phone?: string
      email?: string
      role?: string
      status?: 'active' | 'disabled'
      is_active?: boolean
      permissions?: Partial<TeacherPermissions>
    },
  ): Promise<AdminTeacher> => {
    const raw = asObj(
      await adminRequest(`/api/admin/teachers/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeTeacher(asObj(raw.teacher ?? raw.item ?? raw))
  },

  resetTeacherPassword: async (id: number, newPassword?: string): Promise<{ new_password: string }> => {
    const raw = asObj(
      await adminRequest(`/api/admin/teachers/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify(newPassword ? { new_password: newPassword } : {}),
      }),
    )
    return {
      new_password: asStr(raw.new_password ?? raw.temp_password ?? raw.password, 'ielts123456'),
    }
  },

  // ===== 我的学生 =====
  listStudents: async (params?: {
    q?: string
    auth_status?: string
    teacher_id?: number
    class_id?: number
    status?: string
    page?: number
    page_size?: number
    institution_id?: number | null
  }): Promise<{ items: AdminStudent[]; total: number; counts: AdminStudentCounts }> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/students${qs}`)
    const obj = asObj(raw)
    const items = extractList(raw, ['items', 'students', 'list', 'data']).map(normalizeStudent)
    const rawCounts = asObj(obj.counts ?? obj.stats)
    const counts: AdminStudentCounts = {
      all: asNum(rawCounts.all, items.length),
      authorized: asNum(rawCounts.authorized, items.filter((s) => s.auth_status === 'authorized').length),
      unauthorized: asNum(rawCounts.unauthorized, items.filter((s) => s.auth_status === 'unauthorized').length),
      expired: asNum(rawCounts.expired, items.filter((s) => s.auth_status === 'expired').length),
    }
    return { items, total: asNum(obj.total, items.length), counts }
  },

  createStudent: async (payload: {
    username: string
    display_name: string
    english_name?: string
    password?: string
    phone?: string
    email?: string
    target_band?: number
    base_scores?: StudentSkillScores
    target_scores?: StudentSkillScores
    ai_permissions?: StudentAiPermissions
    teacher_id?: number | null
    class_ids?: number[]
    notes?: string
    institution_id?: number | null
  }): Promise<{ student: AdminStudent; temp_password?: string | null }> => {
    const raw = asObj(
      await adminRequest('/api/admin/students', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return {
      student: normalizeStudent(asObj(raw.student ?? raw.item ?? raw)),
      temp_password: asNullableStr(raw.temp_password ?? raw.password ?? raw.initial_password),
    }
  },

  bindStudent: async (payload: {
    account: string
    teacher_id?: number | null
    class_ids?: number[]
    institution_id?: number | null
  }): Promise<AdminStudent> => {
    const raw = asObj(
      await adminRequest('/api/admin/students/bind', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeStudent(asObj(raw.student ?? raw.item ?? raw))
  },

  batchImportStudents: async (payload: {
    students: BatchImportStudentRow[]
    teacher_id?: number | null
    class_id?: number | null
    institution_id?: number | null
  }): Promise<{ created_count: number; skipped_count: number; errors: string[] }> => {
    const raw = asObj(
      await adminRequest('/api/admin/students/batch-import', {
        method: 'POST',
        body: JSON.stringify({ ...payload, rows: payload.students }),
      }),
    )
    return {
      created_count: asNum(raw.created_count ?? raw.imported ?? raw.created, payload.students.length),
      skipped_count: asNum(raw.skipped_count ?? raw.skipped),
      errors: Array.isArray(raw.errors) ? (raw.errors as unknown[]).map((e) => asStr(e)) : [],
    }
  },

  updateStudent: async (
    id: number,
    payload: {
      display_name?: string
      english_name?: string
      phone?: string
      email?: string
      target_band?: number
      base_scores?: StudentSkillScores
      target_scores?: StudentSkillScores
      ai_permissions?: StudentAiPermissions
      teacher_id?: number | null
      teacher_ids?: number[]
      class_ids?: number[]
      status?: 'active' | 'disabled'
      is_active?: boolean
      notes?: string
    },
  ): Promise<AdminStudent> => {
    const raw = asObj(
      await adminRequest(`/api/admin/students/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeStudent(asObj(raw.student ?? raw.item ?? raw))
  },

  authorizeStudent: async (
    id: number,
    payload: {
      action: 'authorize' | 'grant' | 'revoke'
      license_batch_id?: number | null
      duration_days?: number
    },
  ): Promise<AdminStudent> => {
    const raw = asObj(
      await adminRequest(`/api/admin/students/${id}/authorize`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeStudent(asObj(raw.student ?? raw.item ?? raw))
  },

  resetStudentPassword: async (id: number, newPassword?: string): Promise<{ new_password: string }> => {
    const raw = asObj(
      await adminRequest(`/api/admin/students/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify(newPassword ? { new_password: newPassword } : {}),
      }),
    )
    return {
      new_password: asStr(raw.new_password ?? raw.temporary_password ?? raw.temp_password ?? raw.password, 'Stu123456'),
    }
  },

  getStudentProfile: async (id: number): Promise<AdminStudentProfile> => {
    const raw = asObj(await adminRequest(`/api/admin/students/${id}/profile`))
    const student = normalizeStudent(asObj(raw.student ?? raw))
    const classes = extractList(raw, ['classes']).map((c) => ({ id: asNum(c.id), name: asStr(c.name) }))
    const teachers = extractList(raw, ['teachers']).map((t) => ({
      id: asNum(t.id),
      display_name: asStr(t.display_name || t.name),
    }))
    const recent_records = extractList(raw, ['recent_records', 'recent_attempts', 'records', 'attempts']).map(normalizeRecord)
    const mock_records = extractList(raw, ['mock_records']).map(normalizeRecord)
    const homework = extractList(raw, ['homework_submissions', 'homework', 'assignments', 'submissions']).map(normalizeStudentHomework)
    const corpus_records = extractList(raw, ['corpus_records']).map((c) => ({
      id: asNum(c.id),
      book_id: asStr(c.book_id),
      book_title: asStr(c.book_title),
      subject: asStr(c.corpus_subject || c.subject, 'listening'),
      word_count: asNum(c.word_count),
      correct_count: asNum(c.correct_count),
      accuracy: asNum(c.accuracy),
      duration_seconds: asNum(c.duration_seconds),
      created_at: asStr(c.created_at),
    }))
    const rawAn = asObj(raw.analytics)
    const analytics = {
      weeks: Array.isArray(rawAn.weeks) ? (rawAn.weeks as unknown[]).map((w) => asStr(w)) : ['3周前', '2周前', '上周', '本周'],
      part_trends: Array.isArray(rawAn.part_trends)
        ? (rawAn.part_trends as unknown[]).map((s) => {
            const so = asObj(s)
            return {
              name: asStr(so.name),
              points: Array.isArray(so.points) ? (so.points as unknown[]).map((p) => asNullableNum(p)) : [],
            }
          })
        : [],
      question_type_trends: Array.isArray(rawAn.question_type_trends)
        ? (rawAn.question_type_trends as unknown[]).map((s) => {
            const so = asObj(s)
            return {
              name: asStr(so.name),
              points: Array.isArray(so.points) ? (so.points as unknown[]).map((p) => asNullableNum(p)) : [],
            }
          })
        : [],
      this_week_bank: Array.isArray(rawAn.this_week_bank)
        ? (rawAn.this_week_bank as unknown[]).map((r) => {
            const ro = asObj(r)
            return {
              subject: asStr(ro.subject),
              part: asStr(ro.part),
              attempts: asNum(ro.attempts),
              questions: asNum(ro.questions),
              avg_accuracy: asNum(ro.avg_accuracy),
              avg_duration: asNum(ro.avg_duration),
            }
          })
        : [],
      this_week_corpus: Array.isArray(rawAn.this_week_corpus)
        ? (rawAn.this_week_corpus as unknown[]).map((c) => {
            const co = asObj(c)
            return {
              book_id: asStr(co.book_id),
              book_title: asStr(co.book_title),
              subject: asStr(co.subject, 'listening'),
              word_count: asNum(co.word_count),
              correct_count: asNum(co.correct_count),
              accuracy: asNum(co.accuracy),
              duration_seconds: asNum(co.duration_seconds),
              created_at: asStr(co.created_at),
            }
          })
        : [],
    }
    return { student, classes, teachers, recent_records, mock_records, homework, corpus_records, analytics }
  },

  // ===== 做题记录 =====
  listRecords: async (params?: {
    record_kind?: string
    subject?: string
    class_id?: number
    student_id?: number
    practice_type?: string
    source_type?: string
    time_range?: string
    scene?: string
    question_type?: string
    speaking_part?: string
    speaking_topic?: string
    q?: string
    page?: number
    page_size?: number
    institution_id?: number | null
  }): Promise<{ items: AdminRecord[]; total: number }> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/records${qs}`)
    const items = extractList(raw, ['items', 'records', 'attempts', 'list', 'data']).map(normalizeRecord)
    return { items, total: asNum(asObj(raw).total, items.length) }
  },

  getRecordSheet: async (id: number): Promise<AdminRecordSheet> => {
    const raw = asObj(await adminRequest(`/api/admin/records/${id}/sheet`))
    const record = normalizeRecord(asObj(raw.record ?? raw.attempt ?? raw))
    const items: AdminRecordSheetItem[] = extractList(raw, ['items', 'answers', 'questions', 'question_results']).map(
      (q, idx) => {
        const ua = asStr(q.user_answer ?? q.student_answer)
        return {
          question_id: asNum(q.question_id ?? q.id, idx + 1),
          question_number: asNum(q.question_number ?? q.display_number, idx + 1),
          question_type: asStr(q.question_type),
          prompt_text: asStr(q.prompt_text || q.question_text || `Question ${idx + 1}`),
          user_answer: ua,
          correct_answer: asStr(q.correct_answer),
          is_correct: q.is_correct === null || q.is_correct === undefined ? null : asBool(q.is_correct),
          word_count: asNullableNum(q.word_count) ?? (ua ? ua.trim().split(/\s+/).filter(Boolean).length : 0),
          explanation_zh: asNullableStr(q.explanation_zh),
        }
      },
    )
    return { record, items }
  },

  gradeRecord: async (
    id: number,
    payload: {
      band_score?: number | null
      teacher_band_score?: number | null
      teacher_feedback: string
      writing_status?: string
      writing_dimensions?: Record<string, number>
    },
  ): Promise<AdminRecord> => {
    const band = payload.teacher_band_score ?? payload.band_score ?? null
    const raw = asObj(
      await adminRequest(`/api/admin/records/${id}/grade`, {
        method: 'PUT',
        body: JSON.stringify({
          band_score: band,
          teacher_band: band,
          teacher_band_score: band,
          teacher_feedback: payload.teacher_feedback,
          feedback: payload.teacher_feedback,
          writing_status: payload.writing_status || 'graded',
          writing_dimensions: payload.writing_dimensions,
        }),
      }),
    )
    return normalizeRecord(asObj(raw.record ?? raw.item ?? raw))
  },

  // ===== 布置作业 =====
  listHomework: async (params?: {
    q?: string
    class_id?: number
    student_id?: number
    subject?: string
    status?: string
    homework_category?: string
    homework_type?: string
    time_range?: string
    page?: number
    page_size?: number
    institution_id?: number | null
  }): Promise<{ items: AdminHomework[]; total: number }> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/homework${qs}`)
    const items = extractList(raw, ['items', 'homework', 'assignments', 'list', 'data']).map(normalizeHomework)
    return { items, total: asNum(asObj(raw).total, items.length) }
  },

  getHomeworkResources: async (params?: { q?: string; subject?: string }): Promise<HomeworkResourceOption[]> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/homework/resources${qs}`)
    const obj = asObj(raw)
    const flat: HomeworkResourceOption[] = []

    const pushRow = (r: RawObj, defaultType: string) => {
      flat.push({
        resource_type: asStr(r.resource_type || r.type, defaultType),
        resource_id: asStr(r.resource_id ?? r.id ?? r.test_id ?? r.book_id),
        title: asStr(r.title || r.name, '学习资源'),
        subject: asStr(r.subject || r.module, 'listening'),
        category: asStr(r.category || r.book_title),
        subtitle: asStr(r.subtitle || r.tag),
        test_id: asNullableNum(r.test_id),
        section_id: asNullableNum(r.section_id),
        total_words: asNum(r.total_words),
        question_count: asNum(r.question_count),
      })
    }

    if (Array.isArray(raw)) {
      raw.forEach((r) => pushRow(asObj(r), 'test'))
      return flat
    }
    if (Array.isArray(obj.items) || Array.isArray(obj.resources)) {
      extractList(raw, ['items', 'resources']).forEach((r) => pushRow(r, 'test'))
      return flat
    }
    if (Array.isArray(obj.tests)) (obj.tests as unknown[]).forEach((r) => pushRow(asObj(r), 'test'))
    if (Array.isArray(obj.corpus_books)) (obj.corpus_books as unknown[]).forEach((r) => pushRow(asObj(r), 'corpus_book'))
    if (Array.isArray(obj.training_modules))
      (obj.training_modules as unknown[]).forEach((r) => pushRow(asObj(r), 'listening_training'))
    if (Array.isArray(obj.papers)) (obj.papers as unknown[]).forEach((r) => pushRow(asObj(r), 'custom_paper'))
    return flat
  },

  createHomework: async (payload: {
    title: string
    description?: string
    subject: string
    resource_type: string
    resource_id: string
    resource_title?: string
    homework_category?: 'bank' | 'corpus'
    homework_type?: string
    exam_category?: string
    corpus_subject?: string
    controls?: Partial<HomeworkControls>
    target_class_ids?: number[]
    target_student_ids?: number[]
    due_at?: string | null
    institution_id?: number | null
  }): Promise<AdminHomework> => {
    const raw = asObj(
      await adminRequest('/api/admin/homework', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeHomework(asObj(raw.homework ?? raw.item ?? raw))
  },

  updateHomework: async (
    id: number,
    payload: {
      title?: string
      description?: string
      due_at?: string | null
      status?: string
      homework_type?: string
      exam_category?: string
      controls?: Partial<HomeworkControls>
      target_class_ids?: number[]
      target_student_ids?: number[]
    },
  ): Promise<AdminHomework> => {
    const raw = asObj(
      await adminRequest(`/api/admin/homework/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeHomework(asObj(raw.homework ?? raw.item ?? raw))
  },

  deleteHomework: async (id: number): Promise<void> => {
    await adminRequest(`/api/admin/homework/${id}`, { method: 'DELETE' })
  },

  getHomeworkSubmissions: async (id: number): Promise<AdminHomeworkSubmission[]> => {
    const raw = await adminRequest<unknown>(`/api/admin/homework/${id}/submissions`)
    return extractList(raw, ['items', 'submissions', 'students', 'list']).map(normalizeHomeworkSubmission)
  },

  getHomeworkDetail: async (id: number): Promise<AdminHomeworkDetailBundle> => {
    const raw = asObj(await adminRequest<unknown>(`/api/admin/homework/${id}/submissions`))
    const homework = normalizeHomework(asObj(raw.homework))
    const submissions = extractList(raw, ['submissions', 'items', 'students']).map(normalizeHomeworkSubmission)
    const rawSum = asObj(raw.summary)
    return {
      homework,
      submissions,
      summary: {
        total: asNum(rawSum.total, submissions.length),
        not_started: asNum(rawSum.not_started),
        in_progress: asNum(rawSum.in_progress),
        completed: asNum(rawSum.completed),
        overdue_unsubmitted: asNum(rawSum.overdue_unsubmitted),
        total_screen_switches: asNum(rawSum.total_screen_switches),
      },
    }
  },

  updateHomeworkSubmission: async (
    homeworkId: number,
    submissionId: number,
    payload: {
      status?: string
      band_score?: number | null
      score?: number | null
      accuracy?: number | null
      teacher_comment: string
    },
  ): Promise<AdminHomeworkSubmission> => {
    const raw = asObj(
      await adminRequest(`/api/admin/homework/${homeworkId}/submissions/${submissionId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeHomeworkSubmission(asObj(raw.submission ?? raw.item ?? raw))
  },

  getStudentHomework: async (): Promise<StudentHomeworkItem[]> => {
    const raw = await adminRequest<unknown>('/api/student/homework')
    return extractList(raw, ['items', 'homework', 'assignments', 'list']).map(normalizeStudentHomework)
  },

  // ===== 套题组卷 =====
  listPapers: async (params?: {
    q?: string
    paper_mode?: string
    exam_type?: string
    status?: string
    page?: number
    page_size?: number
    institution_id?: number | null
  }): Promise<{ items: AdminPaper[]; total: number }> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/papers${qs}`)
    const items = extractList(raw, ['items', 'papers', 'list', 'data']).map(normalizePaper)
    return { items, total: asNum(asObj(raw).total, items.length) }
  },

  getPaperSections: async (params?: { subject?: string; q?: string }): Promise<AdminPaperSectionOption[]> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/papers/sections${qs}`)
    return extractList(raw, ['items', 'sections', 'list', 'data']).map(normalizePaperSection)
  },

  createPaper: async (payload: {
    title: string
    description?: string
    paper_mode?: 'three_subjects' | 'single'
    exam_type?: 'Academic' | 'General'
    subject?: string
    test_name?: string
    section_ids: number[]
    institution_id?: number | null
  }): Promise<AdminPaper> => {
    const raw = asObj(
      await adminRequest('/api/admin/papers', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizePaper(asObj(raw.paper ?? raw.item ?? raw))
  },

  updatePaper: async (
    id: number,
    payload: {
      title?: string
      description?: string
      paper_mode?: 'three_subjects' | 'single'
      exam_type?: string
      test_name?: string
      section_ids?: number[]
      is_enabled?: boolean
      status?: string
    },
  ): Promise<AdminPaper> => {
    const raw = asObj(
      await adminRequest(`/api/admin/papers/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizePaper(asObj(raw.paper ?? raw.item ?? raw))
  },

  deletePaper: async (id: number): Promise<void> => {
    await adminRequest(`/api/admin/papers/${id}`, { method: 'DELETE' })
  },

  // ===== 学校模考 =====
  listSchoolExams: async (params?: {
    q?: string
    status?: string
    exam_type?: string
    creator_id?: number
    page?: number
    page_size?: number
    institution_id?: number | null
  }): Promise<{ items: AdminSchoolExam[]; total: number }> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/school-exams${qs}`)
    const items = extractList(raw, ['items', 'school_exams', 'exams', 'list', 'data']).map(normalizeSchoolExam)
    return { items, total: asNum(asObj(raw).total, items.length) }
  },

  createSchoolExam: async (payload: {
    title: string
    exam_type: string
    subject?: string
    source_type?: string
    content_mode?: string
    paper_id?: number | null
    test_id?: number | null
    paper_title?: string
    target_class_ids: number[]
    start_time?: string | null
    end_time?: string | null
    duration_minutes: number
    anti_cheat_enabled?: boolean
    lock_on_switch_limit?: boolean
    switch_limit?: number
    controls?: Partial<SchoolExamControls>
    notes?: string
    institution_id?: number | null
  }): Promise<AdminSchoolExam> => {
    const raw = asObj(
      await adminRequest('/api/admin/school-exams', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeSchoolExam(asObj(raw.exam ?? raw.school_exam ?? raw.item ?? raw))
  },

  updateSchoolExam: async (
    id: number,
    payload: {
      title?: string
      exam_type?: string
      subject?: string
      source_type?: string
      content_mode?: string
      paper_id?: number | null
      test_id?: number | null
      target_class_ids?: number[]
      start_time?: string | null
      end_time?: string | null
      duration_minutes?: number
      anti_cheat_enabled?: boolean
      lock_on_switch_limit?: boolean
      switch_limit?: number
      controls?: Partial<SchoolExamControls>
      status?: string
      notes?: string
    },
  ): Promise<AdminSchoolExam> => {
    const raw = asObj(
      await adminRequest(`/api/admin/school-exams/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeSchoolExam(asObj(raw.exam ?? raw.school_exam ?? raw.item ?? raw))
  },

  deleteSchoolExam: async (id: number): Promise<void> => {
    await adminRequest(`/api/admin/school-exams/${id}`, { method: 'DELETE' })
  },

  getSchoolExamCandidates: async (id: number): Promise<AdminSchoolExamCandidate[]> => {
    const raw = await adminRequest<unknown>(`/api/admin/school-exams/${id}/candidates`)
    return extractList(raw, ['items', 'candidates', 'students', 'list']).map((c) => ({
      id: asNum(c.id ?? c.candidate_id),
      student_id: asNum(c.student_id ?? c.user_id),
      student_name: asStr(c.student_name || c.display_name || c.username, '考生'),
      student_english_name: asNullableStr(c.student_english_name),
      student_username: asStr(c.student_username || c.username),
      class_name: asNullableStr(c.class_name),
      status: asStr(c.status, 'not_started'),
      screen_switch_count: asNum(c.screen_switch_count),
      lock_count: asNum(c.lock_count),
      listening_score: asNullableNum(c.listening_score),
      listening_total: asNullableNum(c.listening_total),
      listening_band: asNullableNum(c.listening_band),
      reading_score: asNullableNum(c.reading_score),
      reading_total: asNullableNum(c.reading_total),
      reading_band: asNullableNum(c.reading_band),
      writing_band: asNullableNum(c.writing_band),
      speaking_band: asNullableNum(c.speaking_band),
      overall_band: asNullableNum(c.overall_band ?? c.band_score),
      started_at: asNullableStr(c.started_at),
      submitted_at: asNullableStr(c.submitted_at),
    }))
  },

  // ===== 机构管理 / 账号池 / 模考额度 =====
  listInstitutions: async (params?: { q?: string; status?: string }): Promise<AdminInstitution[]> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/institutions${qs}`)
    return extractList(raw, ['items', 'institutions', 'campuses', 'list']).map(normalizeInstitution)
  },

  createInstitution: async (payload: {
    name: string
    code?: string
    contact_name: string
    contact_phone?: string
    contact_email?: string
    notes?: string
  }): Promise<AdminInstitution> => {
    const raw = asObj(
      await adminRequest('/api/admin/institutions', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeInstitution(asObj(raw.institution ?? raw.item ?? raw))
  },

  updateInstitution: async (
    id: number,
    payload: {
      name?: string
      code?: string
      contact_name?: string
      contact_phone?: string
      contact_email?: string
      status?: 'active' | 'disabled'
      notes?: string
    },
  ): Promise<AdminInstitution> => {
    const raw = asObj(
      await adminRequest(`/api/admin/institutions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeInstitution(asObj(raw.institution ?? raw.item ?? raw))
  },

  listLicenseBatches: async (params?: {
    institution_id?: number | null
    pool_type?: string
    status?: string
  }): Promise<AdminLicenseBatch[]> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/license-batches${qs}`)
    return extractList(raw, ['items', 'batches', 'license_batches', 'list']).map(normalizeLicenseBatch)
  },

  getLicensePool: async (params?: {
    institution_id?: number | null
    pool_type?: string
    status?: string
  }): Promise<{ summary: AdminLicensePoolSummary; items: AdminLicenseBatch[] }> => {
    const qs = buildQueryString(params)
    const raw = asObj(await adminRequest<unknown>(`/api/admin/license-batches${qs}`))
    const items = extractList(raw, ['items', 'batches', 'license_batches', 'list']).map(normalizeLicenseBatch)
    const rawSum = asObj(raw.summary)
    const rawShared = asObj(rawSum.shared)
    const rawExcl = asObj(rawSum.exclusive)
    const parseCat = (o: RawObj) => ({
      total: asNum(o.total),
      authorized: asNum(o.authorized),
      unauthorized: asNum(o.unauthorized),
      unactivated: asNum(o.unactivated),
      active_batches: asNum(o.active_batches),
      expired_batches: asNum(o.expired_batches),
    })
    return {
      items,
      summary: {
        total_count: asNum(rawSum.total_count),
        used_count: asNum(rawSum.used_count),
        remaining_count: asNum(rawSum.remaining_count),
        available_count: asNum(rawSum.available_count),
        active_batches: asNum(rawSum.active_batches),
        expired_batches: asNum(rawSum.expired_batches),
        shared: parseCat(rawShared),
        exclusive: parseCat(rawExcl),
      },
    }
  },

  createLicenseBatch: async (payload: {
    institution_id?: number | null
    batch_name: string
    pool_type: 'exclusive' | 'shared'
    pool_category?: 'shared' | 'exclusive'
    total_seats: number
    unactivated_count?: number
    duration_days: number
    expires_at?: string | null
    notes?: string
  }): Promise<AdminLicenseBatch> => {
    const raw = asObj(
      await adminRequest('/api/admin/license-batches', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeLicenseBatch(asObj(raw.batch ?? raw.item ?? raw))
  },

  updateLicenseBatch: async (
    id: number,
    payload: {
      batch_name?: string
      pool_type?: 'exclusive' | 'shared'
      pool_category?: 'shared' | 'exclusive'
      total_seats?: number
      unactivated_count?: number
      duration_days?: number
      expires_at?: string | null
      status?: string
      notes?: string
    },
  ): Promise<AdminLicenseBatch> => {
    const raw = asObj(
      await adminRequest(`/api/admin/license-batches/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeLicenseBatch(asObj(raw.batch ?? raw.item ?? raw))
  },

  listMockQuotaBatches: async (params?: {
    institution_id?: number | null
    status?: string
  }): Promise<AdminMockQuotaBatch[]> => {
    const qs = buildQueryString(params)
    const raw = await adminRequest<unknown>(`/api/admin/mock-quota-batches${qs}`)
    return extractList(raw, ['items', 'batches', 'mock_quota_batches', 'list']).map(normalizeMockQuotaBatch)
  },

  createMockQuotaBatch: async (payload: {
    institution_id?: number | null
    batch_name: string
    total_quota: number
    expires_at?: string | null
    notes?: string
  }): Promise<AdminMockQuotaBatch> => {
    const raw = asObj(
      await adminRequest('/api/admin/mock-quota-batches', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeMockQuotaBatch(asObj(raw.batch ?? raw.item ?? raw))
  },

  updateMockQuotaBatch: async (
    id: number,
    payload: {
      batch_name?: string
      total_quota?: number
      expires_at?: string | null
      status?: string
      notes?: string
    },
  ): Promise<AdminMockQuotaBatch> => {
    const raw = asObj(
      await adminRequest(`/api/admin/mock-quota-batches/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeMockQuotaBatch(asObj(raw.batch ?? raw.item ?? raw))
  },

  // ===== 品牌设置 =====
  getBranding: async (institutionId?: number | null): Promise<AdminBranding> => {
    const qs = buildQueryString({ institution_id: institutionId ?? undefined })
    const raw = asObj(await adminRequest(`/api/admin/branding${qs}`))
    return normalizeBranding(asObj(raw.branding ?? raw.item ?? raw))
  },

  updateBranding: async (payload: Partial<AdminBranding> & { institution_id?: number | null }): Promise<AdminBranding> => {
    const raw = asObj(
      await adminRequest('/api/admin/branding', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    )
    return normalizeBranding(asObj(raw.branding ?? raw.item ?? raw))
  },
}
