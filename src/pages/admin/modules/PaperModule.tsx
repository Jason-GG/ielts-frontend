import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type { AdminPaper, AdminPaperSectionOption } from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import { formatAdminDate, getSubjectLabelZh } from '../adminUtils'
import {
  AdminModal,
  BoxedPagination,
  ConfirmModal,
  EmptyState,
  IosSwitch,
  LoadingBlock,
  StatusBadge,
  UnderlineTabs,
  type ToastState,
} from '../components/AdminUI'

interface PaperModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function PaperModule({ institutionId, onToast, onDataMutated }: PaperModuleProps) {
  const { t } = useAdminLocale()

  const [modeTab, setModeTab] = useState<'three_subjects' | 'single'>('three_subjects')
  const [papers, setPapers] = useState<AdminPaper[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sectionsPool, setSectionsPool] = useState<AdminPaperSectionOption[]>([])
  const [loading, setLoading] = useState(true)

  const [statusFilter, setStatusFilter] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [appliedKeyword, setAppliedKeyword] = useState('')

  // Builder Modal
  const [builderOpen, setBuilderOpen] = useState(false)
  const [editingPaper, setEditingPaper] = useState<AdminPaper | null>(null)
  const [paperTitle, setPaperTitle] = useState('')
  const [paperTestName, setPaperTestName] = useState('Test 1')
  const [paperDesc, setPaperDesc] = useState('')
  const [paperMode, setPaperMode] = useState<'three_subjects' | 'single'>('three_subjects')
  const [paperExamType, setPaperExamType] = useState<'Academic' | 'General'>('Academic')
  const [pickedSectionIds, setPickedSectionIds] = useState<number[]>([])
  const [sectionSubjectTab, setSectionSubjectTab] = useState<'listening' | 'reading' | 'writing'>('listening')
  const [sectionSearch, setSectionSearch] = useState('')
  const [saving, setSaving] = useState(false)

  // Preview & Delete
  const [previewPaper, setPreviewPaper] = useState<AdminPaper | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminPaper | null>(null)

