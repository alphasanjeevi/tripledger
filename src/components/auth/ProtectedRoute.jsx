import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/store/authStore'

// WHY Outlet pattern: React Router v6's way to nest protected routes.
// ProtectedRoute wraps a group of routes in App.jsx.
// If authenticated → render the matched child route (via <Outlet />)
// If not → redirect to /login, preserving where they were trying to go.

export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth()

  // isLoading = session is undefined = still reading from localStorage.
  // Show nothing (or a spinner) to prevent flash of login page.
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-subtle">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading…</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    // state: { from } lets the login page redirect back after login
    return <Navigate to="/login" replace state={{ from: window.location.pathname }} />
  }

  return <Outlet />
}