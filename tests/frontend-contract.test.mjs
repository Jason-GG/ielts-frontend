import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const FRONTEND_BASE = process.env.FRONTEND_URL || 'http://127.0.0.1:5173'

test('production build artifacts exist in dist/', () => {
  const indexHtml = path.join(ROOT, 'dist', 'index.html')
  assert.equal(fs.existsSync(indexHtml), true, 'dist/index.html should exist after npm run build')
  const html = fs.readFileSync(indexHtml, 'utf8')
  assert.match(html, /<div id="root"><\/div>/)
})

test('Vite dev proxy forwards /api/home/summary and matches Home stats schema', async () => {
  const res = await fetch(`${FRONTEND_BASE}/api/home/summary`)
  assert.equal(res.status, 200)
  const data = await res.json()
  assert.ok(data.stats.total_books >= 28)
  assert.ok(data.stats.total_tests >= 370)
  assert.ok(data.stats.total_questions >= 8000)
  assert.equal(data.cambridgeBooksRange, 'C1–C21')
})

test('Question bank & Jijing contracts match TypeScript frontend models', async () => {
  const [listenRes, readARes, writeARes, jijingRes, setsRes] = await Promise.all([
    fetch(`${FRONTEND_BASE}/api/question-banks/listening`),
    fetch(`${FRONTEND_BASE}/api/question-banks/reading?variant=A`),
    fetch(`${FRONTEND_BASE}/api/question-banks/writing?variant=A`),
    fetch(`${FRONTEND_BASE}/api/jijing/listening`),
    fetch(`${FRONTEND_BASE}/api/sets?category=practice-a`),
  ])

  for (const r of [listenRes, readARes, writeARes, jijingRes, setsRes]) {
    assert.equal(r.status, 200)
  }

  const listen = await listenRes.json()
  assert.ok(Array.isArray(listen.books) && listen.books.length >= 20)
  const sampleItem = listen.books[0].tests[0].parts[0].items[0]
  assert.equal(typeof sampleItem.testId, 'number')
  assert.equal(typeof sampleItem.sectionId, 'number')
  assert.ok(['未开始', '练习中', '已完成'].includes(sampleItem.status))

  const readA = await readARes.json()
  assert.ok(Array.isArray(readA.books) && readA.books.length >= 10)
  assert.ok(Array.isArray(readA.scenes))

  const writeA = await writeARes.json()
  assert.ok(Array.isArray(writeA.papers) && writeA.papers.length >= 20)
  assert.equal(typeof writeA.papers[0].prompt, 'string')

  const jijing = await jijingRes.json()
  assert.equal(jijing.total, 20)
  assert.equal(typeof jijing.items[0].testId, 'number')

  const sets = await setsRes.json()
  assert.ok(sets.books.length >= 10)
  assert.equal(sets.books[0].tests[0].subjects.length, 4)
})

