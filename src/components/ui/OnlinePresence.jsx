import { cn, getInitials } from '@/lib/utils'

// ─── OnlinePresence ────────────────────────────────────────────────────────────
// Shows avatar bubbles for other group members who are currently online.
// Receives `onlineUsers` from useGroupRealtime().
//
// WHY this matters: knowing teammates are active makes the app feel alive and
// signals that new expenses might appear soon — encouraging the real-time feel.

export function OnlinePresence({ onlineUsers = [] }) {
  if (onlineUsers.length === 0) return null

  const MAX_SHOWN = 4
  const shown     = onlineUsers.slice(0, MAX_SHOWN)
  const overflow  = onlineUsers.length - MAX_SHOWN

  return (
    <div className="flex items-center gap-1.5">
      {/* Pulse dot */}
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>

      {/* Avatar stack */}
      <div className="flex -space-x-1.5">
        {shown.map((u) => (
          <div
            key={u.user_id}
            title={`${u.display_name} is viewing`}
            className={cn(
              'w-5 h-5 rounded-full ring-2 ring-white',
              'bg-gradient-to-br from-brand-400 to-brand-600',
              'flex items-center justify-center text-white font-bold',
              'text-[8px] uppercase'
            )}
          >
            {getInitials(u.display_name)}
          </div>
        ))}
        {overflow > 0 && (
          <div className="w-5 h-5 rounded-full ring-2 ring-white bg-slate-200 flex items-center justify-center text-[8px] text-slate-500 font-bold">
            +{overflow}
          </div>
        )}
      </div>

      <span className="text-[10px] text-emerald-600 font-medium">
        {onlineUsers.length === 1
          ? `${shown[0].display_name.split(' ')[0]} is here`
          : `${onlineUsers.length} online`}
      </span>
    </div>
  )
}