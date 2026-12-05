import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink-900">404</h1>
      <p className="text-sm text-ink-500">当前页面暂无内容，敬请期待~</p>
      <Link to="/" className="apple-pill-primary mt-1 px-6 py-2 text-sm">
        返回首页
      </Link>
    </div>
  )
}
