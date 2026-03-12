import { useMemo } from 'react'
import { roundMoney } from '@/lib/utils'

// ─── useChartData ─────────────────────────────────────────────────────────────
// WHY a hook: chart transformations are expensive with large expense lists.
// useMemo ensures they only recompute when expenses or members actually change,
// not on every render.
//
// Returns five datasets, each ready to drop into a Recharts component:
//   spendByCategory  — pie chart: how much per category
//   spendByPerson    — bar chart: who paid the most
//   owedByPerson     — bar chart: who owes / is owed (net balances)
//   spendOverTime    — line chart: cumulative spend over trip dates
//   splitByPerson    — bar chart: each person's share of total expenses

export function useChartData(expenses = [], members = [], baseCurrency = 'USD') {
  return useMemo(() => {
    if (!expenses.length) return null

    const memberMap = {}
    members.forEach((m) => {
      memberMap[m.profiles.id] = m.profiles.display_name
    })

    // ── 1. Spend by category ──────────────────────────────────────────────────
    const categoryTotals = {}
    expenses.forEach((e) => {
      const name  = e.category?.name  || 'Uncategorised'
      const icon  = e.category?.icon  || '🏷️'
      const color = e.category?.color || '#94a3b8'
      const key   = name

      if (!categoryTotals[key]) {
        categoryTotals[key] = { name, icon, color, value: 0 }
      }
      categoryTotals[key].value = roundMoney(
        categoryTotals[key].value + parseFloat(e.amount_in_base)
      )
    })

    const spendByCategory = Object.values(categoryTotals)
      .sort((a, b) => b.value - a.value)

    // ── 2. Spend by person (who paid) ─────────────────────────────────────────
    const paidByTotals = {}
    expenses.forEach((e) => {
      const id   = e.paid_by
      const name = memberMap[id] || 'Unknown'
      if (!paidByTotals[id]) paidByTotals[id] = { name, value: 0 }
      paidByTotals[id].value = roundMoney(
        paidByTotals[id].value + parseFloat(e.amount_in_base)
      )
    })

    const spendByPerson = Object.values(paidByTotals)
      .sort((a, b) => b.value - a.value)

    // ── 3. Each person's share (from splits) ──────────────────────────────────
    const shareTotals = {}
    members.forEach((m) => {
      shareTotals[m.profiles.id] = {
        name: m.profiles.display_name,
        value: 0,
      }
    })

    expenses.forEach((e) => {
      e.expense_splits?.forEach((s) => {
        if (shareTotals[s.user_id]) {
          shareTotals[s.user_id].value = roundMoney(
            shareTotals[s.user_id].value + parseFloat(s.amount)
          )
        }
      })
    })

    const shareByPerson = Object.values(shareTotals)
      .sort((a, b) => b.value - a.value)

    // ── 4. Net balance per person ──────────────────────────────────────────────
    // positive = owed money back, negative = owes money
    const netBalances = {}
    members.forEach((m) => {
      netBalances[m.profiles.id] = {
        name: m.profiles.display_name,
        value: 0,
      }
    })

    expenses.forEach((e) => {
      const paidBy = e.paid_by
      e.expense_splits?.forEach((s) => {
        if (s.user_id !== paidBy) {
          if (netBalances[s.user_id])  netBalances[s.user_id].value  -= parseFloat(s.amount)
          if (netBalances[paidBy])     netBalances[paidBy].value     += parseFloat(s.amount)
        }
      })
    })

    const balanceByPerson = Object.values(netBalances).map((b) => ({
      ...b,
      value: roundMoney(b.value),
    }))

    // ── 5. Spend over time (cumulative) ───────────────────────────────────────
    // Sort expenses by date, accumulate total
    const sorted = [...expenses].sort(
      (a, b) => new Date(a.expense_date) - new Date(b.expense_date)
    )

    let running = 0
    const spendOverTime = sorted.map((e) => {
      running = roundMoney(running + parseFloat(e.amount_in_base))
      return {
        date: e.expense_date,               // 'YYYY-MM-DD'
        label: formatChartDate(e.expense_date),
        total: running,
        amount: parseFloat(e.amount_in_base),
      }
    })

    // ── 6. Summary stats ──────────────────────────────────────────────────────
    const totalSpent   = roundMoney(expenses.reduce((s, e) => s + parseFloat(e.amount_in_base), 0))
    const avgPerPerson = members.length ? roundMoney(totalSpent / members.length) : 0
    const avgPerDay    = (() => {
      if (sorted.length < 2) return totalSpent
      const first = new Date(sorted[0].expense_date)
      const last  = new Date(sorted[sorted.length - 1].expense_date)
      const days  = Math.max(1, Math.round((last - first) / 86400000) + 1)
      return roundMoney(totalSpent / days)
    })()

    return {
      spendByCategory,
      spendByPerson,
      shareByPerson,
      balanceByPerson,
      spendOverTime,
      summary: { totalSpent, avgPerPerson, avgPerDay, currency: baseCurrency },
    }
  }, [expenses, members, baseCurrency])
}

function formatChartDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}