import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type { AdminPaper, AdminPaperSectionOption } from '../../../types/admin'
import { formatAdminDate, getSubjectLabelZh } from '../adminUtils'
import {
  AdminModal,
  ConfirmModal,
  EmptyState,
  KpiCard,
  LoadingBlock,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface PaperModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

export function PaperModule({ institutionId, onToast, onDataMutated }: PaperModuleProps) {
  const [papers, setPapers] = useState<AdminPaper[]>([])
  const [sectionsPool, setSectionsPool] = useState<AdminPaperSectionOption[]>([])
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [examTypeFilter, setExamTypeFilter] = useState('all')

  // Builder Modal
  const [builderOpen, setBuilderOpen] = useState(false)
  const [editingPaper, setEditingPaper] = useState<AdminPaper | null>(null)
  const [paperTitle, setPaperTitle] = useState('')
  const [paperDesc, setPaperDesc] = useState('')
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
        q: keyword.trim() || undefined,
        exam_type: examTypeFilter !== 'all' ? examTypeFilter : undefined,
        institution_id: institutionId,
      })
      setPapers(res.items)
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载套题列表失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, keyword, examTypeFilter, onToast])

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
    setPaperDesc('')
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
    setPaperDesc(paper.description || '')
    setPaperExamType(paper.exam_type === 'General' ? 'General' : 'Academic')
    setPickedSectionIds(paper.section_ids)
    setSectionSearch('')
    setBuilderOpen(true)
    loadSections()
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
      const inferredSubject = subjects.length === 1 ? subjects[0] : 'mixed'
      if (editingPaper) {
        await adminApi.updatePaper(editingPaper.id, {
          title: paperTitle.trim(),
          description: paperDesc.trim(),
          exam_type: paperExamType,
          section_ids: pickedSectionIds,
        })
        onToast({ type: 'success', message: '自定义套题已更新' })
      } else {
        await adminApi.createPaper({
          title: paperTitle.trim(),
          description: paperDesc.trim(),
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
    try {
      await adminApi.updatePaper(paper.id, {
        is_enabled: !paper.is_enabled,
        status: !paper.is_enabled ? 'active' : 'disabled',
      })
      onToast({
        type: 'success',
        message: !paper.is_enabled ? `已启用套题「${paper.title}」` : `已停用套题「${paper.title}」`,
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

  return (
    <div data-testid="paper-module">
      <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard label="自定义套题数" value={papers.length} sub="可直接用于作业与学校模考" accentColor="#2D5CEC" />
        <KpiCard
          label="已启用套题"
          value={papers.filter((p) => p.is_enabled).length}
          sub="启用后可供模考与班级调用"
          accentColor="#1A9D6D"
        />
        <KpiCard
          label="累计题目数"
          value={papers.reduce((sum, p) => sum + p.total_questions, 0)}
          sub="来自剑雅 C1–C21 & 九分真实 Section"
          accentColor="#D4940A"
        />
      </div>

      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-filters">
            <input
              className="ia-input"
              placeholder="搜索套题名称 / 描述"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 230 }}
            />
            <select
              className="ia-select"
              value={examTypeFilter}
              onChange={(e) => setExamTypeFilter(e.target.value)}
              aria-label="按考试类型筛选套题"
            >
              <option value="all">全部类型 (A/G)</option>
              <option value="Academic">Academic (A类)</option>
              <option value="General">General (G类)</option>
            </select>
          </div>
          <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
            + 新建组卷
          </button>
        </div>

        {loading ? (
          <LoadingBlock label="加载自定义套题..." />
        ) : papers.length === 0 ? (
          <EmptyState
            title="暂无自定义套题"
            description="点击「新建组卷」，从真实剑雅听/读/写题库中自由挑选 Section 组装专属模考试卷"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreate}>
                + 新建第一套试卷
              </button>
            }
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>套题名称</th>
                  <th>类型 / 科目</th>
                  <th>包含 Section</th>
                  <th>总题数</th>
                  <th>创建人</th>
                  <th>状态</th>
                  <th>创建时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {papers.map((paper) => (
                  <tr key={paper.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{paper.title}</div>
                      {paper.description && (
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{paper.description}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <StatusBadge label={paper.exam_type === 'General' ? 'G 类' : 'A 类'} tone="primary" />
                        <StatusBadge label={getSubjectLabelZh(paper.subject)} tone="neutral" />
                      </div>
                    </td>
                    <td>{paper.section_ids.length} 个 Section</td>
                    <td style={{ fontWeight: 600 }}>{paper.total_questions} 题</td>
                    <td>{paper.creator_name || '系统教师'}</td>
                    <td>
                      <StatusBadge
                        label={paper.is_enabled ? '已启用' : '已停用'}
                        tone={paper.is_enabled ? 'success' : 'neutral'}
                      />
                    </td>
                    <td>{formatAdminDate(paper.created_at)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="ia-btn-link" onClick={() => setPreviewPaper(paper)}>
                          预览
                        </button>
                        <button type="button" className="ia-btn-link" onClick={() => openEdit(paper)}>
                          编辑
                        </button>
                        <button type="button" className="ia-btn-link" onClick={() => handleToggleEnabled(paper)}>
                          {paper.is_enabled ? '停用' : '启用'}
                        </button>
                        <button
                          type="button"
                          className="ia-btn-link danger"
                          onClick={() => setDeleteTarget(paper)}
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Paper Builder Modal */}
      <AdminModal
        open={builderOpen}
        title={editingPaper ? '编辑自定义套题' : '套题组卷 · 挑选真题 Section'}
        onClose={() => setBuilderOpen(false)}
        maxWidth={820}
        footer={
          <>
            <span style={{ marginRight: 'auto', fontSize: 12, color: 'var(--text-secondary)' }}>
              已选 <strong>{pickedSectionIds.length}</strong> 个 Section，共 <strong>{pickedTotalQuestions}</strong> 题
            </span>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setBuilderOpen(false)}>
              取消
            </button>
            <button type="submit" form="paper-builder-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? '保存中...' : '保存套题'}
            </button>
          </>
        }
      >
        <form id="paper-builder-form" onSubmit={handleSavePaper}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">套题名称 *</label>
              <input
                className="ia-input"
                required
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                placeholder="例如：机构秋季模考卷 A（剑19听力+剑18阅读+大作文）"
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">考试类别</label>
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

          <div className="ia-form-group">
            <label className="ia-form-label">组卷说明</label>
            <input
              className="ia-input"
              value={paperDesc}
              onChange={(e) => setPaperDesc(e.target.value)}
              placeholder="选填：适用班型或难度说明"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 14 }}>
            {/* Left: Section Picker */}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                <div className="ia-seg-tabs">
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
                      className={`ia-seg-tab ${sectionSubjectTab === tab.key ? 'active' : ''}`}
                      onClick={() => setSectionSubjectTab(tab.key)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <input
                  className="ia-input"
                  placeholder="筛选书号/篇目"
                  value={sectionSearch}
                  onChange={(e) => setSectionSearch(e.target.value)}
                  style={{ height: 32, width: 140 }}
                />
              </div>

              <div style={{ maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filteredSections.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
                    暂无匹配的 {getSubjectLabelZh(sectionSubjectTab)} Section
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
                已选试卷结构 ({pickedSectionIds.length})
              </div>
              {pickedSectionDetails.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
                  请从左侧点击添加听/读/写 Section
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
                        移除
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
        maxWidth={620}
        footer={
          <button type="button" className="ia-btn ia-btn-primary" onClick={() => setPreviewPaper(null)}>
            关闭预览
          </button>
        }
      >
        {previewPaper && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <StatusBadge label={previewPaper.exam_type === 'General' ? 'G 类' : 'A 类'} tone="primary" />
              <StatusBadge label={getSubjectLabelZh(previewPaper.subject)} tone="neutral" />
              <StatusBadge label={`共 ${previewPaper.total_questions} 题`} tone="success" />
            </div>
            {previewPaper.description && (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{previewPaper.description}</p>
            )}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, overflow: 'hidden' }}>
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>序号</th>
                    <th>科目</th>
                    <th>来源与 Section 标题</th>
                    <th>题数</th>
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
