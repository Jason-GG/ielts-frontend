import { useEffect, useState } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminStudent,
  AdminStudentProfile,
  AdminTeacher,
  StudentSkillScores,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import { formatAdminDate, formatDurationZh, getSubjectLabelZh } from '../adminUtils'
import {
  EmptyState,
  IosSwitch,
  LoadingBlock,
  StatusBadge,
  TrendLineChart,
  UnderlineTabs,
  type ToastState,
} from '../components/AdminUI'

const BAND_OPTIONS = ['', '4.0', '4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'] as const
const SKILL_FIELDS: Array<{ key: keyof StudentSkillScores; label: string }> = [
  { key: 'overall', label: '总分' },
  { key: 'listening', label: '听力' },
  { key: 'reading', label: '阅读' },
  { key: 'writing', label: '写作' },
  { key: 'speaking', label: '口语' },
]

interface StudentDetailViewProps {
  studentId: number
  allTeachers: AdminTeacher[]
  allClasses: AdminClass[]
  onBack: () => void
  onOpenAuthorize: (stu: AdminStudent) => void
  onOpenResetPassword: (stu: AdminStudent) => void
  onAssignHomework?: (studentId: number) => void
  onBreadcrumbChange?: (name: string | null) => void
  onStudentMutated?: () => void
  onToast: (toast: ToastState) => void
}

