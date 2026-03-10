import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

// WHY this page exists:
// After Google OAuth, Supabase redirects to /auth/callback with a code in the URL.
// This page exchanges that code for a session, then redirects to the app.
// Without this, Google login would leave users stuck on a blank callback URL.

export function AuthCallbackPage() {
  const navigate = useNavigate()

  useEffect(() => {
    // exchangeCodeForSession reads the URL params and completes the OAuth flow.
    // On success, onAuthStateChange in AuthProvider fires and sets the session.
    supabase.auth.exchangeCodeForSession(window.location.href)
      .then(({ error }) => {
        if (error) {
          console.error('OAuth callback error:', error)
          navigate('/login?error=oauth_failed', { replace: true })
        } else {
          navigate('/dashboard', { replace: true })
        }
      })
  }, [navigate])

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-subtle">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-400">Signing you in…</p>
      </div>
    </div>
  )
}