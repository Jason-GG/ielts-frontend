import { useEffect, useRef, useState } from 'react'
import type { ExamSection, ExamTestDetail, PlatformUser, SubmitExamResponse } from '../../types'
import { formatCountdownLabel, formatTimeMMSS, getModuleLabelZh } from './examTypes'
import {
  attachFirstInteractionAudioUnlock,
  classifyAudioPlayError,
  getNextListeningSectionIndex,
  hasValidAudioSource,
  shouldAutoTriggerListeningAudio,
  startListeningAutoplay,
} from './listeningAutoplay'

interface ExamTopBarProps {
  exam: ExamTestDetail
  activeSection: ExamSection
  activeSecIdx: number
  audioRestartNonce?: number
  user: PlatformUser | null
  isListening: boolean
  isGeneratedSet: boolean
  remainingSeconds: number
  isPaused: boolean
  isOnline: boolean
  submitting: boolean
  savingDraft: boolean
  result: SubmitExamResponse | null
  notesBadgeCount: number
  hasTranscript: boolean
  onTogglePause: () => void
  onRequestSubmit: () => void
  onSaveAndExit: () => void
  onExitDirectly: () => void
  onRestartExam: () => void
  onAutoAdvanceListeningSection?: (nextSecIdx: number) => void
  onOpenOptions: () => void
  onToggleNotes: () => void
  onOpenScoreModal: () => void
  onOpenTranscriptModal: () => void
}

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5]

