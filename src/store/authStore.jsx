import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

// WHY Context for auth (not React Query):
// Auth state is global and synchronous — every component needs to know
// "is someone logged in?" instantly without a loading state.
// React Query is for server data; auth session is client state.

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined)
  // undefined = "we haven't checked yet" (shows loading spinner)
  // null      = "checked, no session" (redirect to login)
  // object    = "checked, user is logged in" (show app)
  // This 3-state pattern prevents the flash of login page on refresh.

  const [profile, setProfile] = useState(null)
  const [loadingProfile, setLoadingProfile] = useState(false)

  useEffect(() => {
    // Step 1: Get the current session immediately on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })

    // Step 2: Subscribe to future auth changes
    // This fires on: login, logout, token refresh, OAuth redirect
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session)
      }
    )

    // Cleanup: unsubscribe when component unmounts
    return () => subscription.unsubscribe()
  }, [])

  // Fetch profile whenever session changes (login/logout)
  useEffect(() => {
    if (session?.user) {
      fetchProfile(session.user.id)
    } else {
      setProfile(null)
    }
  }, [session])

  async function fetchProfile(userId) {
    setLoadingProfile(true)
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (!error) setProfile(data)
    setLoadingProfile(false)
  }

  // ─── Auth actions ────────────────────────────────────────────────────────
  async function signUp({ email, password, displayName }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // This populates raw_user_meta_data in auth.users,
        // which our handle_new_user trigger reads to set display_name
        data: { full_name: displayName },
      },
    })
    return { data, error }
  }

  async function signIn({ email, password }) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    return { data, error }
  }

  async function signInWithGoogle() {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // redirectTo: where Supabase sends the user after Google auth.
        // window.location.origin = 'http://localhost:5173' in dev,
        // your production URL in prod — no hardcoding needed.
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    return { data, error }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    return { error }
  }

  async function updateProfile(updates) {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', session.user.id)
      .select()
      .single()

    if (!error) setProfile(data)
    return { data, error }
  }

  const value = {
    // State
    session,
    user: session?.user ?? null,
    profile,
    loadingProfile,
    // Derived helpers
    isAuthenticated: !!session,
    isLoading: session === undefined, // still checking
    // Actions
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    updateProfile,
    refreshProfile: () => session?.user && fetchProfile(session.user.id),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Custom hook — always use this, never useContext(AuthContext) directly
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within <AuthProvider>')
  }
  return ctx
}