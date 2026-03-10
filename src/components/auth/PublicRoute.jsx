import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/store/authStore'

// WHY PublicRoute: Prevents logged-in users from seeing /login and /signup.
// Without this, a logged-in user could navigate to /login and see the form.
// It's a minor UX issue but also a trust signal — polished apps handle this.

export function PublicRoute() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-subtle">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}