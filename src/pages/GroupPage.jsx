import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, MapPin, Users, Copy, Settings, Loader2 } from 'lucide-react'
import { useGroup, useGroupMembers } from '@/hooks/useGroups'
import { useAuth } from '@/store/authStore'
import { Avatar } from '@/components/ui/Avatar'
import { InviteLinkBox } from '@/components/groups/InviteLinkBox'
import { formatDate, cn } from '@/lib/utils'

// Loading skeleton
function GroupPageSkeleton() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
      <div className="skeleton h-6 w-48 rounded" />
      <div className="skeleton h-4 w-32 rounded" />
      <div className="card p-4 space-y-3">
        <div className="skeleton h-4 w-24 rounded" />
        <div className="skeleton h-4 w-full rounded" />
        <div className="skeleton h-4 w-3/4 rounded" />
      </div>
    </div>
  )
}

export function GroupPage() {
  const { groupId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const { data: group, isLoading: groupLoading } = useGroup(groupId)
  const { data: members, isLoading: membersLoading } = useGroupMembers(groupId)

  const isLoading = groupLoading || membersLoading

  // Find current user's role in this group
  const myMembership = members?.find((m) => m.profiles.id === user?.id)
  const isAdmin = myMembership?.role === 'admin'

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-subtle">
        <header className="bg-white border-b border-slate-100 h-14 flex items-center px-4">
          <div className="skeleton h-4 w-24 rounded" />
        </header>
        <GroupPageSkeleton />
      </div>
    )
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-surface-subtle flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-500 text-sm mb-3">Group not found</p>
          <Link to="/dashboard" className="btn-secondary inline-flex">Back to dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-subtle">
      {/* Nav */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <button onClick={() => navigate('/dashboard')} className="btn-ghost px-2 -ml-2">
            <ArrowLeft size={16} />
            <span className="text-sm">Trips</span>
          </button>
          {isAdmin && (
            <button className="btn-ghost px-2 text-slate-400">
              <Settings size={15} />
            </button>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">

        {/* Group header card */}
        <div className="card p-5">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-12 h-12 bg-brand-50 rounded-2xl flex items-center justify-center flex-shrink-0">
              <MapPin size={22} className="text-brand-500" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-slate-900 text-lg leading-tight">{group.name}</h1>
              {group.description && (
                <p className="text-slate-500 text-sm mt-0.5">{group.description}</p>
              )}
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-mono">
                  {group.base_currency}
                </span>
                <span className={cn(
                  'badge',
                  group.status === 'settled' ? 'badge-green' : 'badge-blue'
                )}>
                  {group.status === 'settled' ? 'Settled' : 'Active'}
                </span>
                {isAdmin && <span className="badge-slate">Admin</span>}
              </div>
            </div>
          </div>

          {/* Trip dates */}
          {(group.start_date || group.end_date) && (
            <div className="text-xs text-slate-400 mb-4">
              📅 {group.start_date && formatDate(group.start_date)}
              {group.start_date && group.end_date && ' — '}
              {group.end_date && formatDate(group.end_date)}
            </div>
          )}

          {/* Invite link */}
          {isAdmin && group.status === 'active' && (
            <InviteLinkBox inviteToken={group.invite_token} />
          )}
        </div>

        {/* Members card */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
              <Users size={14} className="text-slate-400" />
              Members ({members?.length ?? 0})
            </h2>
          </div>
          <div className="space-y-2">
            {members?.map((member) => (
              <div key={member.id} className="flex items-center gap-3">
                <Avatar
                  name={member.profiles.display_name}
                  avatarUrl={member.profiles.avatar_url}
                  size="sm"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 truncate">
                    {member.profiles.display_name}
                    {member.profiles.id === user?.id && (
                      <span className="text-slate-400 font-normal"> (you)</span>
                    )}
                  </p>
                </div>
                {member.role === 'admin' && (
                  <span className="badge-blue text-[10px]">Admin</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Expenses section — coming next */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-slate-800 text-sm">Expenses</h2>
          </div>
          <div className="text-center py-8">
            <p className="text-slate-400 text-sm">No expenses yet</p>
            <p className="text-slate-300 text-xs mt-1">Expense entry coming next</p>
          </div>
        </div>

      </main>
    </div>
  )
}