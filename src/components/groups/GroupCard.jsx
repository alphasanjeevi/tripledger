import { useNavigate } from 'react-router-dom'
import { MapPin, Users, Calendar, CheckCircle2, ChevronRight } from 'lucide-react'
import { formatDateShort, formatCurrency } from '@/lib/utils'
import { cn } from '@/lib/utils'

// Deterministic color from group id — each card gets a unique accent
const CARD_ACCENTS = [
  { bg: 'bg-sky-50',     border: 'border-sky-200',    icon: 'text-sky-500',    dot: 'bg-sky-400' },
  { bg: 'bg-violet-50',  border: 'border-violet-200', icon: 'text-violet-500', dot: 'bg-violet-400' },
  { bg: 'bg-emerald-50', border: 'border-emerald-200',icon: 'text-emerald-500',dot: 'bg-emerald-400' },
  { bg: 'bg-amber-50',   border: 'border-amber-200',  icon: 'text-amber-500',  dot: 'bg-amber-400' },
  { bg: 'bg-rose-50',    border: 'border-rose-200',   icon: 'text-rose-500',   dot: 'bg-rose-400' },
  { bg: 'bg-cyan-50',    border: 'border-cyan-200',   icon: 'text-cyan-500',   dot: 'bg-cyan-400' },
]

function getAccent(id = '') {
  // Sum char codes to get a stable index — same group always gets same color
  const sum = id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return CARD_ACCENTS[sum % CARD_ACCENTS.length]
}

export function GroupCard({ group }) {
  const navigate = useNavigate()
  const accent = getAccent(group.id)
  const isSettled = group.status === 'settled'

  return (
    <button
      onClick={() => navigate(`/groups/${group.id}`)}
      className={cn(
        'w-full text-left card-hover border p-4 transition-all duration-200',
        'active:scale-[0.98]',
        isSettled && 'opacity-70'
      )}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={cn(
          'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
          accent.bg, accent.border, 'border'
        )}>
          {isSettled
            ? <CheckCircle2 size={18} className="text-emerald-500" />
            : <MapPin size={18} className={accent.icon} />
          }
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-800 text-sm truncate">
              {group.name}
            </h3>
            <ChevronRight size={14} className="text-slate-300 flex-shrink-0" />
          </div>

          {group.description && (
            <p className="text-xs text-slate-400 mt-0.5 truncate">{group.description}</p>
          )}

          {/* Meta row */}
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {/* Currency badge */}
            <span className="text-xs font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded font-mono">
              {group.base_currency}
            </span>

            {/* Role badge */}
            {group.userRole === 'admin' && (
              <span className="badge-blue text-[10px]">Admin</span>
            )}

            {/* Status badge */}
            {isSettled && (
              <span className="badge-green text-[10px]">Settled</span>
            )}

            {/* Dates */}
            {(group.start_date || group.end_date) && (
              <span className="flex items-center gap-1 text-xs text-slate-400">
                <Calendar size={11} />
                {group.start_date && formatDateShort(group.start_date)}
                {group.start_date && group.end_date && ' – '}
                {group.end_date && formatDateShort(group.end_date)}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  )
}