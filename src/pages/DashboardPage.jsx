import { useAuth } from '@/store/authStore'
import { MapPin, LogOut, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

// Stub page — we'll build this out fully in the next step (groups list + create group)
export function DashboardPage() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    const { error } = await signOut()
    if (error) {
      toast.error('Failed to sign out')
    } else {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="min-h-screen bg-surface-subtle">
      {/* Top nav */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-brand-500 rounded-md flex items-center justify-center">
              <MapPin size={12} className="text-white" strokeWidth={2.5} />
            </div>
            <span className="font-semibold text-slate-800 tracking-tight text-sm">TripLedger</span>
          </div>
          <button onClick={handleSignOut} className="btn-ghost text-slate-500">
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </header>

      <main className="page-container">
        {/* Welcome */}
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-slate-900">
            {profile?.display_name ? `Hey, ${profile.display_name.split(' ')[0]} 👋` : 'Your Trips'}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">Track and settle group expenses</p>
        </div>

        {/* Empty state */}
        <div className="card p-10 flex flex-col items-center text-center animate-fade-in">
          <div className="w-14 h-14 bg-brand-50 rounded-full flex items-center justify-center mb-4">
            <MapPin size={24} className="text-brand-400" />
          </div>
          <h2 className="font-semibold text-slate-800 mb-1">No trips yet</h2>
          <p className="text-slate-500 text-sm mb-5 max-w-xs">
            Create your first trip group and invite friends to start tracking expenses together.
          </p>
          <button className="btn-primary">
            <Plus size={15} />
            Create a trip
          </button>
        </div>
      </main>
    </div>
  )
}