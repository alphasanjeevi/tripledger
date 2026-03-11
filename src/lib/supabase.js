import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

console.log('Using URL:', supabaseUrl)
console.log('Key starts with:', supabaseAnonKey?.slice(0, 15))

// WHY check at startup: If env vars are missing, every Supabase call will fail
// with a cryptic error. Better to catch it here and surface a clear message.
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables.\n' +
    'Copy .env.example to .env.local and fill in your Supabase URL and anon key.\n' +
    'Find them at: Supabase Dashboard → Project Settings → API'
  )
}

// WHY singleton: createClient is expensive and maintains a WebSocket connection
// for Realtime. Creating multiple instances = multiple connections = chaos.
// Export one instance and import it everywhere.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // persistSession: true stores the session in localStorage automatically.
    // Users stay logged in across page refreshes.
    persistSession: true,
    // autoRefreshToken: Supabase JWTs expire after 1 hour.
    // This silently refreshes them in the background.
    autoRefreshToken: true,
    // detectSessionInUrl: required for OAuth redirects (Google login).
    // Supabase puts the session token in the URL hash after redirect.
    detectSessionInUrl: true,
  },
})

// ─── Typed helper constants ────────────────────────────────────────────────
// WHY: Centralising table names prevents typos that cause silent failures.
// 'expneses' would fail at runtime with no TypeScript to catch it.
export const TABLES = {
  PROFILES: 'profiles',
  GROUPS: 'groups',
  GROUP_MEMBERS: 'group_members',
  EXPENSES: 'expenses',
  EXPENSE_SPLITS: 'expense_splits',
  SETTLEMENTS: 'settlements',
  CURRENCY_RATES: 'currency_rates',
}

export const STORAGE = {
  AVATARS: 'avatars',
  RECEIPTS: 'receipts',
  GROUP_COVERS: 'group-covers',
}
