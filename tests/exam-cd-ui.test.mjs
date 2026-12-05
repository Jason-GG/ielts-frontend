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

let cachedAutoplayPromise = null
function loadListeningAutoplay() {
  if (!cachedAutoplayPromise) {
    const tsPath = path.join(ROOT, 'src', 'components', 'exam', 'listeningAutoplay.ts')
    const source = fs.readFileSync(tsPath, 'utf8')
    const stripped = stripTypeScriptTypes(source)
    const encoded = Buffer.from(stripped, 'utf8').toString('base64')
    cachedAutoplayPromise = import(`data:text/javascript;base64,${encoded}`)
  }
  return cachedAutoplayPromise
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

function createMockAudio(opts = {}) {
  const listeners = new Map()
  let playCount = 0
  let pauseCount = 0
  let loadCount = 0

  const audio = {
    readyState: opts.readyState ?? 4,
    networkState: opts.networkState,
    paused: opts.paused ?? true,
    currentTime: opts.currentTime ?? 0,
    playbackRate: 1.0,
    volume: 1.0,
    play() {
      playCount += 1
      if (opts.onPlayCall) {
        return opts.onPlayCall(playCount, audio)
      }
      audio.paused = false
      return Promise.resolve()
    },
    pause() {
      pauseCount += 1
      audio.paused = true
    },
    load() {
      loadCount += 1
      audio.readyState = 0
      audio.paused = true
      audio.currentTime = 0
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
    emit(type) {
      for (const fn of Array.from(listeners.get(type) || [])) {
        fn()
      }
    },
    getCounts() {
      return {
        playCount,
        pauseCount,
        loadCount,
        listenerCount: Array.from(listeners.values()).reduce((sum, s) => sum + s.size, 0),
      }
    },
  }
  return audio
}

test('shouldAutoTriggerListeningAudio enforces listening-only, valid URL, and pause/result suppression', async () => {
  const autoplay = await loadListeningAutoplay()

  assert.equal(
    autoplay.shouldAutoTriggerListeningAudio({
      isListening: true,
      audioStreamUrl: '/api/sections/18/audio',
      audioExists: true,
      isPaused: false,
      hasResult: false,
    }),
    true,
  )
  // Allowed when audioExists is omitted (undefined) as long as stream URL is valid
  assert.equal(
    autoplay.shouldAutoTriggerListeningAudio({
      isListening: true,
      audioStreamUrl: '/api/sections/18/audio',
      isPaused: false,
      hasResult: false,
    }),
    true,
  )
  // Suppressed when paused
  assert.equal(
    autoplay.shouldAutoTriggerListeningAudio({
      isListening: true,
      audioStreamUrl: '/api/sections/18/audio',
      audioExists: true,
      isPaused: true,
      hasResult: false,
    }),
    false,
  )
  // Suppressed in post-submission review mode
  assert.equal(
    autoplay.shouldAutoTriggerListeningAudio({
      isListening: true,
      audioStreamUrl: '/api/sections/18/audio',
      audioExists: true,
      isPaused: false,
      hasResult: true,
    }),
    false,
  )
  // Suppressed for non-listening sections or missing audio URL/file
  assert.equal(
    autoplay.shouldAutoTriggerListeningAudio({
      isListening: false,
      audioStreamUrl: '/api/sections/18/audio',
      audioExists: true,
      isPaused: false,
      hasResult: false,
    }),
    false,
  )
  assert.equal(
    autoplay.shouldAutoTriggerListeningAudio({
      isListening: true,
      audioStreamUrl: '   ',
      audioExists: true,
      isPaused: false,
      hasResult: false,
    }),
    false,
  )
  assert.equal(
    autoplay.shouldAutoTriggerListeningAudio({
      isListening: true,
      audioStreamUrl: '/api/sections/18/audio',
      audioExists: false,
      isPaused: false,
      hasResult: false,
    }),
    false,
  )
})

test('startListeningAutoplay triggers immediately when ready and defers cleanly on readyState 0 without duplicate play() calls', async () => {
  const autoplay = await loadListeningAutoplay()

  // Immediate trigger when metadata/data already loaded (e.g., cached audio or restart)
  const readyAudio = createMockAudio({ readyState: 4, currentTime: 42, paused: false })
  let startedCount = 0
  let blockedCount = 0
  let errorCount = 0

  autoplay.startListeningAutoplay(readyAudio, {
    resetToStart: true,
    playbackRate: 1.25,
    volume: 0.8,
    onStarted: () => {
      startedCount += 1
    },
    onBlocked: () => {
      blockedCount += 1
    },
    onError: () => {
      errorCount += 1
    },
  })
  await Promise.resolve()

  assert.equal(readyAudio.currentTime, 0)
  assert.equal(readyAudio.playbackRate, 1.25)
  assert.equal(readyAudio.volume, 0.8)
  assert.equal(readyAudio.getCounts().playCount, 1)
  assert.equal(startedCount, 1)
  assert.equal(blockedCount, 0)
  assert.equal(errorCount, 0)

  // Deferred trigger when readyState === 0: waits for loadedmetadata/canplay and never double-plays
  let resolveDeferredPlay
  const loadingAudio = createMockAudio({
    readyState: 0,
    onPlayCall: () =>
      new Promise((resolve) => {
        resolveDeferredPlay = resolve
      }),
  })
  let deferredStarted = 0

  autoplay.startListeningAutoplay(loadingAudio, {
    resetToStart: true,
    onStarted: () => {
      deferredStarted += 1
    },
    onBlocked: () => {
      throw new Error('should not be blocked')
    },
    onError: () => {
      throw new Error('should not error')
    },
  })

  assert.equal(loadingAudio.getCounts().playCount, 0, 'play() must wait until media is ready')
  loadingAudio.readyState = 1
  loadingAudio.emit('loadedmetadata')
  loadingAudio.readyState = 3
  loadingAudio.emit('canplay')

  assert.equal(loadingAudio.getCounts().playCount, 1, 'loadedmetadata + canplay must not cause duplicate play() calls')
  resolveDeferredPlay()
  await Promise.resolve()
  assert.equal(deferredStarted, 1)
  assert.equal(loadingAudio.getCounts().listenerCount, 0, 'ready listeners must be cleaned up after playback starts')
})

test('startListeningAutoplay handles NotAllowedError without flagging audioError and ignores cancelled rapid section switches', async () => {
  const autoplay = await loadListeningAutoplay()

  // Browser autoplay restriction (NotAllowedError) -> calls onBlocked, NOT onError
  const blockedAudio = createMockAudio({
    readyState: 3,
    onPlayCall: () => Promise.reject(Object.assign(new Error('play() failed because the user did not interact'), { name: 'NotAllowedError' })),
  })
  let blockedCalls = 0
  let errorCalls = 0
  autoplay.startListeningAutoplay(blockedAudio, {
    resetToStart: true,
    onStarted: () => {
      throw new Error('should not start')
    },
    onBlocked: () => {
      blockedCalls += 1
    },
    onError: () => {
      errorCalls += 1
    },
  })
  await new Promise((r) => setTimeout(r, 0))
  assert.equal(blockedCalls, 1)
  assert.equal(errorCalls, 0, 'NotAllowedError must never be reported as a media audioError')

  // Genuine media/decode error -> calls onError, NOT onBlocked
  const brokenAudio = createMockAudio({
    readyState: 3,
    onPlayCall: () => Promise.reject(Object.assign(new Error('The element has no supported sources.'), { name: 'NotSupportedError' })),
  })
  let realErrorCalls = 0
  let realBlockedCalls = 0
  autoplay.startListeningAutoplay(brokenAudio, {
    resetToStart: true,
    onStarted: () => {},
    onBlocked: () => {
      realBlockedCalls += 1
    },
    onError: () => {
      realErrorCalls += 1
    },
  })
  await new Promise((r) => setTimeout(r, 0))
  assert.equal(realErrorCalls, 1)
  assert.equal(realBlockedCalls, 0)

  // Rapid section switch cancellation ignores stale AbortError and detaches listeners
  let rejectPending
  const rapidAudio = createMockAudio({
    readyState: 0,
    onPlayCall: () =>
      new Promise((_, reject) => {
        rejectPending = reject
      }),
  })
  let staleCallbacks = 0
  const cancelPart1 = autoplay.startListeningAutoplay(rapidAudio, {
    resetToStart: true,
    onStarted: () => {
      staleCallbacks += 1
    },
    onBlocked: () => {
      staleCallbacks += 1
    },
    onError: () => {
      staleCallbacks += 1
    },
  })
  rapidAudio.emit('loadedmetadata')
  cancelPart1()
  rejectPending(Object.assign(new Error('The play() request was interrupted by a new load request.'), { name: 'AbortError' }))
  await new Promise((r) => setTimeout(r, 0))
  assert.equal(staleCallbacks, 0)
  assert.equal(rapidAudio.getCounts().listenerCount, 0)
})

test('attachFirstInteractionAudioUnlock unlocks once on click/keydown while ignoring modifier keys and audio/exam control buttons', async () => {
  const autoplay = await loadListeningAutoplay()
  const registered = new Map()
  const fakeWindow = {
    addEventListener(type, fn) {
      if (!registered.has(type)) registered.set(type, new Set())
      registered.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      registered.get(type)?.delete(fn)
    },
    dispatch(type, event) {
      for (const fn of Array.from(registered.get(type) || [])) {
        fn({ type, ...event })
      }
    },
  }

  let unlockCount = 0
  autoplay.attachFirstInteractionAudioUnlock(fakeWindow, () => {
    unlockCount += 1
  })

  // Modifier keys and ignored buttons should not trigger unlock
  fakeWindow.dispatch('keydown', { key: 'Shift' })
  fakeWindow.dispatch('keydown', { key: 'Escape' })
  fakeWindow.dispatch('click', {
    target: { closest: (sel) => (sel === '[data-audio-unlock-ignore="true"]' ? {} : null) },
  })
  assert.equal(unlockCount, 0)

  // First normal interaction unlocks once and cleans up all listeners
  fakeWindow.dispatch('pointerdown', {
    target: { closest: () => null },
  })
  assert.equal(unlockCount, 1)

  fakeWindow.dispatch('click', { target: { closest: () => null } })
  fakeWindow.dispatch('keydown', { key: 'Enter' })
  assert.equal(unlockCount, 1)
  const remainingListeners = Array.from(registered.values()).reduce((sum, s) => sum + s.size, 0)
  assert.equal(remainingListeners, 0)
})

test('getNextListeningSectionIndex auto-advances across multi-part listening exams only while active', async () => {
  const autoplay = await loadListeningAutoplay()

  const fourPartListening = {
    id: 1,
    module: 'listening',
    sections: [
      { id: 101, section_number: 1, audio_exists: true, audio_stream_url: '/api/sections/101/audio' },
      { id: 102, section_number: 2, audio_exists: true, audio_stream_url: '/api/sections/102/audio' },
      { id: 103, section_number: 3, audio_exists: true, audio_stream_url: '/api/sections/103/audio' },
      { id: 104, section_number: 4, audio_exists: true, audio_stream_url: '/api/sections/104/audio' },
    ],
  }

  assert.equal(autoplay.getNextListeningSectionIndex(fourPartListening, 0, { isPaused: false, hasResult: false }), 1)
  assert.equal(autoplay.getNextListeningSectionIndex(fourPartListening, 2, { isPaused: false, hasResult: false }), 3)
  assert.equal(autoplay.getNextListeningSectionIndex(fourPartListening, 3, { isPaused: false, hasResult: false }), null)
  assert.equal(autoplay.getNextListeningSectionIndex(fourPartListening, 0, { isPaused: true, hasResult: false }), null)
  assert.equal(autoplay.getNextListeningSectionIndex(fourPartListening, 0, { isPaused: false, hasResult: true }), null)

  // Mixed 3-skill exam: never auto-advance from Listening into Reading
  const mixedExam = {
    id: 2,
    module: 'mixed',
    is_mixed_exam: true,
    sections: [
      { id: 201, section_number: 1, section_subject: 'listening', audio_exists: true, audio_stream_url: '/api/sections/201/audio' },
      { id: 202, section_number: 1, section_subject: 'reading', audio_exists: false, audio_stream_url: '' },
      { id: 203, section_number: 1, section_subject: 'writing', audio_exists: false, audio_stream_url: '' },
    ],
  }
  assert.equal(autoplay.getNextListeningSectionIndex(mixedExam, 0, { isPaused: false, hasResult: false }), null)
})

test('ExamTopBar and ExamPracticePage wire listening autoplay, restart nonce, fallback banner, and multi-part advance', () => {
  const topBarSource = fs.readFileSync(path.join(ROOT, 'src', 'components', 'exam', 'ExamTopBar.tsx'), 'utf8')
  const practiceSource = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'practice', 'ExamPracticePage.tsx'), 'utf8')

  assert.equal(topBarSource.includes('startListeningAutoplay'), true)
  assert.equal(topBarSource.includes('shouldAutoTriggerListeningAudio'), true)
  assert.equal(topBarSource.includes('attachFirstInteractionAudioUnlock'), true)
  assert.equal(topBarSource.includes('getNextListeningSectionIndex'), true)
  assert.equal(topBarSource.includes('preload="auto"'), true)
  assert.equal(topBarSource.includes('data-testid="listening-autoplay-banner"'), true)
  assert.equal(topBarSource.includes('data-audio-unlock-ignore="true"'), true)

  assert.equal(practiceSource.includes('audioRestartNonce={examRunId}'), true)
  assert.equal(practiceSource.includes('activeSecIdx={activeSecIdx}'), true)
  assert.equal(practiceSource.includes('onAutoAdvanceListeningSection={handleAutoAdvanceListeningSection}'), true)
})
