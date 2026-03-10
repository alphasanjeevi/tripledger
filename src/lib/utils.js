import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// WHY cn(): Tailwind classes conflict when combined naively.
// e.g. clsx('px-2', condition && 'px-4') → 'px-2 px-4' (both apply, last wins)
// twMerge intelligently resolves conflicts: 'px-4' wins.
// This pattern is used in every shadcn/ui component — you'll use it constantly.
//
// Usage: cn('base-class', condition && 'conditional-class', 'another-class')
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

// ─── Currency formatting ───────────────────────────────────────────────────
// Centralise formatting so currency display is consistent everywhere.
// WHY Intl.NumberFormat: handles locale-specific symbols, grouping, decimals.
// 'en-US' with USD gives "$1,234.56" — adjust locale as needed.

export function formatCurrency(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

// ─── Date formatting ──────────────────────────────────────────────────────
export function formatDate(dateString) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(dateString))
}

export function formatDateShort(dateString) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(dateString))
}

// ─── String helpers ───────────────────────────────────────────────────────
// Get initials from a display name — used for avatar fallbacks
export function getInitials(name = '') {
  return name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

// Truncate long strings for display in tight spaces
export function truncate(str, maxLength = 30) {
  if (!str) return ''
  return str.length > maxLength ? str.slice(0, maxLength) + '…' : str
}

// ─── Number helpers ───────────────────────────────────────────────────────
// Round to 2 decimal places — for financial calculations
// WHY: JS floating point: 0.1 + 0.2 = 0.30000000000000004
// Always round before storing or displaying money values.
export function roundMoney(value) {
  return Math.round(value * 100) / 100
}

// ─── Error helpers ────────────────────────────────────────────────────────
// Extract a user-friendly message from Supabase errors
export function getErrorMessage(error) {
  if (!error) return 'An unknown error occurred'
  if (typeof error === 'string') return error
  return error.message || 'An unknown error occurred'
}