import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { CorpusStatusCounts, CorpusWord } from '../../types'
import {
  CORPUS_STATUS_LABELS,
  getWordAudioText,
  playWordPronunciation,
  type CorpusAccent,
} from './corpusUtils'

type StatusFilter = 'all' | 'unlearned' | 'learning' | 'over_target' | 'mastered'

interface CorpusWordListPanelProps {
  bookId: string
  bookTitle: string
  onClose: () => void
  onStartPractice: (bookId: string) => void
}

const STATUS_BADGE: Record<Exclude<StatusFilter, 'all'>, { label: string; cls: string }> = {
  unlearned: { label: '未学习', cls: 'bg-surface-alt text-ink-600' },
  learning: { label: '学习中', cls: 'bg-amber-50 text-amber-700 border border-amber-200' },
  over_target: { label: '超标', cls: 'bg-rose-50 text-rose-600 border border-rose-200' },
  mastered: { label: '已掌握', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
}

const PAGE_SIZE = 20

export function CorpusWordListPanel({
  bookId,
  bookTitle,
  onClose,
  onStartPractice,
}: CorpusWordListPanelProps) {
  const [status, setStatus] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [accent, setAccent] = useState<CorpusAccent>('uk')
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [words, setWords] = useState<CorpusWord[]>([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState<CorpusStatusCounts>({
    all: 0,
    unlearned: 0,
    learning: 0,
    over_target: 0,
    mastered: 0,
  })
  const [playingId, setPlayingId] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api
      .getCorpusBookWords(bookId, {
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        status,
        search: appliedSearch,
      })
      .then((res) => {
        if (cancelled) return
        setWords(res.words)
        setTotal(res.total)
        setCounts(res.counts)
      })
      .catch(() => {
        if (!cancelled) setWords([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [bookId, status, page, appliedSearch])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function handlePlay(w: CorpusWord, forceAccent?: CorpusAccent) {
    const useAccent = forceAccent ?? accent
    const text = getWordAudioText(w)
    playWordPronunciation({
      text,
      audioUrl: api.getCorpusAudioUrl(text, useAccent),
      accent: useAccent,
      onStart: () => setPlayingId(w.id),
      onComplete: () => setPlayingId((prev) => (prev === w.id ? null : prev)),
    })
  }

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-hairline/80 bg-surface shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline/70 bg-surface-alt/80 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-bold text-ink-800">《{bookTitle}》词表详情</span>
          {(['all', 'unlearned', 'learning', 'over_target', 'mastered'] as StatusFilter[]).map((key) => {
            const active = status === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setStatus(key)
                  setPage(0)
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'bg-white text-ink-600 ring-1 ring-hairline hover:bg-surface-alt'
                }`}
              >
                {CORPUS_STATUS_LABELS[key]}
                <span className={`ml-1 text-[11px] ${active ? 'text-white/80' : 'text-ink-400'}`}>
                  {counts[key]}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-hairline bg-white p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setAccent('uk')}
              className={`rounded-full px-2 py-0.5 font-medium ${accent === 'uk' ? 'bg-brand-600 text-white' : 'text-ink-600'}`}
            >
              英音
            </button>
            <button
              type="button"
              onClick={() => setAccent('us')}
              className={`rounded-full px-2 py-0.5 font-medium ${accent === 'us' ? 'bg-brand-600 text-white' : 'text-ink-600'}`}
            >
              美音
            </button>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setAppliedSearch(search)
                setPage(0)
              }
            }}
            placeholder="筛选单词/中文..."
            className="w-36 rounded-full border border-hairline bg-white px-3 py-1 text-xs focus:border-brand-600 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setAppliedSearch(search)
              setPage(0)
            }}
            className="rounded-full bg-brand-600 px-2.5 py-1 text-xs text-white hover:bg-brand-700"
          >
            筛选
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-hairline bg-white px-2.5 py-1 text-xs text-ink-600 hover:bg-surface-alt"
          >
            收起 ▲
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-ink-400">正在加载词表词条...</div>
      ) : words.length === 0 ? (
        <div className="py-10 text-center text-xs text-ink-400">
          当前筛选状态下暂无词条
          {status !== 'all' && (
            <button
              type="button"
              onClick={() => setStatus('all')}
              className="ml-2 font-medium text-brand-600 hover:underline"
            >
              查看全部词条
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-hairline/70 bg-surface-alt/60 text-[11px] text-ink-500">
                <th className="w-12 px-4 py-2.5 font-medium">序号</th>
                <th className="px-3 py-2.5 font-medium">单词 / 音标</th>
                <th className="w-24 px-3 py-2.5 font-medium">发音</th>
                <th className="px-3 py-2.5 font-medium">中文释义 / 考点解析</th>
                <th className="w-24 px-3 py-2.5 font-medium">状态</th>
                <th className="w-24 px-4 py-2.5 text-right font-medium">对 / 错</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-400/10">
              {words.map((w, idx) => {
                const st = (w.progress_status || 'unlearned') as Exclude<StatusFilter, 'all'>
                const badge = STATUS_BADGE[st] || STATUS_BADGE.unlearned
                const isPlaying = playingId === w.id
                return (
                  <tr key={w.id} className="hover:bg-surface-alt/70">
                    <td className="px-4 py-2.5 text-ink-400">{page * PAGE_SIZE + idx + 1}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-ink-900">{w.word}</div>
                      {w.phonetic && <div className="text-[11px] text-ink-400">{w.phonetic}</div>}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handlePlay(w, 'uk')}
                          title="播放英音"
                          className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                            isPlaying
                              ? 'bg-brand-600 text-white'
                              : 'bg-surface-alt text-ink-600 hover:bg-brand-50 hover:text-brand-700'
                          }`}
                        >
                          🔊 英
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePlay(w, 'us')}
                          title="播放美音"
                          className="rounded-full bg-surface-alt px-2 py-0.5 text-[11px] text-ink-600 transition hover:bg-brand-50 hover:text-brand-700"
                        >
                          美
                        </button>
                      </div>
                    </td>
                    <td className="max-w-md px-3 py-2.5">
                      <div className="text-ink-800">{w.meaning_zh}</div>
                      {w.extra_json?.exam_point && (
                        <span className="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                          💡 考点：{w.extra_json.exam_point}
                        </span>
                      )}
                      {w.example_sentence && (
                        <div className="mt-0.5 line-clamp-1 text-[11px] text-ink-400">{w.example_sentence}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[11px]">
                      <span className="text-emerald-600">{w.correct_count ?? 0}</span>
                      <span className="mx-1 text-ink-400">/</span>
                      <span className="text-rose-500">{w.wrong_count ?? 0}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline/70 bg-surface-alt/50 px-4 py-2.5 text-xs">
        <span className="text-ink-500">
          共 {total} 词 · 第 {page + 1} / {totalPages} 页
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-full border border-hairline bg-white px-3 py-1 text-ink-700 hover:bg-surface-alt disabled:opacity-40"
          >
            上一页
          </button>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="rounded-full border border-hairline bg-white px-3 py-1 text-ink-700 hover:bg-surface-alt disabled:opacity-40"
          >
            下一页
          </button>
          <button
            type="button"
            onClick={() => onStartPractice(bookId)}
            className="apple-pill-primary px-3.5 py-1 font-medium"
          >
            去刷本词书 ›
          </button>
        </div>
      </div>
    </div>
  )
}
