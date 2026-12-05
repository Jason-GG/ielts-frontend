import { useEffect, useMemo, useState } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminHomework,
  AdminStudent,
  HomeworkControls,
  HomeworkResourceOption,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import { getSubjectLabelZh } from '../adminUtils'
import { AdminModal, IosSwitch, StatusBadge, type ToastState } from '../components/AdminUI'

interface HomeworkWizardModalProps {
  open: boolean
  initialCategory: 'bank' | 'corpus'
  editing: AdminHomework | null
  initialStudentId?: number | null
  institutionId?: number | null
  classes: AdminClass[]
  students: AdminStudent[]
  resources: HomeworkResourceOption[]
  onClose: () => void
  onSaved: () => void
  onToast: (toast: ToastState) => void
}

const DEFAULT_CONTROLS: HomeworkControls = {
  show_correct_answer: true,
  show_explanation: true,
  show_transcript: true,
  anti_cheat_screen_switch: false,
}

export function HomeworkWizardModal({
  open,
  initialCategory,
  editing,
  initialStudentId,
  institutionId,
  classes,
  students,
  resources,
  onClose,
  onSaved,
  onToast,
}: HomeworkWizardModalProps) {
  const { t } = useAdminLocale()

  const [category, setCategory] = useState<'bank' | 'corpus'>(initialCategory)
  const [step, setStep] = useState(1)

  // Step 1 fields
  const [title, setTitle] = useState('')
  const [homeworkType, setHomeworkType] = useState<string>('practice')
  const [examCategory, setExamCategory] = useState<'Academic' | 'General'>('Academic')
  const [corpusSubject, setCorpusSubject] = useState<'listening' | 'reading'>('listening')
  const [description, setDescription] = useState('')

  // Step 2 resource picker
  const [resTypeFilter, setResTypeFilter] = useState<'all' | 'test' | 'listening_training' | 'custom_paper'>('all')
  const [resSubjectFilter, setResSubjectFilter] = useState('all')
  const [resSearch, setResSearch] = useState('')
  const [selectedResource, setSelectedResource] = useState<HomeworkResourceOption | null>(null)

  // Step 3 target students / classes
  const [targetMode, setTargetMode] = useState<'class' | 'students'>('class')
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([])
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([])
  const [studentSearch, setStudentSearch] = useState('')

  // Step 4 time + controls
  const [dueAt, setDueAt] = useState('')
  const [controls, setControls] = useState<HomeworkControls>(DEFAULT_CONTROLS)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setStep(1)
    setResSearch('')
    setStudentSearch('')
    if (editing) {
      setCategory(editing.homework_category === 'corpus' ? 'corpus' : 'bank')
      setTitle(editing.title)
      setHomeworkType(editing.homework_type || (editing.homework_category === 'corpus' ? 'corpus_learn' : 'practice'))
      setExamCategory(editing.exam_category === 'General' ? 'General' : 'Academic')
      setCorpusSubject(editing.corpus_subject === 'reading' ? 'reading' : 'listening')
      setDescription(editing.description || '')
      setSelectedResource({
        resource_type: editing.resource_type,
        resource_id: editing.resource_id,
        title: editing.resource_title,
        subject: editing.subject,
      })
      setTargetMode(editing.target_class_ids.length > 0 ? 'class' : 'students')
      setSelectedClassIds(editing.target_class_ids)
      setSelectedStudentIds(editing.target_student_ids)
      setDueAt(editing.due_at ? editing.due_at.slice(0, 16) : '')
      setControls({ ...DEFAULT_CONTROLS, ...editing.controls })
    } else {
      const cat = initialCategory
      setCategory(cat)
      setTitle('')
      setHomeworkType(cat === 'corpus' ? 'corpus_learn' : 'practice')
      setExamCategory('Academic')
      setCorpusSubject('listening')
      setDescription('')
      setResTypeFilter('all')
      setResSubjectFilter('all')
      setSelectedResource(null)
      if (initialStudentId) {
        setTargetMode('students')
        setSelectedStudentIds([initialStudentId])
        setSelectedClassIds([])
      } else {
        setTargetMode('class')
        setSelectedClassIds(classes[0] ? [classes[0].id] : [])
        setSelectedStudentIds([])
      }
      const nextWeek = new Date(Date.now() + 7 * 86400 * 1000)
      setDueAt(nextWeek.toISOString().slice(0, 16))
      setControls(DEFAULT_CONTROLS)
    }
  }, [open, editing, initialCategory, initialStudentId, classes])

  const totalSteps = category === 'corpus' ? 3 : 4
  const stepLabels =
    category === 'corpus'
      ? ['作业模式', '选择词书', '选择学生与截止时间']
      : ['基本信息', '选择内容', '选择学生', '设置时间与管控']

  const filteredResources = useMemo(() => {
    const q = resSearch.trim().toLowerCase()
    return resources.filter((r) => {
      const isCorpusRes = r.resource_type === 'corpus_book' || r.resource_type === 'listening_training'
      if (category === 'corpus') {
        if (!isCorpusRes) return false
        if (corpusSubject === 'reading' && !r.resource_id.startsWith('read-') && r.subject !== 'reading') return false
        if (corpusSubject === 'listening' && r.resource_id.startsWith('read-')) return false
      } else {
        if (r.resource_type === 'corpus_book') return false
        if (resTypeFilter !== 'all' && r.resource_type !== resTypeFilter) return false
        if (resSubjectFilter !== 'all' && r.subject.toLowerCase() !== resSubjectFilter) return false
      }
      if (!q) return true
      return (
        r.title.toLowerCase().includes(q) ||
        (r.category || '').toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q)
      )
    })
  }, [resources, category, corpusSubject, resTypeFilter, resSubjectFilter, resSearch])

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase()
    if (!q) return students
    return students.filter(
      (s) =>
        s.display_name.toLowerCase().includes(q) ||
        (s.english_name || '').toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q),
    )
  }, [students, studentSearch])

  function handleNextStep() {
    if (step === 1 && !title.trim() && editing) {
      onToast({ type: 'error', message: '请输入作业名称' })
      return
    }
    if (step === 2 && !editing && !selectedResource) {
      onToast({ type: 'error', message: category === 'corpus' ? '请先选择一本语料库词书' : '请先选择一份真题或套题资源' })
      return
    }
    if (step < totalSteps) setStep((s) => s + 1)
  }

  async function handleSubmit() {
    const finalTitle = title.trim() || selectedResource?.title || ''
    if (!finalTitle) {
      onToast({ type: 'error', message: '请输入作业标题' })
      return
    }
    if (!editing && !selectedResource) {
      onToast({ type: 'error', message: '请先选择作业内容资源' })
      setStep(2)
      return
    }
    const targetClasses = targetMode === 'class' ? selectedClassIds : []
    const targetStudents = targetMode === 'students' ? selectedStudentIds : []
    if (targetClasses.length === 0 && targetStudents.length === 0) {
      onToast({ type: 'error', message: '请至少选择一个班级或一名学生' })
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await adminApi.updateHomework(editing.id, {
          title: finalTitle,
          description: description.trim(),
          homework_type: homeworkType,
          exam_category: examCategory,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          controls,
          target_class_ids: targetClasses,
          target_student_ids: targetStudents,
        })
        onToast({ type: 'success', message: '作业设置已更新' })
      } else if (selectedResource) {
        const subjectVal =
          category === 'corpus'
            ? 'corpus'
            : homeworkType === 'speaking'
              ? 'speaking'
              : selectedResource.subject || 'listening'
        await adminApi.createHomework({
          title: finalTitle,
          description: description.trim(),
          subject: subjectVal,
          homework_category: category,
          homework_type: homeworkType,
          exam_category: examCategory,
          corpus_subject: category === 'corpus' ? corpusSubject : undefined,
          controls,
          resource_type: selectedResource.resource_type,
          resource_id: selectedResource.resource_id,
          resource_title: selectedResource.title,
          target_class_ids: targetClasses,
          target_student_ids: targetStudents,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          institution_id: institutionId,
        })
        onToast({ type: 'success', message: '作业已布置并同步推送至学生端' })
      }
      onSaved()
      onClose()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存作业失败' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      title={editing ? '编辑作业' : category === 'corpus' ? '布置雅思语料库作业' : '布置雅思题库作业'}
      onClose={onClose}
      maxWidth={760}
      footer={
        <>
          {!editing && step > 1 && (
            <button
              type="button"
              className="ia-btn ia-btn-default"
              style={{ marginRight: 'auto' }}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              {t('上一步')}
            </button>
          )}
          <button type="button" className="ia-btn ia-btn-default" onClick={onClose}>
            {t('取消')}
          </button>
          {step < totalSteps ? (
            <button type="button" className="ia-btn ia-btn-primary" onClick={handleNextStep}>
              {t('下一步')} →
            </button>
          ) : (
            <button type="button" className="ia-btn ia-btn-primary" disabled={saving} onClick={handleSubmit}>
              {saving ? t('发布中...') : editing ? t('保存修改') : t('确认布置作业')}
            </button>
          )}
        </>
      }
    >
      {/* Category switcher when creating */}
      {!editing && step === 1 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className={`ia-pill-tab ${category === 'bank' ? 'active' : ''}`}
            onClick={() => {
              setCategory('bank')
              setHomeworkType('practice')
              setSelectedResource(null)
            }}
          >
            {t('雅思题库作业')}
          </button>
          <button
            type="button"
            className={`ia-pill-tab ${category === 'corpus' ? 'active' : ''}`}
            onClick={() => {
              setCategory('corpus')
              setHomeworkType('corpus_learn')
              setSelectedResource(null)
            }}
          >
            {t('雅思语料库作业')}
          </button>
        </div>
      )}

      {/* Stepper */}
      <div className="ia-stepper" data-testid="homework-wizard-stepper">
        {stepLabels.map((lbl, idx) => {
          const num = idx + 1
          const cls = num === step ? 'active' : num < step ? 'done' : ''
          return (
            <div
              key={lbl}
              className={`ia-step-item ${cls}`}
              style={{ cursor: editing || num <= step ? 'pointer' : 'default' }}
              onClick={() => {
                if (editing || num <= step) setStep(num)
              }}
            >
              <span className="ia-step-num">{num < step ? '✓' : num}</span>
              <span>{t(lbl)}</span>
              {num < stepLabels.length && <span style={{ color: 'var(--border)', marginLeft: 4 }}>—</span>}
            </div>
          )
        })}
      </div>

      {/* STEP 1: 基本信息 / 作业模式 */}
      {step === 1 && (
        <div>
          {category === 'bank' ? (
            <>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('选择作业类型')}</label>
                <div className="ia-choice-cards">
                  {(
                    [
                      { key: 'practice', title: '做题', desc: '剑雅 / 机经真题标准练习，自动判分与错题统计' },
                      { key: 'intensive', title: '精听', desc: '逐句精听与审题训练，支持原文与倍速回放' },
                      { key: 'speaking', title: '口语', desc: 'Part 1/2/3 话题录音作业，支持在线回放与打分' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`ia-choice-card ${homeworkType === item.key ? 'selected' : ''}`}
                      onClick={() => setHomeworkType(item.key)}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{t(item.title)}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4, lineHeight: 1.45 }}>
                        {t(item.desc)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: 12 }}>
                <div className="ia-form-group">
                  <label className="ia-form-label">{t('作业标题')} *</label>
                  <input
                    className="ia-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t('例如：剑 19 Test 1 听力精练（留空将自动使用所选资源名）')}
                  />
                </div>
                <div className="ia-form-group">
                  <label className="ia-form-label">{t('考试类别')}</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {(['Academic', 'General'] as const).map((ec) => (
                      <button
                        key={ec}
                        type="button"
                        className={`ia-btn ia-btn-sm ${examCategory === ec ? 'ia-btn-primary' : 'ia-btn-default'}`}
                        style={{ flex: 1 }}
                        onClick={() => setExamCategory(ec)}
                      >
                        {ec === 'Academic' ? t('A类') : t('G类')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('选择语料库作业模式')}</label>
                <div className="ia-choice-cards" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  {(
                    [
                      { key: 'corpus_learn', title: '学习模式', desc: '听写拼写 + 即时纠正 + 错词本反复巩固' },
                      { key: 'corpus_test', title: '测试模式', desc: '定时听写检测，自动统计正确率与薄弱词' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`ia-choice-card ${homeworkType === item.key ? 'selected' : ''}`}
                      onClick={() => setHomeworkType(item.key)}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{t(item.title)}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4, lineHeight: 1.45 }}>
                        {t(item.desc)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 12 }}>
                <div className="ia-form-group">
                  <label className="ia-form-label">{t('作业标题')} *</label>
                  <input
                    className="ia-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t('例如：王陆语料库 Chapter 3 每日听写')}
                  />
                </div>
                <div className="ia-form-group">
                  <label className="ia-form-label">{t('语料库科目')}</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`ia-btn ia-btn-sm ${corpusSubject === 'listening' ? 'ia-btn-primary' : 'ia-btn-default'}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        setCorpusSubject('listening')
                        setSelectedResource(null)
                      }}
                    >
                      {t('听力语料库')}
                    </button>
                    <button
                      type="button"
                      className={`ia-btn ia-btn-sm ${corpusSubject === 'reading' ? 'ia-btn-primary' : 'ia-btn-default'}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        setCorpusSubject('reading')
                        setSelectedResource(null)
                      }}
                    >
                      {t('阅读语料库')}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">{t('作业要求说明（选填）')}</label>
            <textarea
              className="ia-textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('例如：建议独立完成，正确率达到 85% 以上，错题做好复盘')}
            />
          </div>
        </div>
      )}

      {/* STEP 2: 选择内容 / 选择词书 */}
      {step === 2 && (
        <div>
          {editing ? (
            <div
              style={{
                padding: 16,
                borderRadius: 10,
                background: 'var(--bg-layout)',
                border: '1px solid var(--border-light)',
              }}
            >
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('当前关联练习资源（编辑模式不可更换）')}</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>{editing.resource_title}</div>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                {category === 'bank' && (
                  <>
                    {(
                      [
                        { key: 'all', label: '全部资源' },
                        { key: 'test', label: '剑雅 / 真题' },
                        { key: 'listening_training', label: '审题精听' },
                        { key: 'custom_paper', label: '自定义套题' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`ia-pill-tab ${resTypeFilter === item.key ? 'active' : ''}`}
                        onClick={() => setResTypeFilter(item.key)}
                      >
                        {t(item.label)}
                      </button>
                    ))}
                    <select
                      className="ia-select"
                      style={{ height: 32, fontSize: 12 }}
                      value={resSubjectFilter}
                      onChange={(e) => setResSubjectFilter(e.target.value)}
                    >
                      <option value="all">{t('全部科目')}</option>
                      <option value="listening">{t('听力')}</option>
                      <option value="reading">{t('阅读')}</option>
                      <option value="writing">{t('写作')}</option>
                      <option value="mixed">{t('三科综合')}</option>
                    </select>
                  </>
                )}
                <input
                  className="ia-input"
                  style={{ height: 32, fontSize: 12, flex: 1, minWidth: 180 }}
                  placeholder={category === 'corpus' ? t('搜索语料库词书名称...') : t('搜索真题书号 / 篇目名称...')}
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                />
              </div>

              <div
                style={{
                  maxHeight: 280,
                  overflowY: 'auto',
                  border: '1px solid var(--border-light)',
                  borderRadius: 10,
                }}
              >
                {filteredResources.length === 0 ? (
                  <div style={{ padding: 28, textAlign: 'center', fontSize: 13, color: 'var(--text-tertiary)' }}>
                    {t('未找到匹配的练习资源，请尝试调整搜索词')}
                  </div>
                ) : (
                  filteredResources.slice(0, 80).map((res) => {
                    const picked =
                      selectedResource?.resource_type === res.resource_type &&
                      selectedResource?.resource_id === res.resource_id
                    return (
                      <div
                        key={`${res.resource_type}-${res.resource_id}`}
                        onClick={() => {
                          setSelectedResource(res)
                          if (!title.trim()) setTitle(res.title)
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 14px',
                          borderBottom: '1px solid var(--border-lighter)',
                          cursor: 'pointer',
                          background: picked ? 'var(--primary-bg)' : '#fff',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{res.title}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                            {res.category || res.resource_type} · {getSubjectLabelZh(res.subject)}
                            {res.total_words ? ` · ${res.total_words} 词` : ''}
                            {res.question_count ? ` · ${res.question_count} 题` : ''}
                          </div>
                        </div>
                        {picked ? (
                          <StatusBadge label="已选择" tone="primary" />
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--primary)' }}>+ {t('选择')}</span>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* STEP 3 (for Bank = 选择学生; for Corpus = 选择学生 + 截止时间 & 管控) */}
      {step === 3 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="ia-form-label" style={{ display: 'block', marginBottom: 8 }}>
              {t('选择下发对象')}
            </label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <button
                type="button"
                className={`ia-pill-tab ${targetMode === 'class' ? 'active' : ''}`}
                onClick={() => setTargetMode('class')}
              >
                {t('按班级下发')} ({selectedClassIds.length})
              </button>
              <button
                type="button"
                className={`ia-pill-tab ${targetMode === 'students' ? 'active' : ''}`}
                onClick={() => setTargetMode('students')}
              >
                {t('按指定学生下发')} ({selectedStudentIds.length})
              </button>
            </div>

            {targetMode === 'class' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {classes.map((c) => {
                  const selected = selectedClassIds.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                      onClick={() =>
                        setSelectedClassIds((prev) =>
                          prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                        )
                      }
                    >
                      {selected ? '✓ ' : ''}
                      {c.name} ({c.student_count}人)
                    </button>
                  )
                })}
              </div>
            ) : (
              <div>
                <input
                  className="ia-input"
                  style={{ height: 32, fontSize: 12, marginBottom: 8, width: 240 }}
                  placeholder={t('搜索学生姓名 / 账号...')}
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                />
                <div
                  style={{
                    maxHeight: 180,
                    overflowY: 'auto',
                    border: '1px solid var(--border-light)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 6,
                  }}
                >
                  {filteredStudents.map((s) => {
                    const selected = selectedStudentIds.includes(s.id)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`ia-btn ia-btn-sm ${selected ? 'ia-btn-primary' : 'ia-btn-default'}`}
                        onClick={() =>
                          setSelectedStudentIds((prev) =>
                            prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id],
                          )
                        }
                      >
                        {selected ? '✓ ' : ''}
                        {s.display_name}
                        {s.english_name ? ` (${s.english_name})` : ''}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {category === 'corpus' && (
            <div style={{ borderTop: '1px solid var(--border-lighter)', paddingTop: 14 }}>
              <div className="ia-form-group" style={{ maxWidth: 280 }}>
                <label className="ia-form-label">{t('截止时间')}</label>
                <input
                  className="ia-input"
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 24px' }}>
                <IosSwitch
                  checked={controls.show_correct_answer}
                  onChange={(v) => setControls((c) => ({ ...c, show_correct_answer: v }))}
                  label="显示正确答案"
                />
                <IosSwitch
                  checked={controls.anti_cheat_screen_switch}
                  onChange={(v) => setControls((c) => ({ ...c, anti_cheat_screen_switch: v }))}
                  label="开启切屏检测"
                  tone="green"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 4 (Bank only): 设置时间 + 作答管控 */}
      {step === 4 && category === 'bank' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="ia-form-group" style={{ maxWidth: 300, marginBottom: 0 }}>
            <label className="ia-form-label">{t('作业截止时间')}</label>
            <input
              className="ia-input"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
            />
          </div>

          <div
            style={{
              background: 'var(--bg-layout)',
              borderRadius: 10,
              padding: 16,
              border: '1px solid var(--border-light)',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>{t('作答管控')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
              <IosSwitch
                checked={controls.show_correct_answer}
                onChange={(v) => setControls((c) => ({ ...c, show_correct_answer: v }))}
                label="显示正确答案"
              />
              <IosSwitch
                checked={controls.show_explanation}
                onChange={(v) => setControls((c) => ({ ...c, show_explanation: v }))}
                label="显示答案解析"
              />
              <IosSwitch
                checked={controls.show_transcript}
                onChange={(v) => setControls((c) => ({ ...c, show_transcript: v }))}
                label="显示听力原文"
              />
              <IosSwitch
                checked={controls.anti_cheat_screen_switch}
                onChange={(v) => setControls((c) => ({ ...c, anti_cheat_screen_switch: v }))}
                label="开启切屏检测"
                tone="green"
              />
            </div>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)', background: 'var(--primary-bg)', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--primary-light)' }}>
            {t('即将布置')}：<strong>{title.trim() || selectedResource?.title}</strong> ·{' '}
            {targetMode === 'class'
              ? `${t('下发至')} ${selectedClassIds.length} ${t('个班级')}`
              : `${t('下发至')} ${selectedStudentIds.length} ${t('名学生')}`}
          </div>
        </div>
      )}
    </AdminModal>
  )
}
