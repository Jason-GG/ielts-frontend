import assert from 'node:assert/strict'
import fs from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function loadTsModule(relPath) {
  const fullPath = path.join(ROOT, relPath)
  const source = fs.readFileSync(fullPath, 'utf8')
  const stripped = stripTypeScriptTypes(source)
  const encoded = Buffer.from(stripped, 'utf8').toString('base64')
  return import(`data:text/javascript;base64,${encoded}`)
}

function loadAdminClientModuleWithMocks(mockGetToken) {
  const fullPath = path.join(ROOT, 'src', 'api', 'adminClient.ts')
  let source = fs.readFileSync(fullPath, 'utf8')
  source = source.replace("import { getAuthToken } from './client'", '')
  source = source.replace("const API_BASE = import.meta.env.VITE_API_BASE || ''", "const API_BASE = ''")
  source = `const getAuthToken = () => ${JSON.stringify(mockGetToken)};\n` + source
  const stripped = stripTypeScriptTypes(source)
  const encoded = Buffer.from(stripped, 'utf8').toString('base64')
  return import(`data:text/javascript;base64,${encoded}`)
}

test('App.tsx mounts /admin and /teacher standalone routes outside student marketing <Layout />', () => {
  const appSource = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8')
  const layoutStart = appSource.indexOf('<Route element={<Layout />}>')
  const layoutEnd = appSource.indexOf('</Route>', layoutStart)
  assert.ok(layoutStart > -1 && layoutEnd > layoutStart)

  const insideLayout = appSource.slice(layoutStart, layoutEnd)
  const outsideLayout = appSource.slice(layoutEnd)

  assert.equal(insideLayout.includes('path="/admin"'), false, '/admin must not be inside student Layout')
  assert.equal(insideLayout.includes('path="/teacher"'), false, '/teacher must not be inside student Layout')
  assert.equal(outsideLayout.includes('path="/admin"'), true, '/admin must be registered outside Layout')
  assert.equal(outsideLayout.includes('path="/admin/:module"'), true, '/admin/:module must be registered outside Layout')
  assert.equal(outsideLayout.includes('path="/teacher"'), true, '/teacher must be registered outside Layout')
  assert.equal(outsideLayout.includes('path="/teacher/:module"'), true, '/teacher/:module must be registered outside Layout')
  assert.equal(outsideLayout.includes('<AdminPlatformPage />'), true)
})

test('Header.tsx wires 教学管理平台 link to /admin and 我的作业 modal for logged-in students', () => {
  const headerSource = fs.readFileSync(path.join(ROOT, 'src', 'components', 'layout', 'Header.tsx'), 'utf8')
  assert.equal(headerSource.includes('to="/admin"'), true)
  assert.equal(headerSource.includes('教学管理平台'), true)
  assert.equal(headerSource.includes('机构/老师入驻'), true)
  assert.equal(headerSource.includes('我的作业'), true)
  assert.equal(headerSource.includes('StudentHomeworkModal'), true)

  const hwModalSource = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'homework', 'StudentHomeworkModal.tsx'),
    'utf8',
  )
  assert.equal(hwModalSource.includes('.getStudentHomework()'), true)
  assert.equal(hwModalSource.includes('buildStudentHomeworkLaunchUrl'), true)
})

test('admin.css defines unified Multi-Color High-Science Light-Tech design tokens scoped under .inst-admin-layout and .inst-admin-gate', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'admin', 'admin.css'), 'utf8')
  for (const token of [
    '.inst-admin-layout',
    '.inst-admin-gate',
    '--primary: #0066ff',
    '--primary-bg: #eff6ff',
    '--accent: #f97316',
    '--accent-bg: #fff7ed',
    '--violet: #7c3aed',
    '--bg-sidebar: #ffffff',
    '--bg-layout: #f8fafc',
    '--text-primary: #0f1f3d',
    '--border: #e2e8f0',
    '--success: #1a7f37',
    '--warning: #b45309',
    '--danger: #d93025',
    '.ia-underline-tabs',
    '.ia-pill-tabs',
    '.ia-switch',
    '.ia-boxed-pagination',
    '.ia-hw-grid',
    '.ia-pool-split-banner',
    '.ia-dashed-accordion',
    '.ia-audio-bar',
  ]) {
    assert.equal(css.includes(token), true, `admin.css missing required token/scope: ${token}`)
  }
})

