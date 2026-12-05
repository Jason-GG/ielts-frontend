import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../../api/adminClient'
import type { AdminBranding } from '../../../types/admin'
import { LoadingBlock, StatusBadge, type ToastState } from '../components/AdminUI'

interface BrandingModuleProps {
  institutionId?: number | null
  onToast: (toast: ToastState) => void
  onBrandingSaved?: (branding: AdminBranding) => void
}

const DEFAULT_BRANDING: AdminBranding = {
  brand_name: '点对点教学管理平台',
  subtitle: '专业雅思机构与教师教务工作台',
  logo_url: '',
  favicon_url: '',
  footer_text: '© 点对点英语学习网 · 教学管理平台',
  custom_domain: '',
  sidebar_promo_enabled: false,
  sidebar_promo_title: '2026 雅思冲刺班招生中',
  sidebar_promo_desc: '名师 1v1 精批写作与口语模考，点击了解机构专属课程方案。',
  sidebar_promo_link: '',
  sidebar_promo_cta: '了解详情',
}

export function BrandingModule({ institutionId, onToast, onBrandingSaved }: BrandingModuleProps) {
  const [tab, setTab] = useState<'logo' | 'promo'>('logo')
  const [form, setForm] = useState<AdminBranding>(DEFAULT_BRANDING)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadBranding = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminApi.getBranding(institutionId)
      setForm({ ...DEFAULT_BRANDING, ...res })
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '加载品牌设置失败' })
    } finally {
      setLoading(false)
    }
  }, [institutionId, onToast])

  useEffect(() => {
    loadBranding()
  }, [loadBranding])

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await adminApi.updateBranding({
        ...form,
        institution_id: institutionId,
      })
      setForm({ ...DEFAULT_BRANDING, ...saved })
      onBrandingSaved?.(saved)
      onToast({ type: 'success', message: '品牌设置已保存并实时生效' })
    } catch (err) {
      onToast({ type: 'error', message: err instanceof Error ? err.message : '保存品牌设置失败' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="ia-card">
        <LoadingBlock label="加载品牌配置..." />
      </div>
    )
  }

  return (
    <div data-testid="branding-module">
      <div className="ia-card">
        <div className="ia-card-header">
          <div className="ia-seg-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'logo'}
              className={`ia-seg-tab ${tab === 'logo' ? 'active' : ''}`}
              onClick={() => setTab('logo')}
            >
              Logo 设置
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'promo'}
              className={`ia-seg-tab ${tab === 'promo' ? 'active' : ''}`}
              onClick={() => setTab('promo')}
            >
              侧栏宣传
            </button>
          </div>
          <StatusBadge label={form.sidebar_promo_enabled ? '侧栏宣传已开启' : '白标自定义'} tone="primary" />
        </div>

        <div
          className="ia-card-body"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          {/* Left: Form */}
          <form onSubmit={handleSave}>
            {tab === 'logo' ? (
              <>
                <div className="ia-form-group">
                  <label className="ia-form-label">品牌 / 机构平台名称 *</label>
                  <input
                    className="ia-input"
                    required
                    value={form.brand_name}
                    onChange={(e) => setForm((f) => ({ ...f, brand_name: e.target.value }))}
                    placeholder="例如：启航雅思教学管理平台"
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">副标题 / 品牌标语</label>
                  <input
                    className="ia-input"
                    value={form.subtitle}
                    onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                    placeholder="例如：专注高分突破的智能雅思教务系统"
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">Logo 图片 URL</label>
                  <input
                    className="ia-input"
                    value={form.logo_url}
                    onChange={(e) => setForm((f) => ({ ...f, logo_url: e.target.value }))}
                    placeholder="https://example.com/logo.png（留空显示默认图标）"
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">浏览器 Favicon URL</label>
                  <input
                    className="ia-input"
                    value={form.favicon_url}
                    onChange={(e) => setForm((f) => ({ ...f, favicon_url: e.target.value }))}
                    placeholder="https://example.com/favicon.ico"
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">页脚版权文字</label>
                  <input
                    className="ia-input"
                    value={form.footer_text}
                    onChange={(e) => setForm((f) => ({ ...f, footer_text: e.target.value }))}
                    placeholder="© 2026 启航雅思教育 · All Rights Reserved"
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">机构专属域名（白标 CNAME）</label>
                  <input
                    className="ia-input"
                    value={form.custom_domain}
                    onChange={(e) => setForm((f) => ({ ...f, custom_domain: e.target.value }))}
                    placeholder="例如：ielts.qihang-edu.com"
                  />
                </div>
              </>
            ) : (
              <>
                <div
                  className="ia-form-group"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: 'var(--primary-subtle)',
                    border: '1px solid var(--primary-light)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>启用侧栏宣传卡片</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      开启后将在教务平台左下角或学生侧边栏展示机构推广卡片
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.sidebar_promo_enabled}
                    onChange={(e) => setForm((f) => ({ ...f, sidebar_promo_enabled: e.target.checked }))}
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">宣传卡片标题</label>
                  <input
                    className="ia-input"
                    value={form.sidebar_promo_title}
                    onChange={(e) => setForm((f) => ({ ...f, sidebar_promo_title: e.target.value }))}
                    placeholder="例如：寒假雅思 7.5 封闭冲刺营"
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">宣传描述文案</label>
                  <textarea
                    className="ia-textarea"
                    rows={3}
                    value={form.sidebar_promo_desc}
                    onChange={(e) => setForm((f) => ({ ...f, sidebar_promo_desc: e.target.value }))}
                    placeholder="简明介绍课程亮点或咨询方式"
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">跳转链接 URL</label>
                  <input
                    className="ia-input"
                    value={form.sidebar_promo_link}
                    onChange={(e) => setForm((f) => ({ ...f, sidebar_promo_link: e.target.value }))}
                    placeholder="https://..."
                  />
                </div>

                <div className="ia-form-group">
                  <label className="ia-form-label">按钮文案</label>
                  <input
                    className="ia-input"
                    value={form.sidebar_promo_cta || ''}
                    onChange={(e) => setForm((f) => ({ ...f, sidebar_promo_cta: e.target.value }))}
                    placeholder="了解详情"
                  />
                </div>
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="ia-btn ia-btn-default" onClick={loadBranding} disabled={saving}>
                重置
              </button>
              <button type="submit" className="ia-btn ia-btn-primary" disabled={saving}>
                {saving ? '保存中...' : '保存品牌设置'}
              </button>
            </div>
          </form>

          {/* Right: Live Visual Preview Card */}
          <div
            style={{
              border: '1px solid var(--border-light)',
              borderRadius: 14,
              background: 'var(--bg-layout)',
              padding: 18,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>实时视觉预览</span>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                {form.custom_domain || 'deploy.ielts-platform.local'}
              </span>
            </div>

            {/* Browser Tab Bar Preview */}
            <div
              style={{
                background: '#e8e8ed',
                borderRadius: '10px 10px 0 0',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#F87171' }} />
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#FBBF24' }} />
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#34D399' }} />
              <div
                style={{
                  marginLeft: 8,
                  background: '#fff',
                  borderRadius: 6,
                  padding: '3px 10px',
                  fontSize: 11,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: 'var(--text-primary)',
                }}
              >
                <img
                  src={form.favicon_url || '/platform-icon.png'}
                  alt=""
                  style={{ width: 14, height: 14, borderRadius: 2, objectFit: 'contain' }}
                />
                <span>{form.brand_name || '教学管理平台'}</span>
              </div>
            </div>

            {/* Mock Shell Preview */}
            <div
              style={{
                background: '#fff',
                borderRadius: '0 0 10px 10px',
                border: '1px solid var(--border-light)',
                borderTop: 'none',
                display: 'grid',
                gridTemplateColumns: '175px 1fr',
                minHeight: 250,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  background: 'var(--bg-sidebar)',
                  borderRight: '1px solid var(--border-light)',
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 7,
                        background: form.logo_url ? 'var(--primary)' : 'transparent',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12,
                        fontWeight: 700,
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={form.logo_url || '/platform-icon.png'}
                        alt="logo"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: form.logo_url ? 'cover' : 'contain',
                        }}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {form.brand_name || '教学管理平台'}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {form.subtitle || '教务工作台'}
                      </div>
                    </div>
                  </div>
                  {['班级管理', '我的学生', '布置作业'].map((m, idx) => (
                    <div
                      key={m}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 6,
                        fontSize: 12,
                        marginBottom: 4,
                        background: idx === 0 ? 'var(--primary-light)' : 'transparent',
                        color: idx === 0 ? 'var(--primary)' : 'var(--text-secondary)',
                        fontWeight: idx === 0 ? 600 : 400,
                      }}
                    >
                      {m}
                    </div>
                  ))}
                </div>

                {form.sidebar_promo_enabled && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: 10,
                      borderRadius: 8,
                      background: 'var(--primary-bg)',
                      border: '1px solid var(--primary-light)',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)' }}>
                      {form.sidebar_promo_title || '机构宣传位'}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.45 }}>
                      {form.sidebar_promo_desc || '填写宣传说明文案'}
                    </div>
                    <div
                      style={{
                        marginTop: 6,
                        display: 'inline-block',
                        fontSize: 10,
                        fontWeight: 600,
                        color: '#fff',
                        background: 'var(--primary)',
                        padding: '2px 8px',
                        borderRadius: 999,
                      }}
                    >
                      {form.sidebar_promo_cta || '了解详情'}
                    </div>
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    欢迎使用 {form.brand_name || '教学管理平台'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {form.subtitle || '一站式机构与教师雅思教务平台'}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
                    <div style={{ background: 'var(--bg-layout)', borderRadius: 8, padding: 10 }}>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>活跃学员</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary)' }}>128</div>
                    </div>
                    <div style={{ background: 'var(--bg-layout)', borderRadius: 8, padding: 10 }}>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>作业完成率</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--success)' }}>92%</div>
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    borderTop: '1px solid var(--border-lighter)',
                    paddingTop: 8,
                    fontSize: 10,
                    color: 'var(--text-tertiary)',
                  }}
                >
                  {form.footer_text || '© 点对点英语学习网'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
