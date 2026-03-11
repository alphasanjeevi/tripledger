import { useState } from 'react'
import { CheckCircle2, ChevronDown, ChevronUp, Clock, ArrowRight, Loader2 } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import {
  computeBalances,
  simplifyDebts,
  useSettlements,
  useRecordSettlement,
  useMarkGroupSettled,
} from '@/hooks/useSettlements'
import { useAuth } from '@/store/authStore'

export function SettlementScreen({ group, members, expenses }) {
  const { user } = useAuth()
  const groupId = group.id
  const currency = group.base_currency

  const { data: recordedSettlements = [], isLoading } = useSettlements(groupId)
  const { mutateAsync: recordSettlement } = useRecordSettlement(groupId)
  const { mutate: markSettled, isPending: markingSettled } = useMarkGroupSettled(groupId)

  const [confirmSettle, setConfirmSettle] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [paying, setPaying] = useState(null) // txn id being confirmed

  // Build member lookup map for simplifyDebts
  const memberMap = {}
  members.forEach((m) => { memberMap[m.profiles.id] = m.profiles })

  // Compute live balances from cached expenses
  const balances = computeBalances(members, expenses ?? [])

  // Adjust balances for already-recorded settlements
  const adjustedBalances = { ...balances }
  recordedSettlements.forEach((s) => {
    const paidBy = s.paid_by
    const paidTo = s.paid_to
    const amount = parseFloat(s.amount)
    if (adjustedBalances[paidBy] !== undefined) adjustedBalances[paidBy] += amount
    if (adjustedBalances[paidTo] !== undefined) adjustedBalances[paidTo] -= amount
  })

  // Get simplified transactions
  const transactions = simplifyDebts(adjustedBalances, memberMap)

  const isFullySettled = transactions.length === 0
  const isAdmin = members.find((m) => m.profiles.id === user?.id)?.role === 'admin'

  async function handleMarkPaid(txn) {
    if (paying === txn.id) {
      // Second tap — confirm
      setPaying(null)
      await recordSettlement({
        paid_by: txn.from,
        paid_to: txn.to,
        amount: txn.amount,
        currency,
      })
    } else {
      // First tap — arm
      setPaying(txn.id)
      setTimeout(() => setPaying(null), 4000) // auto-disarm after 4s
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-3 animate-pulse">
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-16 rounded-2xl" />
        <div className="skeleton h-16 rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="space-y-4">

      {/* ── Balances overview ── */}
      <div className="card p-4">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          Balances
        </h3>
        <div className="space-y-2.5">
          {members.map((m) => {
            const balance = adjustedBalances[m.profiles.id] ?? 0
            const isMe = m.profiles.id === user?.id
            return (
              <div key={m.profiles.id} className="flex items-center gap-2.5">
                <Avatar
                  name={m.profiles.display_name}
                  avatarUrl={m.profiles.avatar_url}
                  size="sm"
                />
                <span className="flex-1 text-sm text-slate-700 truncate">
                  {m.profiles.display_name}
                  {isMe && <span className="text-slate-400"> (you)</span>}
                </span>
                <div className="text-right">
                  {Math.abs(balance) < 0.01 ? (
                    <span className="text-xs font-medium text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 size={12} /> Settled
                    </span>
                  ) : balance > 0 ? (
                    <div>
                      <p className="text-xs font-semibold text-emerald-600 tabular-nums">
                        +{formatCurrency(balance, currency)}
                      </p>
                      <p className="text-[10px] text-slate-400">gets back</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-semibold text-red-500 tabular-nums">
                        -{formatCurrency(Math.abs(balance), currency)}
                      </p>
                      <p className="text-[10px] text-slate-400">owes</p>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Suggested payments ── */}
      <div>
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          {isFullySettled ? 'All settled up' : 'Suggested payments'}
        </h3>

        {isFullySettled ? (
          <div className="card p-6 text-center">
            <div className="text-3xl mb-2">🎉</div>
            <p className="text-sm font-semibold text-slate-700">Everyone's even!</p>
            <p className="text-xs text-slate-400 mt-1">
              No payments needed for this trip.
            </p>
            {isAdmin && group.status === 'active' && (
              <button
                onClick={() => {
                  if (!confirmSettle) {
                    setConfirmSettle(true)
                    setTimeout(() => setConfirmSettle(false), 4000)
                    return
                  }
                  markSettled()
                }}
                disabled={markingSettled}
                className={cn(
                  'mt-4 btn-primary text-sm',
                  confirmSettle && 'bg-emerald-500 hover:bg-emerald-600'
                )}
              >
                {markingSettled
                  ? <><Loader2 size={13} className="animate-spin" /> Closing trip…</>
                  : confirmSettle
                    ? '✓ Confirm close trip'
                    : 'Close this trip'
                }
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.map((txn) => {
              const isMyPayment = txn.from === user?.id
              const isArmed = paying === txn.id

              return (
                <div
                  key={txn.id}
                  className={cn(
                    'card p-4 transition-all',
                    isMyPayment && 'border-brand-200 bg-brand-50/40',
                    isArmed && 'border-emerald-300 bg-emerald-50'
                  )}
                >
                  {/* Payment row */}
                  <div className="flex items-center gap-3">
                    {/* From */}
                    <div className="flex flex-col items-center gap-1 min-w-0">
                      <Avatar
                        name={txn.fromProfile?.display_name}
                        avatarUrl={txn.fromProfile?.avatar_url}
                        size="sm"
                      />
                      <span className="text-[10px] text-slate-500 truncate max-w-[56px] text-center leading-tight">
                        {txn.fromProfile?.display_name?.split(' ')[0]}
                        {txn.from === user?.id && ' (you)'}
                      </span>
                    </div>

                    {/* Arrow + amount */}
                    <div className="flex-1 flex flex-col items-center gap-0.5">
                      <p className="text-sm font-bold text-slate-800 tabular-nums">
                        {formatCurrency(txn.amount, currency)}
                      </p>
                      <div className="flex items-center gap-1 text-slate-300">
                        <div className="h-px w-8 bg-slate-200" />
                        <ArrowRight size={12} className="text-slate-400" />
                        <div className="h-px w-8 bg-slate-200" />
                      </div>
                      <p className="text-[10px] text-slate-400">pays</p>
                    </div>

                    {/* To */}
                    <div className="flex flex-col items-center gap-1 min-w-0">
                      <Avatar
                        name={txn.toProfile?.display_name}
                        avatarUrl={txn.toProfile?.avatar_url}
                        size="sm"
                      />
                      <span className="text-[10px] text-slate-500 truncate max-w-[56px] text-center leading-tight">
                        {txn.toProfile?.display_name?.split(' ')[0]}
                        {txn.to === user?.id && ' (you)'}
                      </span>
                    </div>
                  </div>

                  {/* Mark paid button — only visible to the payer or admin */}
                  {(isMyPayment || isAdmin) && group.status === 'active' && (
                    <button
                      onClick={() => handleMarkPaid(txn)}
                      className={cn(
                        'w-full mt-3 py-2 rounded-xl text-xs font-semibold transition-all',
                        isArmed
                          ? 'bg-emerald-500 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:border-brand-300 hover:text-brand-600'
                      )}
                    >
                      {isArmed ? '✓ Confirm payment received' : 'Mark as paid'}
                    </button>
                  )}
                </div>
              )
            })}

            {/* Close trip button */}
            {isAdmin && group.status === 'active' && (
              <button
                onClick={() => {
                  if (!confirmSettle) {
                    setConfirmSettle(true)
                    setTimeout(() => setConfirmSettle(false), 4000)
                    return
                  }
                  markSettled()
                }}
                disabled={markingSettled}
                className={cn(
                  'w-full py-3 rounded-xl text-xs font-medium border transition-all mt-2',
                  confirmSettle
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-500'
                )}
              >
                {markingSettled
                  ? 'Closing…'
                  : confirmSettle
                    ? '✓ Tap again to close trip'
                    : 'Close & archive trip'
                }
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Settlement history ── */}
      {recordedSettlements.length > 0 && (
        <div>
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center justify-between w-full mb-2"
          >
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Payment history ({recordedSettlements.length})
            </h3>
            {showHistory
              ? <ChevronUp size={13} className="text-slate-400" />
              : <ChevronDown size={13} className="text-slate-400" />
            }
          </button>

          {showHistory && (
            <div className="space-y-2 animate-fade-in">
              {recordedSettlements.map((s) => (
                <div key={s.id} className="card p-3.5 flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 size={14} className="text-emerald-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-700">
                      {s.payer?.display_name?.split(' ')[0]} → {s.payee?.display_name?.split(' ')[0]}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                      <Clock size={9} />
                      {formatDate(s.settled_at)}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-emerald-600 tabular-nums">
                    {formatCurrency(s.amount, currency)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}