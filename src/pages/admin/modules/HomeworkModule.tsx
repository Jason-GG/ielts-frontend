import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminClass,
  AdminHomework,
  AdminStudent,
  HomeworkResourceOption,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import {
  computeCompletionPercent,
  formatAdminDate,
  getHomeworkTypeLabelZh,
  getSubjectLabelZh,
} from '../adminUtils'
import {
  BoxedPagination,
  ConfirmModal,
  EmptyState,
  LoadingBlock,
  ProgressBar,
  StatusBadge,
  UnderlineTabs,
  type ToastState,
} from '../components/AdminUI'
import { HomeworkDetailView } from './HomeworkDetailView'
import { HomeworkWizardModal } from './HomeworkWizardModal'

interface HomeworkModuleProps {
  institutionId?: number | null
  initialAssignStudentId?: number | null
  onClearInitialAssign?: () => void
  onBreadcrumbDetailChange?: (label: string | null) => void
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function HomeworkModule({
  institutionId,
  initialAssignStudentId,
  onClearInitialAssign,
  onBreadcrumbDetailChange,
  onToast,
  onDataMutated,
}: HomeworkModuleProps) {
  const { t } = useAdminLocale()

  const [categoryTab, setCategoryTab] = useState<'bank' | 'corpus'>('bank')
  const [list, setList] = useState<AdminHomework[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [classes, setClasses] = useState<AdminClass[]>([])
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [resources, setResources] = useState<HomeworkResourceOption[]>([])
  const [loading, setLoading] = useState(true)

  // 6 Filters + sub-type pill
  const [classFilter, setClassFilter] = useState('')
  const [studentFilter, setStudentFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [timeRange, setTimeRange] = useState('all')
  const [homeworkTypeFilter, setHomeworkTypeFilter] = useState('all')
  const [keyword, setKeyword] = useState('')

  // Detail View state
  const [activeDetailHw, setActiveDetailHw] = useState<AdminHomework | null>(null)

  // Wizard Modal state
  const [wizardOpen, setWizardOpen] = useState(false)
  const [editingHw, setEditingHw] = useState<AdminHomework | null>(null)
  const [preselectedStudentId, setPreselectedStudentId] = useState<number | null>(null)

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<AdminHomework | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [hwRes, clsRes, stuRes] = await Promise.all([
        adminApi.listHomework({
          homework_category: categoryTab,
          homework_type: homeworkTypeFilter !== 'all' ? homeworkTypeFilter : undefined,
          class_id: classFilter ? Number(classFilter) : undefined,
          student_id: studentFilter ? Number(studentFilter) : undefined,
          subject: subjectFilter || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          time_range: timeRange !== 'all' ? timeRange : undefined,
          q: keyword.trim() || undefined,
          page,
          page_size: pageSize,
          institution_id: institutionId,
        }),
        adminApi.listClasses({ institution_id: institutionId }).catch(() => ({ items: [], total: 0 })),
        adminApi.listStudents({ institution_id: institutionId, page_size: 200 }).catch(() => ({
          items: [],
          total: 0,
          counts: { all: 0, authorized: 0, unauthorized: 0, expired: 0 },
        })),
      ])
      setList(hwRes.items)
      setTotal(hwRes.total)
      setClasses(clsRes.items)
      setStudents(stuRes.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载作业列表失败' })
    } finally {
      setLoading(false)
    }
  }, [
    institutionId,
    categoryTab,
    homeworkTypeFilter,
    classFilter,
    studentFilter,
    subjectFilter,
    statusFilter,
    timeRange,
    keyword,
    page,
    pageSize,
    onToast,
  ])

  useEffect(() => {
    loadData()
  }, [loadData])

  const ensureResources = useCallback(async () => {
    if (resources.length > 0) return
    try {
      const items = await adminApi.getHomeworkResources()
      setResources(items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载作业资源失败' })
    }
  }, [resources.length, onToast])

  // Auto-open wizard when navigated from Student Detail "＋ 布置作业"
  useEffect(() => {
    if (initialAssignStudentId) {
      setPreselectedStudentId(initialAssignStudentId)
      setEditingHw(null)
      setWizardOpen(true)
      ensureResources()
      onClearInitialAssign?.()
    }
  }, [initialAssignStudentId, onClearInitialAssign, ensureResources])

  // Update breadcrumb when viewing homework detail
  useEffect(() => {
    onBreadcrumbDetailChange?.(activeDetailHw ? activeDetailHw.title : null)
    return () => {
      onBreadcrumbDetailChange?.(null)
    }
  }, [activeDetailHw, onBreadcrumbDetailChange])

  function openCreateWizard() {
    setEditingHw(null)
    setPreselectedStudentId(null)
    setWizardOpen(true)
    ensureResources()
  }

  function openEditWizard(hw: AdminHomework) {
    setEditingHw(hw)
    setPreselectedStudentId(null)
    setWizardOpen(true)
    ensureResources()
  }

  function resetFilters() {
    setClassFilter('')
    setStudentFilter('')
    setSubjectFilter('')
    setStatusFilter('all')
    setTimeRange('all')
    setHomeworkTypeFilter('all')
    setKeyword('')
    setPage(1)
  }

  async function handleDeleteHomework() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await adminApi.deleteHomework(deleteTarget.id)
      onToast({ type: 'success', message: `作业「${deleteTarget.title}」已删除` })
      if (activeDetailHw?.id === deleteTarget.id) setActiveDetailHw(null)
      setDeleteTarget(null)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '删除作业失败' })
    } finally {
      setDeleting(false)
    }
  }

  // Group into 进行中 vs 已截止
  const { ongoingList, overdueList } = useMemo(() => {
    const now = Date.now()
    const ongoing: AdminHomework[] = []
    const overdue: AdminHomework[] = []
    for (const hw of list) {
      const expired = hw.status === 'closed' || (hw.due_at ? new Date(hw.due_at).getTime() < now : false)
      if (expired) overdue.push(hw)
      else ongoing.push(hw)
    }
    return { ongoingList: ongoing, overdueList: overdue }
  }, [list])

  const renderHomeworkCard = (hw: AdminHomework, expired: boolean) => {
    const pct = computeCompletionPercent(hw.completed_count, hw.total_assigned)
    return (
      <div key={hw.id} className="ia-hw-card" data-testid={`hw-card-${hw.id}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <button
              type="button"
              onClick={() => setActiveDetailHw(hw)}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 0,
                textAlign: 'left',
                fontSize: 15,
                fontWeight: 700,
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              {hw.title}
            </button>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>
              {t('资源')}：{hw.resource_title}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <StatusBadge label={getHomeworkTypeLabelZh(hw.homework_type)} tone="primary" />
            <StatusBadge label={getSubjectLabelZh(hw.subject)} tone="neutral" />
            {hw.homework_category === 'bank' && hw.exam_category && (
              <StatusBadge label={hw.exam_category === 'General' ? 'G类' : 'A类'} tone="neutral" />
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', fontSize: 12, color: 'var(--text-secondary)' }}>
          <span>
            {t('对象')}：
            {hw.target_class_names.length > 0
              ? hw.target_class_names.join('、')
              : `${t('指定')} ${hw.total_assigned} ${t('名学生')}`}
          </span>
          <span>
            {t('截止')}：
            <span style={{ color: expired ? 'var(--danger)' : 'var(--text-primary)', fontWeight: 600 }}>
              {formatAdminDate(hw.due_at, true)}
            </span>
          </span>
          {hw.teacher_name && <span>{t('布置人')}：{hw.teacher_name}</span>}
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              {t('完成进度')}：{hw.completed_count} / {hw.total_assigned} {t('人')}
            </span>
            <span style={{ fontWeight: 700, color: pct >= 80 ? 'var(--success)' : 'var(--primary)' }}>{pct}%</span>
          </div>
          <ProgressBar percent={pct} tone={pct >= 80 ? 'success' : expired ? 'warning' : 'primary'} />
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 10,
            borderTop: '1px solid var(--border-lighter)',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11, color: 'var(--text-tertiary)' }}>
            {hw.controls.anti_cheat_screen_switch && (
              <span
                style={{
                  background: hw.total_screen_switches > 0 ? 'var(--warning-bg)' : 'var(--bg-layout)',
                  color: hw.total_screen_switches > 0 ? 'var(--warning)' : 'var(--text-secondary)',
                  padding: '2px 7px',
                  borderRadius: 4,
                  fontWeight: 600,
                }}
              >
                {t('切屏检测')} ({hw.total_screen_switches})
              </span>
            )}
            {hw.controls.show_correct_answer && (
              <span style={{ background: 'var(--bg-layout)', padding: '2px 7px', borderRadius: 4 }}>
                {t('显答案')}
              </span>
            )}
            {hw.controls.show_explanation && (
              <span style={{ background: 'var(--bg-layout)', padding: '2px 7px', borderRadius: 4 }}>
                {t('显解析')}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ia-btn-link" onClick={() => setActiveDetailHw(hw)}>
              {t('查看详情')}
            </button>
            <button type="button" className="ia-btn-link" onClick={() => openEditWizard(hw)}>
              {t('编辑')}
            </button>
            <button type="button" className="ia-btn-link danger" onClick={() => setDeleteTarget(hw)}>
              {t('删除')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (activeDetailHw) {
    return (
      <div data-testid="homework-module">
        <HomeworkDetailView
          homeworkId={activeDetailHw.id}
          initialHomework={activeDetailHw}
          onBack={() => {
            setActiveDetailHw(null)
            loadData()
          }}
          onEdit={(hw) => openEditWizard(hw)}
          onToast={onToast}
          onMutated={() => {
            loadData()
            onDataMutated?.()
          }}
        />
        <HomeworkWizardModal
          open={wizardOpen}
          initialCategory={categoryTab}
          editing={editingHw}
          initialStudentId={preselectedStudentId}
          institutionId={institutionId}
          classes={classes}
          students={students}
          resources={resources}
          onClose={() => setWizardOpen(false)}
          onSaved={() => {
            loadData()
            onDataMutated?.()
          }}
          onToast={onToast}
        />
      </div>
    )
  }

  const subTypePills =
    categoryTab === 'bank'
      ? [
          { key: 'all', label: '全部' },
          { key: 'practice', label: '做题' },
          { key: 'intensive', label: '精听' },
          { key: 'speaking', label: '口语' },
        ]
      : [
          { key: 'all', label: '全部' },
          { key: 'corpus_learn', label: '学习模式' },
          { key: 'corpus_test', label: '测试模式' },
        ]

  return (
    <div data-testid="homework-module" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ia-card">
        <UnderlineTabs
          tabs={[
            { key: 'bank', label: '雅思题库作业' },
            { key: 'corpus', label: '雅思语料库作业' },
          ]}
          active={categoryTab}
          onChange={(next) => {
            setCategoryTab(next)
            setHomeworkTypeFilter('all')
            setSubjectFilter('')
            setPage(1)
          }}
          rightSlot={
            <button
              type="button"
              className="ia-btn ia-btn-primary ia-btn-sm"
              data-testid="btn-assign-homework"
              onClick={openCreateWizard}
            >
              ＋ {t('布置作业')}
            </button>
          }
        />

        {/* Sub-type pills + 6 Filters */}
        <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div className="ia-pill-tabs" role="tablist">
              {subTypePills.map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  role="tab"
                  aria-selected={homeworkTypeFilter === pill.key}
                  className={`ia-pill-tab ${homeworkTypeFilter === pill.key ? 'active' : ''}`}
                  onClick={() => {
                    setHomeworkTypeFilter(pill.key)
                    setPage(1)
                  }}
                >
                  {t(pill.label)}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              {t(`共 ${total} 份作业`)}
            </span>
          </div>

          <div className="ia-filter-row">
            <div className="ia-filter-item">
              <span>{t('班级')}</span>
              <select
                className="ia-select"
                aria-label="按班级筛选作业"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">{t('全部班级')}</option>
                {classes.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="ia-filter-item">
              <span>{t('学生')}</span>
              <select
                className="ia-select"
                aria-label="按学生筛选作业"
                value={studentFilter}
                onChange={(e) => {
                  setStudentFilter(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">{t('全部学生')}</option>
                {students.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.display_name}
                  </option>
                ))}
              </select>
            </div>

            {categoryTab === 'bank' && (
              <div className="ia-filter-item">
                <span>{t('科目')}</span>
                <select
                  className="ia-select"
                  aria-label="按科目筛选作业"
                  value={subjectFilter}
                  onChange={(e) => {
                    setSubjectFilter(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">{t('全部科目')}</option>
                  <option value="listening">{t('听力')}</option>
                  <option value="reading">{t('阅读')}</option>
                  <option value="writing">{t('写作')}</option>
                  <option value="speaking">{t('口语')}</option>
                  <option value="mixed">{t('三科综合')}</option>
                </select>
              </div>
            )}

            <div className="ia-filter-item">
              <span>{t('状态')}</span>
              <select
                className="ia-select"
                aria-label="按状态筛选作业"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(1)
                }}
              >
                <option value="all">{t('全部状态')}</option>
                <option value="ongoing">{t('进行中')}</option>
                <option value="overdue">{t('已截止')}</option>
              </select>
            </div>

            <div className="ia-filter-item">
              <span>{t('时间')}</span>
              <select
                className="ia-select"
                aria-label="按时间筛选作业"
                value={timeRange}
                onChange={(e) => {
                  setTimeRange(e.target.value)
                  setPage(1)
                }}
              >
                <option value="all">{t('全部时间')}</option>
                <option value="today">{t('今天')}</option>
                <option value="7d">{t('近 7 天')}</option>
                <option value="30d">{t('近 30 天')}</option>
                <option value="month">{t('本月')}</option>
              </select>
            </div>

            <div className="ia-filter-item">
              <input
                className="ia-input"
                style={{ width: 200 }}
                placeholder={t('搜索作业名称 / 资源标题')}
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value)
                  setPage(1)
                }}
              />
            </div>

            <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={resetFilters}>
              {t('重置')}
            </button>
          </div>
        </div>
      </div>

      {/* Grouped 2-Column Card Grid: 进行中 & 已截止 */}
      {loading ? (
        <div className="ia-card">
          <LoadingBlock label="加载作业列表..." />
        </div>
      ) : list.length === 0 ? (
        <div className="ia-card">
          <EmptyState
            title={categoryTab === 'corpus' ? '暂无雅思语料库作业' : '暂无雅思题库作业'}
            description="点击「＋ 布置作业」，选择真题、精听或语料库词书并下发给班级或学生"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateWizard}>
                ＋ {t('布置第一份作业')}
              </button>
            }
          />
        </div>
      ) : (
        <>
          {ongoingList.length > 0 && (
            <section data-testid="homework-group-ongoing">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }} />
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {t('进行中')} ({ongoingList.length})
                </h3>
              </div>
              <div className="ia-hw-grid">{ongoingList.map((hw) => renderHomeworkCard(hw, false))}</div>
            </section>
          )}

          {overdueList.length > 0 && (
            <section data-testid="homework-group-overdue">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--text-tertiary)' }} />
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  {t('已截止')} ({overdueList.length})
                </h3>
              </div>
              <div className="ia-hw-grid">{overdueList.map((hw) => renderHomeworkCard(hw, true))}</div>
            </section>
          )}

          <div className="ia-card">
            <BoxedPagination
              page={page}
              pageSize={pageSize}
              total={total}
              onChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </>
      )}

      <HomeworkWizardModal
        open={wizardOpen}
        initialCategory={categoryTab}
        editing={editingHw}
        initialStudentId={preselectedStudentId}
        institutionId={institutionId}
        classes={classes}
        students={students}
        resources={resources}
        onClose={() => setWizardOpen(false)}
        onSaved={() => {
          loadData()
          onDataMutated?.()
        }}
        onToast={onToast}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        title="删除作业确认"
        message={`确定删除作业「${deleteTarget?.title || ''}」吗？相关学生任务记录也将同步清除。`}
        confirmText="确认删除"
        danger
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteHomework}
      />
    </div>
  )
}
