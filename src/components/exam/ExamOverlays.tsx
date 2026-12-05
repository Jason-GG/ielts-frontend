import { useState } from 'react'
import type { SubmitExamResponse } from '../../types'
import {
  formatTimeMMSS,
  type ExamContrast,
  type ExamNote,
  type ExamTextSize,
  type FlatQuestionRef,
  type TextHighlight,
} from './examTypes'

/* ============================================================================
   1. Full-screen Pause Overlay
   ============================================================================ */
interface PauseOverlayProps {
  open: boolean
  remainingSeconds: number
  elapsedSeconds: number
  onResume: () => void
}

export function ExamPauseOverlay({ open, remainingSeconds, elapsedSeconds, onResume }: PauseOverlayProps) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1f3d]/35 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-[#bfdbfe] bg-white/95 p-7 text-center text-[#0f1f3d] shadow-[0_24px_60px_rgba(0,102,255,0.18)]">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#eff6ff] text-[#0066ff]">
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-[#0f1f3d]">考试已暂停 · Test Paused</h2>
        <p className="mt-2 text-xs text-[#5b708f]">
          计时器与音频已暂停，题目内容已隐藏。点击下方按钮随时恢复作答。
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#d6e4f5] bg-[#f4f8ff] p-3 text-xs">
          <div>
            <div className="text-[#5b708f]">剩余时间</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[#0066ff]">
              {formatTimeMMSS(remainingSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[#5b708f]">已用时间</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[#0891b2]">
              {formatTimeMMSS(elapsedSeconds)}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onResume}
          className="mt-6 w-full rounded-full bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_rgba(0,102,255,0.25)] transition hover:brightness-105"
        >
          继续答题 (Resume)
        </button>
      </div>
    </div>
  )
}

/* ============================================================================
   2. Official IELTS Options Modal (Contrast / Text Size / Instructions)
   ============================================================================ */
interface OptionsModalProps {
  open: boolean
  contrast: ExamContrast
  textSize: ExamTextSize
  moduleLabel: string
  onChangeContrast: (c: ExamContrast) => void
  onChangeTextSize: (s: ExamTextSize) => void
  onClose: () => void
}

export function ExamOptionsModal({
  open,
  contrast,
  textSize,
  moduleLabel,
  onChangeContrast,
  onChangeTextSize,
  onClose,
}: OptionsModalProps) {
  const [tab, setTab] = useState<'display' | 'instructions'>('display')
  if (!open) return null

  const contrastChoices: Array<{ id: ExamContrast; label: string; desc: string; swatch: string }> = [
    { id: 'default', label: 'Black on white', desc: '标准白底黑字（官方默认）', swatch: 'bg-white text-slate-900 border-slate-300' },
    { id: 'high-contrast', label: 'White on black', desc: '高对比黑底白字（护眼深色）', swatch: 'bg-slate-950 text-white border-slate-600' },
    { id: 'yellow-on-black', label: 'Yellow on black', desc: '黑底黄字（雅思无障碍高对比）', swatch: 'bg-black text-yellow-300 border-yellow-500' },
  ]

  const sizeChoices: Array<{ id: ExamTextSize; label: string; desc: string }> = [
    { id: 'standard', label: 'Standard', desc: '标准字号 (14px)' },
    { id: 'large', label: 'Large', desc: '大号字体 (16px)' },
    { id: 'xlarge', label: 'Extra Large', desc: '特大字体 (18.5px)' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border bg-white text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold">Options · 机考设置</h2>
            <div className="flex rounded-md bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('display')}
                className={`rounded px-2.5 py-1 font-medium ${tab === 'display' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                Contrast &amp; Text Size
              </button>
              <button
                type="button"
                onClick={() => setTab('instructions')}
                className={`rounded px-2.5 py-1 font-medium ${tab === 'instructions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                Instructions
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            ✕
          </button>
        </div>

        {tab === 'display' ? (
          <div className="space-y-5 p-5">
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Contrast · 色彩对比度</h3>
              <div className="grid gap-2">
                {contrastChoices.map((c) => {
                  const active = contrast === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onChangeContrast(c.id)}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition ${
                        active ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`inline-flex h-7 w-10 items-center justify-center rounded border text-xs font-bold ${c.swatch}`}>
                          Aa
                        </span>
                        <div>
                          <div className="text-sm font-semibold">{c.label}</div>
                          <div className="text-xs text-slate-500">{c.desc}</div>
                        </div>
                      </div>
                      {active && <span className="text-xs font-bold text-blue-600">✓ 当前</span>}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Text Size · 字体大小</h3>
              <div className="grid grid-cols-3 gap-2">
                {sizeChoices.map((s) => {
                  const active = textSize === s.id
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onChangeTextSize(s.id)}
                      className={`rounded-lg border px-3 py-2.5 text-center transition ${
                        active ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700 ring-1 ring-blue-600' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-sm font-bold">{s.label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{s.desc}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 p-5 text-xs leading-relaxed text-slate-700">
            <div className="rounded-lg bg-slate-50 p-3.5">
              <div className="font-bold text-slate-900">IELTS Computer-Delivered ({moduleLabel}) 操作说明</div>
              <ul className="mt-2 list-disc space-y-1.5 pl-4">
                <li><strong>分屏拖拽：</strong>阅读与写作界面支持拖动中间 <code className="rounded bg-slate-200 px-1">↔</code> 分隔条自由调整左右区域宽度（双击恢复 50/50）。</li>
                <li><strong>划词高亮与笔记：</strong>在文章或题干中选中任意英文文本，即可弹出「高亮」或「笔记」快捷工具条；点击右上角笔记图标统一管理。</li>
                <li><strong>配对与词库拖拽：</strong>带选项词库的配对/摘要题既支持拖拽选项卡片放入虚线框，也支持先点击虚线框再点击选项完成填入。</li>
                <li><strong>底部题号导航与标记：</strong>底部栏实时显示各 Part 已答题数，已答题号带有顶部横条标记；点击「标记」可为不确定题目加书签，右下角 <code className="rounded bg-slate-200 px-1">← / →</code> 或 <code className="rounded bg-slate-200 px-1">Alt + ←/→</code> 快速切题。</li>
                <li><strong>倒计时与暂停：</strong>点击顶部倒计时可切换分钟/精确秒显示；点击「暂停」会隐藏试卷并冻结计时与音频。</li>
              </ul>
            </div>
          </div>
        )}

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#0066ff] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0052cc]"
          >
            完成 (Done)
          </button>
        </div>
      </div>
    </div>
  )
}

/* ============================================================================
   3. Pre-Submit Confirmation Modal
   ============================================================================ */
interface SubmitConfirmModalProps {
  open: boolean
  flatQuestions: FlatQuestionRef[]
  answers: Record<string, string>
  flaggedKeys: Set<string>
  submitting: boolean
  onJumpToQuestion: (ref: FlatQuestionRef) => void
  onConfirmSubmit: () => void
  onClose: () => void
}

export function ExamSubmitConfirmModal({
  open,
  flatQuestions,
  answers,
  flaggedKeys,
  submitting,
  onJumpToQuestion,
  onConfirmSubmit,
  onClose,
}: SubmitConfirmModalProps) {
  if (!open) return null

  const unanswered = flatQuestions.filter((q) => !String(answers[q.answerKey] || '').trim())
  const flagged = flatQuestions.filter((q) => flaggedKeys.has(q.answerKey))
  const answeredCount = flatQuestions.length - unanswered.length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border bg-white text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-bold">确认交卷 · Confirm Submission</h2>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 text-xs">
            <span>
              已作答：<strong className="text-emerald-700">{answeredCount}</strong> / {flatQuestions.length} 题
            </span>
            <span>
              未作答：<strong className={unanswered.length > 0 ? 'text-amber-600' : 'text-slate-600'}>{unanswered.length}</strong> 题
            </span>
          </div>

          {unanswered.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-amber-700">
                以下题目尚未作答（点击题号可立即跳转补答）：
              </div>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {unanswered.map((ref) => (
                  <button
                    key={ref.answerKey}
                    type="button"
                    onClick={() => {
                      onJumpToQuestion(ref)
                      onClose()
                    }}
                    className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    Q{ref.displayNumber}
                  </button>
                ))}
              </div>
            </div>
          )}

          {flagged.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-blue-700">
                已标记待复查题号 ({flagged.length})：
              </div>
              <div className="flex flex-wrap gap-1.5">
                {flagged.map((ref) => (
                  <button
                    key={ref.answerKey}
                    type="button"
                    onClick={() => {
                      onJumpToQuestion(ref)
                      onClose()
                    }}
                    className="rounded border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                  >
                    🔖 Q{ref.displayNumber}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-slate-500">
            交卷后系统将立即按雅思官方标准评分并展示每题标准答案、中文解析与听力原文。
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            继续检查
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirmSubmit}
            className="rounded-full bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] px-4 py-1.5 text-xs font-medium text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
          >
            {submitting ? '正在批改...' : '确认交卷'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ============================================================================
   4. Notes & Highlights Slide-over Drawer
   ============================================================================ */
interface NotesDrawerProps {
  open: boolean
  notes: ExamNote[]
  highlights: TextHighlight[]
  pendingQuote: { text: string; highlightId?: string } | null
  activeSectionLabel: string
  onClearPendingQuote: () => void
  onAddNote: (content: string, quote?: string, highlightId?: string) => void
  onDeleteNote: (noteId: string) => void
  onRemoveHighlight: (highlightId: string) => void
  onClose: () => void
}

export function ExamNotesDrawer({
  open,
  notes,
  highlights,
  pendingQuote,
  activeSectionLabel,
  onClearPendingQuote,
  onAddNote,
  onDeleteNote,
  onRemoveHighlight,
  onClose,
}: NotesDrawerProps) {
  const [tab, setTab] = useState<'notes' | 'highlights'>('notes')
  const [draft, setDraft] = useState('')

  if (!open) return null

  function handleSubmitNote(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    onAddNote(draft.trim(), pendingQuote?.text, pendingQuote?.highlightId)
    setDraft('')
    onClearPendingQuote()
  }

  return (
    <aside className="fixed bottom-[54px] right-0 top-[56px] z-40 flex w-80 flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl sm:w-96">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold">Notes · 考试笔记</h3>
          <div className="flex rounded bg-slate-100 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setTab('notes')}
              className={`rounded px-2 py-0.5 font-medium ${tab === 'notes' ? 'bg-white shadow-sm' : 'text-slate-600'}`}
            >
              笔记 ({notes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('highlights')}
              className={`rounded px-2 py-0.5 font-medium ${tab === 'highlights' ? 'bg-white shadow-sm' : 'text-slate-600'}`}
            >
              高亮 ({highlights.length})
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notes"
          className="rounded p-1 text-slate-500 hover:bg-slate-100"
        >
          ✕
        </button>
      </div>

      {tab === 'notes' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <form onSubmit={handleSubmitNote} className="border-b border-slate-200 p-3.5">
            {pendingQuote && (
              <div className="mb-2 flex items-start justify-between gap-2 rounded border-l-2 border-amber-400 bg-amber-50 px-2.5 py-1.5 text-xs text-slate-700">
                <span className="line-clamp-2 italic">“{pendingQuote.text}”</span>
                <button
                  type="button"
                  onClick={onClearPendingQuote}
                  className="shrink-0 text-[11px] text-slate-500 hover:text-slate-900"
                >
                  ✕
                </button>
              </div>
            )}
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`在 ${activeSectionLabel} 记录关键词、同义替换或定位线索...`}
              className="w-full rounded-md border border-slate-300 p-2 text-xs leading-relaxed focus:border-blue-600 focus:outline-none"
            />
            <div className="mt-2 flex justify-end">
              <button
                type="submit"
                disabled={!draft.trim()}
                className="rounded-full bg-[#0071e3] px-3.5 py-1 text-xs font-medium text-white transition hover:bg-[#0077ed] disabled:opacity-40"
              >
                保存笔记
              </button>
            </div>
          </form>

          <div className="exam-scroll flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {notes.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                暂无笔记。选中文章或题目文字后点击「笔记」，或直接在上方输入框记录。
              </p>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">{n.sectionLabel}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(n.id)}
                      className="text-rose-500 hover:underline"
                    >
                      删除
                    </button>
                  </div>
                  {n.quote && (
                    <blockquote className="mt-1.5 border-l-2 border-amber-400 bg-amber-50/70 px-2 py-1 text-[11px] italic text-slate-600">
                      “{n.quote}”
                    </blockquote>
                  )}
                  <p className="mt-1.5 whitespace-pre-line text-slate-800">{n.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="exam-scroll flex-1 space-y-2 overflow-y-auto p-3.5">
          {highlights.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              暂无高亮记录。在阅读文章或题目区拖选文字即可点击「高亮」。
            </p>
          ) : (
            highlights.map((hl) => (
              <div key={hl.id} className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-amber-200/80 px-1 text-slate-900">{hl.text}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveHighlight(hl.id)}
                    className="shrink-0 text-[11px] text-rose-600 hover:underline"
                  >
                    清除
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </aside>
  )
}

/* ============================================================================
   5. Post-Submit Score Report & Transcript Modal
   ============================================================================ */
interface ScoreModalProps {
  open: boolean
  activeTab: 'score' | 'transcript'
  onChangeTab: (tab: 'score' | 'transcript') => void
  result: SubmitExamResponse | null
  activeSectionTitle: string
  transcriptParagraphs: string[]
  onRestart: () => void
  onClose: () => void
}

export function ExamScoreModal({
  open,
  activeTab: requestedTab,
  onChangeTab,
  result,
  activeSectionTitle,
  transcriptParagraphs,
  onRestart,
  onClose,
}: ScoreModalProps) {
  if (!open || !result) return null
  const activeTab = requestedTab === 'transcript' && transcriptParagraphs.length === 0 ? 'score' : requestedTab

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-white text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#0066ff] via-[#0284c7] to-[#06b6d4] px-6 py-4 text-white">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-blue-200">IELTS Official Band Conversion</div>
            <div className="mt-0.5 flex items-baseline gap-2.5">
              <span className="text-3xl font-extrabold">Band {result.band_score.toFixed(1)}</span>
              <span className="text-sm font-medium text-blue-100">
                答对 {result.score} / {result.total_questions} 题
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close score report"
            className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold hover:bg-white/25"
          >
            ✕
          </button>
        </div>

        {transcriptParagraphs.length > 0 && (
          <div className="flex gap-2 border-b border-slate-200 bg-slate-50 px-6 py-2 text-xs">
            <button
              type="button"
              onClick={() => onChangeTab('score')}
              className={`rounded-md px-3 py-1 font-semibold ${activeTab === 'score' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`}
            >
              成绩分析
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('transcript')}
              className={`rounded-md px-3 py-1 font-semibold ${activeTab === 'transcript' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`}
            >
              本节听力原文 ({activeSectionTitle})
            </button>
          </div>
        )}

        <div className="exam-scroll flex-1 overflow-y-auto p-6">
          {activeTab === 'score' ? (
            <div className="space-y-4">
              {result.subject_breakdown && result.subject_breakdown.length > 0 && (
                <div>
                  <div className="mb-2 text-xs font-bold text-slate-700">三科分项成绩（Listening + Reading + Writing）：</div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {result.subject_breakdown.map((sb) => {
                      const styleMap: Record<string, { border: string; bg: string; badge: string; en: string }> = {
                        listening: {
                          border: 'border-[#bfdbfe]',
                          bg: 'bg-[#eff6ff]',
                          badge: 'bg-[#0066ff] text-white',
                          en: 'Listening',
                        },
                        reading: {
                          border: 'border-[#a5f3fc]',
                          bg: 'bg-[#ecfeff]',
                          badge: 'bg-[#0891b2] text-white',
                          en: 'Reading',
                        },
                        writing: {
                          border: 'border-[#c7d2fe]',
                          bg: 'bg-[#eef2ff]',
                          badge: 'bg-[#4f46e5] text-white',
                          en: 'Writing',
                        },
                      }
                      const st = styleMap[sb.subject] || styleMap.listening
                      const isWritingSkill = sb.subject === 'writing'
                      const wc = sb.word_count ?? 0
                      const minW = sb.min_words ?? 150

                      return (
                        <div key={`${sb.subject}-${sb.section_id}`} className={`rounded-lg border p-3 ${st.border} ${st.bg}`}>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${st.badge}`}>
                              {st.en} · {sb.label}
                            </span>
                            {isWritingSkill ? (
                              <span className={`text-[11px] font-bold ${wc >= minW ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {wc >= minW ? '✓ 字数达标' : '待补充字数'}
                              </span>
                            ) : (
                              <span className="text-xs font-extrabold text-slate-900">Band {sb.band_score.toFixed(1)}</span>
                            )}
                          </div>
                          <div className="mt-2 text-sm font-bold text-slate-900">
                            {isWritingSkill
                              ? `${wc} 词 / ≥ ${minW} 词`
                              : `答对 ${sb.score} / ${sb.total_questions} 题`}
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600" title={sb.title}>
                            {sb.title}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-800">
                <div className="font-bold text-blue-900">水平评估反馈（区间 {result.evaluation_tier}）</div>
                <p className="mt-1">{result.evaluation_feedback}</p>
              </div>
              <div>
                <div className="mb-2 text-xs font-bold text-slate-700">答题对错总览（关闭此弹窗后可在原卷逐题查看详细解析）：</div>
                <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-8">
                  {result.question_results.map((qr) => (
                    <div
                      key={qr.question_id}
                      className={`rounded border px-2 py-1 text-center text-xs font-semibold ${
                        qr.is_correct
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-rose-300 bg-rose-50 text-rose-700'
                      }`}
                      title={`Q${qr.question_number}: 你的答案=${qr.user_answer || '未答'} | 标准答案=${qr.correct_answer}`}
                    >
                      {qr.question_number} {qr.is_correct ? '✓' : '✗'}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 text-sm leading-relaxed text-slate-800">
              {transcriptParagraphs.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={onRestart}
            className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            重新做题
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#0071e3] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#0077ed]"
          >
            回到试卷查看逐题解析
          </button>
        </div>
      </div>
    </div>
  )
}