  const loadPapers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminApi.listPapers({
        paper_mode: modeTab,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        q: appliedKeyword.trim() || undefined,
        page,
        page_size: pageSize,
        institution_id: institutionId,
      })
      setPapers(res.items)
      setTotal(res.total)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载套题列表失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, modeTab, statusFilter, appliedKeyword, page, pageSize, onToast])

  useEffect(() => {
    loadPapers()
  }, [loadPapers])

  const loadSections = useCallback(async () => {
    if (sectionsPool.length > 0) return
    try {
      const items = await adminApi.getPaperSections()
      setSectionsPool(items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载题库 Section 失败' })
    }
  }, [sectionsPool.length, onToast])

  function openCreate() {
    setEditingPaper(null)
    setPaperTitle('')
    setPaperTestName('Test 1')
    setPaperDesc('')
    setPaperMode(modeTab)
    setPaperExamType('Academic')
    setPickedSectionIds([])
    setSectionSubjectTab('listening')
    setSectionSearch('')
    setBuilderOpen(true)
    loadSections()
  }

  function openEdit(paper: AdminPaper) {
    setEditingPaper(paper)
    setPaperTitle(paper.title)
    setPaperTestName(paper.test_name || 'Test 1')
    setPaperDesc(paper.description || '')
    setPaperMode(paper.paper_mode === 'three_subjects' ? 'three_subjects' : 'single')
    setPaperExamType(paper.exam_type === 'General' ? 'General' : 'Academic')
    setPickedSectionIds(paper.section_ids)
    setSectionSearch('')
    setBuilderOpen(true)
    loadSections()
  }

  function handleResetFilters() {
    setStatusFilter('all')
    setKeyword('')
    setAppliedKeyword('')
    setPage(1)
  }

  const filteredSections = useMemo(() => {
    const q = sectionSearch.trim().toLowerCase()
    return sectionsPool.filter((sec) => {
      if (sec.subject.toLowerCase() !== sectionSubjectTab) return false
      if (!q) return true
      return (
        sec.title.toLowerCase().includes(q) ||
        sec.test_title.toLowerCase().includes(q) ||
        sec.book_title.toLowerCase().includes(q)
      )
    })
  }, [sectionsPool, sectionSubjectTab, sectionSearch])

  const pickedSectionDetails = useMemo(() => {
    const map = new Map(sectionsPool.map((s) => [s.id, s]))
    return pickedSectionIds
      .map((id) => map.get(id))
      .filter((s): s is AdminPaperSectionOption => Boolean(s))
  }, [pickedSectionIds, sectionsPool])

  const pickedTotalQuestions = pickedSectionDetails.reduce((sum, s) => sum + s.question_count, 0)

  async function handleSavePaper(e: FormEvent) {
    e.preventDefault()
    if (!paperTitle.trim()) return
    if (pickedSectionIds.length === 0) {
      onToast({ type: 'error', message: '请至少选择一个听/读/写 Section 组成套题' })
      return
    }
    setSaving(true)
    try {
      const subjects = Array.from(new Set(pickedSectionDetails.map((s) => s.subject)))
      const inferredSubject = paperMode === 'three_subjects' ? 'mixed' : subjects[0] || 'listening'
      if (editingPaper) {
        await adminApi.updatePaper(editingPaper.id, {
          title: paperTitle.trim(),
          test_name: paperTestName.trim() || 'Test 1',
          description: paperDesc.trim(),
          paper_mode: paperMode,
          exam_type: paperExamType,
          section_ids: pickedSectionIds,
        })
        onToast({ type: 'success', message: '自定义套题已更新' })
      } else {
        await adminApi.createPaper({
          title: paperTitle.trim(),
          test_name: paperTestName.trim() || 'Test 1',
          description: paperDesc.trim(),
          paper_mode: paperMode,
          exam_type: paperExamType,
          subject: inferredSubject,
          section_ids: pickedSectionIds,
          institution_id: institutionId,
        })
        onToast({ type: 'success', message: '新套题组卷成功' })
      }
      setBuilderOpen(false)
      await loadPapers()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存套题失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleEnabled(paper: AdminPaper) {
    const nextEnabled = !paper.is_enabled
    try {
      await adminApi.updatePaper(paper.id, {
        is_enabled: nextEnabled,
        status: nextEnabled ? 'published' : 'disabled',
      })
      onToast({
        type: 'success',
        message: nextEnabled ? `已启用套题「${paper.title}」` : `已停用套题「${paper.title}」`,
      })
      await loadPapers()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '切换套题状态失败' })
    }
  }

  async function handleDeletePaper() {
    if (!deleteTarget) return
    setSaving(true)
    try {
      await adminApi.deletePaper(deleteTarget.id)
      onToast({ type: 'success', message: `套题「${deleteTarget.title}」已删除` })
      setDeleteTarget(null)
      await loadPapers()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '删除套题失败' })
    } finally {
      setSaving(false)
    }
  }

  const createBtnLabel = modeTab === 'three_subjects' ? '+ 创建三科套题' : '+ 创建单科套题'

  return (
    <div data-testid="paper-module">
      <div className="ia-card">
        {/* Top Underline Tabs: 三科组卷 | 单科组卷 */}
        <UnderlineTabs
          tabs={[
            { key: 'three_subjects', label: '三科组卷' },
            { key: 'single', label: '单科组卷' },
          ]}
          active={modeTab}
          onChange={(next) => {
            setModeTab(next)
            setPage(1)
          }}
          rightSlot={
            <button type="button" className="ia-btn ia-btn-primary ia-btn-sm" onClick={openCreate}>
              {t(createBtnLabel)}
            </button>
          }
        />

        {/* Filter Bar matching ieltspartner.com */}
        <div className="ia-card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="ia-filter-row">
            <div className="ia-filter-item">
              <span>{t('状态')}</span>
              <select
                className="ia-select"
                aria-label="按套题启用状态筛选"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(1)
                }}
              >
                <option value="all">{t('全部')}</option>
                <option value="has_enabled">{t('含启用 Test')}</option>
                <option value="no_enabled">{t('无启用 Test')}</option>
              </select>
            </div>
            <div className="ia-filter-item">
              <input
                className="ia-input"
                style={{ width: 230 }}
                placeholder={t('搜索套题名称')}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setAppliedKeyword(keyword)
                    setPage(1)
                  }
                }}
              />
            </div>
            <button
              type="button"
              className="ia-btn ia-btn-primary ia-btn-sm"
              onClick={() => {
                setAppliedKeyword(keyword)
                setPage(1)
              }}
            >
              {t('搜索')}
            </button>
            <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={handleResetFilters}>
              {t('重置')}
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingBlock label="加载自定义套题..." />
        ) : papers.length === 0 ? (
          <EmptyState
            title="📝 还没有创建任何套题"
            description="自由挑选剑雅或机经听/读/写 Section 组装机构专属套题，可用于布置作业与学校模考"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
                {modeTab === 'three_subjects' ? t('创建第一份三科套题') : t('创建第一份单科套题')}
              </button>
            }
          />
        ) : (
          <>
            <div className="ia-table-wrap">
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>{t('套题名称')}</th>
                    <th>{t('Test名称')}</th>
                    <th>{t('编辑时间')}</th>
                    <th>{t('状态')}</th>
                    <th>{t('操作')}</th>
                  </tr>
                </thead>
                <tbody>
                  {papers.map((paper) => (
                    <tr key={paper.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700 }}>{paper.title}</span>
                          <StatusBadge label={paper.exam_type === 'General' ? 'G类' : 'A类'} tone="primary" />
                          <StatusBadge label={getSubjectLabelZh(paper.subject)} tone="neutral" />
                        </div>
                        {paper.description && (
                          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 3 }}>
                            {paper.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{paper.test_name || 'Test 1'}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          {paper.section_ids.length} 个 Section · {paper.total_questions} 题
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {formatAdminDate(paper.updated_at || paper.created_at, true)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <StatusBadge
                            label={paper.is_enabled ? '已启用' : '已停用'}
                            tone={paper.is_enabled ? 'success' : 'neutral'}
                          />
                          <IosSwitch checked={paper.is_enabled} onChange={() => handleToggleEnabled(paper)} tone="green" />
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="ia-btn-link" onClick={() => setPreviewPaper(paper)}>
                            {t('预览')}
                          </button>
                          <button type="button" className="ia-btn-link" onClick={() => openEdit(paper)}>
                            {t('编辑')}
                          </button>
                          <button type="button" className="ia-btn-link" onClick={() => handleToggleEnabled(paper)}>
                            {paper.is_enabled ? t('停用') : t('启用')}
                          </button>
                          <button
                            type="button"
                            className="ia-btn-link danger"
                            onClick={() => setDeleteTarget(paper)}
                          >
                            {t('删除')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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

      {/* Paper Builder Modal */}
      <AdminModal
        open={builderOpen}
        title={
          editingPaper
            ? '编辑自定义套题'
            : paperMode === 'three_subjects'
              ? '创建三科套题 · 挑选真题 Section'
              : '创建单科套题 · 挑选真题 Section'
        }
        onClose={() => setBuilderOpen(false)}
        maxWidth={840}
        footer={
          <>
            <span style={{ marginRight: 'auto', fontSize: 12, color: 'var(--text-secondary)' }}>
              {t('已选')} <strong>{pickedSectionIds.length}</strong> 个 Section，{t('共')}{' '}
              <strong>{pickedTotalQuestions}</strong> 题
            </span>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setBuilderOpen(false)}>
              {t('取消')}
            </button>
            <button type="submit" form="paper-builder-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? t('保存中...') : t('保存套题')}
            </button>
          </>
        }
      >
        <form id="paper-builder-form" onSubmit={handleSavePaper}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px 150px', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('套题名称')} *</label>
              <input
                className="ia-input"
                required
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                placeholder={t('例如：秋季冲刺三科套题 A')}
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('Test名称')}</label>
              <input
                className="ia-input"
                value={paperTestName}
                onChange={(e) => setPaperTestName(e.target.value)}
                placeholder="如 Test 1"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('考试类别')}</label>
              <select
                className="ia-select"
                value={paperExamType}
                onChange={(e) => setPaperExamType(e.target.value as 'Academic' | 'General')}
              >
                <option value="Academic">Academic (A类)</option>
                <option value="General">General (G类)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('组卷模式')}</label>
              <select
                className="ia-select"
                value={paperMode}
                onChange={(e) => setPaperMode(e.target.value as 'three_subjects' | 'single')}
              >
                <option value="three_subjects">{t('三科组卷 (听+读+写)')}</option>
                <option value="single">{t('单科组卷')}</option>
              </select>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('组卷说明')}</label>
              <input
                className="ia-input"
                value={paperDesc}
                onChange={(e) => setPaperDesc(e.target.value)}
                placeholder={t('选填：适用班型或难度说明')}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 14 }}>
            {/* Left: Section Picker */}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                <div className="ia-pill-tabs">
                  {(
                    [
                      { key: 'listening', label: '听力' },
                      { key: 'reading', label: '阅读' },
                      { key: 'writing', label: '写作' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      className={`ia-pill-tab ${sectionSubjectTab === tab.key ? 'active' : ''}`}
                      onClick={() => setSectionSubjectTab(tab.key)}
                    >
                      {t(tab.label)}
                    </button>
                  ))}
                </div>
                <input
                  className="ia-input"
                  placeholder={t('筛选书号/篇目')}
                  value={sectionSearch}
                  onChange={(e) => setSectionSearch(e.target.value)}
                  style={{ height: 30, width: 130, fontSize: 12 }}
                />
              </div>

              <div style={{ maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filteredSections.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
                    {t(`暂无匹配的 ${getSubjectLabelZh(sectionSubjectTab)} Section`)}
                  </div>
                ) : (
                  filteredSections.slice(0, 80).map((sec) => {
                    const picked = pickedSectionIds.includes(sec.id)
                    return (
                      <div
                        key={sec.id}
                        onClick={() =>
                          setPickedSectionIds((prev) =>
                            prev.includes(sec.id) ? prev.filter((x) => x !== sec.id) : [...prev, sec.id],
                          )
                        }
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: `1px solid ${picked ? 'var(--primary)' : 'var(--border-lighter)'}`,
                          background: picked ? 'var(--primary-bg)' : '#fff',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>
                            {sec.book_title} · {sec.test_title} · P{sec.section_number}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            {sec.title} · {sec.question_count} 题
                          </div>
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: picked ? 'var(--primary)' : 'var(--text-tertiary)' }}>
                          {picked ? '✓ 已选' : '+ 添加'}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Right: Selected Order */}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>
                {t('已选试卷结构')} ({pickedSectionIds.length})
              </div>
              {pickedSectionDetails.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
                  {t('请从左侧点击添加听/读/写 Section')}
                </div>
              ) : (
                <div style={{ maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {pickedSectionDetails.map((sec, idx) => (
                    <div
                      key={sec.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-layout)',
                        fontSize: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          {idx + 1}. [{getSubjectLabelZh(sec.subject)}] {sec.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          {sec.book_title} · {sec.question_count} 题
                        </div>
                      </div>
                      <button
                        type="button"
                        className="ia-btn-link danger"
                        onClick={() => setPickedSectionIds((prev) => prev.filter((id) => id !== sec.id))}
                      >
                        {t('移除')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </form>
      </AdminModal>

      {/* Read-only Detail Preview Modal */}
      <AdminModal
        open={previewPaper !== null}
        title={previewPaper ? `套题详情预览 · ${previewPaper.title}` : '套题预览'}
        onClose={() => setPreviewPaper(null)}
        maxWidth={640}
        footer={
          <button type="button" className="ia-btn ia-btn-primary" onClick={() => setPreviewPaper(null)}>
            {t('关闭预览')}
          </button>
        }
      >
        {previewPaper && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <StatusBadge label={previewPaper.exam_type === 'General' ? 'G类' : 'A类'} tone="primary" />
              <StatusBadge label={previewPaper.paper_mode === 'three_subjects' ? '三科组卷' : '单科组卷'} tone="neutral" />
              <StatusBadge label={previewPaper.test_name || 'Test 1'} tone="neutral" />
              <StatusBadge label={`共 ${previewPaper.total_questions} 题`} tone="success" />
            </div>
            {previewPaper.description && (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{previewPaper.description}</p>
            )}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, overflow: 'hidden' }}>
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>{t('序号')}</th>
                    <th>{t('科目')}</th>
                    <th>{t('来源与 Section 标题')}</th>
                    <th>{t('题数')}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewPaper.sections.length > 0 ? (
                    previewPaper.sections.map((s, idx) => (
                      <tr key={s.id}>
                        <td>#{idx + 1}</td>
                        <td>{getSubjectLabelZh(s.subject)}</td>
                        <td>
                          {s.book_title ? `${s.book_title} · ` : ''}
                          {s.title}
                        </td>
                        <td>{s.question_count} 题</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-tertiary)' }}>
                        包含 Section ID：{previewPaper.section_ids.join(', ') || '—'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </AdminModal>

      <ConfirmModal
        open={deleteTarget !== null}
        title="删除套题确认"
        message={`确定删除自定义套题「${deleteTarget?.title || ''}」吗？`}
        confirmText="确认删除"
        danger
        busy={saving}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeletePaper}
      />
    </div>
  )
}
