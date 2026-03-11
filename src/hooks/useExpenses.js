import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, TABLES } from '@/lib/supabase'
import { useAuth } from '@/store/authStore'
import { roundMoney } from '@/lib/utils'
import toast from 'react-hot-toast'

// ─── Query Keys ───────────────────────────────────────────────────────────────
export const expenseKeys = {
  all: ['expenses'],
  list: (groupId) => [...expenseKeys.all, 'list', groupId],
  detail: (id) => [...expenseKeys.all, 'detail', id],
}

export const categoryKeys = {
  all: ['categories'],
  list: (groupId) => [...categoryKeys.all, 'list', groupId],
}

// ─── Fetch expenses for a group ───────────────────────────────────────────────
export function useExpenses(groupId) {
  return useQuery({
    queryKey: expenseKeys.list(groupId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(TABLES.EXPENSES)
        .select(`
          *,
          paid_by_profile:profiles!expenses_paid_by_fkey (
            id, display_name, avatar_url
          ),
          category:categories (
            id, name, icon, color
          ),
          expense_splits (
            id, user_id, amount, percentage,
            profiles (id, display_name, avatar_url)
          )
        `)
        .eq('group_id', groupId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw error
      return data
    },
    enabled: !!groupId,
  })
}

// ─── Fetch categories (global defaults + group custom) ────────────────────────
export function useCategories(groupId) {
  return useQuery({
    queryKey: categoryKeys.list(groupId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(TABLES.CATEGORIES ?? 'categories')
        .select('*')
        .or(`group_id.is.null,group_id.eq.${groupId}`)
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true })

      if (error) throw error
      return data
    },
    enabled: !!groupId,
    staleTime: 1000 * 60 * 5, // Categories rarely change — cache for 5 mins
  })
}

// ─── Create category mutation ─────────────────────────────────────────────────
export function useCreateCategory(groupId) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ name, icon, color }) => {
      const { data, error } = await supabase
        .from('categories')
        .insert({
          group_id: groupId,
          name: name.trim(),
          icon: icon || '🏷️',
          color: color || '#94a3b8',
          is_default: false,
          created_by: user.id,
        })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryKeys.list(groupId) })
    },
    onError: (error) => {
      if (error.message.includes('unique')) {
        toast.error('A category with this name already exists')
      } else {
        toast.error(error.message || 'Failed to create category')
      }
    },
  })
}

// ─── Split calculation logic ──────────────────────────────────────────────────
// WHY centralise here: split logic is complex and used in both create and edit.
// Having it in one place means one place to fix if there's a rounding bug.

export function calculateSplits({ splitType, amount, members, exactAmounts, percentages, treatedBy }) {
  // members = array of { id } objects (the people being split among)
  // Returns array of { user_id, amount } ready to insert into expense_splits

  switch (splitType) {
    case 'equal': {
      // Divide equally, handle rounding remainder on first person
      const base = roundMoney(amount / members.length)
      const remainder = roundMoney(amount - base * members.length)
      return members.map((m, i) => ({
        user_id: m.id,
        amount: i === 0 ? roundMoney(base + remainder) : base,
      }))
    }

    case 'exact': {
      // Each person has a manually entered exact amount
      // Validate: sum of exact amounts must equal total
      return members.map((m) => ({
        user_id: m.id,
        amount: roundMoney(exactAmounts[m.id] || 0),
      }))
    }

    case 'percentage': {
      // Each person has a percentage; amounts are derived from total
      return members.map((m) => ({
        user_id: m.id,
        amount: roundMoney((percentages[m.id] || 0) / 100 * amount),
        percentage: percentages[m.id] || 0,
      }))
    }

    case 'treat': {
      // treatedBy person pays full amount, others owe 0
      // WHY: The payer covers everyone — their "split" is 0 (they paid, they don't owe)
      // Others' split is 0 too — they were treated
      // Net effect: payer is owed the full amount, others owe nothing
      return members.map((m) => ({
        user_id: m.id,
        amount: m.id === treatedBy ? amount : 0,
      }))
    }

    default:
      return []
  }
}

// ─── Create expense mutation ──────────────────────────────────────────────────
export function useCreateExpense(groupId) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      description,
      amount,
      currency,
      category_id,
      split_type,
      paid_by,
      expense_date,
      notes,
      splits, // pre-calculated array of { user_id, amount, percentage? }
    }) => {
      // Step 1: Insert the expense
      const { data: expense, error: expenseError } = await supabase
        .from(TABLES.EXPENSES)
        .insert({
          group_id: groupId,
          paid_by,
          description,
          amount,
          currency,
          amount_in_base: amount, // Phase 1: same currency, Phase 3: converted
          exchange_rate: 1.0,
          category_id,
          split_type,
          expense_date,
          notes,
          created_by: user.id,
        })
        .select()
        .single()

      if (expenseError) throw expenseError

      // Step 2: Insert all split rows
      const splitRows = splits.map((s) => ({
        expense_id: expense.id,
        user_id: s.user_id,
        amount: s.amount,
        percentage: s.percentage || null,
      }))

      const { error: splitsError } = await supabase
        .from(TABLES.EXPENSE_SPLITS)
        .insert(splitRows)

      if (splitsError) throw splitsError

      return expense
    },
    onSuccess: (expense) => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.list(groupId) })
      toast.success('Expense added!')
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to add expense')
    },
  })
}

// ─── Delete expense mutation ──────────────────────────────────────────────────
export function useDeleteExpense(groupId) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (expenseId) => {
      // Splits are deleted automatically via ON DELETE CASCADE
      const { error } = await supabase
        .from(TABLES.EXPENSES)
        .delete()
        .eq('id', expenseId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.list(groupId) })
      toast.success('Expense deleted')
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to delete expense')
    },
  })
}