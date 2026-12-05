import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type {
  AdminInstitution,
  AdminLicenseBatch,
  AdminLicensePoolSummary,
  AdminMockQuotaBatch,
  AdminRole,
} from '../../../types/admin'
import { useAdminLocale } from '../adminI18n'
import {
  computeCompletionPercent,
  formatAdminDate,
  summarizeMockQuotaBatches,
} from '../adminUtils'
import {
  AdminModal,
  EmptyState,
  KpiCard,
  LoadingBlock,
  ProgressBar,
  StatusBadge,
  type ToastState,
} from '../components/AdminUI'

interface CampusAndQuotaModuleProps {
  mode: 'campus' | 'licensePool' | 'mockQuota'
  userRole?: AdminRole
  institutionId?: number | null
  institutions?: AdminInstitution[]
  onSelectInstitution?: (id: number) => void
  onToast: (toast: ToastState) => void
  onDataMutated?: () => void
}

const EMPTY_POOL_SUMMARY: AdminLicensePoolSummary = {
  total_count: 0,
  used_count: 0,
  remaining_count: 0,
  available_count: 0,
  active_batches: 0,
  expired_batches: 0,
  shared: { total: 0, authorized: 0, unauthorized: 0, unactivated: 0, active_batches: 0, expired_batches: 0 },
  exclusive: { total: 0, authorized: 0, unauthorized: 0, unactivated: 0, active_batches: 0, expired_batches: 0 },
}