export function ExamTopBar({
  exam,
  activeSection,
  activeSecIdx,
  audioRestartNonce = 0,
  user,
  isListening,
  isGeneratedSet,
  remainingSeconds,
  isPaused,
  isOnline,
  submitting,
  savingDraft,
  result,
  notesBadgeCount,
  hasTranscript,
  onTogglePause,
  onRequestSubmit,
  onSaveAndExit,
  onExitDirectly,
  onRestartExam,
  onAutoAdvanceListeningSection,
  onOpenOptions,
  onToggleNotes,
  onOpenScoreModal,
  onOpenTranscriptModal,
}: ExamTopBarProps) {
  const [showExactSeconds, setShowExactSeconds] = useState(false)

  // Inline listening audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const lastAudioSrcRef = useRef<string | null>(null)
  const activeAutoplayCancelRef = useRef<(() => void) | null>(null)
  const autoplayPendingRef = useRef(false)
  const resumeAudioAfterPauseRef = useRef(false)
  const prevIsPausedRef = useRef(isPaused)

  const [isPlaying, setIsPlaying] = useState(false)
  const [audioCurrent, setAudioCurrent] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)
  const [playbackRate, setPlaybackRate] = useState(1.0)
  const [volume, setVolume] = useState(1.0)
  const [muted, setMuted] = useState(false)
  const [audioError, setAudioError] = useState(false)
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)

  const hasResult = Boolean(result)
  const hasAudioSource = hasValidAudioSource(activeSection.audio_stream_url, activeSection.audio_exists)

  // Mutable refs keep latest controls & flags visible inside lifecycle callbacks without forcing audio resets
  const playbackRateRef = useRef(playbackRate)
  const volumeRef = useRef(volume)
  const mutedRef = useRef(muted)
  const isPausedRef = useRef(isPaused)
  const hasResultRef = useRef(hasResult)
  const autoplayBlockedRef = useRef(autoplayBlocked)

  useEffect(() => {
    isPausedRef.current = isPaused
    hasResultRef.current = hasResult
    autoplayBlockedRef.current = autoplayBlocked
  }, [isPaused, hasResult, autoplayBlocked])

  // Sync playbackRate & volume
  useEffect(() => {
    playbackRateRef.current = playbackRate
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate
    }
  }, [playbackRate])

  useEffect(() => {
    volumeRef.current = volume
    mutedRef.current = muted
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume
    }
  }, [volume, muted])

  // Auto-trigger listening playback on mount, section switch, and exam restart
  useEffect(() => {
    activeAutoplayCancelRef.current?.()
    activeAutoplayCancelRef.current = null
    autoplayPendingRef.current = false
    resumeAudioAfterPauseRef.current = false

    setIsPlaying(false)
    setAudioCurrent(0)
    setAudioDuration(0)
    setAudioError(false)
    setAutoplayBlocked(false)

    if (!isListening || !hasAudioSource) {
      lastAudioSrcRef.current = null
      return
    }

    const audio = audioRef.current
    if (!audio) return

    const nextSrc = activeSection.audio_stream_url
    const srcChangedOnReusedElement = lastAudioSrcRef.current !== null && lastAudioSrcRef.current !== nextSrc
    lastAudioSrcRef.current = nextSrc

    audio.playbackRate = playbackRateRef.current
    audio.volume = mutedRef.current ? 0 : volumeRef.current

    if (srcChangedOnReusedElement) {
      audio.load()
    }

    const canAutoplay = shouldAutoTriggerListeningAudio({
      isListening,
      audioStreamUrl: nextSrc,
      audioExists: activeSection.audio_exists,
      isPaused: isPausedRef.current,
      hasResult: hasResultRef.current,
    })

    if (!canAutoplay) {
      if (!audio.paused) {
        audio.pause()
      }
      try {
        audio.currentTime = 0
      } catch {
        // ignore InvalidStateError before metadata loads
      }
      if (isPausedRef.current && !hasResultRef.current) {
        resumeAudioAfterPauseRef.current = true
      }
      return () => {
        if (!audio.paused) {
          audio.pause()
        }
      }
    }

    autoplayPendingRef.current = true
    const cancel = startListeningAutoplay(audio, {
      resetToStart: true,
      playbackRate: playbackRateRef.current,
      volume: mutedRef.current ? 0 : volumeRef.current,
      onStarted: () => {
        autoplayPendingRef.current = false
        setIsPlaying(true)
        setAutoplayBlocked(false)
        setAudioError(false)
      },
      onBlocked: () => {
        autoplayPendingRef.current = false
        setIsPlaying(false)
        setAutoplayBlocked(true)
        setAudioError(false)
      },
      onError: () => {
        autoplayPendingRef.current = false
        setIsPlaying(false)
        setAutoplayBlocked(false)
        setAudioError(true)
      },
    })
    activeAutoplayCancelRef.current = cancel

    return () => {
      cancel()
      if (activeAutoplayCancelRef.current === cancel) {
        activeAutoplayCancelRef.current = null
      }
      autoplayPendingRef.current = false
      if (!audio.paused) {
        audio.pause()
      }
    }
  }, [
    activeSection.id,
    activeSection.audio_stream_url,
    activeSection.audio_exists,
    isListening,
    hasAudioSource,
    audioRestartNonce,
  ])

  // Pause audio automatically when exam is paused, and resume cleanly from the same timestamp
  useEffect(() => {
    const wasPaused = prevIsPausedRef.current
    prevIsPausedRef.current = isPaused
    if (wasPaused === isPaused) return

    const audio = audioRef.current
    if (isPaused) {
      const shouldResumeLater = Boolean(
        (audio && !audio.paused) || autoplayPendingRef.current || autoplayBlockedRef.current,
      )
      activeAutoplayCancelRef.current?.()
      activeAutoplayCancelRef.current = null
      autoplayPendingRef.current = false
      setAutoplayBlocked(false)

      if (shouldResumeLater) {
        resumeAudioAfterPauseRef.current = true
      }
      if (audio && !audio.paused) {
        audio.pause()
        setIsPlaying(false)
      }
      return
    }

    if (
      resumeAudioAfterPauseRef.current &&
      audio &&
      shouldAutoTriggerListeningAudio({
        isListening,
        audioStreamUrl: activeSection.audio_stream_url,
        audioExists: activeSection.audio_exists,
        isPaused: false,
        hasResult: hasResultRef.current,
      })
    ) {
      resumeAudioAfterPauseRef.current = false
      autoplayPendingRef.current = true
      const cancel = startListeningAutoplay(audio, {
        resetToStart: false,
        playbackRate: playbackRateRef.current,
        volume: mutedRef.current ? 0 : volumeRef.current,
        onStarted: () => {
          autoplayPendingRef.current = false
          setIsPlaying(true)
          setAutoplayBlocked(false)
          setAudioError(false)
        },
        onBlocked: () => {
          autoplayPendingRef.current = false
          setIsPlaying(false)
          setAutoplayBlocked(true)
          setAudioError(false)
        },
        onError: () => {
          autoplayPendingRef.current = false
          setIsPlaying(false)
          setAutoplayBlocked(false)
          setAudioError(true)
        },
      })
      activeAutoplayCancelRef.current = cancel
    }
  }, [isPaused, isListening, activeSection.audio_stream_url, activeSection.audio_exists])

  // Stop autoplay and pause active audio cleanly once exam is submitted (review mode)
  useEffect(() => {
    if (!hasResult) return
    activeAutoplayCancelRef.current?.()
    activeAutoplayCancelRef.current = null
    autoplayPendingRef.current = false
    resumeAudioAfterPauseRef.current = false
    setAutoplayBlocked(false)

    const audio = audioRef.current
    if (audio && !audio.paused) {
      audio.pause()
      setIsPlaying(false)
    }
  }, [hasResult])

  // Cancel any leftover autoplay handle on unmount
  useEffect(() => {
    return () => {
      activeAutoplayCancelRef.current?.()
      activeAutoplayCancelRef.current = null
    }
  }, [])

  function startPlayFromUserAction() {
    const audio = audioRef.current
    if (!audio || !hasAudioSource) return
    activeAutoplayCancelRef.current?.()
    activeAutoplayCancelRef.current = null
    autoplayPendingRef.current = false
    resumeAudioAfterPauseRef.current = false
    setAutoplayBlocked(false)
    setAudioError(false)
    audio.playbackRate = playbackRateRef.current
    audio.volume = mutedRef.current ? 0 : volumeRef.current

    let playResult: Promise<void> | undefined
    try {
      playResult = audio.play()
    } catch (syncErr) {
      const kind = classifyAudioPlayError(syncErr)
      setIsPlaying(false)
      if (kind === 'not_allowed') setAutoplayBlocked(true)
      else if (kind === 'media_error') setAudioError(true)
      return
    }

    if (playResult && typeof playResult.then === 'function') {
      playResult
        .then(() => {
          setIsPlaying(true)
          setAutoplayBlocked(false)
          setAudioError(false)
        })
        .catch((err) => {
          const kind = classifyAudioPlayError(err)
          setIsPlaying(false)
          if (kind === 'not_allowed') {
            setAutoplayBlocked(true)
          } else if (kind === 'media_error') {
            setAudioError(true)
          }
        })
    } else {
      setIsPlaying(true)
    }
  }

  // Unlock autoplay automatically on first user click/keydown when browser blocks initial autoplay
  useEffect(() => {
    if (!autoplayBlocked) return
    if (
      !shouldAutoTriggerListeningAudio({
        isListening,
        audioStreamUrl: activeSection.audio_stream_url,
        audioExists: activeSection.audio_exists,
        isPaused,
        hasResult,
      })
    ) {
      return
    }
    return attachFirstInteractionAudioUnlock(window, () => {
      startPlayFromUserAction()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    autoplayBlocked,
    isPaused,
    hasResult,
    isListening,
    activeSection.id,
    activeSection.audio_stream_url,
    activeSection.audio_exists,
  ])

  function toggleAudioPlay() {
    const audio = audioRef.current
    if (!audio || !hasAudioSource) return
    if (audio.paused) {
      startPlayFromUserAction()
    } else {
      activeAutoplayCancelRef.current?.()
      activeAutoplayCancelRef.current = null
      autoplayPendingRef.current = false
      resumeAudioAfterPauseRef.current = false
      setAutoplayBlocked(false)
      audio.pause()
      setIsPlaying(false)
    }
  }

  function handleAudioEnded() {
    setIsPlaying(false)
    const nextIdx = getNextListeningSectionIndex(exam, activeSecIdx, {
      isPaused: isPausedRef.current,
      hasResult: hasResultRef.current,
    })
    if (nextIdx !== null && onAutoAdvanceListeningSection) {
      onAutoAdvanceListeningSection(nextIdx)
    }
  }

  function handleSeek(nextTime: number) {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = nextTime
    setAudioCurrent(nextTime)
  }

  const moduleLabel = getModuleLabelZh(exam, activeSection)
  const takerLabel = user ? `${user.username} · ${user.display_name}` : 'Candidate · Guest'
  const shortBook = exam.book_title
    ? exam.book_title.replace(/^剑桥雅思官方真题集\s*/i, '').trim()
    : ''
  const examDisplayTitle = `${shortBook ? `${shortBook} ` : ''}${exam.title}`

  const isLowTime = !result && remainingSeconds <= 5 * 60 && remainingSeconds > 60
  const isCriticalTime = !result && remainingSeconds <= 60

  return (
    <>
      <header
        className="flex h-[56px] shrink-0 items-center justify-between gap-2 border-b px-3 lg:px-4"
        style={{
          backgroundColor: 'var(--exam-bar-bg)',
          borderColor: 'var(--exam-border)',
          color: 'var(--exam-text)',
        }}
      >
      {/* Left: Brand logo + Candidate ID & Test Name + Countdown */}
      <div className="flex min-w-0 items-center gap-2.5 lg:gap-3.5">
        <div className="flex shrink-0 items-center gap-1.5 select-none" title="点对点 IELTS Computer-Delivered Mode">
          <img
            src="/platform-icon.png"
            alt="点对点雅思"
            className="h-7 w-7 shrink-0 object-contain"
          />
          <span className="inline-flex h-7 items-center rounded-full bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] px-2.5 font-mono text-xs font-bold tracking-wider text-white shadow-xs">
            IELTS
          </span>
        </div>

        <div className="min-w-0 leading-tight">
          <div className="truncate text-xs font-bold sm:text-[13px]" title={`${takerLabel} - 【${moduleLabel}】${examDisplayTitle}`}>
            <span className="hidden md:inline">{takerLabel} - </span>
            <span>【{moduleLabel}】</span>
            <span className="font-semibold">{examDisplayTitle}</span>
          </div>

          <div className="mt-0.5 flex items-center gap-2 text-[11px]">
            {!result ? (
              <button
                type="button"
                onClick={() => setShowExactSeconds((v) => !v)}
                title="点击切换分钟 / 秒级倒计时显示"
                className={`inline-flex items-center gap-1 font-semibold transition ${
                  isCriticalTime
                    ? 'animate-pulse text-red-600'
                    : isLowTime
                      ? 'text-amber-600'
                      : 'opacity-80 hover:opacity-100'
                }`}
              >
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>{formatCountdownLabel(remainingSeconds, showExactSeconds)}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenScoreModal}
                className="inline-flex items-center gap-1.5 font-bold text-emerald-600 hover:underline"
              >
                <span>✓ 已交卷 · Band {result.band_score.toFixed(1)}</span>
                <span className="opacity-80">
                  ({result.score}/{result.total_questions})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Center: Compact Inline Listening Audio Player */}
      {isListening && (
        <div
          className="flex min-w-0 max-w-[460px] flex-1 items-center gap-2 rounded-md border px-2.5 py-1"
          style={{
            backgroundColor: 'var(--exam-subtle-bg)',
            borderColor: 'var(--exam-border)',
          }}
        >
          {hasAudioSource && (
            <audio
              ref={audioRef}
              src={activeSection.audio_stream_url}
              preload="auto"
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration
                if (Number.isFinite(dur)) setAudioDuration(dur)
              }}
              onTimeUpdate={(e) => setAudioCurrent(e.currentTarget.currentTime)}
              onPlay={() => {
                setIsPlaying(true)
                setAutoplayBlocked(false)
                setAudioError(false)
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={handleAudioEnded}
              onError={() => {
                setIsPlaying(false)
                setAutoplayBlocked(false)
                setAudioError(true)
              }}
            />
          )}

          <button
            type="button"
            data-audio-unlock-ignore="true"
            disabled={!hasAudioSource}
            onClick={toggleAudioPlay}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            title={
              !hasAudioSource
                ? '本节暂无音频文件'
                : autoplayBlocked
                  ? '浏览器阻止自动播放，点击播放听力音频'
                  : isPlaying
                    ? '暂停播放'
                    : '播放听力音频'
            }
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0066ff] text-white transition hover:bg-[#0052cc] disabled:opacity-40 ${
              autoplayBlocked ? 'animate-pulse ring-2 ring-amber-400 ring-offset-1' : ''
            }`}
          >
            {isPlaying ? (
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5 translate-x-[1px]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 4l15 8-15 8V4z" />
              </svg>
            )}
          </button>

          <input
            type="range"
            aria-label="Audio progress"
            min={0}
            max={audioDuration > 0 ? audioDuration : 100}
            step={0.5}
            value={audioDuration > 0 ? Math.min(audioCurrent, audioDuration) : 0}
            onChange={(e) => handleSeek(Number(e.target.value))}
            className="h-1.5 min-w-[70px] flex-1 cursor-pointer accent-[#0066ff]"
          />

          <span className="shrink-0 font-mono text-[11px] tabular-nums opacity-85">
            {formatTimeMMSS(audioCurrent)} / {formatTimeMMSS(audioDuration)}
          </span>

          <select
            aria-label="Playback speed"
            title="音频倍速"
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            className="hidden shrink-0 rounded border px-1 py-0.5 text-[11px] font-medium sm:inline-block"
            style={{
              backgroundColor: 'var(--exam-input-bg)',
              borderColor: 'var(--exam-border)',
              color: 'var(--exam-text)',
            }}
          >
            {SPEED_OPTIONS.map((rate) => (
              <option key={rate} value={rate}>
                {rate}x
              </option>
            ))}
          </select>

          <div className="hidden items-center gap-1 lg:flex">
            <button
              type="button"
              data-audio-unlock-ignore="true"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute' : 'Mute'}
              title={muted ? '取消静音' : '静音'}
              className="flex h-6 w-6 items-center justify-center rounded opacity-80 hover:opacity-100"
            >
              {muted || volume === 0 ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
            <input
              type="range"
              aria-label="Audio volume"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value)
                setVolume(v)
                if (v > 0 && muted) setMuted(false)
              }}
              className="h-1.5 w-14 cursor-pointer accent-[#0066ff]"
            />
          </div>

          {audioError && (
            <span className="shrink-0 text-[10px] font-semibold text-amber-600" title="音频加载异常，可尝试重新点击播放">
              !
            </span>
          )}
        </div>
      )}

      {/* Right: Exam Actions + Wi-Fi + Options (≡) + Notes (📝) */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {!result ? (
          <>
            <button
              type="button"
              data-audio-unlock-ignore="true"
              onClick={onTogglePause}
              className="rounded border px-2.5 py-1 text-xs font-medium transition hover:opacity-85"
              style={{
                borderColor: 'var(--exam-border-strong)',
                backgroundColor: 'var(--exam-subtle-bg)',
              }}
            >
              {isPaused ? '继续' : '暂停'}
            </button>

            <button
              type="button"
              data-audio-unlock-ignore="true"
              disabled={submitting}
              onClick={onRequestSubmit}
              className="rounded-md bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
            >
              {submitting ? '批改中...' : '交卷'}
            </button>

            <button
              type="button"
              data-audio-unlock-ignore="true"
              disabled={savingDraft}
              onClick={isGeneratedSet ? onExitDirectly : onSaveAndExit}
              className="rounded border px-2.5 py-1 text-xs font-medium transition hover:opacity-85 disabled:opacity-50"
              style={{
                borderColor: 'var(--exam-border-strong)',
                backgroundColor: 'var(--exam-bar-bg)',
              }}
            >
              {savingDraft ? '保存中...' : isGeneratedSet ? '退出' : '保存退出'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenScoreModal}
              className="rounded-md bg-[#0066ff] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0052cc]"
            >
              成绩报告
            </button>
            {hasTranscript && (
              <button
                type="button"
                onClick={onOpenTranscriptModal}
                className="rounded border px-2.5 py-1 text-xs font-medium transition hover:opacity-85"
                style={{ borderColor: 'var(--exam-border-strong)' }}
              >
                听力原文
              </button>
            )}
            <button
              type="button"
              onClick={onRestartExam}
              className="rounded border px-2.5 py-1 text-xs font-medium transition hover:opacity-85"
              style={{ borderColor: 'var(--exam-border-strong)' }}
            >
              重做
            </button>
            <button
              type="button"
              onClick={onExitDirectly}
              className="rounded border px-2.5 py-1 text-xs font-medium transition hover:opacity-85"
              style={{ borderColor: 'var(--exam-border-strong)' }}
            >
              返回列表
            </button>
          </>
        )}

        <span className="mx-0.5 hidden h-5 w-px sm:inline-block" style={{ backgroundColor: 'var(--exam-border)' }} />

        {/* Wi-Fi Connection Indicator */}
        <span
          className="hidden h-8 w-7 items-center justify-center sm:inline-flex"
          title={isOnline ? '网络连接正常 (Online)' : '网络已断开 (Offline)'}
          aria-label={isOnline ? 'Connected' : 'Offline'}
        >
          <svg
            className={`h-4 w-4 ${isOnline ? 'text-emerald-600' : 'text-red-500'}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12.55a11 11 0 0 1 14.08 0" />
            <path d="M1.42 9a16 16 0 0 1 21.16 0" />
            <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
            <circle cx="12" cy="20" r="1" fill="currentColor" />
          </svg>
        </span>

        {/* Options (≡) */}
        <button
          type="button"
          onClick={onOpenOptions}
          aria-label="Exam options"
          title="设置 (Contrast / Text Size / Instructions)"
          className="inline-flex h-8 w-8 items-center justify-center rounded border transition hover:opacity-85"
          style={{
            borderColor: 'var(--exam-border)',
            backgroundColor: 'var(--exam-subtle-bg)',
          }}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <line x1="4" y1="7" x2="20" y2="7" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="17" x2="20" y2="17" />
          </svg>
        </button>

        {/* Notes & Highlights Drawer (📝) */}
        <button
          type="button"
          onClick={onToggleNotes}
          aria-label="Notes and highlights"
          title="笔记与高亮 (Notes & Highlights)"
          className="relative inline-flex h-8 w-8 items-center justify-center rounded border transition hover:opacity-85"
          style={{
            borderColor: 'var(--exam-border)',
            backgroundColor: 'var(--exam-subtle-bg)',
          }}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="13" y2="17" />
          </svg>
          {notesBadgeCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0071e3] px-1 text-[10px] font-bold text-white">
              {notesBadgeCount}
            </span>
          )}
        </button>
      </div>
    </header>

      {/* Non-intrusive Autoplay Fallback Banner when Browser Blocks Initial Autoplay */}
      {isListening && hasAudioSource && autoplayBlocked && !isPaused && !hasResult && (
        <div
          role="status"
          aria-live="polite"
          data-testid="listening-autoplay-banner"
          className="flex shrink-0 flex-wrap items-center justify-center gap-2.5 border-b px-4 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--exam-accent-soft)',
            borderColor: 'var(--exam-border)',
            color: 'var(--exam-text)',
          }}
        >
          <span className="font-medium">
            浏览器限制音频自动播放，点击页面任意位置或右侧按钮即可立即播放听力音频
          </span>
          <button
            type="button"
            data-audio-unlock-ignore="true"
            onClick={startPlayFromUserAction}
            className="rounded bg-[#0071e3] px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:bg-[#0077ed]"
          >
            立即播放听力
          </button>
        </div>
      )}
    </>
  )
}