function loadAdminI18nModule() {
  const fullPath = path.join(ROOT, 'src', 'pages', 'admin', 'adminI18n.ts')
  let source = fs.readFileSync(fullPath, 'utf8')
  source = source.replace("import { createContext, useContext } from 'react'", 'const createContext = (v) => ({ defaultValue: v }); const useContext = (c) => c.defaultValue;')
  const stripped = stripTypeScriptTypes(source)
  const encoded = Buffer.from(stripped, 'utf8').toString('base64')
  return import(`data:text/javascript;base64,${encoded}`)
}

test('adminI18n.ts converts Simplified Chinese UI strings to Traditional Chinese accurately', async () => {
  const i18n = await loadAdminI18nModule()
  assert.equal(i18n.translateAdminText('班级管理', 'zh-CN'), '班级管理')
  assert.equal(i18n.translateAdminText('班级管理', 'zh-TW'), '班級管理')
  assert.equal(i18n.translateAdminText('做题记录', 'zh-TW'), '做題記錄')
  assert.equal(i18n.translateAdminText('账号池管理', 'zh-TW'), '帳號池管理')
  assert.equal(i18n.translateAdminText('学校模考', 'zh-TW'), '學校模考')
})

test('adminUtils role menu filtering, CSV batch import parser, quota summaries, and homework launch URLs work accurately', async () => {
  const utils = await loadTsModule('src/pages/admin/adminUtils.ts')

  const adminMenus = utils.getVisibleMenuItems('admin').map((m) => m.key)
  assert.equal(adminMenus.length, 11)
  assert.equal(adminMenus.includes('campus'), true)
  assert.equal(adminMenus.includes('licensePool'), true)
  assert.equal(adminMenus.includes('mockQuota'), true)
  assert.equal(adminMenus.includes('branding'), true)

  const campusAdminMenus = utils.getVisibleMenuItems('campus_admin').map((m) => m.key)
  assert.equal(campusAdminMenus.length, 10)
  assert.equal(campusAdminMenus.includes('campus'), false)
  assert.equal(campusAdminMenus.includes('teacher'), true)
  assert.equal(campusAdminMenus.includes('licensePool'), true)
  assert.equal(campusAdminMenus.includes('branding'), true)

  const tutorMenus = utils.getVisibleMenuItems('tutor').map((m) => m.key)
  assert.deepEqual(tutorMenus, ['clazz', 'record', 'student', 'homework', 'licensePool', 'paper', 'schoolExam'])
  assert.equal(utils.IELTS_SCENES.length, 10)
  assert.equal(utils.getHomeworkTypeLabelZh('intensive'), '精听')
  assert.equal(utils.getHomeworkTypeLabelZh('corpus_test'), '测试模式')
  assert.equal(utils.getSourceLabelZh('jijing'), '机经')

  assert.deepEqual(utils.getVisibleMenuItems('student'), [])
  assert.equal(utils.isAdminPortalRole('admin'), true)
  assert.equal(utils.isAdminPortalRole('campus_admin'), true)
  assert.equal(utils.isAdminPortalRole('tutor'), true)
  assert.equal(utils.isAdminPortalRole('student'), false)

  // Batch import parser
  const parsed = utils.parseBatchImportLines(`
    姓名, 用户名, 手机号, 邮箱, 目标分
    张伟, stu_zhangwei, 13800138001, zw@example.com, 7.5
    李敏，stu_limin，13900139002，，6.4
  `)
  assert.equal(parsed.length, 2)
  assert.equal(parsed[0].display_name, '张伟')
  assert.equal(parsed[0].username, 'stu_zhangwei')
  assert.equal(parsed[0].phone, '13800138001')
  assert.equal(parsed[0].target_band, 7.5)
  assert.equal(parsed[1].display_name, '李敏')
  assert.equal(parsed[1].target_band, 6.5)

  // Homework launch URL resolution
  assert.equal(
    utils.buildStudentHomeworkLaunchUrl({ resource_type: 'test', resource_id: '12', test_id: 12, section_id: 45 }),
    '/practice/test/12?sectionId=45',
  )
  assert.equal(
    utils.buildStudentHomeworkLaunchUrl({ resource_type: 'corpus_book', resource_id: 'high-frequency' }),
    '/corpus/listening/practice/high-frequency',
  )
  assert.equal(
    utils.buildStudentHomeworkLaunchUrl({ resource_type: 'corpus_book', resource_id: 'read-core-words' }),
    '/corpus/reading/practice/read-core-words',
  )
  assert.equal(
    utils.buildStudentHomeworkLaunchUrl({ resource_type: 'listening_training', resource_id: 'lt-fill-p1-predict' }),
    '/corpus/listening-training/practice/lt-fill-p1-predict',
  )
  assert.equal(
    utils.buildStudentHomeworkLaunchUrl({ resource_type: 'custom_paper', resource_id: '88' }),
    '/practice/generated/88',
  )

  // License & mock quota summaries
  const now = new Date('2026-12-05T00:00:00Z').getTime()
  const licSum = utils.summarizeLicenseBatches(
    [
      { id: 1, batch_name: 'A', pool_type: 'exclusive', total_seats: 100, used_seats: 40, duration_days: 180, expires_at: '2026-12-20T00:00:00Z', status: 'active', created_at: '' },
      { id: 2, batch_name: 'B', pool_type: 'shared', total_seats: 50, used_seats: 50, duration_days: 90, expires_at: '2027-06-01T00:00:00Z', status: 'exhausted', created_at: '' },
    ],
    now,
  )
  assert.deepEqual(licSum, { total: 150, used: 90, remaining: 60, activeCount: 1, expiringCount: 1 })

  const mqSum = utils.summarizeMockQuotaBatches(
    [
      { id: 1, batch_name: 'Q1', total_quota: 200, used_quota: 75, expires_at: '2026-12-15T00:00:00Z', status: 'active', created_at: '' },
    ],
    now,
  )
  assert.deepEqual(mqSum, { total: 200, used: 75, remaining: 125, activeCount: 1, expiringCount: 1 })
  assert.equal(utils.computeCompletionPercent(15, 20), 75)
  assert.equal(utils.formatDurationZh(125), '2分5秒')
})

