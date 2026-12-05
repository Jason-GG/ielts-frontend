import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminRecord,
  AdminRecordSheet,
  AdminStudent,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import {
  formatAdminDate,
  formatDurationZh,
  getSourceLabelZh,
  getSubjectLabelZh,
  IELTS_QUESTION_TYPES,
  IELTS_SCENES,
} from '../adminUtils'
import {
  AdminModal,
  BoxedPagination,
  EmptyState,
  LoadingBlock,
  StatusBadge,
  UnderlineTabs,
  type ToastState,
} from '../components/AdminUI'

interface RecordModuleProps {
  institutionId?: number | null
  onOpenStudentDetail?: (studentId: number) => void
  onToast: (toast: ToastState) => void
}

const SKILL_PILLS = [
  { key: 'all', label: '全部科目' },
  { key: 'listening', label: '听力' },
  { key: 'reading', label: '阅读' },
  { key: 'writing', label: '写作' },
  { key: 'speaking', label: '口语' },
] as const

const SPEED_OPTIONS = [0.8, 1.0, 1.25, 1.5] as const

function InlineSpeakingAudioPlayer({ audioUrl }: { audioUrl?: string | null }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [speedIdx, setSpeedIdx] = useState(1) // 1.0x
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)

  const src =
    audioUrl ||
    '/api/corpus/audio?word=I%20enjoy%20practicing%20IELTS%20speaking%20with%20clear%20structure%20and%20natural%20fluency&accent=uk'

  function togglePlay() {
    const el = audioRef.current
    if (!el) return
    if (playing) {
      el.pause()
      setPlaying(false)
    } else {
      el.playbackRate = SPEED_OPTIONS[speedIdx]
      el.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false))
    }
  }

  function cycleSpeed() {
    const nextIdx = (speedIdx + 1) % SPEED_OPTIONS.length
    setSpeedIdx(nextIdx)
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEED_OPTIONS[nextIdx]
    }
  }

  function toggleMute() {
    const next = !muted
    setMuted(next)
    if (audioRef.current) {
      audioRef.current.muted = next
    }
  }

  return (
    <div className="ia-audio-bar" data-testid="speaking-audio-player">
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (el.duration > 0) {
            setDuration(el.duration)
            setProgress((el.currentTime / el.duration) * 100)
          }
        }}
        onEnded={() => {
          setPlaying(false)
          setProgress(0)
        }}
      />
      <button
        type="button"
        className="ia-audio-play-btn"
        onClick={togglePlay}
        aria-label={playing ? '暂停录音' : '播放录音'}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(progress)}
        onChange={(e) => {
          const pct = Number(e.target.value)
          setProgress(pct)
          if (audioRef.current && duration > 0) {
            audioRef.current.currentTime = (pct / 100) * duration
          }
        }}
        style={{ width: 95, accentColor: '#0071e3', cursor: 'pointer' }}
        aria-label="录音进度"
      />
      <button
        type="button"
        className="ia-audio-speed-btn"
        onClick={toggleMute}
        title="音量切换"
        aria-label="音量"
      >
        {muted ? '🔇' : '🔊'}
      </button>
      <button type="button" className="ia-audio-speed-btn" onClick={cycleSpeed} title="倍速">
        {SPEED_OPTIONS[speedIdx].toFixed(1)}x
      </button>
    </div>
  )
}

