import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Plus, Users, Receipt, ArrowLeftRight, BarChart2, Download, Loader2 } from 'lucide-react'

import { useGroup, useGroupMembers } from '@/hooks/useGroups'
import { useExpenses } from '@/hooks/useExpenses'
import { useSettlements } from '@/hooks/useSettlements'
import { useChartData } from '@/hooks/useChartData'
import { useGroupRealtime } from '@/hooks/useRealtime'
import { useAuth } from '@/store/authStore'
import { Avatar } from '@/components/ui/Avatar'
import { InviteLinkBox } from '@/components/groups/InviteLinkBox'
import { AddExpenseModal } from '@/components/expenses/AddExpenseModal'
import { ExpenseCard } from '@/components/expenses/ExpenseCard'
import { SettlementScreen } from '@/components/settlements/SettlementScreen'
import { ChartsPanel } from '@/components/charts/ChartsPanel'
import { OnlinePresence } from '@/components/ui/OnlinePresence'
import { exportToPDF, exportToExcel } from '@/lib/exportEngine'
import { formatCurrency, cn } from '@/lib/utils'
import toast from 'react-hot-toast'

const TABS = [
  { id: 'expenses', label: 'Expenses',  icon: Receipt },
  { id: 'charts',   label: 'Charts',    icon: BarChart2 },
  { id: 'settle',   label: 'Settle up', icon: ArrowLeftRight },
]

function Skeleton({ className }) {
  return <div className={cn('skeleton rounded', className)} />
}

