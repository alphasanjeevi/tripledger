import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, TABLES } from '@/lib/supabase'
import { useAuth } from '@/store/authStore'
import { roundMoney } from '@/lib/utils'
import toast from 'react-hot-toast'

export const settlementKeys = {
  all: ['settlements'],
  list: (groupId) => [...settlementKeys.all, 'list', groupId],
}

// ─── Fetch recorded settlements ───────────────────────────────────────────────
export function useSettlements(groupId) {
  return useQuery({
    queryKey: settlementKeys.list(groupId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(TABLES.SETTLEMENTS)
        .select(`
          *,
          payer:profiles!settlements_paid_by_fkey (id, display_name, avatar_url),
          payee:profiles!settlements_paid_to_fkey (id, display_name, avatar_url)
        `)
        .eq('group_id', groupId)
        .order('settled_at', { ascending: false })

      if (error) throw error
      return data
    },
    enabled: !!groupId,
  })
}

// ─── Record a settlement ──────────────────────────────────────────────────────
export function useRecordSettlement(groupId) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ paid_by, paid_to, amount, currency, note }) => {
      const { data, error } = await supabase
        .from(TABLES.SETTLEMENTS)
        .insert({
          group_id: groupId,
          paid_by,
          paid_to,
          amount,
          currency,
          note: note || null,
          created_by: user.id,
        })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settlementKeys.list(groupId) })
      toast.success('Payment recorded! ✅')
    },
    onError: (err) => toast.error(err.message || 'Failed to record payment'),
  })
}

// ─── Mark group as fully settled ─────────────────────────────────────────────
export function useMarkGroupSettled(groupId) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from(TABLES.GROUPS)
        .update({ status: 'settled' })
        .eq('id', groupId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      toast.success('Trip marked as settled 🎉')
    },
    onError: (err) => toast.error(err.message || 'Failed to update trip'),
  })
}

// ─── Compute net balances from expenses (client-side) ─────────────────────────
// WHY client-side: The member_balances view can hit RLS issues with the new
// Supabase key format. Since expenses are already cached by React Query,
// computing here is instant and always in sync.
//
// Net balance meaning:
//   positive = this person is owed money (they overpaid)
//   negative = this person owes money (they underpaid)
export function computeBalances(members, expenses) {
  const balances = {}

  members.forEach((m) => { balances[m.profiles.id] = 0 })

  expenses.forEach((expense) => {
    const paidBy = expense.paid_by

    expense.expense_splits?.forEach((split) => {
      const userId = split.user_id
      const splitAmount = parseFloat(split.amount)

      if (userId !== paidBy) {
        if (balances[userId] !== undefined) balances[userId] -= splitAmount
        if (balances[paidBy] !== undefined) balances[paidBy] += splitAmount
      }
    })
  })

  Object.keys(balances).forEach((id) => {
    balances[id] = roundMoney(balances[id])
  })

  return balances
}

// ─── Debt simplification algorithm ────────────────────────────────────────────
// Reduces N debts to the minimum number of transactions needed.
//
// How it works:
//   1. Split everyone into creditors (+) and debtors (-)
//   2. Match the biggest debtor with the biggest creditor
//   3. The smaller amount settles fully; the larger carries the remainder
//   4. Repeat until everyone is at zero
//
// Example: Alice +100, Bob -60, Carol -40
//   → Bob pays Alice 60  (Alice now +40, Bob settled)
//   → Carol pays Alice 40 (everyone settled)
//   = 2 transactions minimum
export function simplifyDebts(balances, memberMap) {
  const transactions = []

  const creditors = []
  const debtors   = []

  Object.entries(balances).forEach(([id, amount]) => {
    if (amount > 0.01)  creditors.push({ id, amount: roundMoney(amount) })
    if (amount < -0.01) debtors.push({ id, amount: roundMoney(Math.abs(amount)) })
  })

  creditors.sort((a, b) => b.amount - a.amount)
  debtors.sort((a, b) => b.amount - a.amount)

  let ci = 0
  let di = 0

  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci]
    const debtor   = debtors[di]
    const amount   = roundMoney(Math.min(creditor.amount, debtor.amount))

    if (amount > 0.01) {
      transactions.push({
        id: `${debtor.id}->${creditor.id}`,
        from: debtor.id,
        to: creditor.id,
        amount,
        fromProfile: memberMap[debtor.id],
        toProfile:   memberMap[creditor.id],
      })
    }

    creditor.amount = roundMoney(creditor.amount - amount)
    debtor.amount   = roundMoney(debtor.amount - amount)

    if (creditor.amount < 0.01) ci++
    if (debtor.amount   < 0.01) di++
  }

  return transactions
}