export function StudentDetailView({
  studentId,
  allTeachers,
  allClasses,
  onBack,
  onOpenAuthorize,
  onOpenResetPassword,
  onAssignHomework,
  onBreadcrumbChange,
  onStudentMutated,
  onToast,
}: StudentDetailViewProps) {
  const { t } = useAdminLocale()
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<AdminStudentProfile | null>(null)
  const [savingScores, setSavingScores] = useState(false)
  const [savingField, setSavingField] = useState(false)

  // Editable score state
  const [baseScores, setBaseScores] = useState<StudentSkillScores>({})
  const [targetScores, setTargetScores] = useState<StudentSkillScores>({})

  // Analytics & bottom tabs
  const [dataMode, setDataMode] = useState<'bank' | 'corpus'>('bank')
  const [activityTab, setActivityTab] = useState<'homework' | 'mock' | 'practice'>('homework')
  const [addTeacherId, setAddTeacherId] = useState('')
  const [addClassId, setAddClassId] = useState('')

  async function loadProfile() {
    setLoading(true)
    try {
      const res = await adminApi.getStudentProfile(studentId)
      setProfile(res)
      setBaseScores(res.student.base_scores || {})
      setTargetScores(res.student.target_scores || { overall: res.student.target_band })
      onBreadcrumbChange?.(res.student.display_name)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载学生详情失败' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProfile()
    return () => onBreadcrumbChange?.(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId])

  async function copyText(val: string, label: string) {
    try {
      await navigator.clipboard.writeText(val)
      onToast({ type: 'info', message: `${label}已复制：${val}` })
    } catch {
      onToast({ type: 'info', message: `${label}：${val}` })
    }
  }

  async function handleToggleAccountStatus(nextActive: boolean) {
    if (!profile) return
    setSavingField(true)
    try {
      const updated = await adminApi.updateStudent(profile.student.id, {
        status: nextActive ? 'active' : 'disabled',
        is_active: nextActive,
      })
      setProfile((prev) => (prev ? { ...prev, student: updated } : prev))
      onToast({ type: 'success', message: nextActive ? '已启用该学生账号' : '已停用该学生账号' })
      onStudentMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新账号状态失败' })
    } finally {
      setSavingField(false)
    }
  }

  async function handleToggleAiPerm(key: 'speaking_ai' | 'writing_ai', nextVal: boolean) {
    if (!profile) return
    setSavingField(true)
    try {
      const nextPerms = {
        speaking_ai: profile.student.ai_permissions?.speaking_ai ?? true,
        writing_ai: profile.student.ai_permissions?.writing_ai ?? true,
        [key]: nextVal,
      }
      const updated = await adminApi.updateStudent(profile.student.id, { ai_permissions: nextPerms })
      setProfile((prev) => (prev ? { ...prev, student: updated } : prev))
      onToast({ type: 'success', message: 'AI 功能权限已更新' })
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新 AI 权限失败' })
    } finally {
      setSavingField(false)
    }
  }

  async function handleSaveScores() {
    if (!profile) return
    setSavingScores(true)
    try {
      const updated = await adminApi.updateStudent(profile.student.id, {
        base_scores: baseScores,
        target_scores: targetScores,
        target_band: targetScores.overall ?? profile.student.target_band,
      })
      setProfile((prev) => (prev ? { ...prev, student: updated } : prev))
      onToast({ type: 'success', message: '雅思基础分与目标分已保存' })
      onStudentMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存分数失败' })
    } finally {
      setSavingScores(false)
    }
  }

  async function handleRemoveTeacher(tid: number) {
    if (!profile) return
    const nextIds = profile.teachers.map((x) => x.id).filter((id) => id !== tid)
    try {
      const updated = await adminApi.updateStudent(profile.student.id, { teacher_ids: nextIds })
      setProfile((prev) =>
        prev ? { ...prev, student: updated, teachers: prev.teachers.filter((x) => x.id !== tid) } : prev,
      )
      onToast({ type: 'success', message: '已移除负责老师' })
      onStudentMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '移除负责老师失败' })
    }
  }

  async function handleAddTeacher(tidStr: string) {
    if (!profile || !tidStr) return
    const tid = Number(tidStr)
    const nextIds = Array.from(new Set([...profile.teachers.map((x) => x.id), tid]))
    try {
      const updated = await adminApi.updateStudent(profile.student.id, { teacher_ids: nextIds })
      const addedObj = allTeachers.find((x) => x.id === tid)
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              student: updated,
              teachers: addedObj && !prev.teachers.some((x) => x.id === tid)
                ? [...prev.teachers, { id: addedObj.id, display_name: addedObj.display_name }]
                : prev.teachers,
            }
          : prev,
      )
      setAddTeacherId('')
      onToast({ type: 'success', message: '已添加负责老师' })
      onStudentMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '添加负责老师失败' })
    }
  }

  async function handleRemoveClass(cid: number) {
    if (!profile) return
    try {
      await adminApi.removeClassStudent(cid, profile.student.id)
      setProfile((prev) => (prev ? { ...prev, classes: prev.classes.filter((x) => x.id !== cid) } : prev))
      onToast({ type: 'success', message: '已移出该班级' })
      onStudentMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '移出班级失败' })
    }
  }

  async function handleAddClass(cidStr: string) {
    if (!profile || !cidStr) return
    const cid = Number(cidStr)
    try {
      await adminApi.addClassStudents(cid, [profile.student.id])
      const clsObj = allClasses.find((x) => x.id === cid)
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              classes: clsObj && !prev.classes.some((x) => x.id === cid)
                ? [...prev.classes, { id: clsObj.id, name: clsObj.name }]
                : prev.classes,
            }
          : prev,
      )
      setAddClassId('')
      onToast({ type: 'success', message: '已加入班级' })
      onStudentMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加入班级失败' })
    }
  }

  if (loading || !profile) {
    return (
      <div className="ia-card">
        <LoadingBlock label="正在加载完整学生详情档案..." />
      </div>
    )
  }

  const stu = profile.student
  const availableTeachers = allTeachers.filter((x) => !profile.teachers.some((pt) => pt.id === x.id))
  const availableClasses = allClasses.filter((x) => !profile.classes.some((pc) => pc.id === x.id))

  return (
    <div data-testid="student-detail-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Return Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={onBack}>
          ← {t('返回学生列表')}
        </button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="ia-btn ia-btn-soft ia-btn-sm" onClick={() => onOpenAuthorize(stu)}>
            ↻ {t('重新授权')}
          </button>
          <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={() => onOpenResetPassword(stu)}>
            {t('重置密码')}
          </button>
        </div>
      </div>

      {/* Header Profile Card */}
      <div className="ia-card">
        <div className="ia-card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: '50%',
                background: 'var(--primary)',
                color: '#fff',
                fontSize: 22,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {stu.display_name.slice(0, 1)}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 18, fontWeight: 700 }}>{stu.display_name}</span>
                {stu.english_name && (
                  <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{stu.english_name}</span>
                )}
                <StatusBadge
                  label={stu.auth_status === 'authorized' ? '有授权' : stu.auth_status === 'expired' ? '已过期' : '无授权'}
                  tone={stu.auth_status === 'authorized' ? 'success' : stu.auth_status === 'expired' ? 'warning' : 'neutral'}
                />
                {!stu.is_active && <StatusBadge label="已停用" tone="danger" />}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                <span>
                  {t('学生ID')}：<strong style={{ fontFamily: 'monospace' }}>{stu.id}</strong>
                  <button
                    type="button"
                    className="ia-btn-link"
                    style={{ fontSize: 11, padding: '0 4px' }}
                    onClick={() => copyText(String(stu.id), '学生ID')}
                  >
                    {t('复制')}
                  </button>
                </span>
                <span>
                  {t('登录账号')}：<strong>{stu.username}</strong>
                  <button
                    type="button"
                    className="ia-btn-link"
                    style={{ fontSize: 11, padding: '0 4px' }}
                    onClick={() => copyText(stu.username, '登录账号')}
                  >
                    {t('复制')}
                  </button>
                </span>
                <span>
                  {t('手机号')}：{stu.phone || '—'}
                </span>
                <span>
                  {t('近期登录')}：{formatAdminDate(stu.last_login_at || stu.last_active_at, true)}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <IosSwitch
              checked={stu.is_active}
              disabled={savingField}
              tone="green"
              label={stu.is_active ? '账号正常' : '账号已停用'}
              onChange={handleToggleAccountStatus}
            />
          </div>
        </div>
      </div>

      {/* Middle Grid: Scores Matrix + Teachers/Classes + AI Permissions */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 16 }}>
        {/* 雅思目标分和基础分 */}
        <div className="ia-card">
          <div className="ia-card-header">
            <div className="ia-card-title">{t('雅思目标分和基础分')}</div>
            <button
              type="button"
              className="ia-btn ia-btn-primary ia-btn-sm"
              disabled={savingScores}
              onClick={handleSaveScores}
            >
              {savingScores ? t('保存中...') : t('保存分数')}
            </button>
          </div>
          <div className="ia-card-body">
            <div className="ia-table-wrap">
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>{t('维度')}</th>
                    {SKILL_FIELDS.map((sf) => (
                      <th key={sf.key}>{t(sf.label)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{t('基础分')}</td>
                    {SKILL_FIELDS.map((sf) => (
                      <td key={`base-${sf.key}`}>
                        <select
                          className="ia-select-compact"
                          value={baseScores[sf.key] !== null && baseScores[sf.key] !== undefined ? String(baseScores[sf.key]) : ''}
                          onChange={(e) =>
                            setBaseScores((prev) => ({
                              ...prev,
                              [sf.key]: e.target.value ? Number(e.target.value) : null,
                            }))
                          }
                        >
                          {BAND_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b || '—'}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{t('目标分')}</td>
                    {SKILL_FIELDS.map((sf) => (
                      <td key={`target-${sf.key}`}>
                        <select
                          className="ia-select-compact"
                          value={targetScores[sf.key] !== null && targetScores[sf.key] !== undefined ? String(targetScores[sf.key]) : ''}
                          onChange={(e) =>
                            setTargetScores((prev) => ({
                              ...prev,
                              [sf.key]: e.target.value ? Number(e.target.value) : null,
                            }))
                          }
                        >
                          {BAND_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b || '—'}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 负责老师 / 所在班级 & AI 功能权限 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="ia-card">
            <div className="ia-card-header">
              <div className="ia-card-title">{t('负责老师 / 所在班级')}</div>
            </div>
            <div className="ia-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {t('负责老师')}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  {profile.teachers.map((tch) => (
                    <span key={tch.id} className="ia-chip">
                      {tch.display_name}
                      <button
                        type="button"
                        className="ia-chip-remove"
                        aria-label={`移除${tch.display_name}`}
                        onClick={() => handleRemoveTeacher(tch.id)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {availableTeachers.length > 0 && (
                    <select
                      className="ia-select-compact"
                      value={addTeacherId}
                      onChange={(e) => handleAddTeacher(e.target.value)}
                    >
                      <option value="">+ {t('添加老师')}</option>
                      {availableTeachers.map((tch) => (
                        <option key={tch.id} value={String(tch.id)}>
                          {tch.display_name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {t('所在班级')}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  {profile.classes.map((cls) => (
                    <span key={cls.id} className="ia-chip">
                      {cls.name}
                      <button
                        type="button"
                        className="ia-chip-remove"
                        aria-label={`移出${cls.name}`}
                        onClick={() => handleRemoveClass(cls.id)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {availableClasses.length > 0 && (
                    <select
                      className="ia-select-compact"
                      value={addClassId}
                      onChange={(e) => handleAddClass(e.target.value)}
                    >
                      <option value="">+ {t('加入班级')}</option>
                      {availableClasses.map((cls) => (
                        <option key={cls.id} value={String(cls.id)}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="ia-card">
            <div className="ia-card-header">
              <div className="ia-card-title">{t('AI 功能权限')}</div>
            </div>
            <div className="ia-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{t('口语 AI 评分与纠音 (Speaking AI)')}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>{t('开启后学生可使用口语模拟与 AI 发音流利度评测')}</div>
                </div>
                <IosSwitch
                  checked={stu.ai_permissions?.speaking_ai ?? true}
                  disabled={savingField}
                  onChange={(next) => handleToggleAiPerm('speaking_ai', next)}
                />
              </div>
              <div style={{ height: 1, background: 'var(--border-lighter)' }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{t('写作 AI 智能精批 (Writing AI)')}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>{t('开启后学生提交作文可获得 TR/CC/LR/GRA 四维建议')}</div>
                </div>
                <IosSwitch
                  checked={stu.ai_permissions?.writing_ai ?? true}
                  disabled={savingField}
                  onChange={(next) => handleToggleAiPerm('writing_ai', next)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 题库数据 / 语料库数据 Analytics Section */}
      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-pill-tabs">
            <button
              type="button"
              className={`ia-pill-tab ${dataMode === 'bank' ? 'active' : ''}`}
              onClick={() => setDataMode('bank')}
            >
              {t('题库数据')}
            </button>
            <button
              type="button"
              className={`ia-pill-tab ${dataMode === 'corpus' ? 'active' : ''}`}
              onClick={() => setDataMode('corpus')}
            >
              {t('语料库数据')}
            </button>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
            {t('近 4 周学情趋势与本周练习统计')}
          </span>
        </div>

        <div className="ia-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {dataMode === 'bank' ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
                <TrendLineChart
                  title="Part 趋势"
                  weeks={profile.analytics.weeks}
                  series={profile.analytics.part_trends}
                />
                <TrendLineChart
                  title="题型趋势"
                  weeks={profile.analytics.weeks}
                  series={profile.analytics.question_type_trends}
                />
              </div>

              <div>
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>{t('本周练习数据')}</h4>
                {profile.analytics.this_week_bank.length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--text-tertiary)', padding: '12px 0' }}>
                    {t('本周暂无题库练习记录')}
                  </div>
                ) : (
                  <div className="ia-table-wrap">
                    <table className="ia-table">
                      <thead>
                        <tr>
                          <th>{t('科目')}</th>
                          <th>Part</th>
                          <th>{t('练习次数')}</th>
                          <th>{t('累计题数')}</th>
                          <th>{t('平均正确率')}</th>
                          <th>{t('平均用时')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {profile.analytics.this_week_bank.map((row, idx) => (
                          <tr key={`${row.subject}-${row.part}-${idx}`}>
                            <td>
                              <StatusBadge label={getSubjectLabelZh(row.subject)} tone="primary" />
                            </td>
                            <td style={{ fontWeight: 600 }}>{row.part}</td>
                            <td>{row.attempts}</td>
                            <td>{row.questions}</td>
                            <td style={{ fontWeight: 700, color: row.avg_accuracy >= 75 ? 'var(--success)' : 'var(--primary)' }}>
                              {row.avg_accuracy}%
                            </td>
                            <td>{formatDurationZh(row.avg_duration)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>{t('本周语料库练习数据')}</h4>
              {profile.analytics.this_week_corpus.length === 0 ? (
                <EmptyState title="暂无语料库听写/阅读练习记录" description="学生完成听力或阅读语料库测试后将自动同步正确率数据" />
              ) : (
                <div className="ia-table-wrap">
                  <table className="ia-table">
                    <thead>
                      <tr>
                        <th>{t('词书名称')}</th>
                        <th>{t('科目')}</th>
                        <th>{t('测试词数')}</th>
                        <th>{t('正确词数')}</th>
                        <th>{t('正确率')}</th>
                        <th>{t('用时')}</th>
                        <th>{t('练习时间')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.analytics.this_week_corpus.map((c, idx) => (
                        <tr key={`${c.book_id}-${idx}`}>
                          <td style={{ fontWeight: 600 }}>{c.book_title}</td>
                          <td>
                            <StatusBadge label={c.subject === 'reading' ? '阅读语料库' : '听力语料库'} tone="primary" />
                          </td>
                          <td>{c.word_count}</td>
                          <td>{c.correct_count}</td>
                          <td style={{ fontWeight: 700, color: c.accuracy >= 90 ? 'var(--success)' : 'var(--primary)' }}>
                            {c.accuracy}%
                          </td>
                          <td>{formatDurationZh(c.duration_seconds)}</td>
                          <td>{formatAdminDate(c.created_at, true)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Tabs: 作业 | 模考 | 练习记录 + ＋ 布置作业 */}
      <div className="ia-card">
        <UnderlineTabs
          tabs={[
            { key: 'homework', label: '作业', count: profile.homework.length },
            { key: 'mock', label: '模考', count: profile.mock_records.length },
            { key: 'practice', label: '练习记录', count: profile.recent_records.length },
          ]}
          active={activityTab}
          onChange={setActivityTab}
          rightSlot={
            onAssignHomework && (
              <button
                type="button"
                className="ia-btn ia-btn-primary ia-btn-sm"
                onClick={() => onAssignHomework(stu.id)}
              >
                ＋ {t('布置作业')}
              </button>
            )
          }
        />

        <div className="ia-card-body">
          {activityTab === 'homework' && (
            profile.homework.length === 0 ? (
              <EmptyState title="暂无分配作业" description="点击右上角「布置作业」为该学生下发题库或语料库任务" />
            ) : (
              <div className="ia-table-wrap">
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('作业名称')}</th>
                      <th>{t('科目')}</th>
                      <th>{t('状态')}</th>
                      <th>{t('成绩 / Band')}</th>
                      <th>{t('截止时间')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.homework.map((hw) => (
                      <tr key={`${hw.homework_id}-${hw.id}`}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{hw.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>{hw.resource_title}</div>
                        </td>
                        <td>
                          <StatusBadge label={getSubjectLabelZh(hw.subject)} tone="primary" />
                        </td>
                        <td>
                          <StatusBadge
                            label={hw.status === 'graded' ? '已批改' : hw.status === 'submitted' ? '已完成' : hw.status === 'in_progress' ? '进行中' : '未开始'}
                            tone={hw.status === 'graded' || hw.status === 'submitted' ? 'success' : hw.status === 'in_progress' ? 'primary' : 'warning'}
                          />
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {hw.band_score ? `Band ${hw.band_score}` : hw.accuracy !== null && hw.accuracy !== undefined ? `${hw.accuracy}%` : '—'}
                        </td>
                        <td>{formatAdminDate(hw.due_at, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activityTab === 'mock' && (
            profile.mock_records.length === 0 ? (
              <EmptyState title="暂无模考记录" />
            ) : (
              <div className="ia-table-wrap">
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('模考名称')}</th>
                      <th>{t('正确率')}</th>
                      <th>{t('Band 分数')}</th>
                      <th>{t('用时')}</th>
                      <th>{t('提交时间')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.mock_records.map((rec) => (
                      <tr key={rec.id}>
                        <td style={{ fontWeight: 600 }}>{rec.mock_exam_name || rec.test_title}</td>
                        <td>
                          {rec.accuracy}% ({rec.score}/{rec.total_questions})
                        </td>
                        <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          Band {(rec.teacher_band_score ?? rec.band_score ?? 0).toFixed(1)}
                        </td>
                        <td>{formatDurationZh(rec.duration_seconds)}</td>
                        <td>{formatAdminDate(rec.submitted_at, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activityTab === 'practice' && (
            profile.recent_records.length === 0 ? (
              <EmptyState title="暂无练习记录" />
            ) : (
              <div className="ia-table-wrap">
                <table className="ia-table">
                  <thead>
                    <tr>
                      <th>{t('套题名')}</th>
                      <th>{t('科目')}</th>
                      <th>Part</th>
                      <th>{t('正确率')}</th>
                      <th>Band</th>
                      <th>{t('提交时间')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.recent_records.map((rec) => (
                      <tr key={rec.id}>
                        <td style={{ fontWeight: 500 }}>{rec.test_title}</td>
                        <td>
                          <StatusBadge label={getSubjectLabelZh(rec.subject)} tone="primary" />
                        </td>
                        <td>{rec.part_label || 'P1'}</td>
                        <td>{rec.accuracy}%</td>
                        <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          {rec.teacher_band_score ?? rec.band_score ?? '—'}
                        </td>
                        <td>{formatAdminDate(rec.submitted_at, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