export function GroupPage() {
  const { groupId } = useParams()
  const navigate    = useNavigate()
  const { user }    = useAuth()

  const { data: group,       isLoading: groupLoading    } = useGroup(groupId)
  const { data: members,     isLoading: membersLoading  } = useGroupMembers(groupId)
  const { data: expenses,    isLoading: expensesLoading } = useExpenses(groupId)
  const { data: settlements                              } = useSettlements(groupId)

  const chartData = useChartData(expenses ?? [], members ?? [], group?.base_currency)

  // Phase 3: Realtime subscriptions + presence
  const { onlineUsers } = useGroupRealtime(groupId)

  const [activeTab,      setActiveTab]      = useState('expenses')
  const [showAddExpense, setShowAddExpense] = useState(false)
  const [showMembers,    setShowMembers]    = useState(false)
  const [exporting,      setExporting]      = useState(null) // 'pdf' | 'excel' | null

  const isLoading      = groupLoading || membersLoading
  const myMembership   = members?.find((m) => m.profiles.id === user?.id)
  const isAdmin        = myMembership?.role === 'admin'
  const memberProfiles = members?.map((m) => m.profiles) ?? []

  const totalSpent = expenses?.reduce((sum, e) => sum + parseFloat(e.amount_in_base), 0) ?? 0
  const myTotal    = expenses?.reduce((sum, e) => {
    const split = e.expense_splits?.find((s) => s.user_id === user?.id)
    return sum + (split ? parseFloat(split.amount) : 0)
  }, 0) ?? 0

  // ── Export handlers ──────────────────────────────────────────────────────────
  async function handleExportPDF() {
    if (!expenses?.length) return toast.error('No expenses to export')
    setExporting('pdf')
    try {
      await exportToPDF({ group, members, expenses, settlements: settlements ?? [], chartData })
    } catch (e) {
      toast.error('Export failed — ' + e.message)
    }
    setExporting(null)
  }

  function handleExportExcel() {
    if (!expenses?.length) return toast.error('No expenses to export')
    setExporting('excel')
    try {
      exportToExcel({ group, members, expenses, settlements: settlements ?? [], chartData })
    } catch (e) {
      toast.error('Export failed — ' + e.message)
    }
    setExporting(null)
  }

  // ── Loading state ────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-subtle">
        <header className="bg-white border-b border-slate-100 h-14 flex items-center px-4">
          <Skeleton className="h-4 w-24" />
        </header>
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-3">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-surface-subtle flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-500 text-sm mb-3">Group not found</p>
          <Link to="/dashboard" className="btn-secondary inline-flex">← Dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-subtle pb-28">

      {/* ── Sticky header ── */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <button onClick={() => navigate('/dashboard')} className="btn-ghost px-2 -ml-2 gap-1.5 flex-shrink-0">
            <ArrowLeft size={15} />
            <span className="text-sm hidden sm:inline">Trips</span>
          </button>

          <h1 className="text-sm font-semibold text-slate-800 truncate flex-1 text-center">
            {group.name}
          </h1>

          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Online presence indicator */}
            <OnlinePresence onlineUsers={onlineUsers} />
            {/* Export menu */}
            {expenses?.length > 0 && (
              <div className="relative group">
                <button
                  className="btn-ghost px-2 gap-1 text-slate-500"
                  title="Export"
                >
                  {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                </button>
                {/* Dropdown */}
                <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden w-36 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20">
                  <button
                    onClick={handleExportPDF}
                    disabled={!!exporting}
                    className="w-full px-3 py-2.5 text-xs text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    📄 Export PDF
                  </button>
                  <button
                    onClick={handleExportExcel}
                    disabled={!!exporting}
                    className="w-full px-3 py-2.5 text-xs text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 border-t border-slate-100"
                  >
                    📊 Export Excel
                  </button>
                </div>
              </div>
            )}

            {/* Members toggle */}
            <button
              onClick={() => setShowMembers((v) => !v)}
              className="btn-ghost px-2 gap-1.5 text-slate-500"
            >
              <Users size={15} />
              <span className="text-xs font-medium">{members?.length}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-4 space-y-3">

        {/* ── Summary cards ── */}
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
              {group.status === 'settled'
                ? <span className="text-emerald-500 font-medium">✓ Settled</span>
                : 'your portion'}
            </p>
          </div>
        </div>

        {/* ── Members panel ── */}
        {showMembers && (
          <div className="card p-4 animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-700">Members</h2>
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
                    <span className="text-[10px] font-medium text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full border border-brand-100">
                      Admin
                    </span>
                  )}
                </div>
              ))}
            </div>
            {isAdmin && group.status === 'active' && (
              <InviteLinkBox inviteToken={group.invite_token} />
            )}
          </div>
        )}

        {/* ── Tab bar ── */}
        <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all',
                  activeTab === tab.id
                    ? 'bg-white shadow-sm text-slate-800'
                    : 'text-slate-500 hover:text-slate-700'
                )}
              >
                <Icon size={13} />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                {tab.id === 'expenses' && (expenses?.length ?? 0) > 0 && (
                  <span className={cn(
                    'text-[9px] font-bold px-1.5 py-0.5 rounded-full',
                    activeTab === 'expenses'
                      ? 'bg-brand-100 text-brand-600'
                      : 'bg-slate-200 text-slate-500'
                  )}>
                    {expenses.length}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* ── EXPENSES TAB ── */}
        {activeTab === 'expenses' && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-slate-700">All expenses</h2>
              {group.status === 'active' && (
                <button onClick={() => setShowAddExpense(true)} className="btn-primary py-1.5 text-xs">
                  <Plus size={13} /> Add
                </button>
              )}
            </div>

            {expensesLoading && (
              <div className="space-y-2">
                {[1,2,3].map((i) => (
                  <div key={i} className="card p-3.5 flex items-center gap-3">
                    <Skeleton className="w-9 h-9 rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-2/3" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            )}

            {!expensesLoading && expenses?.length === 0 && (
              <div className="card p-8 text-center">
                <div className="text-3xl mb-2">🧾</div>
                <p className="text-sm font-semibold text-slate-700 mb-1">No expenses yet</p>
                <p className="text-xs text-slate-400 mb-4">Add the first expense for this trip</p>
                {group.status === 'active' && (
                  <button onClick={() => setShowAddExpense(true)} className="btn-primary text-sm">
                    <Plus size={14} /> Add first expense
                  </button>
                )}
              </div>
            )}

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
        )}

        {/* ── CHARTS TAB ── */}
        {activeTab === 'charts' && (
          <ChartsPanel
            expenses={expenses ?? []}
            members={members ?? []}
            baseCurrency={group.base_currency}
          />
        )}

        {/* ── SETTLE TAB ── */}
        {activeTab === 'settle' && members && expenses && (
          <SettlementScreen
            group={group}
            members={members}
            expenses={expenses}
          />
        )}

      </main>

      {/* ── FAB (mobile, expenses tab) ── */}
      {activeTab === 'expenses' && group.status === 'active' && !showAddExpense && (
        <div className="fixed bottom-6 right-4 sm:hidden z-20">
          <button
            onClick={() => setShowAddExpense(true)}
            className="w-14 h-14 bg-brand-500 hover:bg-brand-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all active:scale-95"
          >
            <Plus size={24} />
          </button>
        </div>
      )}

      {/* ── Add expense modal ── */}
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