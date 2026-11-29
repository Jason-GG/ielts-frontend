import assert from 'node:assert/strict'
import fs from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

let cachedHelpersPromise = null
function loadExamHelpers() {
  if (!cachedHelpersPromise) {
    const tsPath = path.join(ROOT, 'src', 'components', 'exam', 'examTypes.ts')
    const source = fs.readFileSync(tsPath, 'utf8')
    const stripped = stripTypeScriptTypes(source)
    const encoded = Buffer.from(stripped, 'utf8').toString('base64')
    cachedHelpersPromise = import(`data:text/javascript;base64,${encoded}`)
  }
  return cachedHelpersPromise
}

test('App.tsx renders /practice/test/:testId and /practice/generated/:setId outside marketing <Layout />', () => {
  const appSource = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8')
  const layoutStart = appSource.indexOf('<Route element={<Layout />}>')
  const layoutEnd = appSource.indexOf('</Route>', layoutStart)
  assert.ok(layoutStart > -1 && layoutEnd > layoutStart, 'Layout route wrapper should exist')

  const insideLayout = appSource.slice(layoutStart, layoutEnd)
  const outsideLayout = appSource.slice(layoutEnd)

  assert.equal(insideLayout.includes('/practice/test/:testId'), false, 'Exam route must not be nested inside Layout')
  assert.equal(insideLayout.includes('/practice/generated/:setId'), false, 'Generated set exam route must not be nested inside Layout')
  assert.equal(outsideLayout.includes('/practice/test/:testId'), true, 'Exam route must be mounted as standalone route')
  assert.equal(outsideLayout.includes('/practice/generated/:setId'), true, 'Generated exam route must be mounted as standalone route')
})

test('parseInlineBlanks handles [N] ......, {{N}}, and {{blank}} placeholders inline', async () => {
  const helpers = await loadExamHelpers()

  const segs1 = helpers.parseInlineBlanks('small groups (max [1] ........................ people)')
  assert.deepEqual(segs1, [
    { type: 'text', text: 'small groups (max ' },
    { type: 'blank', questionNumber: 1 },
    { type: 'text', text: ' people)' },
  ])

  const segs2 = helpers.parseInlineBlanks('509, {{2}} / 1137, {{3}} in Seattle')
  assert.deepEqual(segs2, [
    { type: 'text', text: '509, ' },
    { type: 'blank', questionNumber: 2 },
    { type: 'text', text: ' / 1137, ' },
    { type: 'blank', questionNumber: 3 },
    { type: 'text', text: ' in Seattle' },
  ])

  const segs3 = helpers.parseInlineBlanks('Phone Number: {{blank}}', 1)
  assert.deepEqual(segs3, [
    { type: 'text', text: 'Phone Number: ' },
    { type: 'blank', questionNumber: 1 },
  ])
})

test('collectEmbeddedBlankNumbers prevents duplicate inputs for table/form completion groups', async () => {
  const helpers = await loadExamHelpers()
  const group = {
    id: 3024,
    section_id: 626,
    group_order: 1,
    question_start: 1,
    question_end: 6,
    group_type: 'table_completion',
    instructions: 'Complete the table below.',
    shared_content_json: {
      headers: ['Name', 'Info'],
      rows: [
        ['Taster day', 'small groups (max {{1}} people)'],
        ['Level 1', 'understanding the {{2}} and {{3}}'],
      ],
    },
    questions: [],
  }
  const nums = helpers.collectEmbeddedBlankNumbers(group)
  assert.deepEqual(Array.from(nums).sort((a, b) => a - b), [1, 2, 3])
})

test('isDisplayableParagraphLabel hides artificial numeric badges ("1","2") while keeping lettered labels ("A","B")', async () => {
  const helpers = await loadExamHelpers()
  assert.equal(helpers.isDisplayableParagraphLabel('1'), false)
  assert.equal(helpers.isDisplayableParagraphLabel('10'), false)
  assert.equal(helpers.isDisplayableParagraphLabel(''), false)
  assert.equal(helpers.isDisplayableParagraphLabel(null), false)
  assert.equal(helpers.isDisplayableParagraphLabel('A'), true)
  assert.equal(helpers.isDisplayableParagraphLabel('G'), true)
  assert.equal(helpers.isDisplayableParagraphLabel('Section A'), true)
})

test('groupNotesBySubheading groups shared prefixes and suppresses prefixes redundant with group title', async () => {
  const helpers = await loadExamHelpers()

  const readingNotes = helpers.groupNotesBySubheading(
    [
      { id: 1, question_number: 1, prompt_text: 'Family and early life — wealth from [1] ......' },
      { id: 2, question_number: 2, prompt_text: 'Family and early life — their [2] ......' },
      { id: 3, question_number: 3, prompt_text: 'The sisters as art collectors — their [3] ......' },
    ],
    'Gwendoline and Margaret Davies (Questions 1–7)',
  )
  assert.equal(readingNotes.length, 2)
  assert.equal(readingNotes[0].heading, 'Family and early life')
  assert.equal(readingNotes[0].questions.length, 2)
  assert.equal(readingNotes[0].questions[0].prompt_text, 'wealth from [1] ......')
  assert.equal(readingNotes[1].heading, 'The sisters as art collectors')
  assert.equal(readingNotes[1].questions.length, 1)

  const redundantNotes = helpers.groupNotesBySubheading(
    [{ id: 7, question_number: 7, prompt_text: 'General information — Bring a [7] ......' }],
    'General information (Questions 7–10)',
  )
  assert.equal(redundantNotes.length, 1)
  assert.equal(redundantNotes[0].heading, null)
  assert.equal(redundantNotes[0].questions[0].prompt_text, 'Bring a [7] ......')
})

