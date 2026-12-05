import type { ExamTestDetail } from '../../types'

export type AudioPlayErrorKind = 'not_allowed' | 'aborted' | 'media_error'

export interface ListeningAutoplayDecisionParams {
  isListening: boolean
  audioStreamUrl?: string | null
  audioExists?: boolean
  isPaused: boolean
  hasResult: boolean
}

export interface AudioElementLike {
  readyState: number
  networkState?: number
  paused: boolean
  currentTime: number
  playbackRate: number
  volume: number
  play: () => Promise<void> | undefined
  pause: () => void
  load?: () => void
  addEventListener: (type: string, listener: () => void) => void
  removeEventListener: (type: string, listener: () => void) => void
}

export interface AutoplayTriggerCallbacks {
  onStarted: () => void
  onBlocked: () => void
  onError: () => void
  resetToStart?: boolean
  playbackRate?: number
  volume?: number
}

export interface AutoplayUnlockEventLike {
  type?: string
  key?: string
  target?: unknown
}

export interface AutoplayUnlockTargetLike {
  addEventListener: (
    type: string,
    listener: (event: AutoplayUnlockEventLike) => void,
    options?: boolean | AddEventListenerOptions,
  ) => void
  removeEventListener: (
    type: string,
    listener: (event: AutoplayUnlockEventLike) => void,
    options?: boolean | EventListenerOptions,
  ) => void
}

const NON_ACTIVATING_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'Escape',
  'CapsLock',
  'NumLock',
  'ScrollLock',
])

/**
 * Verify a section has a usable audio stream URL and is not explicitly marked missing.
 */
export function hasValidAudioSource(audioStreamUrl?: string | null, audioExists?: boolean): boolean {
  if (audioExists === false) return false
  return typeof audioStreamUrl === 'string' && audioStreamUrl.trim().length > 0
}

/**
 * Decide whether listening audio should auto-start for the current exam state.
 * Suppresses autoplay when paused, in post-submission review mode, on non-listening sections,
 * or when no valid audio stream URL exists.
 */
export function shouldAutoTriggerListeningAudio(params: ListeningAutoplayDecisionParams): boolean {
  if (!params.isListening) return false
  if (params.isPaused || params.hasResult) return false
  return hasValidAudioSource(params.audioStreamUrl, params.audioExists)
}

/**
 * Classify HTMLMediaElement.play() rejection reasons so browser autoplay blocks
 * (NotAllowedError) and benign rapid-switch interruptions (AbortError) are never
 * misreported as broken audio files.
 */
export function classifyAudioPlayError(err: unknown): AudioPlayErrorKind {
  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name?: unknown }).name || '')
      : ''
  const message =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : String(err || '')

  if (
    name === 'NotAllowedError' ||
    /notallowederror|autoplay|user\s+(?:didn't\s+interact|gesture|activation)/i.test(message)
  ) {
    return 'not_allowed'
  }
  if (
    name === 'AbortError' ||
    /aborterror|interrupted by a new load request|interrupted by a call to pause/i.test(message)
  ) {
    return 'aborted'
  }
  return 'media_error'
}

/**
 * In active multi-part listening exams (e.g., 4-part Cambridge Listening or Listening Generated Sets),
 * CD IELTS / itongzhuo audio flows continuously from Part 1 -> Part 2 -> Part 3 -> Part 4.
 * Return the next section index only when the exam is active (not paused, not submitted)
 * AND the immediately following section is also a listening section with playable audio.
 * Never auto-advance out of Listening into Reading/Writing in mixed exams.
 */
export function getNextListeningSectionIndex(
  exam: ExamTestDetail | null | undefined,
  activeSecIdx: number,
  options: { isPaused: boolean; hasResult: boolean },
): number | null {
  if (!exam || options.isPaused || options.hasResult) return null
  const nextIdx = activeSecIdx + 1
  if (nextIdx < 0 || nextIdx >= exam.sections.length) return null
  const nextSection = exam.sections[nextIdx]
  if (!nextSection) return null

  const raw = (nextSection.section_subject || exam.module || exam.subject || '').toLowerCase()
  const nextIsListening = raw.includes('listen') || raw.includes('听力')
  if (!nextIsListening) return null
  if (!hasValidAudioSource(nextSection.audio_stream_url, nextSection.audio_exists)) return null
  return nextIdx
}

export function isNonActivatingKey(key?: string): boolean {
  if (!key) return false
  return NON_ACTIVATING_KEYS.has(key)
}

export function isAudioUnlockIgnoredTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false
  const maybeEl = target as { closest?: (selector: string) => unknown }
  if (typeof maybeEl.closest === 'function') {
    return Boolean(maybeEl.closest('[data-audio-unlock-ignore="true"]'))
  }
  return false
}

/**
 * Trigger playback on an HTMLAudioElement safely without duplicate play() calls or
 * race conditions during rapid section switches.
 * - If readyState >= 1 (HAVE_METADATA or higher), invokes play() immediately.
 * - Otherwise waits for `loadedmetadata` or `canplay` and triggers play() once.
 * Returns a cancel function to abort listeners and suppress stale Promise callbacks.
 */
export function startListeningAutoplay(
  audio: AudioElementLike,
  callbacks: AutoplayTriggerCallbacks,
): () => void {
  let cancelled = false
  let playInFlight = false
  let started = false
  let readyListenersAttached = false

  if (typeof callbacks.playbackRate === 'number' && Number.isFinite(callbacks.playbackRate)) {
    audio.playbackRate = callbacks.playbackRate
  }
  if (typeof callbacks.volume === 'number' && Number.isFinite(callbacks.volume)) {
    audio.volume = callbacks.volume
  }

  if (callbacks.resetToStart) {
    if (!audio.paused) {
      audio.pause()
    }
    try {
      audio.currentTime = 0
    } catch {
      // Some browsers throw InvalidStateError if currentTime is written at HAVE_NOTHING (readyState 0)
    }
  }

  const cleanupReadyListeners = () => {
    if (!readyListenersAttached) return
    readyListenersAttached = false
    audio.removeEventListener('loadedmetadata', onMediaReady)
    audio.removeEventListener('canplay', onMediaReady)
  }

  const attemptPlay = () => {
    if (cancelled || started || playInFlight) return
    playInFlight = true
    let playResult: Promise<void> | undefined
    try {
      playResult = audio.play()
    } catch (syncErr) {
      playInFlight = false
      if (cancelled) return
      const kind = classifyAudioPlayError(syncErr)
      if (kind === 'not_allowed') {
        cleanupReadyListeners()
        callbacks.onBlocked()
      } else if (kind === 'media_error') {
        cleanupReadyListeners()
        callbacks.onError()
      }
      return
    }

    if (playResult && typeof playResult.then === 'function') {
      playResult
        .then(() => {
          playInFlight = false
          if (cancelled) return
          started = true
          cleanupReadyListeners()
          callbacks.onStarted()
        })
        .catch((err) => {
          playInFlight = false
          if (cancelled) return
          const kind = classifyAudioPlayError(err)
          if (kind === 'not_allowed') {
            cleanupReadyListeners()
            callbacks.onBlocked()
          } else if (kind === 'aborted') {
            // Benign interruption caused by rapid section switch or reload
          } else {
            cleanupReadyListeners()
            callbacks.onError()
          }
        })
    } else {
      playInFlight = false
      if (cancelled) return
      started = true
      cleanupReadyListeners()
      callbacks.onStarted()
    }
  }

  const onMediaReady = () => {
    if (cancelled || started || playInFlight) return
    attemptPlay()
  }

  if (audio.readyState >= 1) {
    attemptPlay()
  } else {
    readyListenersAttached = true
    audio.addEventListener('loadedmetadata', onMediaReady)
    audio.addEventListener('canplay', onMediaReady)
    if (typeof audio.networkState === 'number' && audio.networkState === 0 && typeof audio.load === 'function') {
      audio.load()
    }
  }

  return () => {
    cancelled = true
    cleanupReadyListeners()
  }
}

/**
 * Attach one-shot user-gesture listeners (pointerdown / click / keydown) so that if a browser
 * initially blocked autoplay with NotAllowedError, the candidate's first interaction in the exam
 * immediately starts listening playback without interfering with explicit audio/exam controls.
 */
export function attachFirstInteractionAudioUnlock(
  target: AutoplayUnlockTargetLike,
  onUnlock: () => void,
): () => void {
  let active = true

  const detach = () => {
    if (!active) return
    active = false
    target.removeEventListener('pointerdown', handleInteraction, true)
    target.removeEventListener('click', handleInteraction, true)
    target.removeEventListener('keydown', handleInteraction, true)
  }

  const handleInteraction = (event: AutoplayUnlockEventLike) => {
    if (!active) return
    if (event.type === 'keydown' && isNonActivatingKey(event.key)) return
    if (isAudioUnlockIgnoredTarget(event.target)) return
    detach()
    onUnlock()
  }

  target.addEventListener('pointerdown', handleInteraction, true)
  target.addEventListener('click', handleInteraction, true)
  target.addEventListener('keydown', handleInteraction, true)

  return detach
}
