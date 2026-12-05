import type {
  AdminLicenseBatch,
  AdminMockQuotaBatch,
  AdminModuleKey,
  AdminRole,
  BatchImportStudentRow,
  StudentHomeworkItem,
} from '../../types/admin'

export interface AdminMenuItemConfig {
  key: AdminModuleKey
  name: string
  icon:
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
  roles: AdminRole[]
  group: 'core' | 'admin'
}

// Sidebar order matches live ieltspartner.com:
// Core 7: 班级管理, 做题记录, 我的学生, 布置作业, 账号池管理, 套题组卷, 学校模考
// Extended Admin: 教师管理, 模考额度, 品牌设置, 机构管理
export const ADMIN_MENU_ITEMS: AdminMenuItemConfig[] = [
  { key: 'clazz', name: '班级管理', icon: 'clazz', roles: ['admin', 'campus_admin', 'tutor'], group: 'core' },
  { key: 'record', name: '做题记录', icon: 'record', roles: ['admin', 'campus_admin', 'tutor'], group: 'core' },
  { key: 'student', name: '我的学生', icon: 'student', roles: ['admin', 'campus_admin', 'tutor'], group: 'core' },
  { key: 'homework', name: '布置作业', icon: 'homework', roles: ['admin', 'campus_admin', 'tutor'], group: 'core' },
  { key: 'licensePool', name: '账号池管理', icon: 'licensePool', roles: ['admin', 'campus_admin', 'tutor'], group: 'core' },
  { key: 'paper', name: '套题组卷', icon: 'paper', roles: ['admin', 'campus_admin', 'tutor'], group: 'core' },
  { key: 'schoolExam', name: '学校模考', icon: 'schoolExam', roles: ['admin', 'campus_admin', 'tutor'], group: 'core' },
  { key: 'teacher', name: '教师管理', icon: 'teacher', roles: ['admin', 'campus_admin'], group: 'admin' },
  { key: 'mockQuota', name: '模考额度', icon: 'mockQuota', roles: ['admin', 'campus_admin'], group: 'admin' },
  { key: 'branding', name: '品牌设置', icon: 'branding', roles: ['admin', 'campus_admin'], group: 'admin' },
  { key: 'campus', name: '机构管理', icon: 'campus', roles: ['admin'], group: 'admin' },
]

export const IELTS_SCENES = [
  '日常生活与社交活动',
  '求职与工作',
  '旅游与参观',
  '城市规划与设施建设',
  '文化与历史交流',
  '自然与环境保护',
  '商业与人文研究',
  '教育与学习',
  '食品与健康',
  '科技与自然科学',
] as const

export const IELTS_QUESTION_TYPES = [
  '填空',
  '单选',
  '配对题',
  '地图题',
  '多选题',
] as const

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

export function isAdminPortalRole(role?: string | null): role is AdminRole {
  return role === 'admin' || role === 'campus_admin' || role === 'tutor'
}

export function getVisibleMenuItems(role?: string | null): AdminMenuItemConfig[] {
  if (!isAdminPortalRole(role)) return []
  return ADMIN_MENU_ITEMS.filter((item) => item.roles.includes(role))
}

export function getRoleLabelZh(role?: string | null): string {
  if (role === 'admin') return '超级管理员'
  if (role === 'campus_admin') return '机构管理员'
  if (role === 'tutor') return '独立老师'
  return '学生账号'
}

export function getSubjectLabelZh(subject?: string | null): string {
  const s = (subject || '').toLowerCase()
  if (s === 'listening' || s === '听力') return '听力'
  if (s === 'reading' || s === '阅读') return '阅读'
  if (s === 'writing' || s === '写作') return '写作'
  if (s === 'speaking' || s === '口语') return '口语'
  if (s === 'mixed' || s === '综合' || s === 'all') return '三科综合'
  if (s === 'corpus' || s === '语料库') return '语料库'
  return subject || '综合'
}

export function getSourceLabelZh(source?: string | null): string {
  const s = (source || '').toLowerCase()
  if (s === 'jijing' || s === '机经') return '机经'
  if (s === 'cambridge' || s === '剑雅') return '剑雅'
  if (s === 'custom_paper') return '自定义套题'
  return source || '剑雅'
}

export function getHomeworkTypeLabelZh(hwType?: string | null): string {
  const t = (hwType || '').toLowerCase()
  if (t === 'practice') return '做题'
  if (t === 'intensive') return '精听'
  if (t === 'speaking') return '口语'
  if (t === 'corpus_learn') return '学习模式'
  if (t === 'corpus_test') return '测试模式'
  return hwType || '做题'
}

