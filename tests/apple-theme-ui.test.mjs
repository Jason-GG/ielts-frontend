import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

test('src/index.css defines Multi-Color High-Science Light-Tech tokens and preserves Official CD IELTS .exam-shell intact', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'index.css'), 'utf8')

  for (const token of [
    '--color-brand-600: #0066ff',
    '--color-brand-500: #0284c7',
    '--color-brand-700: #0052cc',
    '--color-accent-500: #f97316',
    '--color-accent-600: #ea580c',
    '--color-mint-500: #10b981',
    '--color-violet-600: #7c3aed',
    '--color-cyan-500: #06b6d4',
    '--color-surface-alt: #f8fafc',
    '--color-ink-900: #0f1f3d',
    '--color-hairline: #e2e8f0',
    '.sci-grid-bg',
    '.sci-hero-glow',
    '.sci-banner',
    '.sci-banner-warm',
    '.sci-glass-card',
    '.sci-pill-accent',
    '.sci-pill-emerald',
    '.sci-pill-violet',
    '.apple-glass-nav',
    '.apple-glass-dropdown',
    '.apple-pill-primary',
    '.apple-pill-outline',
  ]) {
    assert.equal(css.includes(token), true, `src/index.css missing Multi-Color High-Science theme token/class: ${token}`)
  }

  for (const examToken of [
    '.exam-shell',
    '.exam-theme-high-contrast',
    '.exam-theme-yellow-on-black',
    '.exam-text-standard',
    '.exam-text-large',
    '.exam-text-xlarge',
    '.exam-highlight',
  ]) {
    assert.equal(css.includes(examToken), true, `src/index.css must preserve exam shell class: ${examToken}`)
  }
})

test('Header.tsx implements single-row frosted-glass nav, mobile drawer, and preserves all routes & actions', () => {
  const header = fs.readFileSync(path.join(ROOT, 'src', 'components', 'layout', 'Header.tsx'), 'utf8')

  for (const token of [
    'apple-glass-nav',
    'apple-glass-dropdown',
    'data-testid="link-teacher-platform"',
    'data-testid="btn-student-homework"',
    'data-testid="btn-mobile-menu"',
    'data-testid="mobile-nav-drawer"',
    '点对点英语学习网',
    '首页',
    '雅思语料库',
    '口语题库',
    '剑雅题库',
    '机经题库',
    '套题模考',
    '听阅自学营',
    '/corpus/listening',
    '/corpus/reading',
    '/corpus/listening-training',
    '/speaking',
    '/speaking/mock',
    '/bank/listening',
    '/bank/reading-a',
    '/bank/reading-g',
    '/bank/writing-a',
    '/bank/writing-g',
    '/bank/full-dictation',
    '/jijing',
    '/jijing/listening',
    '/jijing/reading',
    '/jijing/writing',
    '/sets/practice-a',
    '/sets/practice-g',
    '/sets/full-mock-a',
    '/sets/full-mock-g',
    '/sets/generate',
    '/sets/jijing-a',
    '/self-study-camp',
    '/admin',
    '教学管理平台',
    '机构/老师入驻',
    '我的作业',
  ]) {
    assert.equal(header.includes(token), true, `Header.tsx missing expected token/route: ${token}`)
  }
})

test('Layout.tsx supports full-bleed homepage and responsive constrained inner container', () => {
  const layout = fs.readFileSync(path.join(ROOT, 'src', 'components', 'layout', 'Layout.tsx'), 'utf8')
  assert.equal(layout.includes("location.pathname === '/'"), true)
  assert.equal(layout.includes('max-w-[1240px]'), true)
  assert.equal(layout.includes('px-[70px]'), false, 'Layout.tsx should not use rigid px-[70px] padding')
})

test('Home.tsx implements Apple editorial hero, color-blocked carousel, split band, and 2-up promo grid for all categories', () => {
  const home = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'Home.tsx'), 'utf8')

  for (const token of [
    'data-testid="home-hero"',
    'data-testid="home-live-stats"',
    'data-testid="home-editorial-carousel"',
    'data-testid="carousel-toggle-play"',
    'data-testid="carousel-dots"',
    'data-testid="home-split-feature"',
    'data-testid="home-promo-grid"',
    'getHomeSummary',
    '点对点雅思',
    'apple-pill-primary',
    'apple-pill-outline',
    '/corpus/listening',
    '/corpus/listening-training',
    '/bank/listening',
    '/bank/full-dictation',
    '/bank/reading-a',
    '/bank/reading-g',
    '/bank/writing-a',
    '/bank/writing-g',
    '/speaking',
    '/speaking/mock',
    '/jijing',
    '/jijing/listening',
    '/sets/full-mock-a',
    '/sets/generate',
    '/self-study-camp',
    '/admin',
  ]) {
    assert.equal(home.includes(token), true, `Home.tsx missing expected editorial section or route: ${token}`)
  }
})

