import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { Breadcrumb } from '../../components/common/Breadcrumb'
import { Modal } from '../../components/common/Modal'
import { CircularAccuracyRing } from '../../components/corpus/CircularAccuracyRing'
import { CorpusSubNav } from '../../components/corpus/CorpusSubNav'
import {
  formatDurationClock,
  loadGuestTrainingRecords,
} from '../../components/corpus/corpusUtils'
import { useAuth } from '../../context/AuthContext'
import { LISTENING_TRAINING_TIPS_GUIDE } from '../../data/corpus'
import type {
  ListeningTrainingGroup,
  ListeningTrainingModule,
  ListeningTrainingRecord,
} from '../../types'

export function ListeningTrainingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [loading, setLoading] = useState(true)
  const [groups, setGroups] = useState<ListeningTrainingGroup[]>([])
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    'fill-blank': true,
    'multiple-choice': true,
    matching: true,
    map: true,
  })
  const [totalQuestions, setTotalQuestions] = useState(0)
  const [masteredQuestions, setMasteredQuestions] = useState(0)
  const [learningQuestions, setLearningQuestions] = useState(0)
  const [progressPercent, setProgressPercent] = useState(0)
  const [tipsGuide, setTipsGuide] = useState(LISTENING_TRAINING_TIPS_GUIDE)
  const [tipsOpen, setTipsOpen] = useState(false)

  // Records modal state
  const [recordsModule, setRecordsModule] = useState<ListeningTrainingModule | null>(null)
  const [recordsLoading, setRecordsLoading] = useState(false)
  const [recordsList, setRecordsList] = useState<ListeningTrainingRecord[]>([])

  // Clear progress confirmation modal
  const [clearTarget, setClearTarget] = useState<ListeningTrainingModule | null>(null)
  const [clearing, setClearing] = useState(false)

  const refreshOverview = useCallback(() => {
    setLoading(true)
    api
      .getListeningTraining()
      .then((res) => {
        setGroups(res.groups)
        setTotalQuestions(res.totalQuestions)
        setMasteredQuestions(res.masteredQuestions)
        setLearningQuestions(res.learningQuestions)
        setProgressPercent(res.progressPercent)
        if (res.tipsGuide?.length) setTipsGuide(res.tipsGuide)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refreshOverview()
  }, [user?.id, refreshOverview])

  function toggleGroup(groupId: string) {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }))
  }

  function openRecords(mod: ListeningTrainingModule) {
    setRecordsModule(mod)
    setRecordsLoading(true)
    if (user) {
      api
        .getListeningTrainingRecords(mod.id, 10)
        .then((res) => setRecordsList(res.records))
        .catch(() => setRecordsList([]))
        .finally(() => setRecordsLoading(false))
    } else {
      setRecordsList(loadGuestTrainingRecords(mod.id))
      setRecordsLoading(false)
    }
  }

  async function handleConfirmClear() {
    if (!clearTarget || clearing) return
    setClearing(true)
    try {
      await api.clearListeningTrainingProgress(clearTarget.id)
      setClearTarget(null)
      refreshOverview()
    } catch {
      setClearTarget(null)
    } finally {
      setClearing(false)
    }
  }

  function launchModule(mod: ListeningTrainingModule, mode: 'learn' | 'exam', scope: 'resume' | 'all' | 'review' = 'resume') {
    const qs = new URLSearchParams({ mode, scope })
    navigate(`/corpus/listening-training/practice/${encodeURIComponent(mod.id)}?${qs.toString()}`)
  }

  return (
    <div className="pb-8">
      <Breadcrumb current="雅思语料库-审题训练" />
      <CorpusSubNav active="listening-training" />

      {/* Top Hero Summary Banner */}
      <div className="sci-banner relative mb-6 overflow-hidden rounded-3xl p-6 text-ink-900">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0066ff] via-[#f97316] to-[#10b981]"
        />
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-gradient-to-r from-[#0066ff] to-[#f97316] px-3 py-0.5 text-[11px] font-semibold text-white">
                刘夏来雅思语料库 · 审题专项
              </span>
              <span className="rounded-full border border-emerald-200/80 bg-emerald-50/85 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700">
                4 大题型 · 9 大核心模块 · {totalQuestions || 60} 道精选审题真题
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-900">雅思听力审题训练</h1>
            <p className="text-xs leading-relaxed text-ink-600">
              刷完听力语料库 C1 / C2 仍听丢答案？在放音前练出「答案词预判、考点识别、同义替换预演、地图方位转文字」四大考场审题硬实力，彻底告别听音慢半拍！
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-2xl border border-accent-200/80 bg-white/95 px-5 py-3 text-center shadow-xs">
              <div className="font-mono text-2xl font-bold text-accent-600">{progressPercent}%</div>
              <div className="mt-0.5 text-[11px] text-ink-600">
                已掌握 {masteredQuestions} / {totalQuestions} 题
                {learningQuestions > 0 ? ` · 学习中 ${learningQuestions}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTipsOpen(true)}
              className="apple-pill-outline px-4 py-2.5 text-xs font-medium"
            >
              💡 审题与填空题技巧指南
            </button>
          </div>
        </div>
      </div>

      {loading && groups.length === 0 ? (
        <div className="rounded-2xl border border-ink-400/15 bg-surface p-12 text-center text-sm text-ink-500">
          正在加载雅思听力审题训练模块…
        </div>
      ) : null}

      {/* 4 Collapsible Question-Type Groups (Exact structure of jumpListeningTraining.do) */}
      <div className="space-y-4">
        {groups.map((group) => {
          const isExpanded = expandedGroups[group.id] !== false
          const groupTotal = group.modules.reduce((acc, m) => acc + m.totalCount, 0)
          const groupMastered = group.modules.reduce((acc, m) => acc + m.masteredCount, 0)

          return (
            <section
              key={group.id}
              className="overflow-hidden rounded-3xl border border-hairline/80 bg-surface shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
            >
              {/* Collapsible Header */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => toggleGroup(group.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggleGroup(group.id)
                  }
                }}
                className="flex cursor-pointer items-start justify-between gap-4 border-b border-hairline/60 bg-surface-alt/65 px-6 py-5 transition hover:bg-surface-alt"
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-1 h-6 w-1 shrink-0 rounded-full bg-brand-600" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-semibold tracking-[-0.015em] text-ink-900">{group.title}</h2>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-ink-600 ring-1 ring-hairline/70">
                        {group.modules.length} 个训练模块 · 已掌握 {groupMastered}/{groupTotal} 题
                      </span>
                      {group.id === 'fill-blank' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setTipsOpen(true)
                          }}
                          className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-700 transition hover:bg-brand-600 hover:text-white"
                        >
                          ? 填空题做题技巧指南
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-ink-500">
                      {group.intro}
                    </p>
                  </div>
                </div>

                <span
                  className={`mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm text-ink-500 shadow-2xs transition-transform ${
                    isExpanded ? 'rotate-180' : ''
                  }`}
                >
                  ▾
                </span>
              </div>

              {/* Module Rows */}
              {isExpanded && (
                <div className="divide-y divide-hairline/60">
                  {group.modules.map((mod) => {
                    const isMust = mod.priorityTag === '必练'
                    const completedAll = mod.totalCount > 0 && mod.masteredCount >= mod.totalCount
                    const hasStarted = mod.masteredCount > 0 || mod.learningCount > 0

                    return (
                      <div
                        key={mod.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 transition hover:bg-surface-alt/55"
                      >
                        <div className="min-w-[260px] flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-ink-900">{mod.title}</h3>
                            {mod.bandTag && (
                              <span className="rounded-full bg-surface-alt px-2.5 py-0.5 text-[11px] font-medium text-ink-600">
                                {mod.bandTag}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                isMust
                                  ? 'bg-brand-600 text-white'
                                  : 'bg-brand-50 text-brand-700 ring-1 ring-brand-200'
                              }`}
                            >
                              {mod.priorityTag}
                            </span>
                            {mod.myAccuracy !== null && mod.myAccuracy !== undefined && (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                                最近正确率 {mod.myAccuracy}%
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-ink-500">{mod.rationale}</p>

                          {/* Progress bar */}
                          <div className="max-w-xl">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  completedAll
                                    ? 'bg-emerald-600'
                                    : isMust
                                      ? 'bg-brand-600'
                                      : 'bg-brand-400'
                                }`}
                                style={{ width: `${mod.progressPercent}%` }}
                              />
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-ink-500">
                              {hasStarted ? (
                                <span>
                                  已掌握 <strong className="text-ink-800">{mod.masteredCount}/{mod.totalCount}</strong>
                                  ，学习中 {mod.learningCount}，未学习 {mod.newCount}
                                </span>
                              ) : (
                                <span>一共 {mod.totalCount} 题，还未开始学习哦</span>
                              )}

                              <button
                                type="button"
                                onClick={() => openRecords(mod)}
                                className="font-medium text-brand-600 hover:underline"
                              >
                                查看练习记录 {mod.recentRecordCount ? `(${mod.recentRecordCount})` : ''} ›
                              </button>

                              {hasStarted && user && (
                                <button
                                  type="button"
                                  onClick={() => setClearTarget(mod)}
                                  className="text-ink-400 hover:text-rose-600"
                                >
                                  清空重练
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-3">
                          <div className="rounded-xl bg-surface-alt px-3 py-1.5 text-xs text-ink-600">
                            今日建议复习{' '}
                            <strong className="text-sm font-semibold text-brand-600">
                              {mod.todayReviewCount}
                            </strong>{' '}
                            题
                          </div>

                          <button
                            type="button"
                            onClick={() => launchModule(mod, 'learn', 'resume')}
                            className="apple-pill-primary px-5 py-2 text-xs font-medium"
                          >
                            开始学习
                          </button>
                          <button
                            type="button"
                            onClick={() => launchModule(mod, 'exam', 'all')}
                            className="apple-pill-outline px-4 py-2 text-xs font-medium"
                          >
                            计时审题测试
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
      </div>

      {/* Tips Guide Modal */}
      <Modal
        open={tipsOpen}
        onClose={() => setTipsOpen(false)}
        title="雅思听力审题训练 · 四步提分心法"
        widthClass="max-w-lg"
      >
        <div className="space-y-3">
          {tipsGuide.map((item) => (
            <div key={item.step} className="rounded-2xl border border-hairline/80 bg-surface-alt/70 p-4">
              <div className="text-sm font-semibold text-ink-900">{item.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">{item.body}</p>
            </div>
          ))}
        </div>
      </Modal>

      {/* Training Records Modal */}
      <Modal
        open={Boolean(recordsModule)}
        onClose={() => setRecordsModule(null)}
        title={`审题练习记录 · ${recordsModule?.title || ''}`}
        widthClass="max-w-2xl"
      >
        {recordsLoading ? (
          <div className="py-8 text-center text-xs text-ink-500">正在加载练习记录…</div>
        ) : recordsList.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-semibold text-ink-700">暂无该模块的审题练习记录</p>
            <p className="mt-1 text-xs text-ink-400">完成一次学习结算或计时审题测试后，成绩与错因复盘会自动记录在这里。</p>
          </div>
        ) : (
          <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            {recordsList.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hairline/80 bg-surface-alt/70 p-4"
              >
                <div className="flex items-center gap-3.5">
                  <CircularAccuracyRing
                    accuracy={rec.accuracy}
                    targetAccuracy={recordsModule?.targetAccuracy ?? 85}
                    size={62}
                    compact
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {rec.mode === 'exam' ? '计时测试' : '学习结算'}
                      </span>
                      <span className="text-xs font-semibold text-ink-700">
                        全对 {rec.correct_count} / {rec.question_count} 题
                        {rec.partial_count > 0 ? `（部分答对 ${rec.partial_count} 题）` : ''}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-ink-400">
                      用时 {formatDurationClock(rec.duration_seconds)} ·{' '}
                      {new Date(rec.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
                {recordsModule && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = recordsModule
                      setRecordsModule(null)
                      launchModule(target, 'learn', 'review')
                    }}
                    className="apple-pill-outline px-3.5 py-1.5 text-xs font-medium"
                  >
                    去复盘错题 ›
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Clear Progress Confirmation Modal */}
      <Modal
        open={Boolean(clearTarget)}
        onClose={() => setClearTarget(null)}
        title="确定要清空学习记录吗？"
        widthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-ink-600">
            确定清空【<strong>{clearTarget?.title}</strong>】的审题进度吗？清空后掌握进度会重置为 0%，可重新从第 1 题开始系统练习。
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setClearTarget(null)}
              className="rounded-full border border-hairline px-4 py-2 text-xs font-medium text-ink-700 hover:bg-surface-alt"
            >
              取消
            </button>
            <button
              type="button"
              disabled={clearing}
              onClick={handleConfirmClear}
              className="rounded-full bg-rose-600 px-5 py-2 text-xs font-medium text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              {clearing ? '清空中…' : '确定清空'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
