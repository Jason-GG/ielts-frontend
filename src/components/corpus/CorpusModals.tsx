import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { STUDY_GUIDE_STEPS, WRITING_RULES_SECTIONS } from '../../data/corpus'
import type { CorpusTestRecord } from '../../types'
import { Modal } from '../common/Modal'
import { CircularAccuracyRing } from './CircularAccuracyRing'
import {
  buildTestRecordCsv,
  CORPUS_SCOPE_LABELS,
  formatDurationClock,
  loadGuestTestRecords,
  playWordPronunciation,
  type CorpusIntervalOption,
  type CorpusTestScope,
} from './corpusUtils'

interface PreTestScopeModalProps {
  open: boolean
  book: { id: string; title: string; total: number; learnedCount: number } | null
  onClose: () => void
  onStart: (opts: { scope: CorpusTestScope; limit: number; interval: CorpusIntervalOption }) => void
}

export function PreTestScopeModal({ open, book, onClose, onStart }: PreTestScopeModalProps) {
  const [scope, setScope] = useState<CorpusTestScope>('resume')
  const [limit, setLimit] = useState<number>(20)
  const [interval, setInterval] = useState<CorpusIntervalOption>('auto')

  useEffect(() => {
    if (open && book) {
      setScope('resume')
      setLimit(Math.min(30, Math.max(10, book.total || 20)))
      setInterval('auto')
    }
  }, [open, book])

  if (!book) return null

  const scopeOptions: Array<{ value: CorpusTestScope; title: string; desc: string; disabled?: boolean }> = [
    {
      value: 'resume',
      title: '接着上次进度测试',
      desc: '智能优先抽取未学习与错词本词条，紧贴当前刷词进度（推荐）',
    },
    {
      value: 'all',
      title: '测试整本',
      desc: `按整本词表顺序检测全部 ${book.total} 词的真实拼写正确率`,
    },
    {
      value: 'learned',
      title: '只测试我已学习的单词',
      desc:
        book.learnedCount > 0
          ? `仅从你已练过的 ${book.learnedCount} 词中抽测巩固记忆`
          : '当前本书暂无已学习词条（可先进入学习模式或选择上方模式）',
      disabled: book.learnedCount <= 0,
    },
  ]

  const batchChoices = [
    { label: '20 词速测', value: 20 },
    { label: '50 词强化', value: 50 },
    { label: '100 词耐力', value: 100 },
    { label: `整本 (${Math.max(1, book.total)} 词)`, value: Math.max(20, book.total) },
  ]

  return (
    <Modal open={open} onClose={onClose} title={`开始拼写测试 · ${book.title}`} widthClass="max-w-lg">
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-ink-700">1. 选择本轮测试范围</p>
          <div className="space-y-2">
            {scopeOptions.map((opt) => {
              const selected = scope === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => {
                    setScope(opt.value)
                    if (opt.value === 'all') {
                      setLimit(Math.max(20, book.total))
                    }
                  }}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-[#ff5a4e] bg-[#fff5f4]'
                      : 'border-ink-400/20 bg-white hover:border-ink-400/40'
                  } ${opt.disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      selected ? 'border-[#ff5a4e] bg-[#ff5a4e]' : 'border-ink-400/40'
                    }`}
                  >
                    {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-ink-900">{opt.title}</div>
                    <div className="mt-0.5 text-xs text-ink-500">{opt.desc}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-ink-700">2. 本轮词量设置</p>
          <div className="flex flex-wrap gap-2">
            {batchChoices.map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => setLimit(b.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  limit === b.value
                    ? 'bg-[#232634] text-white'
                    : 'border border-ink-400/20 bg-white text-ink-700 hover:bg-slate-50'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-ink-700">3. 听写切词间隔（进入后仍可随时调整）</p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['auto', '根据单词长度调整（推荐）'],
                ['3', '3s'],
                ['5', '5s'],
                ['7', '7s'],
                ['9', '9s'],
                ['unlimited', '不限时'],
              ] as Array<[CorpusIntervalOption, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setInterval(val)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  interval === val
                    ? 'bg-[#ff5a4e] text-white'
                    : 'border border-ink-400/20 bg-white text-ink-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-ink-400/15 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-ink-400/30 px-4 py-1.5 text-xs font-medium text-ink-600 hover:bg-slate-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onStart({ scope, limit, interval })}
            className="rounded-full bg-[#ff5a4e] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#e84b40]"
          >
            进入听写测试 ›
          </button>
        </div>
      </div>
    </Modal>
  )
}

interface TestRecordsModalProps {
  open: boolean
  book: { id: string; title: string; targetAccuracy: number } | null
  isAuthenticated: boolean
  onClose: () => void
  onStartTest: (bookId: string) => void
}

export function TestRecordsModal({
  open,
  book,
  isAuthenticated,
  onClose,
  onStartTest,
}: TestRecordsModalProps) {
  const [loading, setLoading] = useState(false)
  const [records, setRecords] = useState<CorpusTestRecord[]>([])
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [onlyWrong, setOnlyWrong] = useState(false)

  useEffect(() => {
    if (!open || !book) return
    let cancelled = false
    setLoading(true)
    setSelectedIdx(0)
    setOnlyWrong(false)

    const load = async () => {
      try {
        if (isAuthenticated) {
          const res = await api.getCorpusBookRecords(book.id, 10)
          if (!cancelled) setRecords(res.records)
        } else {
          if (!cancelled) setRecords(loadGuestTestRecords(book.id))
        }
      } catch {
        if (!cancelled) setRecords(loadGuestTestRecords(book.id))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [open, book, isAuthenticated])

  if (!book) return null
  const activeRecord = records[selectedIdx] ?? null
  const visibleItems = activeRecord
    ? onlyWrong
      ? activeRecord.items.filter((i) => !i.is_correct)
      : activeRecord.items
    : []

  function handleExportCsv() {
    if (!activeRecord || !book) return
    const csv = buildTestRecordCsv(activeRecord, book.title, onlyWrong)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${book.title}-测试记录-${onlyWrong ? '错词' : '全部'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Modal open={open} onClose={onClose} title={`我的测试记录 · ${book.title}`} widthClass="max-w-4xl">
      {loading ? (
        <div className="py-12 text-center text-sm text-ink-400">正在加载最近 10 次测试记录...</div>
      ) : records.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-ink-700">暂无《{book.title}》的测试记录</p>
          <p className="mt-1 text-xs text-ink-400">完成任意一轮听写测试后，将自动保存最近 10 次详细成绩报告与错词清单</p>
          <button
            type="button"
            onClick={() => {
              onClose()
              onStartTest(book.id)
            }}
            className="mt-4 rounded-full bg-[#ff5a4e] px-5 py-2 text-xs font-semibold text-white hover:bg-[#e84b40]"
          >
            立即开始首次测试
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-[230px_1fr]">
          <div className="space-y-2 border-r border-ink-400/15 pr-3">
            <div className="text-[11px] font-semibold text-ink-400">最近测试（最多保留 10 次）</div>
            {records.map((rec, idx) => {
              const active = idx === selectedIdx
              const dt = new Date(rec.created_at)
              const dtLabel = Number.isNaN(dt.getTime())
                ? rec.created_at
                : `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
              return (
                <button
                  key={String(rec.id)}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-[#ff5a4e] bg-[#fff5f4]'
                      : 'border-ink-400/15 bg-white hover:border-ink-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink-900">
                      正确率{' '}
                      <span className={rec.accuracy >= book.targetAccuracy ? 'text-emerald-600' : 'text-[#ff5a4e]'}>
                        {rec.accuracy}%
                      </span>
                    </span>
                    <span className="text-[10px] text-ink-400">{dtLabel}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-ink-500">
                    <span>
                      {rec.correct_count}/{rec.word_count} 词
                    </span>
                    <span>{formatDurationClock(rec.duration_seconds)}</span>
                  </div>
                  <div className="mt-1 text-[10px] text-ink-400">
                    {CORPUS_SCOPE_LABELS[rec.scope] || rec.scope}
                  </div>
                </button>
              )
            })}
          </div>

          {activeRecord && (
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5">
                <div className="flex items-center gap-4">
                  <CircularAccuracyRing
                    accuracy={activeRecord.accuracy}
                    targetAccuracy={book.targetAccuracy}
                    size={64}
                    strokeWidth={5}
                    compact
                  />
                  <div>
                    <div className="text-sm font-bold text-ink-900">
                      答对 {activeRecord.correct_count} / {activeRecord.word_count} 词
                      <span className="ml-2 text-xs font-normal text-ink-500">
                        用时 {formatDurationClock(activeRecord.duration_seconds)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-ink-500">
                      测试范围：{CORPUS_SCOPE_LABELS[activeRecord.scope] || activeRecord.scope} · 目标正确率{' '}
                      {book.targetAccuracy}%
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-ink-400/20 bg-white px-3 py-1 text-xs text-ink-700">
                    <input
                      type="checkbox"
                      checked={onlyWrong}
                      onChange={(e) => setOnlyWrong(e.target.checked)}
                      className="accent-[#ff5a4e]"
                    />
                    仅看错词 ({activeRecord.word_count - activeRecord.correct_count})
                  </label>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="rounded-full border border-[#232634] bg-[#232634] px-3 py-1 text-xs font-medium text-white hover:bg-black"
                  >
                    导出 CSV
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-xl border border-ink-400/15">
                {visibleItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-emerald-600">本轮没有错词，表现超棒！</div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-ink-400/15 bg-slate-50 text-[11px] text-ink-400">
                      <tr>
                        <th className="px-3 py-2">标准词条</th>
                        <th className="px-3 py-2">你的作答</th>
                        <th className="px-3 py-2">释义</th>
                        <th className="px-3 py-2 text-right">判定</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-400/10">
                      {visibleItems.map((it, i) => (
                        <tr key={`${it.word_id}-${i}`} className={it.is_correct ? '' : 'bg-rose-50/40'}>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() =>
                                playWordPronunciation({
                                  text: it.word,
                                  audioUrl: api.getCorpusAudioUrl(it.word, 'uk'),
                                  accent: 'uk',
                                })
                              }
                              className="font-bold text-ink-900 hover:text-[#ff5a4e]"
                            >
                              🔊 {it.expected_answer || it.word}
                            </button>
                          </td>
                          <td className={`px-3 py-2 font-mono ${it.is_correct ? 'text-emerald-700' : 'text-rose-600'}`}>
                            {it.user_spelling || '（未填）'}
                          </td>
                          <td className="px-3 py-2 text-ink-600">{it.meaning_zh}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {it.is_correct ? (
                              <span className="text-emerald-600">✓ 正确</span>
                            ) : (
                              <span className="text-rose-600">✗ 错误</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

interface WritingRulesModalProps {
  open: boolean
  onClose: () => void
}

export function WritingRulesModal({ open, onClose }: WritingRulesModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="雅思听力答案书写规范" widthClass="max-w-xl">
      <div className="space-y-4 text-xs leading-relaxed text-ink-700">
        <div className="rounded-xl bg-amber-50 p-3 text-amber-800">
          熟悉雅思官方拼写与书写规范，能避免“听懂却丢分”的冤枉扣分。以下规范同步适用于本平台听写训练与机考判分。
        </div>
        {WRITING_RULES_SECTIONS.map((sec) => (
          <div key={sec.title}>
            <h4 className="mb-1 text-sm font-bold text-ink-900">{sec.title}</h4>
            <ul className="list-disc space-y-1 pl-5 text-ink-600">
              {sec.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        ))}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#232634] px-5 py-1.5 text-xs font-semibold text-white hover:bg-black"
          >
            我已了解
          </button>
        </div>
      </div>
    </Modal>
  )
}

interface TargetBandModalProps {
  open: boolean
  currentBand: number | null
  onClose: () => void
  onSave: (band: number) => Promise<void>
}

export function TargetBandModal({ open, currentBand, onClose, onSave }: TargetBandModalProps) {
  const [band, setBand] = useState<number>(currentBand ?? 7.0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) setBand(currentBand ?? 7.0)
  }, [open, currentBand])

  const bandOptions = [5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0]

  async function handleSubmit() {
    setSaving(true)
    try {
      await onSave(band)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="设置你的雅思听力目标分" widthClass="max-w-md">
      <div className="space-y-4">
        <p className="text-xs text-ink-600">
          填写目标分数后，系统将为你自动匹配《基础答案词》《进阶答案词》《短语答案词》的达标正确率与推荐刷词顺序：
        </p>
        <div className="grid grid-cols-4 gap-2">
          {bandOptions.map((val) => {
            const active = band === val
            return (
              <button
                key={val}
                type="button"
                onClick={() => setBand(val)}
                className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                  active
                    ? 'border-[#ff5a4e] bg-[#fff5f4] text-[#ff5a4e]'
                    : 'border-ink-400/20 bg-white text-ink-700 hover:border-ink-400/40'
                }`}
              >
                {val.toFixed(1)} 分
              </button>
            )
          })}
        </div>
        <div className="rounded-xl bg-slate-50 p-3 text-xs text-ink-600">
          {band <= 6.5
            ? '推荐策略：先刷《基础答案词》+《高频答案词》（目标 95%）+ 单复数/数字专项，稳拿 Part 1 & Part 4 填空分。'
            : '推荐策略：快速测完《高频答案词》（达标 95%）后，重点攻克《进阶答案词》《短语答案词》与 Chapter 2 同义替换训练。'}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-ink-400/25 px-4 py-1.5 text-xs text-ink-600"
          >
            取消
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="rounded-full bg-[#ff5a4e] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#e84b40] disabled:opacity-50"
          >
            {saving ? '保存中...' : '保存目标分'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

interface StudyGuideModalProps {
  open: boolean
  onClose: () => void
  steps?: Array<{ step: number; title: string; body: string }>
}

export function StudyGuideModal({ open, onClose, steps = STUDY_GUIDE_STEPS }: StudyGuideModalProps) {
  const [guideStep, setGuideStep] = useState(0)
  const list = steps.length > 0 ? steps : STUDY_GUIDE_STEPS
  const cur = list[guideStep] ?? list[0]

  return (
    <Modal open={open} onClose={onClose} title="高效刷词指南" widthClass="max-w-md">
      <div>
        <p className="mb-1 text-xs font-semibold text-[#ff5a4e]">
          第 {cur.step} / {list.length} 步
        </p>
        <h4 className="mb-2 text-sm font-bold text-ink-900">{cur.title}</h4>
        <p className="text-sm leading-relaxed text-ink-600">{cur.body}</p>
        <div className="mt-5 flex justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {list.map((s, idx) => (
              <span
                key={s.step}
                className={`h-1.5 rounded-full transition-all ${
                  idx === guideStep ? 'w-5 bg-[#ff5a4e]' : 'w-1.5 bg-slate-200'
                }`}
              />
            ))}
          </div>
          {guideStep < list.length - 1 ? (
            <button
              type="button"
              onClick={() => setGuideStep((s) => s + 1)}
              className="rounded-full bg-[#ff5a4e] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#e84b40]"
            >
              下一步
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose()
                setGuideStep(0)
              }}
              className="rounded-full bg-[#232634] px-4 py-1.5 text-xs font-semibold text-white hover:bg-black"
            >
              开始刷词
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