test('adminClient.ts covers all locked /api/admin/* and /api/student/homework endpoints with Bearer auth and normalization', async () => {
  const clientSrc = fs.readFileSync(path.join(ROOT, 'src', 'api', 'adminClient.ts'), 'utf8')
  const requiredPaths = [
    '/api/admin/demo-login',
    '/api/admin/me',
    '/api/admin/dashboard/summary',
    '/api/admin/classes',
    '/api/admin/classes/${id}',
    '/api/admin/classes/${id}/detail',
    '/api/admin/classes/${id}/students',
    '/api/admin/classes/${classId}/students/${studentId}',
    '/api/admin/teachers',
    '/api/admin/teachers/${id}',
    '/api/admin/teachers/${id}/reset-password',
    '/api/admin/students',
    '/api/admin/students/bind',
    '/api/admin/students/batch-import',
    '/api/admin/students/${id}',
    '/api/admin/students/${id}/authorize',
    '/api/admin/students/${id}/reset-password',
    '/api/admin/students/${id}/profile',
    '/api/admin/records',
    '/api/admin/records/${id}/sheet',
    '/api/admin/records/${id}/grade',
    '/api/admin/homework',
    '/api/admin/homework/resources',
    '/api/admin/homework/${id}',
    '/api/admin/homework/${id}/submissions',
    '/api/admin/homework/${homeworkId}/submissions/${submissionId}',
    '/api/student/homework',
    '/api/admin/papers',
    '/api/admin/papers/sections',
    '/api/admin/papers/${id}',
    '/api/admin/school-exams',
    '/api/admin/school-exams/${id}',
    '/api/admin/school-exams/${id}/candidates',
    '/api/admin/institutions',
    '/api/admin/institutions/${id}',
    '/api/admin/license-batches',
    '/api/admin/license-batches/${id}',
    '/api/admin/mock-quota-batches',
    '/api/admin/mock-quota-batches/${id}',
    '/api/admin/branding',
  ]
  for (const endpoint of requiredPaths) {
    assert.equal(clientSrc.includes(endpoint), true, `adminClient.ts missing endpoint: ${endpoint}`)
  }

  // Runtime fetch test against mocked fetch
  const calls = []
  const origFetch = globalThis.fetch
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', headers: init.headers || {}, body: init.body })
    if (url === '/api/admin/demo-login') {
      return new Response(
        JSON.stringify({
          token: 'tok_super_123',
          user: { id: 1, username: 'super_admin', display_name: '超级管理员', role: 'admin' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url.startsWith('/api/admin/students')) {
      return new Response(
        JSON.stringify({
          students: [
            { id: 10, username: 'stu_a', display_name: '学员A', auth_status: 'authorized', target_band: 7.5 },
            { id: 11, username: 'stu_b', display_name: '学员B', auth_status: 'unauthorized', target_band: 6.5 },
          ],
          counts: { all: 2, authorized: 1, unauthorized: 1, expired: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === '/api/admin/records/42/grade') {
      return new Response(
        JSON.stringify({
          record: { id: 42, student_id: 10, student_name: '学员A', test_title: '剑19 Writing', subject: 'writing', teacher_band_score: 7.0, teacher_feedback: '结构清晰' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify({ detail: '未授权访问' }), { status: 403 })
  }

  try {
    const { adminApi } = await loadAdminClientModuleWithMocks('tok_bearer_xyz')
    const demoRes = await adminApi.demoLogin('admin')
    assert.equal(demoRes.token, 'tok_super_123')
    assert.equal(demoRes.user.role, 'admin')
    assert.equal(calls[0].method, 'POST')
    assert.equal(calls[0].body, JSON.stringify({ role: 'admin' }))
    assert.equal(calls[0].headers.Authorization, 'Bearer tok_bearer_xyz')

    const stuRes = await adminApi.listStudents({ auth_status: 'authorized', q: '学员' })
    assert.equal(stuRes.items.length, 2)
    assert.equal(stuRes.counts.authorized, 1)
    assert.ok(calls[1].url.includes('auth_status=authorized'))

    const graded = await adminApi.gradeRecord(42, { band_score: 7.0, teacher_feedback: '结构清晰' })
    assert.equal(graded.teacher_band_score, 7.0)
    assert.equal(graded.teacher_feedback, '结构清晰')

    await assert.rejects(() => adminApi.getBranding(), /未授权访问/)
  } finally {
    globalThis.fetch = origFetch
  }
})

test('AdminLoginGate, AdminPlatformPage, and all modules expose live ieltspartner.com UI workflows', () => {
  const loginGateSrc = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'admin', 'AdminLoginGate.tsx'), 'utf8')
  for (const token of ['超级管理员体验', '机构管理员体验', '老师端体验', 'adminApi.demoLogin', 'api.login', 'admin123456']) {
    assert.equal(loginGateSrc.includes(token), true, `AdminLoginGate missing: ${token}`)
  }

  const shellSrc = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'admin', 'AdminPlatformPage.tsx'), 'utf8')
  for (const token of [
    'inst-admin-layout',
    '去学生端',
    '收起菜单',
    'select-role-switcher',
    'select-admin-locale',
    '繁體中文',
    'ClazzModule',
    'TeacherModule',
    'StudentModule',
    'RecordModule',
    'HomeworkModule',
    'PaperModule',
    'SchoolExamModule',
    'CampusAndQuotaModule',
    'BrandingModule',
  ]) {
    assert.equal(shellSrc.includes(token), true, `AdminPlatformPage missing: ${token}`)
  }

  const moduleChecks = [
    ['ClazzModule.tsx', ['返回班级列表', '添加学生', '解散班级确认', '学生ID', '中文名', '英文名']],
    ['TeacherModule.tsx', ['授权权限', '添加学生', '套题管理', '一键复制']],
    ['StudentModule.tsx', ['有授权', '无授权', '更多筛选', '批量导入', 'StudentDetailView']],
    ['StudentDetailView.tsx', ['重新授权', '雅思目标分和基础分', 'AI 功能权限', '题库数据', '语料库数据', 'TrendLineChart']],
    ['RecordModule.tsx', ['练习记录', '模考记录', '听力', '阅读', '写作', '口语', '查看答题卡', '查看答案解析', '查看学生作文', 'InlineSpeakingAudioPlayer']],
    ['HomeworkModule.tsx', ['雅思题库作业', '雅思语料库作业', '布置作业', '进行中', '已截止', 'ia-hw-grid']],
    ['HomeworkWizardModal.tsx', ['homework-wizard-stepper', '做题', '精听', '口语', '学习模式', '测试模式', '开启切屏检测']],
    ['HomeworkDetailView.tsx', ['返回作业列表', '作答管控', '任务汇总', '截止未提交', '保存批阅']],
    ['PaperModule.tsx', ['三科组卷', '单科组卷', '含启用 Test', '无启用 Test', '还没有创建任何套题', 'Test名称']],
    ['SchoolExamModule.tsx', ['模考管理', '发布模考', '导出模考数据', '模考配置', '作答管控', '成绩汇总', '切屏次数']],
    ['CampusAndQuotaModule.tsx', ['新增合作机构', '共享账号', '独占账号', 'license-pool-split-banner', '已过期批次', '暂无独占账号批次', '新增模考次数批次']],
    ['BrandingModule.tsx', ['Logo 设置', '侧栏宣传', '实时视觉预览', '保存品牌设置']],
  ]

  for (const [fileName, tokens] of moduleChecks) {
    const src = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'admin', 'modules', fileName), 'utf8')
    for (const token of tokens) {
      assert.equal(src.includes(token), true, `${fileName} missing: ${token}`)
    }
  }
})
