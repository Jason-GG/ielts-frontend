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

test('App.tsx mounts /jijing* inside Layout and /practice/jijing/part/:partNumber outside Layout', () => {
  const appSource = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8')
  const layoutStart = appSource.indexOf('<Route element={<Layout />}>')
  const layoutEnd = appSource.indexOf('</Route>', layoutStart)
  assert.ok(layoutStart > -1 && layoutEnd > layoutStart)

  const insideLayout = appSource.slice(layoutStart, layoutEnd)
  const outsideLayout = appSource.slice(layoutEnd)

  assert.equal(insideLayout.includes('path="/jijing"'), true)
  assert.equal(insideLayout.includes('path="/jijing/listening"'), true)
  assert.equal(insideLayout.includes('path="/jijing/reading"'), true)
  assert.equal(insideLayout.includes('path="/jijing/writing"'), true)

  assert.equal(insideLayout.includes('/practice/jijing/part/:partNumber'), false)
  assert.equal(outsideLayout.includes('/practice/jijing/part/:partNumber'), true)
  assert.equal(outsideLayout.includes('isJijingPart'), true)
})

test('Header.tsx uses matchPrefix /jijing and JijingRankingPage bundles Listening+Reading+Writing per Part', () => {
  const headerSource = fs.readFileSync(path.join(ROOT, 'src', 'components', 'layout', 'Header.tsx'), 'utf8')
  assert.equal(headerSource.includes("matchPrefix: '/jijing'"), true)

  const pageSource = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'jijing', 'JijingRankingPage.tsx'), 'utf8')
  assert.equal(pageSource.includes('.getJijingParts()'), true)
  assert.equal(pageSource.includes('全部三科 (听+读+写)'), true)
  assert.equal(pageSource.includes('综合实考 (听+读+写)'), true)
  assert.equal(pageSource.includes('buildCombinedPartPracticeUrl'), true)
  assert.equal(pageSource.includes('buildSingleSkillPracticeUrl'), true)

  const overlaysSource = fs.readFileSync(path.join(ROOT, 'src', 'components', 'exam', 'ExamOverlays.tsx'), 'utf8')
  assert.equal(overlaysSource.includes('result.subject_breakdown'), true)
})

test('jijingHelpers filters Parts by partNumber, skillFocus, progressStatus, and picks recommended Part', async () => {
  const helpers = await loadTsModule('src/pages/jijing/jijingHelpers.ts')

  const sampleParts = [
    {
      partNumber: 1,
      label: 'Part 1',
      title: '机经综合实考 Part 1',
      hitFrequency: 31,
      totalQuestions: 24,
      completedSubjects: 3,
      totalSubjects: 3,
      status: '已完成',
      listening: { id: 1, status: '已完成', testId: 6, sectionId: 18 },
      reading: { id: 21, status: '已完成', testId: 486, sectionId: 1618 },
      writing: { id: 41, status: '已完成', testId: 490, sectionId: 1630 },
    },
    {
      partNumber: 2,
      label: 'Part 2',
      title: '机经综合实考 Part 2',
      hitFrequency: 30,
      totalQuestions: 24,
      completedSubjects: 1,
      totalSubjects: 3,
      status: '练习中',
      listening: { id: 2, status: '已完成', testId: 6, sectionId: 19 },
      reading: { id: 22, status: '未开始', testId: 486, sectionId: 1619 },
      writing: { id: 42, status: '未开始', testId: 490, sectionId: 1631 },
    },
    {
      partNumber: 3,
      label: 'Part 3',
      title: '机经综合实考 Part 3',
      hitFrequency: 29,
      totalQuestions: 25,
      completedSubjects: 0,
      totalSubjects: 3,
      status: '未开始',
      listening: { id: 3, status: '未开始', testId: 6, sectionId: 20 },
      reading: { id: 23, status: '未开始', testId: 486, sectionId: 1620 },
      writing: { id: 43, status: '未开始', testId: 491, sectionId: 1632 },
    },
  ]

  assert.deepEqual(helpers.getVisibleSkillsForFilter('all'), ['listening', 'reading', 'writing'])
  assert.deepEqual(helpers.getVisibleSkillsForFilter('reading'), ['reading'])

  // Recommended Part prioritizes in-progress over unstarted over completed
  assert.equal(helpers.pickNextRecommendedPart(sampleParts).partNumber, 2)
  assert.equal(helpers.pickNextRecommendedPart([sampleParts[0], sampleParts[2]]).partNumber, 3)
  assert.equal(helpers.pickNextRecommendedPart([sampleParts[0]]).partNumber, 1)

  // Filter by part number
  const onlyP2 = helpers.filterJijingParts(sampleParts, {
    selectedPartNumber: 2,
    skillFilter: 'all',
    progressFilter: '全部',
  })
  assert.deepEqual(onlyP2.map((p) => p.partNumber), [2])

  // Filter by overall progress
  const inProg = helpers.filterJijingParts(sampleParts, {
    selectedPartNumber: null,
    skillFilter: 'all',
    progressFilter: '练习中',
  })
  assert.deepEqual(inProg.map((p) => p.partNumber), [2])

  // Filter by specific skill's progress (Part 2 listening is 已完成 even though Part 2 overall is 练习中)
  const completedListening = helpers.filterJijingParts(sampleParts, {
    selectedPartNumber: null,
    skillFilter: 'listening',
    progressFilter: '已完成',
  })
  assert.deepEqual(completedListening.map((p) => p.partNumber), [1, 2])

  assert.equal(helpers.buildCombinedPartPracticeUrl(3), '/practice/jijing/part/3')
  assert.equal(helpers.buildSingleSkillPracticeUrl(486, 1618), '/practice/test/486?sectionId=1618')
  assert.equal(helpers.buildSingleSkillPracticeUrl(486, null), '/practice/test/486')
  assert.equal(helpers.buildSingleSkillPracticeUrl(null, 1618), null)
})