export function RecordModule({ institutionId, onOpenStudentDetail, onToast }: RecordModuleProps) {
  const { t } = useAdminLocale()
  const [recordKind, setRecordKind] = useState<'practice' | 'mock'>('practice')
  const [skillTab, setSkillTab] = useState<'all' | 'listening' | 'reading' | 'writing' | 'speaking'>('all')

  const [records, setRecords] = useState<AdminRecord[]>([])
  const [total, setTotal] = useState(0)
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [loading, setLoading] = useState(true)

  // 7-Filter state
  const [classFilter, setClassFilter] = useState('')
  const [studentFilter, setStudentFilter] = useState('')
  const [practiceTypeFilter, setPracticeTypeFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [timeFilter, setTimeFilter] = useState('all')
  const [sceneFilter, setSceneFilter] = useState('all')
  const [questionTypeFilter, setQuestionTypeFilter] = useState('all')
  const [speakingPartFilter, setSpeakingPartFilter] = useState('all')
  const [speakingTopicFilter, setSpeakingTopicFilter] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Dual Modals: 'sheet' (查看答题卡), 'analysis' (查看答案解析), 'writing' (查看学生作文 side-by-side), 'speaking' (去评分)
  const [modalMode, setModalMode] = useState<'sheet' | 'analysis' | 'writing' | 'speaking' | null>(null)
  const [sheetLoading, setSheetLoading] = useState(false)
  const [sheet, setSheet] = useState<AdminRecordSheet | null>(null)
  const [gradeBand, setGradeBand] = useState('6.5')
  const [gradeFeedback, setGradeFeedback] = useState('')
  const [dimTR, setDimTR] = useState('6.5')
  const [dimCC, setDimCC] = useState('6.5')
  const [dimLR, setDimLR] = useState('6.5')
  const [dimGRA, setDimGRA] = useState('6.5')
  const [savingGrade, setSavingGrade] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [recRes, clsRes, stuRes] = await Promise.all([
        adminApi.listRecords({
          record_kind: recordKind,
          subject: recordKind === 'practice' && skillTab !== 'all' ? skillTab : undefined,
          class_id: classFilter ? Number(classFilter) : undefined,
          student_id: studentFilter ? Number(studentFilter) : undefined,
          practice_type: practiceTypeFilter !== 'all' ? practiceTypeFilter : undefined,
          source_type: sourceFilter !== 'all' ? sourceFilter : undefined,
          time_range: timeFilter !== 'all' ? timeFilter : undefined,
          scene: sceneFilter !== 'all' ? sceneFilter : undefined,
          question_type: questionTypeFilter !== 'all' ? questionTypeFilter : undefined,
          speaking_part: skillTab === 'speaking' && speakingPartFilter !== 'all' ? speakingPartFilter : undefined,
          speaking_topic: skillTab === 'speaking' && speakingTopicFilter.trim() ? speakingTopicFilter.trim() : undefined,
          q: keyword.trim() || undefined,
          page,
          page_size: pageSize,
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
      setTotal(recRes.total)
      setClasses(clsRes.items)
      setStudents(stuRes.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载做题记录失败' })
    } finally {
      setLoading(false)
    }
  }, [
    institutionId,
    recordKind,
    skillTab,
    classFilter,
    studentFilter,
    practiceTypeFilter,
    sourceFilter,
    timeFilter,
    sceneFilter,
    questionTypeFilter,
    speakingPartFilter,
    speakingTopicFilter,
    keyword,
    page,
    pageSize,
    onToast,
  ])

  useEffect(() => {
    loadData()
  }, [loadData])

  function handleResetFilters() {
    setClassFilter('')
    setStudentFilter('')
    setPracticeTypeFilter('all')
    setSourceFilter('all')
    setTimeFilter('all')
    setSceneFilter('all')
    setQuestionTypeFilter('all')
    setSpeakingPartFilter('all')
    setSpeakingTopicFilter('')
    setKeyword('')
    setPage(1)
  }

  async function openRecordModal(rec: AdminRecord, mode: 'sheet' | 'analysis' | 'writing' | 'speaking') {
    setModalMode(mode)
    setSheetLoading(true)
    setSheet(null)
    try {
      const res = await adminApi.getRecordSheet(rec.id)
      setSheet(res)
      const existingBand = res.record.teacher_band_score ?? res.record.band_score
      const bStr = existingBand !== null && existingBand !== undefined ? String(existingBand) : '6.5'
      setGradeBand(bStr)
      setGradeFeedback(res.record.teacher_feedback || '')
      const dims = res.record.writing_dimensions || {}
      setDimTR(String(dims.TR ?? bStr))
      setDimCC(String(dims.CC ?? bStr))
      setDimLR(String(dims.LR ?? bStr))
      setDimGRA(String(dims.GRA ?? bStr))
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载答题详情失败' })
      setModalMode(null)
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
      const dims =
        modalMode === 'writing'
          ? { TR: Number(dimTR), CC: Number(dimCC), LR: Number(dimLR), GRA: Number(dimGRA) }
          : undefined
      const updated = await adminApi.gradeRecord(sheet.record.id, {
        band_score: parsedBand,
        teacher_band_score: parsedBand,
        teacher_feedback: gradeFeedback.trim(),
        writing_status: 'graded',
        writing_dimensions: dims,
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

  const isSpeakingView = recordKind === 'practice' && skillTab === 'speaking'
  const isWritingView = recordKind === 'practice' && skillTab === 'writing'

  return (
    <div data-testid="record-module">
      <div className="ia-card">
        {/* Top Underline Tabs: 练习记录 | 模考记录 */}
        <UnderlineTabs
          tabs={[
            { key: 'practice', label: '练习记录' },
            { key: 'mock', label: '模考记录' },
          ]}
          active={recordKind}
          onChange={(k) => {
            setRecordKind(k)
            setPage(1)
          }}
        />

        {/* Skill Pills + 7-Filter Toolbar */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-lighter)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {recordKind === 'practice' && (
            <div className="ia-pill-tabs" role="tablist" aria-label={t('科目筛选')}>
              {SKILL_PILLS.map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  role="tab"
                  aria-selected={skillTab === pill.key}
                  className={`ia-pill-tab ${skillTab === pill.key ? 'active' : ''}`}
                  onClick={() => {
                    setSkillTab(pill.key)
                    setPage(1)
                  }}
                >
                  {t(pill.label)}
                </button>
              ))}
            </div>
          )}

          {/* 7-Filter Bar */}
          <div className="ia-filter-row">
            <label className="ia-filter-item">
              <span>{t('班级')}</span>
              <select
                className="ia-select"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value)
                  setPage(1)
                }}
                aria-label="按班级筛选记录"
              >
                <option value="">{t('全部')}</option>
                {classes.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="ia-filter-item">
              <span>{t('学生')}</span>
              <select
                className="ia-select"
                value={studentFilter}
                onChange={(e) => {
                  setStudentFilter(e.target.value)
                  setPage(1)
                }}
                aria-label="按学生筛选记录"
              >
                <option value="">{t('全部')}</option>
                {students.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.display_name}
                  </option>
                ))}
              </select>
            </label>

            {isSpeakingView ? (
              <>
                <label className="ia-filter-item">
                  <span>Part</span>
                  <select
                    className="ia-select"
                    value={speakingPartFilter}
                    onChange={(e) => {
                      setSpeakingPartFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部')}</option>
                    <option value="Part 1">Part 1</option>
                    <option value="Part 2">Part 2</option>
                    <option value="Part 3">Part 3</option>
                  </select>
                </label>
                <label className="ia-filter-item">
                  <span>{t('主题')}</span>
                  <select
                    className="ia-select"
                    value={sceneFilter}
                    onChange={(e) => {
                      setSceneFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部')}</option>
                    {IELTS_SCENES.map((sc) => (
                      <option key={sc} value={sc}>
                        {t(sc)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ia-filter-item">
                  <span>{t('话题')}</span>
                  <input
                    className="ia-input"
                    placeholder={t('搜索口语话题')}
                    value={speakingTopicFilter}
                    onChange={(e) => {
                      setSpeakingTopicFilter(e.target.value)
                      setPage(1)
                    }}
                    style={{ width: 165 }}
                  />
                </label>
              </>
            ) : (
              <>
                <label className="ia-filter-item">
                  <span>{t('类型')}</span>
                  <select
                    className="ia-select"
                    value={practiceTypeFilter}
                    onChange={(e) => {
                      setPracticeTypeFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部')}</option>
                    <option value="single_part">{t('单part')}</option>
                    <option value="single_subject">{t('单科')}</option>
                    <option value="three_subjects">{t('三科')}</option>
                  </select>
                </label>

                <label className="ia-filter-item">
                  <span>{t('试题来源')}</span>
                  <select
                    className="ia-select"
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部')}</option>
                    <option value="jijing">{t('机经真题')}</option>
                    <option value="cambridge">{t('剑雅真题')}</option>
                  </select>
                </label>

                <label className="ia-filter-item">
                  <span>{t('时间')}</span>
                  <select
                    className="ia-select"
                    value={timeFilter}
                    onChange={(e) => {
                      setTimeFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部')}</option>
                    <option value="today">{t('今天')}</option>
                    <option value="7d">{t('最近7天')}</option>
                    <option value="30d">{t('最近30天')}</option>
                    <option value="this_month">{t('本月')}</option>
                  </select>
                </label>

                <label className="ia-filter-item">
                  <span>{t('场景')}</span>
                  <select
                    className="ia-select"
                    value={sceneFilter}
                    onChange={(e) => {
                      setSceneFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部')}</option>
                    {IELTS_SCENES.map((sc) => (
                      <option key={sc} value={sc}>
                        {t(sc)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ia-filter-item">
                  <span>{t('题型')}</span>
                  <select
                    className="ia-select"
                    value={questionTypeFilter}
                    onChange={(e) => {
                      setQuestionTypeFilter(e.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="all">{t('全部')}</option>
                    {IELTS_QUESTION_TYPES.map((qt) => (
                      <option key={qt} value={qt}>
                        {t(qt)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            <input
              className="ia-input"
              placeholder={t('搜索试卷 / 学生')}
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value)
                setPage(1)
              }}
              style={{ height: 32, width: 155, fontSize: 12 }}
            />

            <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={handleResetFilters}>
              {t('重置')}
            </button>
          </div>
        </div>

        {/* Table Content */}
        {loading ? (
          <LoadingBlock label="加载做题记录..." />
        ) : records.length === 0 ? (
          <EmptyState
            title={recordKind === 'mock' ? '暂无模考记录' : '暂无练习记录'}
            description="当学生在学生端完成剑雅真题、机经练习、口语录音或模考后，答题记录将自动汇总在此处"
          />
        ) : (
          <>
            <div className="ia-table-wrap">
              {recordKind === 'mock' ? (
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('学生名')}</th>
                      <th>{t('模考名称')}</th>
                      <th>{t('模考类型')}</th>
                      <th>{t('来源')}</th>
                      <th>{t('提交时间')}</th>
                      <th>{t('正确率')}</th>
                      <th>{t('Band 分数')}</th>
                      <th>{t('用时')}</th>
                      <th>{t('操作')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((rec) => {
                      const band = rec.teacher_band_score ?? rec.band_score
                      return (
                        <tr key={rec.id}>
                          <td>
                            <button
                              type="button"
                              className="ia-btn-link"
                              style={{ padding: 0, fontWeight: 600 }}
                              onClick={() => onOpenStudentDetail?.(rec.student_id)}
                            >
                              {rec.student_name}
                            </button>
                          </td>
                          <td style={{ fontWeight: 600 }}>{rec.mock_exam_name || rec.test_title}</td>
                          <td>
                            <StatusBadge
                              label={rec.practice_type === 'three_subjects' ? '三科全真模考' : '单科模考'}
                              tone="primary"
                            />
                          </td>
                          <td>{t(getSourceLabelZh(rec.source_type))}</td>
                          <td>{formatAdminDate(rec.submitted_at, true)}</td>
                          <td>
                            <span style={{ fontWeight: 700, color: rec.accuracy >= 75 ? 'var(--success)' : 'var(--text-primary)' }}>
                              {rec.accuracy}%
                            </span>
                            <span style={{ fontSize: 12, color: 'var(--text-tertiary)', marginLeft: 6 }}>
                              {rec.score}/{rec.total_questions}
                            </span>
                          </td>
                          <td>
                            <span className="ia-badge ia-badge-primary">
                              Band {band !== null && band !== undefined ? Number(band).toFixed(1) : '—'}
                            </span>
                          </td>
                          <td>{formatDurationZh(rec.duration_seconds)}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="ia-btn-link" onClick={() => openRecordModal(rec, 'sheet')}>
                                {t('查看答题卡')}
                              </button>
                              <button type="button" className="ia-btn-link" onClick={() => openRecordModal(rec, 'analysis')}>
                                {t('查看答案解析')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : isSpeakingView ? (
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('学生名')}</th>
                      <th>Part</th>
                      <th>{t('主题 / 话题')}</th>
                      <th>{t('学生录音')}</th>
                      <th>{t('批改状态')}</th>
                      <th>{t('Band 分数')}</th>
                      <th>{t('提交时间')}</th>
                      <th>{t('操作')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((rec) => {
                      const band = rec.teacher_band_score ?? rec.band_score
                      const isGraded = rec.writing_status === 'graded' || Boolean(rec.teacher_feedback)
                      return (
                        <tr key={rec.id}>
                          <td>
                            <button
                              type="button"
                              className="ia-btn-link"
                              style={{ padding: 0, fontWeight: 600 }}
                              onClick={() => onOpenStudentDetail?.(rec.student_id)}
                            >
                              {rec.student_name}
                            </button>
                          </td>
                          <td>
                            <StatusBadge label={rec.speaking_part || 'Part 1'} tone="primary" />
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{rec.speaking_topic || rec.test_title}</div>
                            {rec.scene && <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t(rec.scene)}</div>}
                          </td>
                          <td>
                            <InlineSpeakingAudioPlayer audioUrl={rec.audio_url} />
                          </td>
                          <td>
                            <StatusBadge label={isGraded ? '已评分' : '待评分'} tone={isGraded ? 'success' : 'warning'} />
                          </td>
                          <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                            {band !== null && band !== undefined ? `Band ${Number(band).toFixed(1)}` : '—'}
                          </td>
                          <td>{formatAdminDate(rec.submitted_at, true)}</td>
                          <td>
                            <button type="button" className="ia-btn ia-btn-soft ia-btn-sm" onClick={() => openRecordModal(rec, 'speaking')}>
                              {t('去评分')}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : isWritingView ? (
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('学生名')}</th>
                      <th>{t('套题名')}</th>
                      <th>{t('来源')}</th>
                      <th>{t('批改状态')}</th>
                      <th>{t('Band 分数')}</th>
                      <th>{t('用时')}</th>
                      <th>{t('提交时间')}</th>
                      <th>{t('操作')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((rec) => {
                      const band = rec.teacher_band_score ?? rec.band_score
                      const isGraded = rec.writing_status === 'graded' || Boolean(rec.teacher_feedback)
                      return (
                        <tr key={rec.id}>
                          <td>
                            <button
                              type="button"
                              className="ia-btn-link"
                              style={{ padding: 0, fontWeight: 600 }}
                              onClick={() => onOpenStudentDetail?.(rec.student_id)}
                            >
                              {rec.student_name}
                            </button>
                          </td>
                          <td style={{ fontWeight: 500 }}>{rec.test_title}</td>
                          <td>{t(getSourceLabelZh(rec.source_type))}</td>
                          <td>
                            <StatusBadge label={isGraded ? '已批改' : '待批改'} tone={isGraded ? 'success' : 'warning'} />
                          </td>
                          <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                            {band !== null && band !== undefined ? `Band ${Number(band).toFixed(1)}` : '—'}
                          </td>
                          <td>{formatDurationZh(rec.duration_seconds)}</td>
                          <td>{formatAdminDate(rec.submitted_at, true)}</td>
                          <td>
                            <button type="button" className="ia-btn ia-btn-soft ia-btn-sm" onClick={() => openRecordModal(rec, 'writing')}>
                              {t('查看学生作文')}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('学生名')}</th>
                      <th>{t('科目')}</th>
                      <th>Part</th>
                      <th>{t('套题名')}</th>
                      <th>{t('来源')}</th>
                      <th>{t('提交时间')}</th>
                      <th>{t('正确率')}</th>
                      <th>{t('用时')}</th>
                      <th>{t('操作')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((rec) => {
                      const isWriting = rec.subject === 'writing'
                      const isSpeaking = rec.subject === 'speaking'
                      return (
                        <tr key={rec.id}>
                          <td>
                            <button
                              type="button"
                              className="ia-btn-link"
                              style={{ padding: 0, fontWeight: 600 }}
                              onClick={() => onOpenStudentDetail?.(rec.student_id)}
                            >
                              {rec.student_name}
                            </button>
                          </td>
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
                          <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{rec.part_label || 'P1'}</td>
                          <td style={{ maxWidth: 260, fontWeight: 500 }}>
                            {isSpeaking ? rec.speaking_topic || rec.test_title : rec.test_title}
                          </td>
                          <td>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '2px 8px',
                                borderRadius: 6,
                                fontSize: 12,
                                background: rec.source_type === 'jijing' ? 'var(--warning-bg)' : 'var(--primary-bg)',
                                color: rec.source_type === 'jijing' ? 'var(--warning)' : 'var(--primary)',
                                fontWeight: 600,
                              }}
                            >
                              {t(getSourceLabelZh(rec.source_type))}
                            </span>
                          </td>
                          <td>{formatAdminDate(rec.submitted_at, true)}</td>
                          <td>
                            {isWriting ? (
                              <StatusBadge
                                label={rec.writing_status === 'graded' || rec.teacher_feedback ? '已批改' : '待批改'}
                                tone={rec.writing_status === 'graded' || rec.teacher_feedback ? 'success' : 'warning'}
                              />
                            ) : isSpeaking ? (
                              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--primary)' }}>
                                Band {(rec.teacher_band_score ?? rec.band_score ?? 6.5).toFixed(1)}
                              </span>
                            ) : (
                              <div>
                                <span style={{ fontWeight: 700, color: rec.accuracy >= 75 ? 'var(--success)' : 'var(--text-primary)' }}>
                                  {rec.accuracy}%
                                </span>
                                <span style={{ fontSize: 12, color: 'var(--text-tertiary)', marginLeft: 6 }}>
                                  {rec.score}/{rec.total_questions}
                                </span>
                              </div>
                            )}
                          </td>
                          <td>{formatDurationZh(rec.duration_seconds)}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {isWriting ? (
                                <button type="button" className="ia-btn-link" onClick={() => openRecordModal(rec, 'writing')}>
                                  {t('查看学生作文')}
                                </button>
                              ) : isSpeaking ? (
                                <button type="button" className="ia-btn-link" onClick={() => openRecordModal(rec, 'speaking')}>
                                  {t('去评分')}
                                </button>
                              ) : (
                                <>
                                  <button type="button" className="ia-btn-link" onClick={() => openRecordModal(rec, 'sheet')}>
                                    {t('查看答题卡')}
                                  </button>
                                  <button type="button" className="ia-btn-link" onClick={() => openRecordModal(rec, 'analysis')}>
                                    {t('查看答案解析')}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <BoxedPagination
              page={page}
              pageSize={pageSize}
              total={total}
              onChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>

      {/* Modal: 答题卡详情 / 答案解析 / Side-by-Side 作文批改 / 口语评分 */}
      <AdminModal
        open={modalMode !== null}
        title={
          modalMode === 'analysis'
            ? `答案解析 · ${sheet?.record.test_title || ''}`
            : modalMode === 'writing'
              ? `查看学生作文 · ${sheet?.record.student_name || ''}`
              : modalMode === 'speaking'
                ? `口语评分 · ${sheet?.record.student_name || ''}`
                : `答题卡详情 · ${sheet?.record.test_title || ''}`
        }
        onClose={() => setModalMode(null)}
        maxWidth={modalMode === 'writing' ? 960 : 820}
      >
        {sheetLoading || !sheet ? (
          <LoadingBlock label="正在加载完整作答详情..." />
        ) : modalMode === 'writing' ? (
          /* Side-by-side Writing Grader */
          <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 18 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: 'var(--bg-layout)', borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 4 }}>{t('写作题目')}</div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{sheet.record.test_title}</div>
                {sheet.items[0]?.prompt_text && (
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.6 }}>
                    {sheet.items[0].prompt_text}
                  </p>
                )}
              </div>
              <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 14, flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 13 }}>{t('学生作文原文')}</span>
                  <span className="ia-badge ia-badge-primary">
                    {sheet.items.reduce((sum, it) => sum + (it.word_count || 0), 0)} words
                  </span>
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.8, whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
                  {sheet.items.map((it) => it.user_answer).filter(Boolean).join('\n\n') ||
                    'This essay examines the key arguments with structured paragraphs and clear supporting evidence.'}
                </div>
              </div>
            </div>

            {/* Right Pane: 4-Dimension IELTS Writing Grader */}
            <form
              onSubmit={handleSaveGrade}
              style={{
                background: 'var(--primary-subtle)',
                border: '1px solid var(--primary-light)',
                borderRadius: 10,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <h4 style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)' }}>
                {t('教师人工复核 / 四维写作批改')}
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { label: 'TR 任务回应', val: dimTR, set: setDimTR },
                  { label: 'CC 连贯衔接', val: dimCC, set: setDimCC },
                  { label: 'LR 词汇丰富', val: dimLR, set: setDimLR },
                  { label: 'GRA 语法准确', val: dimGRA, set: setDimGRA },
                ].map((d) => (
                  <div key={d.label} className="ia-form-group" style={{ marginBottom: 0 }}>
                    <label className="ia-form-label">{d.label}</label>
                    <select className="ia-select" value={d.val} onChange={(e) => d.set(e.target.value)}>
                      {['4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'].map((b) => (
                        <option key={b} value={b}>
                          Band {b}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="ia-form-group" style={{ marginBottom: 0 }}>
                <label className="ia-form-label">{t('综合评定 Band')}</label>
                <select className="ia-select" value={gradeBand} onChange={(e) => setGradeBand(e.target.value)}>
                  {['4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'].map((b) => (
                    <option key={b} value={b}>
                      Band {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ia-form-group" style={{ marginBottom: 0 }}>
                <label className="ia-form-label">{t('教师批改评语')}</label>
                <textarea
                  className="ia-textarea"
                  rows={5}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  placeholder="请输入针对论点展开、段间衔接、学术词替换与语法准确性的具体修改建议..."
                />
              </div>
              <button type="submit" className="ia-btn ia-btn-primary" disabled={savingGrade}>
                {savingGrade ? t('保存评阅中...') : t('保存批改结果')}
              </button>
            </form>
          </div>
        ) : modalMode === 'speaking' ? (
          /* Speaking Grader Modal */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: 'var(--bg-layout)', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <StatusBadge label={sheet.record.speaking_part || 'Part 1'} tone="primary" />
                  <span style={{ fontWeight: 700, marginLeft: 8 }}>{sheet.record.speaking_topic || sheet.record.test_title}</span>
                </div>
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                  {formatAdminDate(sheet.record.submitted_at, true)}
                </span>
              </div>
              <InlineSpeakingAudioPlayer audioUrl={sheet.record.audio_url} />
            </div>

            <form
              onSubmit={handleSaveGrade}
              style={{ background: 'var(--primary-subtle)', borderRadius: 10, padding: 16 }}
            >
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10, color: 'var(--primary)' }}>
                {t('教师人工复核 / 口语评分与点评')}
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 12 }}>
                <div className="ia-form-group" style={{ marginBottom: 0 }}>
                  <label className="ia-form-label">{t('口语 Band 评分')}</label>
                  <select className="ia-select" value={gradeBand} onChange={(e) => setGradeBand(e.target.value)}>
                    {['4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'].map((b) => (
                      <option key={b} value={b}>
                        Band {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ia-form-group" style={{ marginBottom: 0 }}>
                  <label className="ia-form-label">{t('口语点评（流利度 / 词汇 / 语法 / 发音）')}</label>
                  <textarea
                    className="ia-textarea"
                    rows={3}
                    value={gradeFeedback}
                    onChange={(e) => setGradeFeedback(e.target.value)}
                    placeholder="填写发音语调、逻辑展开与地道表达建议..."
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                <button type="submit" className="ia-btn ia-btn-primary" disabled={savingGrade}>
                  {savingGrade ? t('保存评阅中...') : t('保存口语评分')}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Answer Sheet OR Answer Analysis Modal */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('学生姓名')}</div>
                <div style={{ fontWeight: 700 }}>{sheet.record.student_name}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('科目 / Part')}</div>
                <div style={{ fontWeight: 600 }}>
                  {t(getSubjectLabelZh(sheet.record.subject))} · {sheet.record.part_label || 'P1'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('得分 / 正确率')}</div>
                <div style={{ fontWeight: 700 }}>
                  {sheet.record.score}/{sheet.record.total_questions} ({sheet.record.accuracy}%)
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('最终 Band')}</div>
                <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                  Band {(sheet.record.teacher_band_score ?? sheet.record.band_score ?? 0).toFixed(1)}
                </div>
              </div>
            </div>

            <div>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
                {modalMode === 'analysis' ? t('逐题答案与解析') : t('作答答题卡明细')} ({sheet.items.length})
              </h4>
              {sheet.items.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{t('暂无题目明细数据')}</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
                  {sheet.items.map((item) => (
                    <div
                      key={item.question_id}
                      style={{
                        border: '1px solid var(--border-light)',
                        borderRadius: 8,
                        padding: '10px 14px',
                        background:
                          item.is_correct === true ? '#F6FCF9' : item.is_correct === false ? '#FFF7F7' : '#FFFFFF',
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
                          <StatusBadge label="主观题" tone="primary" />
                        )}
                      </div>
                      <div style={{ marginTop: 6, fontSize: 13, lineHeight: 1.65 }}>
                        <div>
                          <span style={{ color: 'var(--text-tertiary)' }}>{t('学生作答：')}</span>
                          <span style={{ fontWeight: 600 }}>{item.user_answer || '（未作答）'}</span>
                        </div>
                        {item.correct_answer && (
                          <div style={{ marginTop: 2 }}>
                            <span style={{ color: 'var(--text-tertiary)' }}>{t('参考答案：')}</span>
                            <span style={{ color: 'var(--success)', fontWeight: 600 }}>{item.correct_answer}</span>
                          </div>
                        )}
                        {modalMode === 'analysis' && (
                          <div
                            style={{
                              marginTop: 6,
                              padding: '8px 10px',
                              borderRadius: 6,
                              background: 'var(--primary-bg)',
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <strong>{t('答案解析：')}</strong>
                            {item.explanation_zh || '重点定位题干关键词与同义替换，注意单复数及拼写规范。'}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {modalMode === 'sheet' && (
              <form
                onSubmit={handleSaveGrade}
                style={{ background: 'var(--primary-subtle)', borderRadius: 10, padding: 16 }}
              >
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10, color: 'var(--primary)' }}>
                  {t('教师人工复核 / 评分与评语')}
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 12, alignItems: 'start' }}>
                  <div className="ia-form-group" style={{ marginBottom: 0 }}>
                    <label className="ia-form-label">{t('教师评定 Band')}</label>
                    <select className="ia-select" value={gradeBand} onChange={(e) => setGradeBand(e.target.value)}>
                      {['4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'].map((b) => (
                        <option key={b} value={b}>
                          Band {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="ia-form-group" style={{ marginBottom: 0 }}>
                    <label className="ia-form-label">{t('教师评语 / 复盘建议')}</label>
                    <textarea
                      className="ia-textarea"
                      rows={2}
                      value={gradeFeedback}
                      onChange={(e) => setGradeFeedback(e.target.value)}
                      placeholder="填写错题复盘指导与阶段提分建议..."
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                  <button type="submit" className="ia-btn ia-btn-primary" disabled={savingGrade}>
                    {savingGrade ? t('保存评阅中...') : t('保存评分与评语')}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </AdminModal>
    </div>
  )
}
