import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminRecord,
  AdminRecordSheet,
  AdminStudent,
} from '../../../types/admin'
import { formatAdminDate, formatDurationZh, getSubjectLabelZh } from '../adminUtils'
import {
  AdminModal,
  EmptyState,
  KpiCard,
  LoadingBlock,
  ProgressBar,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface RecordModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
}

const SUBJECT_TABS = [
  { key: 'all', label: '全部科目' },
  { key: 'listening', label: '听力' },
  { key: 'reading', label: '阅读' },
  { key: 'writing', label: '写作' },
] as const

export function RecordModule({ institutionId, onToast }: RecordModuleProps) {
  const [records, setRecords] = useState<AdminRecord[]>([])
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [loading, setLoading] = useState(true)

  const [subjectTab, setSubjectTab] = useState<string>('all')
  const [classFilter, setClassFilter] = useState('')
  const [studentFilter, setStudentFilter] = useState('')
  const [keyword, setKeyword] = useState('')

  // Answer Sheet Detail Modal
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetLoading, setSheetLoading] = useState(false)
  const [sheet, setSheet] = useState<AdminRecordSheet | null>(null)
  const [gradeBand, setGradeBand] = useState('')
  const [gradeFeedback, setGradeFeedback] = useState('')
  const [savingGrade, setSavingGrade] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [recRes, clsRes, stuRes] = await Promise.all([
        adminApi.listRecords({
          subject: subjectTab !== 'all' ? subjectTab : undefined,
          class_id: classFilter ? Number(classFilter) : undefined,
          student_id: studentFilter ? Number(studentFilter) : undefined,
          q: keyword.trim() || undefined,
          institution_id: institutionId,
        }),
        adminApi.listClasses({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
        adminApi.listStudents({ institution_id: institutionId }).catch(() => ({
          items: [],
          total: 0,
          counts: { all: 0, authorized: 0, unauthorized: 0, expired: 0 },
        })),
      ])
      setRecords(recRes.items)
      setClasses(clsRes.items)
      setStudents(stuRes.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载做题记录失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, subjectTab, classFilter, studentFilter, keyword, onToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function openSheet(rec: AdminRecord) {
    setSheetOpen(true)
    setSheetLoading(true)
    setSheet(null)
    try {
      const res = await adminApi.getRecordSheet(rec.id)
      setSheet(res)
      const existingBand = res.record.teacher_band_score ?? res.record.band_score
      setGradeBand(existingBand !== null && existingBand !== undefined ? String(existingBand) : '6.5')
      setGradeFeedback(res.record.teacher_feedback || '')
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载答题卡失败' })
      setSheetOpen(false)
    } finally {
      setSheetLoading(false)
    }
  }

  async function handleSaveGrade(e: FormEvent) {
    e.preventDefault()
    if (!sheet) return
    setSavingGrade(true)
    try {
      const parsedBand = gradeBand.trim() ? Number(gradeBand) : null
      const updated = await adminApi.gradeRecord(sheet.record.id, {
        band_score: parsedBand,
        teacher_band_score: parsedBand,
        teacher_feedback: gradeFeedback.trim(),
      })
      setSheet((prev) => (prev ? { ...prev, record: updated } : prev))
      onToast({ type: 'success', message: '评阅评分与教师评语已保存' })
      await loadData()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存评阅失败' })
    } finally {
      setSavingGrade(false)
    }
  }

  const avgAccuracy =
    records.length > 0 ? Math.round(records.reduce((s, r) => s + r.accuracy, 0) / records.length) : 0
  const gradedCount = records.filter((r) => Boolean(r.teacher_feedback || r.graded_at)).length
  const bands = records
    .map((r) => r.teacher_band_score ?? r.band_score)
    .filter((b): b is number => typeof b === 'number' && !Number.isNaN(b))
  const avgBand = bands.length > 0 ? (bands.reduce((a, b) => a + b, 0) / bands.length).toFixed(1) : '—'

  return (
    <div data-testid="record-module">
      <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <KpiCard label="做题记录总数" value={records.length} sub="实时同步学生端提交" accentColor="#2D5CEC" />
        <KpiCard label="平均正确率" value={`${avgAccuracy}%`} sub="客观题自动判分统计" accentColor="#1A9D6D" />
        <KpiCard label="平均雅思 Band" value={avgBand} sub={`共 ${bands.length} 份已出分答卷`} accentColor="#D4940A" />
        <KpiCard label="教师已评阅" value={gradedCount} sub="含写作人工评语与复核" accentColor="#5B6B8A" />
      </div>

      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-seg-tabs" role="tablist">
            {SUBJECT_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={subjectTab === tab.key}
                className={`ia-seg-tab ${subjectTab === tab.key ? 'active' : ''}`}
                onClick={() => setSubjectTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="ia-filters">
            <select
              className="ia-select"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="按班级筛选记录"
            >
              <option value="">全部班级</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              className="ia-select"
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              aria-label="按学生筛选记录"
            >
              <option value="">全部学生</option>
              {students.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.display_name} ({s.username})
                </option>
              ))}
            </select>
            <input
              className="ia-input"
              placeholder="搜索试卷标题 / 学生姓名"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 200 }}
            />
          </div>
        </div>

        {loading ? (
          <LoadingBlock label="加载做题记录..." />
        ) : records.length === 0 ? (
          <EmptyState
            title="暂无做题记录"
            description="当学生在学生端完成剑雅真题、机经模考或作业提交后，答题卡将自动汇总在此处"
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>学生</th>
                  <th>试卷 / 练习名称</th>
                  <th>科目</th>
                  <th>正确率 / 得分</th>
                  <th>Band 分数</th>
                  <th>用时</th>
                  <th>评阅状态</th>
                  <th>提交时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => {
                  const displayBand = rec.teacher_band_score ?? rec.band_score
                  const isWriting = rec.subject === 'writing' || rec.subject === '写作'
                  const isGraded = Boolean(rec.teacher_feedback || rec.graded_at)
                  return (
                    <tr key={rec.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{rec.student_name}</div>
                        {rec.class_names.length > 0 && (
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            {rec.class_names.join('、')}
                          </div>
                        )}
                      </td>
                      <td style={{ maxWidth: 260, fontWeight: 500 }}>{rec.test_title}</td>
                      <td>
                        <StatusBadge
                          label={getSubjectLabelZh(rec.subject)}
                          tone={
                            rec.subject === 'listening'
                              ? 'primary'
                              : rec.subject === 'reading'
                                ? 'success'
                                : rec.subject === 'writing'
                                  ? 'warning'
                                  : 'neutral'
                          }
                        />
                      </td>
                      <td style={{ minWidth: 140 }}>
                        {isWriting ? (
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>主观作文答卷</span>
                        ) : (
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                              <span>
                                {rec.score}/{rec.total_questions}
                              </span>
                              <span style={{ fontWeight: 600 }}>{rec.accuracy}%</span>
                            </div>
                            <ProgressBar
                              percent={rec.accuracy}
                              tone={rec.accuracy >= 80 ? 'success' : rec.accuracy >= 60 ? 'primary' : 'warning'}
                            />
                          </div>
                        )}
                      </td>
                      <td>
                        {displayBand !== null && displayBand !== undefined ? (
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '3px 9px',
                              borderRadius: 999,
                              background: 'var(--primary-bg)',
                              color: 'var(--primary)',
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            Band {Number(displayBand).toFixed(1)}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-tertiary)' }}>待评分</span>
                        )}
                      </td>
                      <td>{formatDurationZh(rec.duration_seconds)}</td>
                      <td>
                        {isGraded ? (
                          <StatusBadge label="已评阅" tone="success" />
                        ) : isWriting ? (
                          <StatusBadge label="待批改" tone="warning" />
                        ) : (
                          <StatusBadge label="系统已判" tone="neutral" />
                        )}
                      </td>
                      <td>{formatAdminDate(rec.submitted_at, true)}</td>
                      <td>
                        <button type="button" className="ia-btn-link" onClick={() => openSheet(rec)}>
                          {isWriting ? '查看与批改' : '答题卡详情'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Answer Sheet Detail & Grading Modal */}
      <AdminModal
        open={sheetOpen}
        title={sheet ? `答题卡详情 · ${sheet.record.test_title}` : '答题卡详情'}
        onClose={() => setSheetOpen(false)}
        maxWidth={820}
      >
        {sheetLoading || !sheet ? (
          <LoadingBlock label="正在加载完整答题卡..." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: 10,
                background: 'var(--bg-layout)',
                borderRadius: 10,
                padding: 14,
                fontSize: 13,
              }}
            >
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>学生姓名</div>
                <div style={{ fontWeight: 700 }}>{sheet.record.student_name}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>科目</div>
                <div style={{ fontWeight: 600 }}>{getSubjectLabelZh(sheet.record.subject)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>得分 / 正确率</div>
                <div style={{ fontWeight: 700 }}>
                  {sheet.record.score}/{sheet.record.total_questions} ({sheet.record.accuracy}%)
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>最终 Band</div>
                <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                  Band {(sheet.record.teacher_band_score ?? sheet.record.band_score ?? 0).toFixed(1)}
                </div>
              </div>
            </div>

            {/* Question answers */}
            <div>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
                作答明细 ({sheet.items.length} 题)
              </h4>
              {sheet.items.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>暂无题目明细数据</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                  {sheet.items.map((item) => {
                    const isEssay =
                      item.question_type === 'essay' ||
                      (item.user_answer && item.user_answer.length > 80) ||
                      sheet.record.subject === 'writing'
                    return (
                      <div
                        key={item.question_id}
                        style={{
                          border: '1px solid var(--border-light)',
                          borderRadius: 8,
                          padding: '10px 14px',
                          background:
                            item.is_correct === true
                              ? '#F6FCF9'
                              : item.is_correct === false
                                ? '#FFF7F7'
                                : '#FFFFFF',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>
                            Q{item.question_number}. {item.prompt_text}
                          </div>
                          {item.is_correct === true ? (
                            <StatusBadge label="正确" tone="success" />
                          ) : item.is_correct === false ? (
                            <StatusBadge label="错误" tone="danger" />
                          ) : (
                            <StatusBadge label={isEssay ? `约 ${item.word_count || 0} 词` : '主观题'} tone="primary" />
                          )}
                        </div>
                        <div style={{ marginTop: 6, fontSize: 13, lineHeight: 1.65 }}>
                          <div>
                            <span style={{ color: 'var(--text-tertiary)' }}>学生作答：</span>
                            <span
                              style={{
                                whiteSpace: isEssay ? 'pre-wrap' : 'normal',
                                fontWeight: isEssay ? 400 : 600,
                              }}
                            >
                              {item.user_answer || '（未作答）'}
                            </span>
                          </div>
                          {!isEssay && item.correct_answer && (
                            <div style={{ marginTop: 2 }}>
                              <span style={{ color: 'var(--text-tertiary)' }}>参考答案：</span>
                              <span style={{ color: 'var(--success)', fontWeight: 600 }}>{item.correct_answer}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Teacher grading / writing feedback form */}
            <form
              onSubmit={handleSaveGrade}
              style={{
                borderTop: '1px solid var(--border-light)',
                paddingTop: 14,
                background: 'var(--primary-subtle)',
                borderRadius: 10,
                padding: 16,
              }}
            >
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10, color: 'var(--primary)' }}>
                教师人工复核 / 写作评分与评语
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 12, alignItems: 'start' }}>
                <div className="ia-form-group" style={{ marginBottom: 0 }}>
                  <label className="ia-form-label">教师评定 Band</label>
                  <select
                    className="ia-select"
                    value={gradeBand}
                    onChange={(e) => setGradeBand(e.target.value)}
                  >
                    {['4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'].map((b) => (
                      <option key={b} value={b}>
                        Band {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ia-form-group" style={{ marginBottom: 0 }}>
                  <label className="ia-form-label">教师评语 / 批改建议</label>
                  <textarea
                    className="ia-textarea"
                    rows={3}
                    value={gradeFeedback}
                    onChange={(e) => setGradeFeedback(e.target.value)}
                    placeholder="填写 TR / CC / LR / GRA 四维写作建议或听力阅读错题复盘指导..."
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                <button type="submit" className="ia-btn ia-btn-primary" disabled={savingGrade}>
                  {savingGrade ? '保存评阅中...' : '保存评分与评语'}
                </button>
              </div>
            </form>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
