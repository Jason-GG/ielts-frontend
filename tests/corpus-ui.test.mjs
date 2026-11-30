import assert from 'node:assert/strict'
import fs from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

let cachedCorpusUtils = null
function loadCorpusUtils() {
  if (!cachedCorpusUtils) {
    const tsPath = path.join(ROOT, 'src', 'components', 'corpus', 'corpusUtils.ts')
    const source = fs.readFileSync(tsPath, 'utf8')
    const stripped = stripTypeScriptTypes(source)
    const encoded = Buffer.from(stripped, 'utf8').toString('base64')
    cachedCorpusUtils = import(`data:text/javascript;base64,${encoded}`)
  }
  return cachedCorpusUtils
}

test('App.tsx mounts /corpus/listening/practice/:bookId as a standalone full-width route outside <Layout />', () => {
  const appSource = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8')
  const layoutStart = appSource.indexOf('<Route element={<Layout />}>')
  const layoutEnd = appSource.indexOf('</Route>', layoutStart)
  const insideLayout = appSource.slice(layoutStart, layoutEnd)
  const outsideLayout = appSource.slice(layoutEnd)

  assert.equal(insideLayout.includes('/corpus/listening/practice/:bookId'), false)
  assert.equal(outsideLayout.includes('/corpus/listening/practice/:bookId'), true)
})

test('corpusUtils handles spelling normalization, adaptive dictation intervals, band targets, and CSV export', async () => {
  const utils = await loadCorpusUtils()

  assert.equal(utils.normalizeCorpusAnswer('  Accommodation. '), 'accommodation')
  assert.equal(utils.normalizeCorpusAnswer('public   transport'), 'public transport')

  assert.equal(utils.getAutoIntervalSeconds('map'), 4)
  assert.equal(utils.getAutoIntervalSeconds('deposit'), 6)
  assert.equal(utils.getAutoIntervalSeconds('certificate'), 8)
  assert.equal(utils.getAutoIntervalSeconds('accommodation'), 10)

  assert.equal(utils.resolveIntervalSeconds('unlimited', 'map'), null)
  assert.equal(utils.resolveIntervalSeconds('auto', 'deposit'), 6)
  assert.equal(utils.resolveIntervalSeconds('5', 'deposit'), 5)

  assert.equal(utils.formatDurationClock(125), '02:05')
  assert.equal(utils.computeTargetAccuracyForBand('high-frequency', 95, 6.0), 95)
  assert.equal(utils.computeTargetAccuracyForBand('basic', 90, 8.0), 96)
  assert.equal(utils.computeTargetAccuracyForBand('advanced', 90, 8.0), 92)

  assert.equal(utils.detectQuestionMode('chapter-2', 'ch2-synonym', []), 'ch2_paraphrase')
  assert.equal(utils.detectQuestionMode('chapter-3', 'ch3-map-core', []), 'ch3_audio_choice')
  assert.equal(utils.detectQuestionMode('chapter-1', 'high-frequency', []), 'ch1_dictation')

  const csv = utils.buildTestRecordCsv(
    {
      id: 1,
      book_id: 'high-frequency',
      scope: 'resume',
      word_count: 2,
      correct_count: 1,
      accuracy: 50,
      duration_seconds: 30,
      created_at: '2026-11-29T05:00:00Z',
      items: [
        { word_id: 1, word: 'deposit', meaning_zh: '押金', user_spelling: 'deposit', is_correct: true },
        { word_id: 2, word: 'balcony', meaning_zh: '阳台', user_spelling: 'balcny', is_correct: false },
      ],
    },
    '高频答案词',
    true,
  )
  assert.equal(csv.includes('balcony'), true)
  assert.equal(csv.includes('deposit'), false)
})

test('ListeningCorpusPage and CorpusPracticePage include all reference sections and interactive workflows', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'corpus', 'ListeningCorpusPage.tsx'), 'utf8')
  const practiceSrc = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'corpus', 'CorpusPracticePage.tsx'), 'utf8')
  const modalsSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'corpus', 'CorpusModals.tsx'), 'utf8')

  for (const token of [
    'HOT! 明星词书',
    '展开词表详情',
    '查看我的测试记录',
    '去填写目标分',
    '了解书写规范',
    '考点词替换训练',
    '同义替换训练',
    '考点精听训练',
    '雅思听力场景词',
    '语句精听训练',
  ]) {
    assert.equal(mainSrc.includes(token), true, `ListeningCorpusPage missing: ${token}`)
  }

  for (const token of [
    '点击播放 / 空白处开始听写',
    '今日计划学习',
    '全屏听写',
    '根据单词长度调整（推荐）',
    '结束本轮测试',
    '💡 考点：',
    '💡 语境',
    '不熟悉，看答案',
  ]) {
    assert.equal(practiceSrc.includes(token), true, `CorpusPracticePage missing: ${token}`)
  }

  for (const token of ['接着上次进度测试', '测试整本', '只测试我已学习的单词', '仅看错词', '导出 CSV']) {
    assert.equal(modalsSrc.includes(token), true, `CorpusModals missing: ${token}`)
  }
})

