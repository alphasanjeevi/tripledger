import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { Toaster } from 'react-hot-toast'

import { AuthProvider } from '@/store/authStore'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PublicRoute } from '@/components/auth/PublicRoute'
import { InstallPrompt } from '@/components/ui/InstallPrompt'

// Pages
import { LoginPage } from '@/pages/LoginPage'
import { SignupPage } from '@/pages/SignupPage'
import { AuthCallbackPage } from '@/pages/AuthCallbackPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { GroupPage } from '@/pages/GroupPage'
import { JoinGroupPage } from '@/pages/JoinGroupPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// WHY QueryClient config:
// staleTime: data is "fresh" for 1 min — no refetch on every component mount.
// retry: only retry failed requests once (default 3 is too many for user-facing errors).
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,      // 1 minute
      retry: 1,
      refetchOnWindowFocus: false, // Don't refetch when user tabs back in — too aggressive
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* ── Public routes — redirect to dashboard if already logged in ── */}
            <Route element={<PublicRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
            </Route>

            {/* ── OAuth callback — handles Google redirect ── */}
            <Route path="/auth/callback" element={<AuthCallbackPage />} />

            {/* ── Join via invite link — accessible without auth, prompts login ── */}
            <Route path="/join/:token" element={<JoinGroupPage />} />

            {/* ── Protected routes — redirect to login if not authenticated ── */}
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/groups/:groupId" element={<GroupPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            {/* ── 404 ── */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>

        {/* Toast notifications — positioned top-right, auto-dismiss */}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              fontFamily: 'Geist, system-ui, sans-serif',
              fontSize: '14px',
              borderRadius: '8px',
            },
            success: {
              iconTheme: { primary: '#10b981', secondary: '#fff' },
            },
            error: {
              iconTheme: { primary: '#ef4444', secondary: '#fff' },
              duration: 5000, // Errors stay longer
            },
          }}
        />

        {/* PWA install prompt — shows on mobile when app is installable */}
        <InstallPrompt />
      </AuthProvider>

      {/* Only renders in development — shows query cache state */}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  )
}