test('examTypes multi-skill helpers resolve per-section subjects, durations, labels, and qid keys cleanly', async () => {
  const examHelpers = await loadTsModule('src/components/exam/examTypes.ts')

  const mixedExamTask1 = {
    id: 1,
    part_number: 1,
    title: '机经综合实考 Part 1',
    module: 'mixed',
    subject: 'mixed',
    is_mixed_exam: true,
    total_questions: 3,
    sections: [
      {
        id: 18,
        section_number: 1,
        section_subject: 'listening',
        section_subject_label: '听力',
        groups: [{ id: 101, questions: [{ id: 1001, question_number: 1, display_number: 1, question_type: 'fill_in_blank', prompt_text: 'Name [1]' }] }],
      },
      {
        id: 1618,
        section_number: 1,
        section_subject: 'reading',
        section_subject_label: '阅读',
        groups: [{ id: 201, questions: [{ id: 2001, question_number: 1, display_number: 2, question_type: 'single_choice', prompt_text: 'TRUE/FALSE' }] }],
      },
      {
        id: 1630,
        section_number: 1,
        section_subject: 'writing',
        section_subject_label: '写作',
        title: 'Writing Task 1',
        groups: [{ id: 301, questions: [{ id: 3001, question_number: 1, display_number: 3, question_type: 'essay', prompt_text: 'WRITING TASK 1' }] }],
      },
    ],
  }

  assert.equal(examHelpers.resolveSectionSubject(mixedExamTask1.sections[0], mixedExamTask1), 'listening')
  assert.equal(examHelpers.resolveSectionSubject(mixedExamTask1.sections[1], mixedExamTask1), 'reading')
  assert.equal(examHelpers.resolveSectionSubject(mixedExamTask1.sections[2], mixedExamTask1), 'writing')

  assert.equal(examHelpers.isSectionWritingTask(mixedExamTask1.sections[0], false), false)
  assert.equal(examHelpers.isSectionWritingTask(mixedExamTask1.sections[1], false), false)
  assert.equal(examHelpers.isSectionWritingTask(mixedExamTask1.sections[2], false), true)

  // Listening (10m) + Reading (20m) + Writing Task 1 (20m) = 50m = 3000s
  assert.equal(examHelpers.getExamDurationSeconds(mixedExamTask1, false), 3000)

  // Task 2 raises duration to 10m + 20m + 40m = 70m = 4200s
  const mixedExamTask2 = {
    ...mixedExamTask1,
    sections: [
      mixedExamTask1.sections[0],
      mixedExamTask1.sections[1],
      {
        ...mixedExamTask1.sections[2],
        section_number: 2,
        title: 'Writing Task 2',
      },
    ],
  }
  assert.equal(examHelpers.getExamDurationSeconds(mixedExamTask2, false), 4200)

  assert.equal(examHelpers.getModuleLabelZh(mixedExamTask1), '三科综合')
  assert.equal(examHelpers.getModuleLabelZh(mixedExamTask1, mixedExamTask1.sections[0]), '综合 · 听力')
  assert.equal(examHelpers.getModuleLabelZh(mixedExamTask1, mixedExamTask1.sections[1]), '综合 · 阅读')
  assert.equal(examHelpers.getModuleLabelZh(mixedExamTask1, mixedExamTask1.sections[2]), '综合 · 写作')

  const flat = examHelpers.flattenExamQuestions(mixedExamTask1.sections, true)
  assert.deepEqual(
    flat.map((f) => ({ key: f.answerKey, num: f.displayNumber, secIdx: f.sectionIdx })),
    [
      { key: 'qid_1001', num: 1, secIdx: 0 },
      { key: 'qid_2001', num: 2, secIdx: 1 },
      { key: 'qid_3001', num: 3, secIdx: 2 },
    ],
  )
})