export function formatAdminDate(iso?: string | null, withTime = false): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, withTime ? 16 : 10)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  if (!withTime) return `${y}-${m}-${day}`
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day} ${hh}:${mm}`
}

export function formatDurationZh(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return '—'
  const mins = Math.floor(seconds / 60)
  const secs = Math.round(seconds % 60)
  if (mins === 0) return `${secs}秒`
  return `${mins}分${secs > 0 ? `${secs}秒` : ''}`
}

export function computeCompletionPercent(completed: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((completed / total) * 100)))
}

export function isExpiringWithinDays(iso?: string | null, days = 30, nowMs = Date.now()): boolean {
  if (!iso) return false
  const target = new Date(iso).getTime()
  if (Number.isNaN(target)) return false
  const diff = target - nowMs
  return diff > 0 && diff <= days * 86400 * 1000
}

export function summarizeLicenseBatches(batches: AdminLicenseBatch[], nowMs = Date.now()) {
  let total = 0
  let used = 0
  let activeCount = 0
  let expiringCount = 0
  for (const b of batches) {
    total += Number(b.total_seats || 0)
    used += Number(b.used_seats || 0)
    if (b.status === 'active') activeCount += 1
    if (b.status === 'active' && isExpiringWithinDays(b.expires_at, 30, nowMs)) {
      expiringCount += 1
    }
  }
  return {
    total,
    used,
    remaining: Math.max(0, total - used),
    activeCount,
    expiringCount,
  }
}

export function summarizeMockQuotaBatches(batches: AdminMockQuotaBatch[], nowMs = Date.now()) {
  let total = 0
  let used = 0
  let activeCount = 0
  let expiringCount = 0
  for (const b of batches) {
    total += Number(b.total_quota || 0)
    used += Number(b.used_quota || 0)
    if (b.status === 'active') activeCount += 1
    if (b.status === 'active' && isExpiringWithinDays(b.expires_at, 30, nowMs)) {
      expiringCount += 1
    }
  }
  return {
    total,
    used,
    remaining: Math.max(0, total - used),
    activeCount,
    expiringCount,
  }
}

export function parseBatchImportLines(rawText: string): BatchImportStudentRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const rows: BatchImportStudentRow[] = []
  let seq = 1
  for (const line of lines) {
    const cols = line
      .split(/[,\t，]/)
      .map((c) => c.trim())
      .slice(0, 5)

    if (cols.length === 0 || !cols[0]) continue
    const first = cols[0]
    if (/^(姓名|name|student|display_name)$/i.test(first)) continue

    const displayName = first
    const rawUsername = cols[1] || ''
    const phone = cols[2] || undefined
    const email = cols[3] || undefined
    const rawBand = cols[4] ? Number(cols[4]) : undefined
    const targetBand =
      rawBand && !Number.isNaN(rawBand) && rawBand >= 4.0 && rawBand <= 9.0
        ? Math.round(rawBand * 2) / 2
        : 7.0

    const sanitizedBase = displayName.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase()
    const username = rawUsername || (sanitizedBase.length >= 2 ? `${sanitizedBase}_${seq}` : `stu_${Date.now().toString(36).slice(-4)}_${seq}`)
    seq += 1

    rows.push({
      display_name: displayName,
      username,
      phone,
      email,
      target_band: targetBand,
    })
  }
  return rows
}

export function buildStudentHomeworkLaunchUrl(item: Pick<StudentHomeworkItem, 'resource_type' | 'resource_id' | 'test_id' | 'section_id'>): string {
  const rType = (item.resource_type || '').toLowerCase()
  const rId = String(item.resource_id || '').trim()

  if (rType === 'corpus_book' || rType === 'corpus_listening' || rType === 'listening_corpus') {
    if (rId.startsWith('read-')) {
      return `/corpus/reading/practice/${encodeURIComponent(rId)}`
    }
    return `/corpus/listening/practice/${encodeURIComponent(rId)}`
  }
  if (rType === 'corpus_reading' || rType === 'reading_corpus') {
    return `/corpus/reading/practice/${encodeURIComponent(rId)}`
  }
  if (rType === 'listening_training') {
    return `/corpus/listening-training/practice/${encodeURIComponent(rId)}`
  }
  if (rType === 'custom_paper' || rType === 'paper' || rType === 'generated_set') {
    const numId = Number(rId)
    if (!Number.isNaN(numId) && numId > 0) {
      return `/practice/generated/${numId}`
    }
  }
  if (item.test_id) {
    return item.section_id
      ? `/practice/test/${item.test_id}?sectionId=${item.section_id}`
      : `/practice/test/${item.test_id}`
  }
  const numericTestId = Number(rId)
  if (!Number.isNaN(numericTestId) && numericTestId > 0) {
    return item.section_id
      ? `/practice/test/${numericTestId}?sectionId=${item.section_id}`
      : `/practice/test/${numericTestId}`
  }
  return '/bank/listening'
}

export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const escapeCell = (val: string | number | null | undefined) => {
    const s = val === null || val === undefined ? '' : String(val)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