test('Footer.tsx implements Apple-style #f5f5f7 footnotes and 5-column directory with real links', () => {
  const footer = fs.readFileSync(path.join(ROOT, 'src', 'components', 'layout', 'Footer.tsx'), 'utf8')

  for (const token of [
    'bg-surface-alt',
    'border-hairline',
    'lg:grid-cols-5',
    '剑雅题库',
    '雅思语料库',
    '口语备考',
    '机经题库',
    '套题模考',
    '自学与教学服务',
    '关于点对点',
    '粤ICP备14060018',
    'eric@itongzhuo.com',
    'to="/bank/listening"',
    'to="/corpus/listening"',
    'to="/speaking"',
    'to="/jijing"',
    'to="/sets/full-mock-a"',
    'to="/self-study-camp"',
    'to="/admin"',
  ]) {
    assert.equal(footer.includes(token), true, `Footer.tsx missing expected directory element: ${token}`)
  }
  assert.equal(footer.includes('bg-navy-900'), false, 'Footer.tsx should replace legacy dark navy background')
})

test('Site-wide High-Science theme removes legacy palettes and enforces zero heavy black slabs across student & admin UI', () => {
  const legacyPattern =
    /#(?:ff5a4e|e84b40|ff7d6b|ff8b82|fff5f4|232634|2b66ff|2d5cec|1a3fa8|eef3ff|f4f6fa|1a1d29|d32f2f|1e6a4b|1a5561|f1f6ce|8ec99a|562032|5d1d34|ff6384|fae55c|1d4ed8|1e40af|1e3a8a|2563eb)\b/i
  const blackSlabPattern = /\b(?:bg-obsidian|bg-ink-900|bg-ink-800|bg-navy-900)\b|#(?:1d1d1f|2d2d30|262629)\b/i

  const walk = (dir) => {
    const out = []
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) out.push(...walk(full))
      else if (/\.(tsx|ts|css)$/.test(entry.name)) out.push(full)
    }
    return out
  }

  const violations = []
  const blackViolations = []
  for (const file of walk(path.join(ROOT, 'src'))) {
    const src = fs.readFileSync(file, 'utf8')
    const match = src.match(legacyPattern)
    if (match) {
      violations.push(`${path.relative(ROOT, file)} -> ${match[0]}`)
    }
    const blackMatch = src.match(blackSlabPattern)
    if (blackMatch) {
      blackViolations.push(`${path.relative(ROOT, file)} -> ${blackMatch[0]}`)
    }
  }
  assert.deepEqual(violations, [], `Found leftover legacy theme hex colors: ${violations.join(', ')}`)
  assert.deepEqual(blackViolations, [], `Found forbidden dark/black slab classes or colors: ${blackViolations.join(', ')}`)

  // Verify Homepage promo tiles contain no dark theme slabs
  const home = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'Home.tsx'), 'utf8')
  assert.equal(home.includes("theme: 'dark'"), false, 'Home.tsx should not use heavy dark slabs')
  assert.equal(home.includes('sci-hero-glow'), true, 'Home.tsx should use high-science hero atmosphere')

  // Verify default exam chrome uses electric cobalt & cool slate while accessibility themes remain intact
  const indexCss = fs.readFileSync(path.join(ROOT, 'src', 'index.css'), 'utf8')
  assert.equal(indexCss.includes('--exam-accent: #0066ff'), true)
  assert.equal(indexCss.includes('--exam-text: #0f1f3d'), true)
})

test('Official platform-icon.png asset exists and is wired into favicon, Header, ExamTopBar, and Admin portal', () => {
  const iconPath = path.join(ROOT, 'public', 'platform-icon.png')
  assert.equal(fs.existsSync(iconPath), true, 'public/platform-icon.png must exist')
  const iconBytes = fs.readFileSync(iconPath)
  assert.deepEqual([...iconBytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'platform-icon.png must be a valid PNG')

  for (const relPath of [
    'index.html',
    'src/components/layout/Header.tsx',
    'src/components/exam/ExamTopBar.tsx',
    'src/pages/admin/AdminPlatformPage.tsx',
    'src/pages/admin/AdminLoginGate.tsx',
    'src/pages/admin/modules/BrandingModule.tsx',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8')
    assert.equal(src.includes('/platform-icon.png'), true, `${relPath} should wire /platform-icon.png`)
  }
})
