import { useState } from 'react'
import { Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { formatCurrency, formatDateShort, cn } from '@/lib/utils'
import { useDeleteExpense } from '@/hooks/useExpenses'
import { useAuth } from '@/store/authStore'

export function ExpenseCard({ expense, baseCurrency, isAdmin }) {
  const { user } = useAuth()
  const { mutate: deleteExpense } = useDeleteExpense(expense.group_id)
  const [expanded, setExpanded] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const canDelete = isAdmin || expense.created_by === user?.id
  const category = expense.category

  function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      setTimeout(() => setConfirmDelete(false), 3000) // auto-reset after 3s
      return
    }
    deleteExpense(expense.id)
  }

  return (
    <div className={cn(
      'card overflow-hidden transition-all',
      expanded && 'shadow-card-hover'
    )}>
      {/* Main row */}
      <div
        className="flex items-center gap-3 p-3.5 cursor-pointer"
        onClick={() => setExpanded((v) => !v)}
      >
        {/* Category icon */}
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-base"
          style={{ background: (category?.color || '#94a3b8') + '20' }}
        >
          {category?.icon || '🏷️'}
        </div>

        {/* Description + meta */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 truncate">
            {expense.description}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-slate-400">
              {formatDateShort(expense.expense_date)}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-xs text-slate-500">
              {expense.paid_by_profile?.display_name?.split(' ')[0]} paid
            </span>
            {expense.split_type !== 'equal' && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-xs text-slate-400 capitalize">{expense.split_type}</span>
              </>
            )}
          </div>
        </div>

        {/* Amount */}
        <div className="text-right flex-shrink-0">
          <p className="text-sm font-bold text-slate-800 tabular-nums">
            {formatCurrency(expense.amount, expense.currency)}
          </p>
          {expense.currency !== baseCurrency && (
            <p className="text-[10px] text-slate-400 tabular-nums">
              ≈ {formatCurrency(expense.amount_in_base, baseCurrency)}
            </p>
          )}
        </div>

        {/* Expand arrow */}
        <div className="text-slate-300 flex-shrink-0">
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </div>

      {/* Expanded splits */}
      {expanded && (
        <div className="border-t border-slate-100 px-3.5 py-3 bg-slate-50 space-y-2 animate-fade-in">
          {/* Splits list */}
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            Split breakdown
          </p>
          {expense.expense_splits?.map((split) => (
            <div key={split.id} className="flex items-center gap-2">
              <Avatar
                name={split.profiles?.display_name}
                avatarUrl={split.profiles?.avatar_url}
                size="xs"
              />
              <span className="flex-1 text-xs text-slate-600">
                {split.profiles?.display_name}
              </span>
              {split.percentage != null && (
                <span className="text-xs text-slate-400 tabular-nums">
                  {split.percentage}%
                </span>
              )}
              <span className="text-xs font-semibold text-slate-700 tabular-nums">
                {formatCurrency(split.amount, baseCurrency)}
              </span>
            </div>
          ))}

          {/* Notes */}
          {expense.notes && (
            <p className="text-xs text-slate-500 italic border-t border-slate-200 pt-2 mt-2">
              "{expense.notes}"
            </p>
          )}

          {/* Delete button */}
          {canDelete && (
            <div className="flex justify-end pt-1">
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete() }}
                className={cn(
                  'flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all',
                  confirmDelete
                    ? 'bg-red-500 text-white'
                    : 'text-red-400 hover:bg-red-50'
                )}
              >
                <Trash2 size={12} />
                {confirmDelete ? 'Tap again to confirm' : 'Delete'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}