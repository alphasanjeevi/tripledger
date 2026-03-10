import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Loader2, Mail, Lock, MapPin } from 'lucide-react'

import { useAuth } from '@/store/authStore'
import { cn } from '@/lib/utils'

// Zod schema — validation rules live here, not scattered in JSX
const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export function LoginPage() {
  const { signIn, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [googleLoading, setGoogleLoading] = useState(false)

  // Where to go after login — if user was redirected from a protected page,
  // send them back there. Otherwise, go to dashboard.
  const from = location.state?.from || '/dashboard'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  })

  async function onSubmit(values) {
    const { error } = await signIn(values)
    if (error) {
      // Map Supabase error codes to user-friendly messages
      if (error.message.includes('Invalid login credentials')) {
        toast.error('Incorrect email or password')
      } else if (error.message.includes('Email not confirmed')) {
        toast.error('Please confirm your email before logging in')
      } else {
        toast.error(error.message)
      }
      return
    }
    // Don't toast on success — the redirect IS the success feedback
    navigate(from, { replace: true })
  }

  async function handleGoogleLogin() {
    setGoogleLoading(true)
    const { error } = await signInWithGoogle()
    if (error) {
      toast.error('Google sign-in failed. Please try again.')
      setGoogleLoading(false)
    }
    // On success: browser redirects to Google, then to /auth/callback.
    // No need to setGoogleLoading(false) — page navigates away.
  }

  return (
    <div className="min-h-screen bg-surface-subtle flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 p-6">
        <div className="w-7 h-7 bg-brand-500 rounded-lg flex items-center justify-center">
          <MapPin size={14} className="text-white" strokeWidth={2.5} />
        </div>
        <span className="font-semibold text-slate-800 tracking-tight">TripLedger</span>
      </div>

      {/* Form container */}
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
              Welcome back
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Sign in to your TripLedger account
            </p>
          </div>

          {/* Google OAuth button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading || isSubmitting}
            className={cn(
              'btn-secondary w-full mb-4',
              (googleLoading || isSubmitting) && 'opacity-50 cursor-not-allowed'
            )}
          >
            {googleLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              // Google's SVG icon — inline to avoid external image dependency
              <svg width="16" height="16" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            {googleLoading ? 'Redirecting…' : 'Continue with Google'}
          </button>

          {/* Divider */}
          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-surface-subtle px-3 text-slate-400">or continue with email</span>
            </div>
          </div>

          {/* Email/password form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className={cn('input pl-9', errors.email && 'input-error')}
                  {...register('email')}
                />
              </div>
              {errors.email && (
                <p className="error-msg">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label mb-0" htmlFor="password">Password</label>
                {/* Forgot password — Phase 4 feature, placeholder for now */}
                <span className="text-xs text-brand-500 cursor-pointer hover:text-brand-600">
                  Forgot password?
                </span>
              </div>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className={cn('input pl-9', errors.password && 'input-error')}
                  {...register('password')}
                />
              </div>
              {errors.password && (
                <p className="error-msg">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || googleLoading}
              className="btn-primary w-full"
            >
              {isSubmitting && <Loader2 size={15} className="animate-spin" />}
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            Don't have an account?{' '}
            <Link to="/signup" className="text-brand-500 hover:text-brand-600 font-medium">
              Sign up free
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}