test('Header, App.tsx, ReadingCorpus, and ListeningTraining wire all 3 corpus sections and exam runners', async () => {
  const headerSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'layout', 'Header.tsx'), 'utf8')
  const appSource = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8')
  const readingPageSrc = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'corpus', 'ReadingCorpusPage.tsx'), 'utf8')
  const readingPracticeSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'pages', 'corpus', 'ReadingCorpusPracticePage.tsx'),
    'utf8',
  )
  const trainingPageSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'pages', 'corpus', 'ListeningTrainingPage.tsx'),
    'utf8',
  )
  const trainingPracticeSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'pages', 'corpus', 'ListeningTrainingPracticePage.tsx'),
    'utf8',
  )

  // Header dropdown links all 3 corpus tabs
  for (const token of ['/corpus/listening', '/corpus/reading', '/corpus/listening-training', '听力语料库', '阅读语料库', '审题训练']) {
    assert.equal(headerSrc.includes(token), true, `Header.tsx missing: ${token}`)
  }

  // App.tsx mounts overview pages inside Layout and practice/exam runners outside Layout
  const layoutStart = appSource.indexOf('<Route element={<Layout />}>')
  const layoutEnd = appSource.indexOf('</Route>', layoutStart)
  const insideLayout = appSource.slice(layoutStart, layoutEnd)
  const outsideLayout = appSource.slice(layoutEnd)

  assert.equal(insideLayout.includes('/corpus/reading'), true)
  assert.equal(insideLayout.includes('/corpus/listening-training'), true)
  assert.equal(outsideLayout.includes('/corpus/reading/practice/:bookId'), true)
  assert.equal(outsideLayout.includes('/corpus/listening-training/practice/:moduleId'), true)
  assert.equal(insideLayout.includes('/corpus/reading/practice/:bookId'), false)
  assert.equal(insideLayout.includes('/corpus/listening-training/practice/:moduleId'), false)

  // Reading Corpus overview & 5-mode exam runner tokens
  for (const token of ['刘夏来雅思阅读语料库', '开始看词识义测试', '展开词表详情', '判断题考点识别', '两步闯关训练法']) {
    assert.equal(readingPageSrc.includes(token), true, `ReadingCorpusPage missing: ${token}`)
  }
  for (const token of ['read_vocab_choice', 'read_paraphrase', 'read_tfng_exam', 'read_sentence_split', 'read_paragraph_heading', 'NOT GIVEN', '核对意群拆解', '选出本段落的中心句']) {
    assert.equal(readingPracticeSrc.includes(token), true, `ReadingCorpusPracticePage missing: ${token}`)
  }

  // Listening Training overview & exam runner tokens
  for (const token of ['雅思语料库-审题训练', '计时审题测试', '查看练习记录', '清空重练', '填空题做题技巧指南']) {
    assert.equal(trainingPageSrc.includes(token), true, `ListeningTrainingPage missing: ${token}`)
  }
  for (const token of ['✨ 完美通关！审题能力超在线！', '选对了', '选错了', '漏选了', '干扰项原因：', '提交审题试卷']) {
    assert.equal(trainingPracticeSrc.includes(token), true, `ListeningTrainingPracticePage missing: ${token}`)
  }

  // Pure helper tests for detectReadingQuestionMode & gradeListeningTrainingLocal
  const utils = await loadCorpusUtils()
  assert.equal(utils.detectReadingQuestionMode('read-core-words', []), 'read_vocab_choice')
  assert.equal(utils.detectReadingQuestionMode('read-ch2-exam-keyword', []), 'read_paraphrase')
  assert.equal(utils.detectReadingQuestionMode('read-ch2-tfng', []), 'read_tfng_exam')
  assert.equal(utils.detectReadingQuestionMode('read-ch3-long-sentence', []), 'read_sentence_split')
  assert.equal(utils.detectReadingQuestionMode('read-ch3-paragraph-heading', []), 'read_paragraph_heading')

  const sampleQ = {
    id: 99,
    module_id: 'lt-fill-p1-predict',
    code: 'sample',
    stem_source: 'C16 T1 P1',
    word_limit: 'ONE WORD ONLY',
    stem_content: 'Create a cover for an ________.',
    stem_definition: '为一个____制作保护罩',
    keywords: ['an'],
    prediction_hint: '元音开头单数名词',
    explanation_zh: '解析',
    options: [
      { id: 'a', text: 'egg', pos: 'n.', definition_zh: '鸡蛋', is_correct: true },
      { id: 'b', text: 'ornament', pos: 'n.', definition_zh: '摆件', is_correct: true },
      { id: 'c', text: 'eggs', pos: 'n.', definition_zh: '复数', is_correct: false, error_reason: '单复数不符' },
    ],
  }
  assert.equal(utils.gradeListeningTrainingLocal(sampleQ, ['a', 'b']).result_status, 1)
  const partial = utils.gradeListeningTrainingLocal(sampleQ, ['a', 'c'])
  assert.equal(partial.result_status, 3)
  assert.equal(partial.option_verdicts.find((v) => v.id === 'a').state, 'correct')
  assert.equal(partial.option_verdicts.find((v) => v.id === 'b').state, 'missed')
  assert.equal(partial.option_verdicts.find((v) => v.id === 'c').state, 'wrong')
  assert.equal(utils.gradeListeningTrainingLocal(sampleQ, ['c']).result_status, 2)
})
