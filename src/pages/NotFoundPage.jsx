import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-subtle px-4">
      <div className="text-center">
        <p className="text-5xl font-bold text-slate-200 mb-4">404</p>
        <h1 className="text-lg font-semibold text-slate-800 mb-2">Page not found</h1>
        <p className="text-slate-500 text-sm mb-6">The page you're looking for doesn't exist.</p>
        <Link to="/dashboard" className="btn-primary inline-flex">
          Go to dashboard
        </Link>
      </div>
    </div>
  )
}