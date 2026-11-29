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
