import { useState, useEffect, useRef } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X, Loader2, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react'
import { useCreateExpense, calculateSplits } from '@/hooks/useExpenses'
import { useAuth } from '@/store/authStore'
import { CategoryPicker } from './CategoryPicker'
import { SplitSelector } from './SplitSelector'
import { CurrencyPicker } from './CurrencyPicker'
import { Avatar } from '@/components/ui/Avatar'
import { cn, formatCurrency, roundMoney } from '@/lib/utils'
import { convertAmount } from '@/lib/currency'

const schema = z.object({
  description: z.string().min(1, 'Description is required').max(100),
  amount: z.string()
    .min(1, 'Amount is required')
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, 'Enter a valid amount'),
  currency: z.string().length(3),
  paid_by: z.string().uuid('Select who paid'),
  expense_date: z.string().min(1, 'Date is required'),
  notes: z.string().max(300).optional(),
})

export function AddExpenseModal({ open, onClose, groupId, members, baseCurrency }) {
  const { user } = useAuth()
  const { mutateAsync: createExpense } = useCreateExpense(groupId)
  const overlayRef = useRef(null)

  // Split state — managed outside react-hook-form because it's complex
  const [categoryId, setCategoryId] = useState(null)
  const [splitType, setSplitType] = useState('equal')
  const [selectedMembers, setSelectedMembers] = useState(members.map((m) => m.id))
  const [exactAmounts, setExactAmounts] = useState({})
  const [percentages, setPercentages] = useState({})
  const [treatedBy, setTreatedBy] = useState(user?.id)
  const [showSplit, setShowSplit] = useState(true)
  const [splitError, setSplitError] = useState('')

  // Multi-currency: track live conversion preview
  const [convertedPreview, setConvertedPreview] = useState(null)  // { amount, rate }
  const [converting, setConverting]             = useState(false)
  const conversionTimer                          = useRef(null)

  const {
    register,
    handleSubmit,
    watch,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      currency: baseCurrency || 'INR',
      paid_by: user?.id || '',
      expense_date: new Date().toISOString().split('T')[0],
    },
  })

  const watchedAmount = parseFloat(watch('amount')) || 0
  const watchedCurrency = watch('currency')

  // Reset when modal opens
  useEffect(() => {
    if (open) {
      reset({
        currency: baseCurrency || 'INR',
        paid_by: user?.id || '',
        expense_date: new Date().toISOString().split('T')[0],
      })
      setCategoryId(null)
      setSplitType('equal')
      setSelectedMembers(members.map((m) => m.id))
      setExactAmounts({})
      setPercentages({})
      setTreatedBy(user?.id)
      setSplitError('')
    }
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  function handleOverlayClick(e) {
    if (e.target === overlayRef.current) onClose()
  }

  // Live conversion preview: debounce 600ms to avoid API hammering
  useEffect(() => {
    clearTimeout(conversionTimer.current)
    setConvertedPreview(null)

    if (!watchedAmount || !watchedCurrency || watchedCurrency === baseCurrency) return

    setConverting(true)
    conversionTimer.current = setTimeout(async () => {
      try {
        const result = await convertAmount(watchedAmount, watchedCurrency, baseCurrency)
        setConvertedPreview(result)
      } catch {
        // silently fail preview — conversion still happens on submit
      }
      setConverting(false)
    }, 600)

    return () => clearTimeout(conversionTimer.current)
  }, [watchedAmount, watchedCurrency, baseCurrency])

  function validateSplits(amount) {
    if (splitType === 'exact') {
      const sum = selectedMembers.reduce((acc, id) => acc + (exactAmounts[id] || 0), 0)
      if (Math.abs(roundMoney(sum - amount)) > 0.01) {
        return `Exact amounts sum to ${formatCurrency(sum, watchedCurrency)}, must equal ${formatCurrency(amount, watchedCurrency)}`
      }
    }
    if (splitType === 'percentage') {
      const sum = selectedMembers.reduce((acc, id) => acc + (percentages[id] || 0), 0)
      if (Math.abs(roundMoney(sum - 100)) > 0.01) {
        return `Percentages sum to ${sum.toFixed(1)}%, must equal 100%`
      }
    }
    if (splitType === 'equal' && selectedMembers.length === 0) {
      return 'Select at least one member'
    }
    if (splitType === 'treat' && !treatedBy) {
      return 'Select who is treating'
    }
    return null
  }

  async function onSubmit(values) {
    const amount = parseFloat(values.amount)

    // Validate splits before submitting
    const error = validateSplits(amount)
    if (error) {
      setSplitError(error)
      return
    }
    setSplitError('')

    // Convert to base currency if needed
    let amountInBase = amount
    let exchangeRate = 1.0
    if (values.currency !== baseCurrency) {
      try {
        const result = await convertAmount(amount, values.currency, baseCurrency)
        amountInBase = result.convertedAmount
        exchangeRate = result.rate
      } catch {
        // Fall back to 1:1 if conversion fails — expense still saves
        amountInBase = amount
        exchangeRate = 1.0
      }
    }

    // Calculate split rows
    const splitMembers = members.filter((m) => selectedMembers.includes(m.id))
    const splits = calculateSplits({
      splitType,
      amount,
      members: splitMembers,
      exactAmounts,
      percentages,
      treatedBy,
    })

    try {
      await createExpense({
        description: values.description,
        amount,
        currency: values.currency,
        amount_in_base: amountInBase,
        exchange_rate: exchangeRate,
        category_id: categoryId || null,
        split_type: splitType,
        paid_by: values.paid_by,
        expense_date: values.expense_date,
        notes: values.notes || null,
        splits,
      })
      onClose()
    } catch {
      // Error toast handled in mutation
    }
  }

  if (!open) return null

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: 'rgba(15,23,42,0.5)', backdropFilter: 'blur(4px)' }}
    >
      <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[92vh] flex flex-col animate-fade-in">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 flex-shrink-0">
          <div>
            <h2 className="font-semibold text-slate-900 text-base">Add expense</h2>
            <p className="text-xs text-slate-400 mt-0.5">Who paid and how to split it</p>
          </div>
          <button onClick={onClose} className="btn-ghost w-8 h-8 p-0 rounded-full text-slate-400">
            <X size={16} />
          </button>
        </div>

        {/* Scrollable form body */}
        <form onSubmit={handleSubmit(onSubmit)} className="overflow-y-auto flex-1">
          <div className="px-5 py-4 space-y-4">

            {/* Description */}
            <div>
              <label className="label">What was it for?</label>
              <input
                type="text"
                placeholder="Dinner at Saravana Bhavan…"
                className={cn('input', errors.description && 'input-error')}
                {...register('description')}
                autoFocus
              />
              {errors.description && <p className="error-msg">{errors.description.message}</p>}
            </div>

            {/* Amount + Currency row */}
            <div>
              <label className="label">Amount</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className={cn('input tabular-nums text-lg font-semibold', errors.amount && 'input-error')}
                    {...register('amount')}
                  />
                </div>
                <Controller
                  name="currency"
                  control={control}
                  render={({ field }) => (
                    <CurrencyPicker
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
              {errors.amount && <p className="error-msg">{errors.amount.message}</p>}

              {/* Live conversion preview */}
              {watchedCurrency !== baseCurrency && watchedAmount > 0 && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                  {converting ? (
                    <><Loader2 size={11} className="animate-spin" /> Fetching rate…</>
                  ) : convertedPreview ? (
                    <>
                      <span className="font-mono font-medium text-slate-600">
                        {formatCurrency(watchedAmount, watchedCurrency)}
                      </span>
                      <ArrowRight size={11} className="text-slate-300" />
                      <span className="font-mono font-semibold text-brand-600">
                        {formatCurrency(convertedPreview.convertedAmount, baseCurrency)}
                      </span>
                      <span className="text-slate-400">
                        (1 {watchedCurrency} = {convertedPreview.rate.toFixed(4)} {baseCurrency})
                      </span>
                    </>
                  ) : null}
                </div>
              )}
            </div>

            {/* Paid by */}
            <div>
              <label className="label">Paid by</label>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {members.map((member) => {
                  const isSelected = watch('paid_by') === member.id
                  return (
                    <label
                      key={member.id}
                      className={cn(
                        'flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all',
                        isSelected
                          ? 'border-brand-300 bg-brand-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      )}
                    >
                      <input
                        type="radio"
                        value={member.id}
                        className="sr-only"
                        {...register('paid_by')}
                      />
                      <Avatar name={member.display_name} avatarUrl={member.avatar_url} size="xs" />
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {member.display_name.split(' ')[0]}
                        {member.id === user?.id && (
                          <span className="text-slate-400"> (you)</span>
                        )}
                      </span>
                    </label>
                  )
                })}
              </div>
              {errors.paid_by && <p className="error-msg">{errors.paid_by.message}</p>}
            </div>

            {/* Category */}
            <div>
              <label className="label">Category</label>
              <CategoryPicker
                groupId={groupId}
                value={categoryId}
                onChange={setCategoryId}
              />
            </div>

            {/* Date */}
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                className={cn('input', errors.expense_date && 'input-error')}
                {...register('expense_date')}
              />
              {errors.expense_date && <p className="error-msg">{errors.expense_date.message}</p>}
            </div>

            {/* Split section — collapsible */}
            <div>
              <button
                type="button"
                onClick={() => setShowSplit((v) => !v)}
                className="flex items-center justify-between w-full mb-2"
              >
                <label className="label mb-0 cursor-pointer">
                  Split
                  <span className="ml-2 badge-slate normal-case font-normal">
                    {splitType === 'equal' && `${selectedMembers.length} people equally`}
                    {splitType === 'exact' && 'Custom amounts'}
                    {splitType === 'percentage' && 'By percentage'}
                    {splitType === 'treat' && 'Someone treats'}
                  </span>
                </label>
                {showSplit
                  ? <ChevronUp size={14} className="text-slate-400" />
                  : <ChevronDown size={14} className="text-slate-400" />
                }
              </button>

              {showSplit && (
                <SplitSelector
                  members={members}
                  amount={watchedAmount}
                  currency={watchedCurrency}
                  splitType={splitType}
                  onSplitTypeChange={setSplitType}
                  selectedMembers={selectedMembers}
                  onSelectedMembersChange={setSelectedMembers}
                  exactAmounts={exactAmounts}
                  onExactAmountsChange={setExactAmounts}
                  percentages={percentages}
                  onPercentagesChange={setPercentages}
                  treatedBy={treatedBy}
                  onTreatedByChange={setTreatedBy}
                  paidBy={watch('paid_by')}
                />
              )}

              {splitError && (
                <p className="error-msg mt-2 flex items-center gap-1">
                  {splitError}
                </p>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="label">
                Notes
                <span className="text-slate-400 font-normal ml-1">(optional)</span>
              </label>
              <textarea
                rows={2}
                placeholder="Any extra details…"
                className="input resize-none"
                {...register('notes')}
              />
            </div>
          </div>

          {/* Footer — sticky at bottom */}
          <div className="px-5 py-4 border-t border-slate-100 flex gap-2 flex-shrink-0 bg-white">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary flex-1"
              disabled={isSubmitting || watchedAmount <= 0}
            >
              {isSubmitting && <Loader2 size={14} className="animate-spin" />}
              {isSubmitting
                ? 'Saving…'
                : watchedAmount > 0
                  ? `Add ${formatCurrency(watchedAmount, watchedCurrency)}`
                  : 'Add expense'
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}