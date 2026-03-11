import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Plus, Users, MapPin, Settings } from 'lucide-react'

import { useGroup, useGroupMembers } from '@/hooks/useGroups'
import { useExpenses } from '@/hooks/useExpenses'
import { useAuth } from '@/store/authStore'
import { Avatar } from '@/components/ui/Avatar'
import { InviteLinkBox } from '@/components/groups/InviteLinkBox'
import { AddExpenseModal } from '@/components/expenses/AddExpenseModal'
import { ExpenseCard } from '@/components/expenses/ExpenseCard'
import { formatDate, formatCurrency, cn } from '@/lib/utils'

function Skeleton({ className }) {
  return <div className={cn('skeleton rounded', className)} />
}

export function GroupPage() {
  const { groupId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const { data: group, isLoading: groupLoading } = useGroup(groupId)
  const { data: members, isLoading: membersLoading } = useGroupMembers(groupId)
  const { data: expenses, isLoading: expensesLoading } = useExpenses(groupId)

  const [showAddExpense, setShowAddExpense] = useState(false)
  const [showMembers, setShowMembers] = useState(false)

  const isLoading = groupLoading || membersLoading
  const myMembership = members?.find((m) => m.profiles.id === user?.id)
  const isAdmin = myMembership?.role === 'admin'

  // Flatten members for expense form
  const memberProfiles = members?.map((m) => m.profiles) ?? []

  // Expense totals
  const totalSpent = expenses?.reduce((sum, e) => sum + parseFloat(e.amount_in_base), 0) ?? 0
  const myExpenses = expenses?.filter((e) => e.expense_splits?.some((s) => s.user_id === user?.id)) ?? []
  const myTotal = myExpenses.reduce((sum, e) => {
    const mySplit = e.expense_splits?.find((s) => s.user_id === user?.id)
    return sum + (mySplit ? parseFloat(mySplit.amount) : 0)
  }, 0)

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-subtle">
        <header className="bg-white border-b border-slate-100 h-14 flex items-center px-4">
          <Skeleton className="h-4 w-24" />
        </header>
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-3">
          <Skeleton className="h-32 w-full rounded-card" />
          <Skeleton className="h-48 w-full rounded-card" />
        </div>
      </div>
    )
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-surface-subtle flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-500 text-sm mb-3">Group not found</p>
          <Link to="/dashboard" className="btn-secondary inline-flex">Back to dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-subtle pb-24">
      {/* Nav */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <button onClick={() => navigate('/dashboard')} className="btn-ghost px-2 -ml-2">
            <ArrowLeft size={16} />
            <span className="text-sm">Trips</span>
          </button>
          <h1 className="text-sm font-semibold text-slate-800 truncate max-w-[160px]">
            {group.name}
          </h1>
          <button
            onClick={() => setShowMembers((v) => !v)}
            className="btn-ghost px-2 gap-1.5 text-slate-500"
          >
            <Users size={15} />
            <span className="text-xs">{members?.length}</span>
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-4 space-y-3">

        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-2">
          <div className="card p-4">
            <p className="text-xs text-slate-400 mb-1">Total spent</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              {formatCurrency(totalSpent, group.base_currency)}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {expenses?.length ?? 0} expense{expenses?.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-400 mb-1">Your share</p>
            <p className="text-lg font-bold text-brand-600 tabular-nums">
              {formatCurrency(myTotal, group.base_currency)}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              across {myExpenses.length} expense{myExpenses.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {/* Members panel — collapsible */}
        {showMembers && (
          <div className="card p-4 animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-700">Members</h2>
              {isAdmin && group.status === 'active' && (
                <span className="text-xs text-slate-400">Share invite to add more</span>
              )}
            </div>
            <div className="space-y-2 mb-3">
              {members?.map((member) => (
                <div key={member.id} className="flex items-center gap-2.5">
                  <Avatar
                    name={member.profiles.display_name}
                    avatarUrl={member.profiles.avatar_url}
                    size="sm"
                  />
                  <span className="flex-1 text-sm text-slate-700">
                    {member.profiles.display_name}
                    {member.profiles.id === user?.id && (
                      <span className="text-slate-400"> (you)</span>
                    )}
                  </span>
                  {member.role === 'admin' && (
                    <span className="badge-blue text-[10px]">Admin</span>
                  )}
                </div>
              ))}
            </div>
            {isAdmin && group.status === 'active' && (
              <InviteLinkBox inviteToken={group.invite_token} />
            )}
          </div>
        )}

        {/* Expenses section */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-700">Expenses</h2>
            {group.status === 'active' && (
              <button
                onClick={() => setShowAddExpense(true)}
                className="btn-primary py-1.5 text-xs"
              >
                <Plus size={13} /> Add
              </button>
            )}
          </div>

          {/* Loading */}
          {expensesLoading && (
            <div className="space-y-2">
              {[1,2,3].map((i) => (
                <div key={i} className="card p-3.5 flex items-center gap-3">
                  <Skeleton className="w-9 h-9 rounded-xl" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                  <Skeleton className="h-4 w-16" />
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!expensesLoading && expenses?.length === 0 && (
            <div className="card p-8 text-center">
              <div className="text-3xl mb-2">🧾</div>
              <p className="text-sm font-medium text-slate-700 mb-1">No expenses yet</p>
              <p className="text-xs text-slate-400 mb-4">
                Add the first expense for this trip
              </p>
              {group.status === 'active' && (
                <button
                  onClick={() => setShowAddExpense(true)}
                  className="btn-primary text-sm"
                >
                  <Plus size={14} /> Add first expense
                </button>
              )}
            </div>
          )}

          {/* Expense list */}
          {!expensesLoading && expenses?.length > 0 && (
            <div className="space-y-2">
              {expenses.map((expense) => (
                <ExpenseCard
                  key={expense.id}
                  expense={expense}
                  baseCurrency={group.base_currency}
                  isAdmin={isAdmin}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Floating add button — mobile */}
      {group.status === 'active' && !showAddExpense && (
        <div className="fixed bottom-6 right-4 sm:hidden">
          <button
            onClick={() => setShowAddExpense(true)}
            className="w-14 h-14 bg-brand-500 hover:bg-brand-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all active:scale-95"
          >
            <Plus size={24} />
          </button>
        </div>
      )}

      {/* Add expense modal */}
      {memberProfiles.length > 0 && (
        <AddExpenseModal
          open={showAddExpense}
          onClose={() => setShowAddExpense(false)}
          groupId={groupId}
          members={memberProfiles}
          baseCurrency={group.base_currency}
        />
      )}
    </div>
  )
}