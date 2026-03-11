import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X, Loader2, Globe } from 'lucide-react'
import { useCreateGroup } from '@/hooks/useGroups'
import { cn } from '@/lib/utils'

const CURRENCIES = [
  { code: 'USD', label: 'USD — US Dollar', symbol: '$' },
  { code: 'EUR', label: 'EUR — Euro', symbol: '€' },
  { code: 'GBP', label: 'GBP — British Pound', symbol: '£' },
  { code: 'INR', label: 'INR — Indian Rupee', symbol: '₹' },
  { code: 'JPY', label: 'JPY — Japanese Yen', symbol: '¥' },
  { code: 'AUD', label: 'AUD — Australian Dollar', symbol: 'A$' },
  { code: 'CAD', label: 'CAD — Canadian Dollar', symbol: 'C$' },
  { code: 'SGD', label: 'SGD — Singapore Dollar', symbol: 'S$' },
  { code: 'AED', label: 'AED — UAE Dirham', symbol: 'د.إ' },
  { code: 'THB', label: 'THB — Thai Baht', symbol: '฿' },
]

const schema = z.object({
  name: z.string().min(2, 'Trip name must be at least 2 characters').max(60, 'Too long'),
  description: z.string().max(200, 'Keep it under 200 characters').optional(),
  base_currency: z.string().length(3, 'Select a currency'),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
}).refine(
  (data) => {
    if (data.start_date && data.end_date) {
      return new Date(data.end_date) >= new Date(data.start_date)
    }
    return true
  },
  { message: 'End date must be after start date', path: ['end_date'] }
)

export function CreateGroupModal({ open, onClose }) {
  const { mutateAsync: createGroup } = useCreateGroup()
  const overlayRef = useRef(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { base_currency: 'USD' },
  })

  // Close on overlay click
  function handleOverlayClick(e) {
    if (e.target === overlayRef.current) onClose()
  }

  // Close on Escape key
  useEffect(() => {
    if (!open) return
    function onKey(e) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Reset form when modal closes
  useEffect(() => {
    if (!open) reset()
  }, [open, reset])

  async function onSubmit(values) {
    try {
      await createGroup(values)
      onClose()
    } catch {
      // Error toast handled in mutation's onError
    }
  }

  if (!open) return null

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)' }}
    >
      <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-semibold text-slate-900 text-base">New trip</h2>
            <p className="text-xs text-slate-400 mt-0.5">Create a group to track shared expenses</p>
          </div>
          <button
            onClick={onClose}
            className="btn-ghost w-8 h-8 p-0 rounded-full text-slate-400"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="px-5 py-4 space-y-4">
          {/* Trip name */}
          <div>
            <label className="label">Trip name</label>
            <input
              type="text"
              placeholder="Goa 2025, Europe Interrail…"
              className={cn('input', errors.name && 'input-error')}
              {...register('name')}
              autoFocus
            />
            {errors.name && <p className="error-msg">{errors.name.message}</p>}
          </div>

          {/* Description */}
          <div>
            <label className="label">
              Description
              <span className="text-slate-400 font-normal ml-1">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="A short note about the trip"
              className={cn('input', errors.description && 'input-error')}
              {...register('description')}
            />
            {errors.description && <p className="error-msg">{errors.description.message}</p>}
          </div>

          {/* Base currency */}
          <div>
            <label className="label">
              <Globe size={13} className="inline mr-1 text-slate-400" />
              Base currency
            </label>
            <select
              className={cn('input', errors.base_currency && 'input-error')}
              {...register('base_currency')}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
            <p className="text-xs text-slate-400 mt-1">
              All expenses will be converted to this currency for settlement
            </p>
            {errors.base_currency && <p className="error-msg">{errors.base_currency.message}</p>}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">
                Start date
                <span className="text-slate-400 font-normal ml-1">(optional)</span>
              </label>
              <input
                type="date"
                className={cn('input', errors.start_date && 'input-error')}
                {...register('start_date')}
              />
            </div>
            <div>
              <label className="label">
                End date
                <span className="text-slate-400 font-normal ml-1">(optional)</span>
              </label>
              <input
                type="date"
                className={cn('input', errors.end_date && 'input-error')}
                {...register('end_date')}
              />
              {errors.end_date && <p className="error-msg">{errors.end_date.message}</p>}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2 pb-1">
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
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 size={14} className="animate-spin" />}
              {isSubmitting ? 'Creating…' : 'Create trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}