test('Demo WeChat login + Exam runner detail contract works through Vite proxy', async () => {
  const loginRes = await fetch(`${FRONTEND_BASE}/api/auth/demo-wechat-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  })
  assert.equal(loginRes.status, 200)
  const { token, user } = await loginRes.json()
  assert.ok(token.length > 16)
  assert.equal(user.username, 'demo_student')

  const listen = await (await fetch(`${FRONTEND_BASE}/api/question-banks/listening`)).json()
  const firstItem = listen.books[0].tests[0].parts[0].items[0]

  const detailRes = await fetch(
    `${FRONTEND_BASE}/api/tests/${firstItem.testId}?section_id=${firstItem.sectionId}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  assert.equal(detailRes.status, 200)
  const detail = await detailRes.json()
  assert.equal(detail.id, firstItem.testId)
  assert.equal(detail.sections.length, 1)
  assert.ok(detail.total_questions > 0)
})

test('Listening Corpus v2 three-chapter catalog & UK/US audio proxy contract works through Vite proxy', async () => {
  const [ch1Res, ch2Res, ch3Res, audioRes] = await Promise.all([
    fetch(`${FRONTEND_BASE}/api/corpus/listening?chapter=chapter-1`),
    fetch(`${FRONTEND_BASE}/api/corpus/listening?chapter=chapter-2`),
    fetch(`${FRONTEND_BASE}/api/corpus/listening?chapter=chapter-3`),
    fetch(`${FRONTEND_BASE}/api/corpus/audio?word=accommodation&accent=uk`),
  ])

  for (const r of [ch1Res, ch2Res, ch3Res, audioRes]) {
    assert.equal(r.status, 200)
  }

  const ch1 = await ch1Res.json()
  assert.equal(ch1.chapters.length, 3)
  assert.ok(ch1.wordBooks.some((b) => b.id === 'high-frequency' && b.isHero === true))
  assert.equal(ch1.specialtySeries.length, 4)

  const ch2 = await ch2Res.json()
  assert.ok(ch2.wordBooks.some((b) => b.id === 'ch2-synonym-sentence'))
  assert.equal(ch2.specialtySeries[0].cards.length, 6)

  const ch3 = await ch3Res.json()
  assert.ok(ch3.wordBooks.some((b) => b.id === 'ch3-map-core'))
  const sceneSeries = ch3.specialtySeries.find((s) => s.id === 'ch3-scenes')
  const sentSeries = ch3.specialtySeries.find((s) => s.id === 'ch3-sentences')
  assert.equal(sceneSeries.cards.length, 10)
  assert.equal(sentSeries.cards.length, 10)

  assert.match(audioRes.headers.get('content-type') || '', /audio\/mpeg/)
  const audioBuf = await audioRes.arrayBuffer()
  assert.ok(audioBuf.byteLength > 1000)
})

test('Reading Corpus (3 chapters) & Listening Audit Training (4 groups, 9 modules) contracts work through Vite proxy', async () => {
  const [r1Res, r2Res, r3Res, ltRes, ltQRes] = await Promise.all([
    fetch(`${FRONTEND_BASE}/api/corpus/reading?chapter=read-chapter-1`),
    fetch(`${FRONTEND_BASE}/api/corpus/reading?chapter=read-chapter-2`),
    fetch(`${FRONTEND_BASE}/api/corpus/reading?chapter=read-chapter-3`),
    fetch(`${FRONTEND_BASE}/api/corpus/listening-training`),
    fetch(`${FRONTEND_BASE}/api/corpus/listening-training/modules/lt-fill-p1-predict/questions?limit=5`),
  ])

  for (const r of [r1Res, r2Res, r3Res, ltRes, ltQRes]) {
    assert.equal(r.status, 200)
  }

  const r1 = await r1Res.json()
  assert.equal(r1.chapters.length, 3)
  assert.ok(r1.wordBooks.some((b) => b.id === 'read-core-words'))
  assert.equal(r1.specialtySeries[0].cards.length, 10)

  const r2 = await r2Res.json()
  assert.ok(r2.wordBooks.some((b) => b.id === 'read-ch2-exam-keyword'))
  assert.ok(r2.wordBooks.some((b) => b.id === 'read-ch2-tfng'))

  const r3 = await r3Res.json()
  assert.ok(r3.wordBooks.some((b) => b.id === 'read-ch3-long-sentence'))
  assert.ok(r3.wordBooks.some((b) => b.id === 'read-ch3-paragraph-heading'))

  const lt = await ltRes.json()
  assert.equal(lt.groups.length, 4)
  assert.equal(
    lt.groups.reduce((acc, g) => acc + g.modules.length, 0),
    9,
  )
  assert.ok(lt.totalQuestions >= 60)

  const ltQ = await ltQRes.json()
  assert.equal(ltQ.module.id, 'lt-fill-p1-predict')
  assert.ok(ltQ.questions.length >= 5)
})

test('Jijing Parts IELTS combined catalog & Part 1 multi-skill exam contract work through Vite proxy', async () => {
  const [partsRes, part1Res] = await Promise.all([
    fetch(`${FRONTEND_BASE}/api/jijing/parts`),
    fetch(`${FRONTEND_BASE}/api/jijing/parts/1`),
  ])
  assert.equal(partsRes.status, 200)
  assert.equal(part1Res.status, 200)

  const parts = await partsRes.json()
  assert.equal(parts.totalParts, 20)
  assert.equal(parts.totalItems, 60)
  assert.equal(parts.parts.length, 20)
  assert.equal(parts.parts[0].partNumber, 1)
  assert.equal(parts.parts[0].totalSubjects, 3)
  assert.ok(parts.parts[0].listening.sectionId)
  assert.ok(parts.parts[0].reading.sectionId)
  assert.ok(parts.parts[0].writing.sectionId)

  const part1 = await part1Res.json()
  assert.equal(part1.module, 'mixed')
  assert.equal(part1.is_mixed_exam, true)
  assert.equal(part1.sections.length, 3)
  assert.deepEqual(
    part1.sections.map((s) => s.section_subject),
    ['listening', 'reading', 'writing'],
  )
  assert.ok(part1.total_questions >= 20)
})
