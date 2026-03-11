import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, LogOut, MapPin, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/authStore'
import { useGroups } from '@/hooks/useGroups'
import { GroupCard } from '@/components/groups/GroupCard'
import { CreateGroupModal } from '@/components/groups/CreateGroupModal'
import { Avatar } from '@/components/ui/Avatar'

function GroupCardSkeleton() {
  return (
    <div className="card p-4">
      <div className="flex items-start gap-3">
        <div className="skeleton w-10 h-10 rounded-xl flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-2/3 rounded" />
          <div className="skeleton h-3 w-1/2 rounded" />
          <div className="flex gap-2 mt-1">
            <div className="skeleton h-5 w-10 rounded" />
            <div className="skeleton h-5 w-16 rounded" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [showCreateModal, setShowCreateModal] = useState(false)

  const { data: groups, isLoading, isError, refetch } = useGroups()

  useEffect(() => {
    async function debug() {
      const { data: { session } } = await supabase.auth.getSession()
      console.log('Token:', session?.access_token?.slice(0, 30))
      
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/groups?select=*`, {
        headers: {
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${session?.access_token}`,
        }
      })
      console.log('Raw fetch status:', res.status)
      console.log('Raw fetch result:', await res.json())
    }
    debug()
  }, [])

  async function handleSignOut() {
    const { error } = await signOut()
    if (error) {
      toast.error('Failed to sign out')
    } else {
      navigate('/login', { replace: true })
    }
  }

  const activeGroups = groups?.filter((g) => g.status === 'active') ?? []
  const settledGroups = groups?.filter((g) => g.status === 'settled') ?? []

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
          <div className="flex items-center gap-1">
            <button onClick={() => navigate('/profile')} className="btn-ghost px-2 gap-2">
              <Avatar name={profile?.display_name} avatarUrl={profile?.avatar_url} size="xs" />
              <span className="text-sm text-slate-600 hidden sm:inline">
                {profile?.display_name?.split(' ')[0]}
              </span>
            </button>
            <button onClick={handleSignOut} className="btn-ghost text-slate-400 px-2">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* Page header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
              {profile?.display_name
                ? `Hey, ${profile.display_name.split(' ')[0]} 👋`
                : 'Your trips'}
            </h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {isLoading
                ? 'Loading…'
                : groups?.length
                ? `${activeGroups.length} active trip${activeGroups.length !== 1 ? 's' : ''}`
                : 'No trips yet'}
            </p>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="btn-primary">
            <Plus size={15} />
            <span className="hidden sm:inline">New trip</span>
            <span className="sm:hidden">New</span>
          </button>
        </div>

        {/* Error */}
        {isError && (
          <div className="card p-6 text-center mb-4">
            <p className="text-slate-500 text-sm mb-3">Failed to load your trips</p>
            <button onClick={() => refetch()} className="btn-secondary gap-2">
              <RefreshCw size={14} /> Try again
            </button>
          </div>
        )}

        {/* Loading skeletons */}
        {isLoading && (
          <div className="space-y-3">
            <GroupCardSkeleton />
            <GroupCardSkeleton />
            <GroupCardSkeleton />
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !isError && groups?.length === 0 && (
          <div className="card p-10 flex flex-col items-center text-center animate-fade-in">
            <div className="w-14 h-14 bg-brand-50 rounded-2xl flex items-center justify-center mb-4">
              <MapPin size={24} className="text-brand-400" />
            </div>
            <h2 className="font-semibold text-slate-800 mb-1">No trips yet</h2>
            <p className="text-slate-500 text-sm mb-5 max-w-xs leading-relaxed">
              Create your first trip group and invite friends to start tracking expenses together.
            </p>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary">
              <Plus size={15} /> Create a trip
            </button>
          </div>
        )}

        {/* Active groups */}
        {!isLoading && activeGroups.length > 0 && (
          <section className="mb-6 animate-fade-in">
            <div className="space-y-2">
              {activeGroups.map((group) => (
                <GroupCard key={group.id} group={group} />
              ))}
            </div>
          </section>
        )}

        {/* Settled groups */}
        {!isLoading && settledGroups.length > 0 && (
          <section className="animate-fade-in">
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Settled trips
            </h2>
            <div className="space-y-2">
              {settledGroups.map((group) => (
                <GroupCard key={group.id} group={group} />
              ))}
            </div>
          </section>
        )}
      </main>

      <CreateGroupModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />
    </div>
  )
}