test('getMultiSelectConfig, getRadioMatrixConfig, and getWordBankConfig classify official IELTS question groups accurately', async () => {
  const helpers = await loadExamHelpers()

  // Multi-select (Choose TWO letters, A-E)
  const optsAE = ['A', 'B', 'C', 'D', 'E'].map((k) => ({ key: k, text: `Option ${k}` }))
  const multi = helpers.getMultiSelectConfig({
    group_type: 'multiple_choice',
    instructions: 'Choose TWO letters, A–E. Which TWO features had the greatest impact?',
    questions: [
      { id: 21, question_number: 21, prompt_text: 'Feature (Choice 1 of 2, A–E)', options_json: optsAE },
      { id: 22, question_number: 22, prompt_text: 'Feature (Choice 2 of 2, A–E)', options_json: optsAE },
    ],
  })
  assert.ok(multi)
  assert.equal(multi.requiredCount, 2)
  assert.equal(multi.options.length, 5)
  assert.match(multi.stem, /Which TWO features/)

  // Radio Grid Matrix (Matching Information A-G)
  const optsAG = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((k) => ({ key: k, text: `Section ${k}` }))
  const matrix = helpers.getRadioMatrixConfig({
    group_type: 'matching_information',
    instructions: 'Which section contains the following information?',
    questions: [
      { id: 14, question_number: 14, prompt_text: 'examples of strategies', options_json: optsAG },
      { id: 15, question_number: 15, prompt_text: 'data indicating extent', options_json: optsAG },
    ],
  })
  assert.ok(matrix)
  assert.equal(matrix.columns.length, 7)
  assert.equal(matrix.columns[0].key, 'A')

  // Word Bank (Summary Completion with box_options)
  const wbSummary = helpers.getWordBankConfig({
    group_type: 'summary_completion',
    instructions: 'Complete the summary using the list of words, A–I, below.',
    shared_content_json: {
      box_options: [
        { key: 'A', text: 'national governments' },
        { key: 'B', text: 'agricultural developments' },
      ],
    },
    questions: [{ id: 31, question_number: 31, prompt_text: 'sugar farming depended on [31] .......... .' }],
  })
  assert.ok(wbSummary)
  assert.equal(wbSummary.isSummaryProse, true)
  assert.equal(wbSummary.allowReuse, false)

  // Word Bank (Matching Features with NB reuse)
  const wbReuse = helpers.getWordBankConfig({
    group_type: 'matching_features',
    instructions: 'Match each statement. NB You may use any letter more than once.',
    shared_content_json: {
      box_options: [
        { key: 'A', text: 'Nick Antonio' },
        { key: 'B', text: 'Justin Feinstein' },
      ],
    },
    questions: [{ id: 22, question_number: 22, prompt_text: 'It is unpleasant...' }],
  })
  assert.ok(wbReuse)
  assert.equal(wbReuse.isSummaryProse, false)
  assert.equal(wbReuse.allowReuse, true)
})

test('buildHighlightedSegments merges overlapping highlight intervals safely', async () => {
  const helpers = await loadExamHelpers()
  const segs = helpers.buildHighlightedSegments('The Davies sisters collected French art.', [
    { id: 'h1', blockId: 'p1', sectionId: 1, start: 4, end: 18, text: 'Davies sisters', color: 'yellow', createdAt: 1 },
    { id: 'h2', blockId: 'p1', sectionId: 1, start: 11, end: 28, text: 'sisters collected', color: 'yellow', createdAt: 2 },
  ])
  assert.equal(segs.map((s) => s.text).join(''), 'The Davies sisters collected French art.')
  assert.equal(segs[0].highlight, undefined)
  assert.equal(segs[1].highlight.id, 'h1')
  assert.equal(segs[2].highlight.id, 'h2')
  assert.equal(segs[3].highlight, undefined)
})

test('countdown durations, TFNG normalization, and duplicate number stripping work cleanly', async () => {
  const helpers = await loadExamHelpers()

  assert.equal(helpers.getExamDurationSeconds({ module: 'listening', sections: [{}, {}, {}, {}] }, false), 1800)
  assert.equal(helpers.getExamDurationSeconds({ module: 'listening', sections: [{}] }, true), 600)
  assert.equal(helpers.getExamDurationSeconds({ module: 'reading', sections: [{}, {}, {}] }, false), 3600)
  assert.equal(helpers.getExamDurationSeconds({ module: 'reading', sections: [{}] }, true), 1200)
  assert.equal(helpers.getExamDurationSeconds({ module: 'writing', sections: [{ section_number: 1, groups: [] }, { section_number: 2, groups: [] }] }, false), 3600)
  assert.equal(
    helpers.getExamDurationSeconds(
      { module: 'writing', sections: [{ section_number: 2, title: 'Writing Task 2', groups: [] }] },
      true,
    ),
    2400,
  )

  assert.equal(helpers.stripLeadingQuestionNumber('17 Prepping an actor', 17), 'Prepping an actor')
  assert.equal(helpers.stripLeadingQuestionNumber('15. Exhibition', 15), 'Exhibition')

  const norm = helpers.normalizeTfngOptionLabel('TRUE', 'TRUE — if the statement agrees with the information')
  assert.equal(norm.shortLabel, 'TRUE')
  assert.equal(norm.legend, 'if the statement agrees with the information')
})
