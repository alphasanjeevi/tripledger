import { useState, useEffect } from 'react'
import { cn, roundMoney, formatCurrency } from '@/lib/utils'
import { Avatar } from '@/components/ui/Avatar'
import { AlertCircle } from 'lucide-react'

const SPLIT_TYPES = [
  { id: 'equal',      label: 'Equal',      desc: 'Split evenly' },
  { id: 'exact',      label: 'Exact',      desc: 'Set amounts' },
  { id: 'percentage', label: '%',          desc: 'By percent' },
  { id: 'treat',      label: 'Treat',      desc: 'One pays all' },
]

export function SplitSelector({
  members,       // array of { id, display_name, avatar_url }
  amount,        // total expense amount (number)
  currency,      // currency string e.g. 'INR'
  splitType,
  onSplitTypeChange,
  selectedMembers,     // for equal: which members are included
  onSelectedMembersChange,
  exactAmounts,        // { [userId]: number }
  onExactAmountsChange,
  percentages,         // { [userId]: number }
  onPercentagesChange,
  treatedBy,           // userId who is treating
  onTreatedByChange,
  paidBy,              // userId who paid (needed for treat)
}) {
  // Validation state
  const [exactError, setExactError] = useState('')
  const [pctError, setPctError] = useState('')

  // Validate exact amounts sum
  useEffect(() => {
    if (splitType !== 'exact') { setExactError(''); return }
    const sum = selectedMembers.reduce((acc, id) => acc + (exactAmounts[id] || 0), 0)
    const diff = Math.abs(roundMoney(sum - amount))
    if (diff > 0.01) {
      setExactError(`Sum is ${formatCurrency(sum, currency)} — must equal ${formatCurrency(amount, currency)}`)
    } else {
      setExactError('')
    }
  }, [exactAmounts, amount, splitType, selectedMembers, currency])

  // Validate percentages sum
  useEffect(() => {
    if (splitType !== 'percentage') { setPctError(''); return }
    const sum = selectedMembers.reduce((acc, id) => acc + (percentages[id] || 0), 0)
    const diff = Math.abs(roundMoney(sum - 100))
    if (diff > 0.01) {
      setPctError(`Total is ${sum.toFixed(1)}% — must equal 100%`)
    } else {
      setPctError('')
    }
  }, [percentages, splitType, selectedMembers])

  function toggleMember(memberId) {
    if (selectedMembers.includes(memberId)) {
      if (selectedMembers.length === 1) return // keep at least one
      onSelectedMembersChange(selectedMembers.filter((id) => id !== memberId))
    } else {
      onSelectedMembersChange([...selectedMembers, memberId])
    }
  }

  const equalShare = selectedMembers.length > 0
    ? roundMoney(amount / selectedMembers.length)
    : 0

  return (
    <div className="space-y-3">
      {/* Split type tabs */}
      <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
        {SPLIT_TYPES.map((type) => (
          <button
            key={type.id}
            type="button"
            onClick={() => onSplitTypeChange(type.id)}
            className={cn(
              'py-1.5 px-1 rounded-lg text-center transition-all',
              splitType === type.id
                ? 'bg-white shadow-sm text-slate-800'
                : 'text-slate-500 hover:text-slate-700'
            )}
          >
            <div className="text-xs font-semibold">{type.label}</div>
            <div className="text-[9px] text-slate-400 mt-0.5 hidden sm:block">{type.desc}</div>
          </button>
        ))}
      </div>

      {/* ── EQUAL SPLIT ── */}
      {splitType === 'equal' && (
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500">Select who's included:</p>
          {members.map((member) => {
            const included = selectedMembers.includes(member.id)
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => toggleMember(member.id)}
                className={cn(
                  'w-full flex items-center gap-3 p-2.5 rounded-xl border transition-all',
                  included
                    ? 'border-brand-200 bg-brand-50'
                    : 'border-slate-200 bg-white opacity-60'
                )}
              >
                <Avatar name={member.display_name} avatarUrl={member.avatar_url} size="sm" />
                <span className="flex-1 text-left text-sm font-medium text-slate-700">
                  {member.display_name}
                </span>
                <span className="text-sm font-semibold text-slate-600 tabular-nums">
                  {included ? formatCurrency(equalShare, currency) : '—'}
                </span>
                <div className={cn(
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                  included ? 'border-brand-500 bg-brand-500' : 'border-slate-300'
                )}>
                  {included && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* ── EXACT SPLIT ── */}
      {splitType === 'exact' && (
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500">Enter exact amount per person:</p>
          {members.map((member) => (
            <div key={member.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 bg-white">
              <Avatar name={member.display_name} avatarUrl={member.avatar_url} size="sm" />
              <span className="flex-1 text-sm font-medium text-slate-700 truncate">
                {member.display_name}
              </span>
              <div className="flex items-center gap-1">
                <span className="text-xs text-slate-400">{currency}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={exactAmounts[member.id] || ''}
                  onChange={(e) => onExactAmountsChange({
                    ...exactAmounts,
                    [member.id]: parseFloat(e.target.value) || 0,
                  })}
                  className="w-24 text-right input py-1.5 text-sm tabular-nums"
                />
              </div>
            </div>
          ))}
          {exactError && (
            <div className="flex items-center gap-1.5 text-xs text-red-500">
              <AlertCircle size={12} /> {exactError}
            </div>
          )}
        </div>
      )}

      {/* ── PERCENTAGE SPLIT ── */}
      {splitType === 'percentage' && (
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500">Enter percentage per person:</p>
          {members.map((member) => {
            const pct = percentages[member.id] || 0
            const derivedAmount = roundMoney(pct / 100 * amount)
            return (
              <div key={member.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 bg-white">
                <Avatar name={member.display_name} avatarUrl={member.avatar_url} size="sm" />
                <span className="flex-1 text-sm font-medium text-slate-700 truncate">
                  {member.display_name}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 tabular-nums">
                    {formatCurrency(derivedAmount, currency)}
                  </span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      placeholder="0"
                      value={percentages[member.id] || ''}
                      onChange={(e) => onPercentagesChange({
                        ...percentages,
                        [member.id]: parseFloat(e.target.value) || 0,
                      })}
                      className="w-16 text-right input py-1.5 text-sm tabular-nums"
                    />
                    <span className="text-xs text-slate-400">%</span>
                  </div>
                </div>
              </div>
            )
          })}
          {pctError && (
            <div className="flex items-center gap-1.5 text-xs text-red-500">
              <AlertCircle size={12} /> {pctError}
            </div>
          )}
        </div>
      )}

      {/* ── TREAT SPLIT ── */}
      {splitType === 'treat' && (
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500">Who is treating everyone?</p>
          {members.map((member) => (
            <button
              key={member.id}
              type="button"
              onClick={() => onTreatedByChange(member.id)}
              className={cn(
                'w-full flex items-center gap-3 p-2.5 rounded-xl border transition-all',
                treatedBy === member.id
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-slate-200 bg-white'
              )}
            >
              <Avatar name={member.display_name} avatarUrl={member.avatar_url} size="sm" />
              <span className="flex-1 text-left text-sm font-medium text-slate-700">
                {member.display_name}
              </span>
              {treatedBy === member.id && (
                <span className="text-xs font-semibold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
                  🎁 Treating
                </span>
              )}
            </button>
          ))}
          {treatedBy && (
            <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-2.5 leading-relaxed">
              {members.find(m => m.id === treatedBy)?.display_name} pays the full{' '}
              <span className="font-semibold text-slate-600">{formatCurrency(amount, currency)}</span>.
              Others owe nothing.
            </p>
          )}
        </div>
      )}
    </div>
  )
}