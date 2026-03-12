// ─── Currency Service ──────────────────────────────────────────────────────────
// WHY a dedicated module: currency conversion has three concerns —
//   1. Fetching live rates from ExchangeRate-API
//   2. Caching rates in Supabase so every user doesn't burn API quota
//   3. Converting amounts for the expense form
//
// Architecture:
//   getRate(from, to) → checks Supabase cache first (1hr TTL)
//                     → falls back to ExchangeRate-API if stale
//                     → upserts fresh rate back into cache
//
// ExchangeRate-API free tier: 1,500 requests/month.
// With caching, a group of 10 people adding 100 expenses only costs
// ~5 API calls instead of 100.

import { supabase, TABLES } from '@/lib/supabase'

const CACHE_TTL_MINUTES = 60  // 1 hour

// All popular trip currencies — shown in the currency picker
export const CURRENCIES = [
  { code: 'USD', name: 'US Dollar',         symbol: '$',  flag: '🇺🇸' },
  { code: 'EUR', name: 'Euro',              symbol: '€',  flag: '🇪🇺' },
  { code: 'GBP', name: 'British Pound',     symbol: '£',  flag: '🇬🇧' },
  { code: 'INR', name: 'Indian Rupee',      symbol: '₹',  flag: '🇮🇳' },
  { code: 'JPY', name: 'Japanese Yen',      symbol: '¥',  flag: '🇯🇵' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', flag: '🇦🇺' },
  { code: 'CAD', name: 'Canadian Dollar',   symbol: 'C$', flag: '🇨🇦' },
  { code: 'SGD', name: 'Singapore Dollar',  symbol: 'S$', flag: '🇸🇬' },
  { code: 'AED', name: 'UAE Dirham',        symbol: 'د.إ',flag: '🇦🇪' },
  { code: 'THB', name: 'Thai Baht',         symbol: '฿',  flag: '🇹🇭' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', flag: '🇲🇾' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', flag: '🇮🇩' },
  { code: 'VND', name: 'Vietnamese Dong',   symbol: '₫',  flag: '🇻🇳' },
  { code: 'KRW', name: 'Korean Won',        symbol: '₩',  flag: '🇰🇷' },
  { code: 'CHF', name: 'Swiss Franc',       symbol: 'Fr', flag: '🇨🇭' },
  { code: 'NZD', name: 'New Zealand Dollar',symbol: 'NZ$',flag: '🇳🇿' },
  { code: 'ZAR', name: 'South African Rand',symbol: 'R',  flag: '🇿🇦' },
  { code: 'MXN', name: 'Mexican Peso',      symbol: '$',  flag: '🇲🇽' },
  { code: 'BRL', name: 'Brazilian Real',    symbol: 'R$', flag: '🇧🇷' },
  { code: 'TRY', name: 'Turkish Lira',      symbol: '₺',  flag: '🇹🇷' },
]

export function getCurrencyMeta(code) {
  return CURRENCIES.find((c) => c.code === code) ?? { code, name: code, symbol: code, flag: '🌐' }
}

// ─── Rate cache check ─────────────────────────────────────────────────────────
async function getCachedRate(fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) return 1.0

  const { data, error } = await supabase
    .from(TABLES.CURRENCY_RATES)
    .select('rate, fetched_at')
    .eq('base_currency', fromCurrency)
    .eq('target_currency', toCurrency)
    .single()

  if (error || !data) return null

  // Check if cache is still fresh
  const fetchedAt = new Date(data.fetched_at)
  const ageMinutes = (Date.now() - fetchedAt.getTime()) / 60000
  if (ageMinutes > CACHE_TTL_MINUTES) return null

  return parseFloat(data.rate)
}

// ─── Cache write ──────────────────────────────────────────────────────────────
async function upsertCachedRate(fromCurrency, toCurrency, rate) {
  // Upsert: insert if not exists, update if exists
  // This uses the composite PK (base_currency, target_currency)
  await supabase
    .from(TABLES.CURRENCY_RATES)
    .upsert(
      { base_currency: fromCurrency, target_currency: toCurrency, rate, fetched_at: new Date().toISOString() },
      { onConflict: 'base_currency,target_currency' }
    )
}

// ─── Live rate fetch ──────────────────────────────────────────────────────────
async function fetchLiveRate(fromCurrency, toCurrency) {
  const apiKey = import.meta.env.VITE_EXCHANGE_RATE_API_KEY

  if (!apiKey) {
    console.warn('[Currency] No VITE_EXCHANGE_RATE_API_KEY — using rate of 1.0')
    return 1.0
  }

  // ExchangeRate-API v6 endpoint: get all rates for a base currency in one call
  // WHY fetch all at once: one API call gives us all rates, so we can cache
  // EUR→USD, EUR→INR, EUR→JPY etc. with a single request quota unit.
  const res = await fetch(
    `https://v6.exchangerate-api.com/v6/${apiKey}/latest/${fromCurrency}`
  )

  if (!res.ok) {
    throw new Error(`ExchangeRate-API error: ${res.status}`)
  }

  const json = await res.json()
  if (json.result !== 'success') {
    throw new Error(`ExchangeRate-API: ${json['error-type']}`)
  }

  const rates = json.conversion_rates  // { USD: 1, EUR: 0.92, INR: 83.2, ... }

  // Cache all the rates we just received — maximise value of this API call
  const upserts = Object.entries(rates).map(([target, rate]) =>
    upsertCachedRate(fromCurrency, target, rate)
  )
  await Promise.allSettled(upserts)  // don't block or fail if cache write fails

  return rates[toCurrency] ?? 1.0
}

// ─── Main export: getRate ─────────────────────────────────────────────────────
// Returns the exchange rate from `fromCurrency` to `toCurrency`.
// Tries cache first, falls back to live API.
export async function getRate(fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) return 1.0

  // 1. Try cache
  const cached = await getCachedRate(fromCurrency, toCurrency)
  if (cached !== null) return cached

  // 2. Fetch live
  try {
    return await fetchLiveRate(fromCurrency, toCurrency)
  } catch (err) {
    console.error('[Currency] Rate fetch failed:', err.message)
    // Graceful fallback: return 1.0 rather than crashing the form
    // The user will see the same currency amount — not ideal but not a crash.
    return 1.0
  }
}

// ─── Convert amount ───────────────────────────────────────────────────────────
export async function convertAmount(amount, fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) return { convertedAmount: amount, rate: 1.0 }
  const rate = await getRate(fromCurrency, toCurrency)
  const convertedAmount = Math.round(amount * rate * 100) / 100
  return { convertedAmount, rate }
}