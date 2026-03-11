import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { MapPin, Loader2, Users } from 'lucide-react'
import { supabase, TABLES } from '@/lib/supabase'
import { useAuth } from '@/store/authStore'
import { useJoinGroup } from '@/hooks/useGroups'

export function JoinGroupPage() {
  const { token } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { mutateAsync: joinGroup } = useJoinGroup()

  const [groupPreview, setGroupPreview] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(true)
  const [previewError, setPreviewError] = useState(null)
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    async function fetchPreview() {
      const { data, error } = await supabase
        .from(TABLES.GROUPS)
        .select('id, name, description, base_currency, status')
        .eq('invite_token', token)
        .single()

      if (error || !data) {
        setPreviewError('This invite link is invalid or has expired.')
      } else {
        setGroupPreview(data)
      }
      setPreviewLoading(false)
    }
    if (token) fetchPreview()
  }, [token])

  async function handleJoin() {
    setJoining(true)
    try {
      await joinGroup(token)
      navigate(`/groups/${groupPreview.id}`, { replace: true })
    } catch {
      setJoining(false)
    }
  }

  if (authLoading || previewLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-subtle">
        <Loader2 size={24} className="animate-spin text-brand-400" />
      </div>
    )
  }

  if (previewError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-subtle px-4">
        <div className="card p-8 w-full max-w-sm text-center">
          <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-3">
            <span className="text-2xl">🔗</span>
          </div>
          <h1 className="font-semibold text-slate-800 mb-1">Invalid invite link</h1>
          <p className="text-slate-500 text-sm mb-4">{previewError}</p>
          <Link to="/dashboard" className="btn-secondary inline-flex">Go to dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-subtle flex flex-col">
      <div className="flex items-center gap-2 p-6">
        <div className="w-7 h-7 bg-brand-500 rounded-lg flex items-center justify-center">
          <MapPin size={14} className="text-white" strokeWidth={2.5} />
        </div>
        <span className="font-semibold text-slate-800 tracking-tight">TripLedger</span>
      </div>

      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <div className="card p-6 text-center">
            <div className="w-14 h-14 bg-brand-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <MapPin size={24} className="text-brand-500" />
            </div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">You're invited to</p>
            <h1 className="text-xl font-bold text-slate-900 mb-1">{groupPreview.name}</h1>
            {groupPreview.description && (
              <p className="text-sm text-slate-500 mb-3">{groupPreview.description}</p>
            )}
            <div className="flex items-center justify-center gap-2 mb-6">
              <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-mono">
                {groupPreview.base_currency}
              </span>
              {groupPreview.status === 'settled' && <span className="badge-green">Settled</span>}
            </div>

            {!isAuthenticated ? (
              <div className="space-y-2">
                <p className="text-sm text-slate-500 mb-3">Sign in to join this trip</p>
                <Link to="/login" state={{ from: `/join/${token}` }} className="btn-primary w-full inline-flex">
                  Sign in to join
                </Link>
                <Link to="/signup" state={{ from: `/join/${token}` }} className="btn-secondary w-full inline-flex">
                  Create account
                </Link>
              </div>
            ) : (
              <button
                onClick={handleJoin}
                disabled={joining || groupPreview.status === 'settled'}
                className="btn-primary w-full"
              >
                {joining && <Loader2 size={15} className="animate-spin" />}
                <Users size={15} />
                {joining ? 'Joining…' : 'Join this trip'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}