export function CampusAndQuotaModule({
  mode,
  userRole = 'admin',
  institutionId,
  institutions: propInstitutions = [],
  onSelectInstitution,
  onToast,
  onDataMutated,
}: CampusAndQuotaModuleProps) {
  const { t } = useAdminLocale()
  const canManagePool = userRole !== 'tutor'

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Campus state
  const [campuses, setCampuses] = useState<AdminInstitution[]>(propInstitutions)
  const [campusKeyword, setCampusKeyword] = useState('')
  const [campusModalOpen, setCampusModalOpen] = useState(false)
  const [editingCampus, setEditingCampus] = useState<AdminInstitution | null>(null)
  const [instName, setInstName] = useState('')
  const [instCode, setInstCode] = useState('')
  const [instContact, setInstContact] = useState('')
  const [instPhone, setInstPhone] = useState('')
  const [instEmail, setInstEmail] = useState('')
  const [instNotes, setInstNotes] = useState('')

  // License Pool state
  const [licenseBatches, setLicenseBatches] = useState<AdminLicenseBatch[]>([])
  const [poolSummary, setPoolSummary] = useState<AdminLicensePoolSummary>(EMPTY_POOL_SUMMARY)
  const [sharedExpiredOpen, setSharedExpiredOpen] = useState(false)
  const [exclusiveExpiredOpen, setExclusiveExpiredOpen] = useState(false)

  const [licModalOpen, setLicModalOpen] = useState(false)
  const [editingLic, setEditingLic] = useState<AdminLicenseBatch | null>(null)
  const [licName, setLicName] = useState('')
  const [licPoolCategory, setLicPoolCategory] = useState<'shared' | 'exclusive'>('shared')
  const [licSeats, setLicSeats] = useState('50')
  const [licUnactivated, setLicUnactivated] = useState('0')
  const [licDays, setLicDays] = useState('180')
  const [licExpires, setLicExpires] = useState('')
  const [licInstId, setLicInstId] = useState('')
  const [licNotes, setLicNotes] = useState('')

  // Mock Quota state
  const [quotaBatches, setQuotaBatches] = useState<AdminMockQuotaBatch[]>([])
  const [mqModalOpen, setMqModalOpen] = useState(false)
  const [editingMq, setEditingMq] = useState<AdminMockQuotaBatch | null>(null)
  const [mqName, setMqName] = useState('')
  const [mqTotal, setMqTotal] = useState('100')
  const [mqExpires, setMqExpires] = useState('')
  const [mqInstId, setMqInstId] = useState('')
  const [mqNotes, setMqNotes] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      if (mode === 'campus') {
        const items = await adminApi.listInstitutions({ q: campusKeyword.trim() || undefined })
        setCampuses(items)
      } else if (mode === 'licensePool') {
        const res = await adminApi.getLicensePool({ institution_id: institutionId })
        setLicenseBatches(res.items)
        setPoolSummary(res.summary)
      } else {
        const items = await adminApi.listMockQuotaBatches({ institution_id: institutionId })
        setQuotaBatches(items)
      }
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载数据失败' })
    } finally {
      setLoading(false)
    }
  }, [mode, campusKeyword, institutionId, onToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ===== Campus Handlers =====
  function openCreateCampus() {
    setEditingCampus(null)
    setInstName('')
    setInstCode('')
    setInstContact('')
    setInstPhone('')
    setInstEmail('')
    setInstNotes('')
    setCampusModalOpen(true)
  }

  function openEditCampus(inst: AdminInstitution) {
    setEditingCampus(inst)
    setInstName(inst.name)
    setInstCode(inst.code)
    setInstContact(inst.contact_name)
    setInstPhone(inst.contact_phone)
    setInstEmail(inst.contact_email || '')
    setInstNotes(inst.notes || '')
    setCampusModalOpen(true)
  }

  async function handleSaveCampus(e: FormEvent) {
    e.preventDefault()
    if (!instName.trim()) return
    setSaving(true)
    try {
      if (editingCampus) {
        await adminApi.updateInstitution(editingCampus.id, {
          name: instName.trim(),
          code: instCode.trim() || undefined,
          contact_name: instContact.trim(),
          contact_phone: instPhone.trim(),
          contact_email: instEmail.trim() || undefined,
          notes: instNotes.trim(),
        })
        onToast({ type: 'success', message: '机构信息已更新' })
      } else {
        await adminApi.createInstitution({
          name: instName.trim(),
          code: instCode.trim() || undefined,
          contact_name: instContact.trim(),
          contact_phone: instPhone.trim() || undefined,
          contact_email: instEmail.trim() || undefined,
          notes: instNotes.trim(),
        })
        onToast({ type: 'success', message: '新机构已创建' })
      }
      setCampusModalOpen(false)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存机构失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleCampusStatus(inst: AdminInstitution) {
    const nextStatus = inst.status === 'active' ? 'disabled' : 'active'
    try {
      await adminApi.updateInstitution(inst.id, { status: nextStatus })
      onToast({
        type: 'success',
        message: nextStatus === 'active' ? `已启用机构「${inst.name}」` : `已停用机构「${inst.name}」`,
      })
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新机构状态失败' })
    }
  }

  // ===== License Pool Handlers =====
  function openCreateLic(defaultCategory: 'shared' | 'exclusive' = 'shared') {
    setEditingLic(null)
    setLicName('')
    setLicPoolCategory(defaultCategory)
    setLicSeats('50')
    setLicUnactivated('0')
    setLicDays('180')
    const nextYear = new Date(Date.now() + 365 * 86400 * 1000)
    setLicExpires(nextYear.toISOString().slice(0, 10))
    setLicInstId(institutionId ? String(institutionId) : '')
    setLicNotes('')
    setLicModalOpen(true)
  }

  function openEditLic(batch: AdminLicenseBatch) {
    setEditingLic(batch)
    setLicName(batch.batch_name)
    setLicPoolCategory(batch.pool_category === 'exclusive' ? 'exclusive' : 'shared')
    setLicSeats(String(batch.total_seats))
    setLicUnactivated(String(batch.unactivated_count || 0))
    setLicDays(String(batch.duration_days || 180))
    setLicExpires(batch.expires_at ? batch.expires_at.slice(0, 10) : '')
    setLicInstId(batch.institution_id ? String(batch.institution_id) : '')
    setLicNotes(batch.notes || '')
    setLicModalOpen(true)
  }

  async function handleSaveLic(e: FormEvent) {
    e.preventDefault()
    if (!licName.trim()) return
    setSaving(true)
    try {
      const payload = {
        batch_name: licName.trim(),
        pool_type: licPoolCategory,
        pool_category: licPoolCategory,
        total_seats: Number(licSeats) || 50,
        unactivated_count: Math.max(0, Number(licUnactivated) || 0),
        duration_days: Number(licDays) || 180,
        expires_at: licExpires ? new Date(licExpires).toISOString() : null,
        notes: licNotes.trim(),
      }
      if (editingLic) {
        await adminApi.updateLicenseBatch(editingLic.id, payload)
        onToast({ type: 'success', message: '账号池批次已更新' })
      } else {
        await adminApi.createLicenseBatch({
          ...payload,
          institution_id: licInstId ? Number(licInstId) : institutionId,
        })
        onToast({ type: 'success', message: '新授权账号批次已新增' })
      }
      setLicModalOpen(false)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存账号池批次失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleLicStatus(batch: AdminLicenseBatch) {
    const nextStatus = batch.status === 'active' ? 'disabled' : 'active'
    try {
      await adminApi.updateLicenseBatch(batch.id, { status: nextStatus })
      onToast({ type: 'success', message: nextStatus === 'active' ? '批次已恢复生效' : '批次已停用' })
      await loadData()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '更新批次状态失败' })
    }
  }

  // ===== Mock Quota Handlers =====
  function openCreateMq() {
    setEditingMq(null)
    setMqName('')
    setMqTotal('100')
    const nextYear = new Date(Date.now() + 365 * 86400 * 1000)
    setMqExpires(nextYear.toISOString().slice(0, 10))
    setMqInstId(institutionId ? String(institutionId) : '')
    setMqNotes('')
    setMqModalOpen(true)
  }

  function openEditMq(batch: AdminMockQuotaBatch) {
    setEditingMq(batch)
    setMqName(batch.batch_name)
    setMqTotal(String(batch.total_quota))
    setMqExpires(batch.expires_at ? batch.expires_at.slice(0, 10) : '')
    setMqInstId(batch.institution_id ? String(batch.institution_id) : '')
    setMqNotes(batch.notes || '')
    setMqModalOpen(true)
  }

  async function handleSaveMq(e: FormEvent) {
    e.preventDefault()
    if (!mqName.trim()) return
    setSaving(true)
    try {
      const payload = {
        batch_name: mqName.trim(),
        total_quota: Number(mqTotal) || 100,
        expires_at: mqExpires ? new Date(mqExpires).toISOString() : null,
        notes: mqNotes.trim(),
      }
      if (editingMq) {
        await adminApi.updateMockQuotaBatch(editingMq.id, payload)
        onToast({ type: 'success', message: '模考额度批次已更新' })
      } else {
        await adminApi.createMockQuotaBatch({
          ...payload,
          institution_id: mqInstId ? Number(mqInstId) : institutionId,
        })
        onToast({ type: 'success', message: '新模考次数批次已添加' })
      }
      setMqModalOpen(false)
      await loadData()
      onDataMutated?.()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存模考额度批次失败' })
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleMqStatus(batch: AdminMockQuotaBatch) {
    const nextStatus = batch.status === 'active' ? 'disabled' : 'active'
    try {
      await adminApi.updateMockQuotaBatch(batch.id, { status: nextStatus })
      onToast({ type: 'success', message: nextStatus === 'active' ? '模考批次已启用' : '模考批次已停用' })
      await loadData()
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '切换批次状态失败' })
    }
  }

  const mqSummary = useMemo(() => summarizeMockQuotaBatches(quotaBatches), [quotaBatches])

  // Partition License Batches by Shared / Exclusive & Active / Expired
  const partitionedPool = useMemo(() => {
    const isBatchExpired = (b: AdminLicenseBatch) =>
      b.effective_status === 'expired' ||
      b.status === 'expired' ||
      Boolean(b.expires_at && new Date(b.expires_at).getTime() <= Date.now())

    const sharedActive: AdminLicenseBatch[] = []
    const sharedExpired: AdminLicenseBatch[] = []
    const exclusiveActive: AdminLicenseBatch[] = []
    const exclusiveExpired: AdminLicenseBatch[] = []

    for (const b of licenseBatches) {
      const isExcl = b.pool_category === 'exclusive' || b.pool_type === 'exclusive'
      const exp = isBatchExpired(b)
      if (isExcl) {
        if (exp) exclusiveExpired.push(b)
        else exclusiveActive.push(b)
      } else {
        if (exp) sharedExpired.push(b)
        else sharedActive.push(b)
      }
    }
    return { sharedActive, sharedExpired, exclusiveActive, exclusiveExpired }
  }, [licenseBatches])

  // ==================== VIEW 1: 机构管理 ====================
  if (mode === 'campus') {
    return (
      <div data-testid="campus-module">
        <div className="ia-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <KpiCard label="合作机构总数" value={campuses.length} sub="多租户独立数据与白标" accentColor="#2B66FF" />
          <KpiCard
            label="启用中机构"
            value={campuses.filter((c) => c.status === 'active').length}
            sub="正常使用教学管理平台"
            accentColor="#1A9D6D"
          />
          <KpiCard
            label="总学员规模"
            value={campuses.reduce((s, c) => s + c.student_count, 0)}
            sub={`共 ${campuses.reduce((s, c) => s + c.teacher_count, 0)} 位授课教师`}
            accentColor="#D4940A"
          />
          <KpiCard
            label="全平台授权额度"
            value={`${campuses.reduce((s, c) => s + c.license_used, 0)} / ${campuses.reduce((s, c) => s + c.license_total, 0)}`}
            sub="已用 / 总授权席位"
            accentColor="#5B6B8A"
          />
        </div>

        <div className="ia-card">
          <div className="ia-card-header">
            <div className="ia-filters">
              <input
                className="ia-input"
                placeholder={t('搜索机构名称 / 编码 / 联系人')}
                value={campusKeyword}
                onChange={(e) => setCampusKeyword(e.target.value)}
                style={{ width: 250 }}
              />
            </div>
            <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateCampus}>
              ＋ {t('新增合作机构')}
            </button>
          </div>

          {loading ? (
            <LoadingBlock label="加载机构列表..." />
          ) : campuses.length === 0 ? (
            <EmptyState
              title="暂无机构记录"
              description="点击「新增合作机构」录入院校或语培校区信息"
              action={
                <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateCampus}>
                  ＋ {t('新增合作机构')}
                </button>
              }
            />
          ) : (
            <div className="ia-table-wrap">
              <table className="ia-table">
                <thead>
                  <tr>
                    <th>{t('机构名称 / 编码')}</th>
                    <th>{t('负责人 / 联系方式')}</th>
                    <th>{t('师生规模')}</th>
                    <th>{t('账号池占用')}</th>
                    <th>{t('模考额度')}</th>
                    <th>{t('状态')}</th>
                    <th>{t('创建时间')}</th>
                    <th>{t('操作')}</th>
                  </tr>
                </thead>
                <tbody>
                  {campuses.map((inst) => (
                    <tr key={inst.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{inst.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{inst.code}</div>
                      </td>
                      <td>
                        <div>{inst.contact_name || '—'}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          {inst.contact_phone || inst.contact_email || '—'}
                        </div>
                      </td>
                      <td>
                        {inst.class_count} 班 · {inst.teacher_count} 师 · {inst.student_count} 生
                      </td>
                      <td>
                        {inst.license_used} / {inst.license_total}
                      </td>
                      <td>
                        {inst.mock_quota_used} / {inst.mock_quota_total}
                      </td>
                      <td>
                        <StatusBadge
                          label={inst.status === 'active' ? '合作中' : '已停用'}
                          tone={inst.status === 'active' ? 'success' : 'danger'}
                        />
                      </td>
                      <td>{formatAdminDate(inst.created_at)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {onSelectInstitution && (
                            <button
                              type="button"
                              className="ia-btn-link"
                              onClick={() => onSelectInstitution(inst.id)}
                            >
                              {t('切入视图')}
                            </button>
                          )}
                          <button type="button" className="ia-btn-link" onClick={() => openEditCampus(inst)}>
                            {t('编辑')}
                          </button>
                          <button
                            type="button"
                            className={`ia-btn-link ${inst.status === 'active' ? 'danger' : ''}`}
                            onClick={() => handleToggleCampusStatus(inst)}
                          >
                            {inst.status === 'active' ? t('停用') : t('启用')}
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

        <AdminModal
          open={campusModalOpen}
          title={editingCampus ? '编辑机构信息' : '新增合作机构'}
          onClose={() => setCampusModalOpen(false)}
          footer={
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setCampusModalOpen(false)}>
                {t('取消')}
              </button>
              <button type="submit" form="campus-form" className="ia-btn ia-btn-primary" disabled={saving}>
                {saving ? t('保存中...') : t('保存')}
              </button>
            </>
          }
        >
          <form id="campus-form" onSubmit={handleSaveCampus}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 12 }}>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('机构名称')} *</label>
                <input
                  className="ia-input"
                  required
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  placeholder={t('例如：启航雅思国际学院')}
                />
              </div>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('机构编码')}</label>
                <input
                  className="ia-input"
                  value={instCode}
                  onChange={(e) => setInstCode(e.target.value)}
                  placeholder="如 QIHANG-01"
                />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('负责人姓名')} *</label>
                <input
                  className="ia-input"
                  required
                  value={instContact}
                  onChange={(e) => setInstContact(e.target.value)}
                />
              </div>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('联系电话')}</label>
                <input className="ia-input" value={instPhone} onChange={(e) => setInstPhone(e.target.value)} />
              </div>
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('联系邮箱')}</label>
              <input className="ia-input" type="email" value={instEmail} onChange={(e) => setInstEmail(e.target.value)} />
            </div>
            <div className="ia-form-group" style={{ marginBottom: 0 }}>
              <label className="ia-form-label">{t('备注')}</label>
              <textarea className="ia-textarea" rows={2} value={instNotes} onChange={(e) => setInstNotes(e.target.value)} />
            </div>
          </form>
        </AdminModal>
      </div>
    )
  }

  // ==================== VIEW 2: 账号池管理 (Live ieltspartner.com Split Dual Banner) ====================
  if (mode === 'licensePool') {
    const renderBatchTable = (rows: AdminLicenseBatch[], isExpiredSection = false) => (
      <div className="ia-table-wrap">
        <table className="ia-table">
          <thead>
            <tr>
              <th>{t('批次名称')}</th>
              <th>{t('会员权益')}</th>
              <th>{t('授权消耗进度')}</th>
              <th>{t('未授权')}</th>
              <th>{t('未启用')}</th>
              <th>{t('单席有效期')}</th>
              <th>{t('有效期至')}</th>
              <th>{t('状态')}</th>
              {canManagePool && <th>{t('操作')}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const pct = computeCompletionPercent(b.used_seats, b.total_seats)
              const unauthorized = Math.max(0, b.total_seats - b.used_seats - (b.unactivated_count || 0))
              const effStatus = isExpiredSection ? 'expired' : b.effective_status || b.status
              return (
                <tr key={b.id} style={isExpiredSection ? { opacity: 0.78 } : undefined}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{b.batch_name}</div>
                    {b.notes && <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{b.notes}</div>}
                  </td>
                  <td>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {b.membership_tier === 'question-bank-vip' ? t('雅思题库 VIP') : b.membership_tier || t('题库 VIP')}
                    </span>
                  </td>
                  <td style={{ minWidth: 170 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span>
                        {t('已授权')} <strong>{b.used_seats}</strong> / {b.total_seats}
                      </span>
                      <span style={{ color: 'var(--text-tertiary)' }}>{pct}%</span>
                    </div>
                    <ProgressBar
                      percent={pct}
                      tone={isExpiredSection ? 'warning' : pct >= 90 ? 'danger' : pct >= 70 ? 'warning' : 'primary'}
                    />
                  </td>
                  <td style={{ fontWeight: 700, color: unauthorized > 0 && !isExpiredSection ? 'var(--primary)' : 'var(--text-tertiary)' }}>
                    {unauthorized}
                  </td>
                  <td>{b.unactivated_count || 0}</td>
                  <td>{b.duration_days} {t('天')}</td>
                  <td>{formatAdminDate(b.expires_at)}</td>
                  <td>
                    <StatusBadge
                      label={
                        effStatus === 'active'
                          ? '生效中'
                          : effStatus === 'exhausted'
                            ? '已用尽'
                            : effStatus === 'expired'
                              ? '已过期'
                              : '已停用'
                      }
                      tone={
                        effStatus === 'active'
                          ? 'success'
                          : effStatus === 'exhausted'
                            ? 'warning'
                            : 'neutral'
                      }
                    />
                  </td>
                  {canManagePool && (
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="ia-btn-link" onClick={() => openEditLic(b)}>
                          {t('编辑')}
                        </button>
                        {!isExpiredSection && (
                          <button
                            type="button"
                            className={`ia-btn-link ${b.status === 'active' ? 'danger' : ''}`}
                            onClick={() => handleToggleLicStatus(b)}
                          >
                            {b.status === 'active' ? t('停用') : t('启用')}
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )

    return (
      <div data-testid="license-pool-module" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Split Dual KPI Banner: 共享账号 (Blue) | 独占账号 (Green) */}
        <div className="ia-pool-split-banner" data-testid="license-pool-split-banner">
          <div className="ia-pool-banner-card shared">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#1D4ED8' }}>🌐 {t('共享账号')}</span>
              <span style={{ fontSize: 12, color: '#3B6FD8', fontWeight: 600 }}>
                {t(`活跃批次 ${poolSummary.shared.active_batches} 个`)}
              </span>
            </div>
            <div style={{ fontSize: 30, fontWeight: 800, color: '#1E3A8A', lineHeight: 1.1 }}>
              {poolSummary.shared.total}
              <span style={{ fontSize: 13, fontWeight: 500, color: '#4B6FA8', marginLeft: 6 }}>{t('总席位')}</span>
            </div>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13, color: '#334E7B', marginTop: 2 }}>
              <span>
                {t('已授权')} <strong style={{ color: '#1D4ED8' }}>{poolSummary.shared.authorized}</strong>
              </span>
              <span>
                {t('未授权')} <strong style={{ color: '#1A9D6D' }}>{poolSummary.shared.unauthorized}</strong>
              </span>
              <span>
                {t('未启用')} <strong style={{ color: '#6E7A90' }}>{poolSummary.shared.unactivated}</strong>
              </span>
            </div>
          </div>

          <div className="ia-pool-banner-card exclusive">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#117A53' }}>🔒 {t('独占账号')}</span>
              <span style={{ fontSize: 12, color: '#1A9D6D', fontWeight: 600 }}>
                {t(`活跃批次 ${poolSummary.exclusive.active_batches} 个`)}
              </span>
            </div>
            <div style={{ fontSize: 30, fontWeight: 800, color: '#0F5C3F', lineHeight: 1.1 }}>
              {poolSummary.exclusive.total}
              <span style={{ fontSize: 13, fontWeight: 500, color: '#3C7F65', marginLeft: 6 }}>{t('总席位')}</span>
            </div>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13, color: '#2B614C', marginTop: 2 }}>
              <span>
                {t('已授权')} <strong style={{ color: '#117A53' }}>{poolSummary.exclusive.authorized}</strong>
              </span>
              <span>
                {t('未授权')} <strong style={{ color: '#1A9D6D' }}>{poolSummary.exclusive.unauthorized}</strong>
              </span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="ia-card">
            <LoadingBlock label="加载账号池批次..." />
          </div>
        ) : (
          <>
            {/* Section 1: 🌐 共享账号 */}
            <div className="ia-card" data-testid="license-section-shared">
              <div className="ia-card-header">
                <div>
                  <div className="ia-card-title">🌐 {t('共享账号')}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    {t('机构全体教师可共同使用的授权账号池批次')}
                  </div>
                </div>
                {canManagePool && (
                  <button type="button" className="ia-btn ia-btn-primary ia-btn-sm" onClick={() => openCreateLic('shared')}>
                    ＋ {t('新增账号池批次')}
                  </button>
                )}
              </div>

              <div className="ia-card-body" style={{ paddingTop: 12 }}>
                {partitionedPool.sharedActive.length === 0 ? (
                  <EmptyState
                    title="暂无生效中的共享账号批次"
                    description={canManagePool ? '点击右上角新增共享账号池批次' : '请联系机构管理员分配共享账号额度'}
                  />
                ) : (
                  renderBatchTable(partitionedPool.sharedActive, false)
                )}

                {partitionedPool.sharedExpired.length > 0 && (
                  <div className="ia-dashed-accordion" data-testid="shared-expired-accordion">
                    <button
                      type="button"
                      className="ia-dashed-accordion-trigger"
                      onClick={() => setSharedExpiredOpen((v) => !v)}
                    >
                      <span>
                        {sharedExpiredOpen ? '▲' : '▼'} {t(`已过期批次（${partitionedPool.sharedExpired.length} 个）`)}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-tertiary)' }}>
                        {sharedExpiredOpen ? t('点击收起') : t('点击展开历史过期记录')}
                      </span>
                    </button>
                    {sharedExpiredOpen && (
                      <div style={{ borderTop: '1px dashed var(--border)', background: '#fff' }}>
                        {renderBatchTable(partitionedPool.sharedExpired, true)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Section 2: 🔒 独占账号 */}
            <div className="ia-card" data-testid="license-section-exclusive">
              <div className="ia-card-header">
                <div>
                  <div className="ia-card-title">🔒 {t('独占账号')}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    {t('仅限指定教师或专项班型独享的账号批次')}
                  </div>
                </div>
                {canManagePool && (
                  <button type="button" className="ia-btn ia-btn-default ia-btn-sm" onClick={() => openCreateLic('exclusive')}>
                    ＋ {t('新增独占批次')}
                  </button>
                )}
              </div>

              <div className="ia-card-body" style={{ paddingTop: 12 }}>
                {partitionedPool.exclusiveActive.length === 0 ? (
                  <EmptyState
                    title="暂无独占账号批次"
                    description="当前机构尚未配置独占账号池批次，可直接使用上方共享账号池为学生授权"
                  />
                ) : (
                  renderBatchTable(partitionedPool.exclusiveActive, false)
                )}

                {partitionedPool.exclusiveExpired.length > 0 && (
                  <div className="ia-dashed-accordion">
                    <button
                      type="button"
                      className="ia-dashed-accordion-trigger"
                      onClick={() => setExclusiveExpiredOpen((v) => !v)}
                    >
                      <span>
                        {exclusiveExpiredOpen ? '▲' : '▼'} {t(`已过期批次（${partitionedPool.exclusiveExpired.length} 个）`)}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-tertiary)' }}>
                        {exclusiveExpiredOpen ? t('点击收起') : t('点击展开历史过期记录')}
                      </span>
                    </button>
                    {exclusiveExpiredOpen && (
                      <div style={{ borderTop: '1px dashed var(--border)', background: '#fff' }}>
                        {renderBatchTable(partitionedPool.exclusiveExpired, true)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <AdminModal
          open={licModalOpen}
          title={editingLic ? '编辑账号池批次' : '新增授权账号批次'}
          onClose={() => setLicModalOpen(false)}
          footer={
            <>
              <button type="button" className="ia-btn ia-btn-default" onClick={() => setLicModalOpen(false)}>
                {t('取消')}
              </button>
              <button type="submit" form="lic-batch-form" className="ia-btn ia-btn-primary" disabled={saving}>
                {saving ? t('保存中...') : t('保存批次')}
              </button>
            </>
          }
        >
          <form id="lic-batch-form" onSubmit={handleSaveLic}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('批次名称')} *</label>
              <input
                className="ia-input"
                required
                value={licName}
                onChange={(e) => setLicName(e.target.value)}
                placeholder={t('例如：2026 秋季共享账号池 100 席')}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('账号池类型')}</label>
                <select
                  className="ia-select"
                  value={licPoolCategory}
                  onChange={(e) => setLicPoolCategory(e.target.value as 'shared' | 'exclusive')}
                >
                  <option value="shared">{t('共享账号 (Shared)')}</option>
                  <option value="exclusive">{t('独占账号 (Exclusive)')}</option>
                </select>
              </div>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('席位总数')} *</label>
                <input
                  className="ia-input"
                  type="number"
                  min={1}
                  required
                  value={licSeats}
                  onChange={(e) => setLicSeats(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('未启用席位')}</label>
                <input
                  className="ia-input"
                  type="number"
                  min={0}
                  value={licUnactivated}
                  onChange={(e) => setLicUnactivated(e.target.value)}
                />
              </div>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('单席授权天数')}</label>
                <input
                  className="ia-input"
                  type="number"
                  min={7}
                  value={licDays}
                  onChange={(e) => setLicDays(e.target.value)}
                />
              </div>
              <div className="ia-form-group">
                <label className="ia-form-label">{t('批次有效期至')}</label>
                <input
                  className="ia-input"
                  type="date"
                  value={licExpires}
                  onChange={(e) => setLicExpires(e.target.value)}
                />
              </div>
            </div>
            {propInstitutions.length > 0 && !editingLic && (
              <div className="ia-form-group">
                <label className="ia-form-label">{t('所属机构')}</label>
                <select className="ia-select" value={licInstId} onChange={(e) => setLicInstId(e.target.value)}>
                  <option value="">{t('当前选中机构')}</option>
                  {propInstitutions.map((inst) => (
                    <option key={inst.id} value={String(inst.id)}>
                      {inst.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="ia-form-group" style={{ marginBottom: 0 }}>
              <label className="ia-form-label">{t('备注')}</label>
              <textarea className="ia-textarea" rows={2} value={licNotes} onChange={(e) => setLicNotes(e.target.value)} />
            </div>
          </form>
        </AdminModal>
      </div>
    )
  }

  // ==================== VIEW 3: 模考额度管理 ====================
  return (
    <div data-testid="mock-quota-module">
      <div className="ia-kpi-grid">
        <KpiCard label="总模考次数额度" value={mqSummary.total} sub="全机构采购 / 分配次数总和" accentColor="#2B66FF" />
        <KpiCard
          label="已消耗模考次数"
          value={mqSummary.used}
          sub={`消耗进度 ${computeCompletionPercent(mqSummary.used, mqSummary.total)}%`}
          accentColor="#1A9D6D"
        />
        <KpiCard label="剩余可用次数" value={mqSummary.remaining} sub="优先扣减临近到期批次" accentColor="#D4940A" />
        <KpiCard
          label="生效批次 / 临期批次"
          value={`${mqSummary.activeCount} / ${mqSummary.expiringCount}`}
          sub="30 天内到期将自动提醒"
          accentColor={mqSummary.expiringCount > 0 ? '#D94040' : '#5B6B8A'}
        />
      </div>

      {mqSummary.expiringCount > 0 && (
        <div className="ia-warning-banner">
          <span>⚠️</span>
          <span>
            {t(`当前有 ${mqSummary.expiringCount} 个模考次数批次将在 30 天内到期，请合理安排班级模考消化额度。`)}
          </span>
        </div>
      )}

      <div className="ia-card">
        <div className="ia-card-header">
          <div>
            <div className="ia-card-title">{t('模考次数批次明细')}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
              {t('支持新增、调整额度上限与有效期，实时追踪全校模考消耗情况')}
            </div>
          </div>
          <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateMq}>
            ＋ {t('新增模考次数批次')}
          </button>
        </div>

        {loading ? (
          <LoadingBlock label="加载模考额度批次..." />
        ) : quotaBatches.length === 0 ? (
          <EmptyState
            title="暂无模考额度批次"
            description="点击「新增模考次数批次」为机构配置学校模考可用次数"
            action={
              <button type="button" className="ia-btn ia-btn-primary" onClick={openCreateMq}>
                ＋ {t('新增模考次数批次')}
              </button>
            }
          />
        ) : (
          <div className="ia-table-wrap">
            <table className="ia-table">
              <thead>
                <tr>
                  <th>{t('批次名称')}</th>
                  <th>{t('消耗进度')}</th>
                  <th>{t('剩余次数')}</th>
                  <th>{t('有效期至')}</th>
                  <th>{t('状态')}</th>
                  <th>{t('创建时间')}</th>
                  <th>{t('操作')}</th>
                </tr>
              </thead>
              <tbody>
                {quotaBatches.map((b) => {
                  const pct = computeCompletionPercent(b.used_quota, b.total_quota)
                  const remaining = Math.max(0, b.total_quota - b.used_quota)
                  return (
                    <tr key={b.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{b.batch_name}</div>
                        {b.notes && <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{b.notes}</div>}
                      </td>
                      <td style={{ minWidth: 200 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                          <span>
                            {b.used_quota} / {b.total_quota} 次
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <ProgressBar percent={pct} tone={pct >= 90 ? 'danger' : pct >= 70 ? 'warning' : 'success'} />
                      </td>
                      <td style={{ fontWeight: 700, color: remaining > 0 ? 'var(--primary)' : 'var(--text-tertiary)' }}>
                        {remaining} 次
                      </td>
                      <td>{formatAdminDate(b.expires_at)}</td>
                      <td>
                        <StatusBadge
                          label={
                            b.status === 'active'
                              ? '生效中'
                              : b.status === 'exhausted'
                                ? '已用尽'
                                : b.status === 'expired'
                                  ? '已过期'
                                  : '已停用'
                          }
                          tone={
                            b.status === 'active'
                              ? 'success'
                              : b.status === 'exhausted'
                                ? 'warning'
                                : 'neutral'
                          }
                        />
                      </td>
                      <td>{formatAdminDate(b.created_at)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="ia-btn-link" onClick={() => openEditMq(b)}>
                            {t('编辑')}
                          </button>
                          <button
                            type="button"
                            className={`ia-btn-link ${b.status === 'active' ? 'danger' : ''}`}
                            onClick={() => handleToggleMqStatus(b)}
                          >
                            {b.status === 'active' ? t('停用') : t('启用')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminModal
        open={mqModalOpen}
        title={editingMq ? '编辑模考次数批次' : '新增模考次数批次'}
        onClose={() => setMqModalOpen(false)}
        footer={
          <>
            <button type="button" className="ia-btn ia-btn-default" onClick={() => setMqModalOpen(false)}>
              {t('取消')}
            </button>
            <button type="submit" form="mq-batch-form" className="ia-btn ia-btn-primary" disabled={saving}>
              {saving ? t('保存中...') : t('保存批次')}
            </button>
          </>
        }
      >
        <form id="mq-batch-form" onSubmit={handleSaveMq}>
          <div className="ia-form-group">
            <label className="ia-form-label">{t('批次名称')} *</label>
            <input
              className="ia-input"
              required
              value={mqName}
              onChange={(e) => setMqName(e.target.value)}
              placeholder={t('例如：2026 Q4 全真模考 200 人次包')}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('模考总次数')} *</label>
              <input
                className="ia-input"
                type="number"
                min={1}
                required
                value={mqTotal}
                onChange={(e) => setMqTotal(e.target.value)}
              />
            </div>
            <div className="ia-form-group">
              <label className="ia-form-label">{t('有效截止日')}</label>
              <input
                className="ia-input"
                type="date"
                value={mqExpires}
                onChange={(e) => setMqExpires(e.target.value)}
              />
            </div>
          </div>
          {propInstitutions.length > 0 && !editingMq && (
            <div className="ia-form-group">
              <label className="ia-form-label">{t('所属机构')}</label>
              <select className="ia-select" value={mqInstId} onChange={(e) => setMqInstId(e.target.value)}>
                <option value="">{t('当前选中机构')}</option>
                {propInstitutions.map((inst) => (
                  <option key={inst.id} value={String(inst.id)}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="ia-form-group" style={{ marginBottom: 0 }}>
            <label className="ia-form-label">{t('备注说明')}</label>
            <textarea className="ia-textarea" rows={2} value={mqNotes} onChange={(e) => setMqNotes(e.target.value)} />
          </div>
        </form>
      </AdminModal>
    </div>
  )
}
