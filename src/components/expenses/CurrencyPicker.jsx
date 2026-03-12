import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { CURRENCIES, getCurrencyMeta } from '@/lib/currency'
import { cn } from '@/lib/utils'

// ─── CurrencyPicker ────────────────────────────────────────────────────────────
// A searchable dropdown for selecting a currency code.
// Used on the AddExpenseModal so users can log expenses in any currency.
//
// Design decisions:
//   - Shows flag + code + symbol for quick scanning
//   - Search filters by code OR name (typing "yen" finds JPY)
//   - Closes on outside click and Escape key
//   - Selected currency shown in trigger button

export function CurrencyPicker({ value, onChange, disabled }) {
  const [open,   setOpen]   = useState(false)
  const [search, setSearch] = useState('')
  const containerRef        = useRef(null)
  const searchRef           = useRef(null)
  const selected            = getCurrencyMeta(value)

  const filtered = CURRENCIES.filter((c) => {
    const q = search.toLowerCase()
    return (
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q)
    )
  })

  // Focus search input when dropdown opens
  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 50)
    else setSearch('')
  }, [open])

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  // Close on Escape
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    if (open) document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open])

  function select(code) {
    onChange(code)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200',
          'bg-white text-sm font-medium text-slate-700 hover:bg-slate-50',
          'transition-all min-w-[80px] justify-between',
          disabled && 'opacity-50 pointer-events-none'
        )}
      >
        <span className="flex items-center gap-1.5">
          <span className="text-base leading-none">{selected.flag}</span>
          <span className="font-mono font-semibold text-xs">{selected.code}</span>
        </span>
        <ChevronDown
          size={12}
          className={cn('text-slate-400 transition-transform', open && 'rotate-180')}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div className={cn(
          'absolute z-50 mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl',
          'w-56 overflow-hidden',
          // Position: open upward if near bottom of screen
          'bottom-full mb-1 sm:bottom-auto sm:top-full sm:mb-0 sm:mt-1.5'
        )}>
          {/* Search */}
          <div className="p-2 border-b border-slate-100">
            <div className="flex items-center gap-2 px-2 py-1.5 bg-slate-50 rounded-xl">
              <Search size={12} className="text-slate-400 flex-shrink-0" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search currencies…"
                className="bg-transparent text-xs text-slate-700 placeholder-slate-400 outline-none flex-1 w-0 min-w-0"
              />
            </div>
          </div>

          {/* List */}
          <div className="max-h-52 overflow-y-auto overscroll-contain">
            {filtered.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No results</p>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => select(c.code)}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:bg-slate-50 transition-colors',
                    c.code === value && 'bg-brand-50'
                  )}
                >
                  <span className="text-base leading-none w-6 text-center">{c.flag}</span>
                  <span className={cn(
                    'font-mono text-xs font-bold w-10 flex-shrink-0',
                    c.code === value ? 'text-brand-600' : 'text-slate-700'
                  )}>
                    {c.code}
                  </span>
                  <span className="text-xs text-slate-500 truncate">{c.name}</span>
                  {c.code === value && (
                    <span className="ml-auto text-brand-500 text-xs">✓</span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}