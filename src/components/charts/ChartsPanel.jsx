import { useState } from 'react'
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line, Area, AreaChart,
} from 'recharts'
import { useChartData } from '@/hooks/useChartData'
import { formatCurrency, cn } from '@/lib/utils'

// ─── Chart colour palette ─────────────────────────────────────────────────────
const PALETTE = [
  '#0ea5e9', '#f97316', '#8b5cf6', '#10b981',
  '#f59e0b', '#ec4899', '#06b6d4', '#6366f1',
  '#84cc16', '#ef4444', '#64748b', '#14b8a6',
]

const TABS = ['Overview', 'By category', 'By person', 'Over time']

// ─── Shared tooltip style ─────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label, currency, showLabel = true }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3 py-2.5 text-xs">
      {showLabel && label && (
        <p className="text-slate-500 mb-1">{label}</p>
      )}
      {payload.map((p, i) => (
        <p key={i} className="font-semibold" style={{ color: p.color || p.fill }}>
          {p.name}: {formatCurrency(p.value, currency)}
        </p>
      ))}
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyChart({ message }) {
  return (
    <div className="h-48 flex flex-col items-center justify-center text-center">
      <div className="text-3xl mb-2">📊</div>
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  )
}

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-4 flex-1">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className="text-lg font-bold text-slate-900 tabular-nums">{value}</p>
      {sub && <p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>}
    </div>
  )
}

// ─── Main ChartsPanel ─────────────────────────────────────────────────────────
export function ChartsPanel({ expenses, members, baseCurrency }) {
  const [activeTab, setActiveTab] = useState('Overview')
  const chartData = useChartData(expenses, members, baseCurrency)

  if (!expenses?.length) {
    return (
      <EmptyChart message="Add expenses to see your spending breakdown" />
    )
  }

  if (!chartData) return null

  return (
    <div className="space-y-4">

      {/* ── Summary stats ── */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <StatCard
          label="Total spent"
          value={formatCurrency(chartData.summary.totalSpent, baseCurrency)}
          sub={`${expenses.length} expenses`}
        />
        <StatCard
          label="Per person"
          value={formatCurrency(chartData.summary.avgPerPerson, baseCurrency)}
          sub="average"
        />
        <StatCard
          label="Per day"
          value={formatCurrency(chartData.summary.avgPerDay, baseCurrency)}
          sub="average"
        />
      </div>

      {/* ── Tab bar ── */}
      <div className="flex gap-1 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all',
              activeTab === tab
                ? 'bg-brand-500 text-white'
                : 'text-slate-500 hover:bg-slate-100'
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === 'Overview' && (
        <div className="space-y-4">
          {/* Mini pie + category list */}
          <div className="card p-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Spend by category
            </h3>
            <div className="flex items-center gap-4">
              <div className="w-36 h-36 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData.spendByCategory}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={32}
                      outerRadius={56}
                      strokeWidth={2}
                      stroke="#fff"
                    >
                      {chartData.spendByCategory.map((entry, i) => (
                        <Cell
                          key={entry.name}
                          fill={entry.color || PALETTE[i % PALETTE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={<ChartTooltip currency={baseCurrency} showLabel={false} />}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1.5 min-w-0">
                {chartData.spendByCategory.slice(0, 6).map((cat, i) => {
                  const pct = chartData.summary.totalSpent > 0
                    ? ((cat.value / chartData.summary.totalSpent) * 100).toFixed(0)
                    : 0
                  return (
                    <div key={cat.name} className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ background: cat.color || PALETTE[i % PALETTE.length] }}
                      />
                      <span className="text-xs text-slate-600 truncate flex-1">{cat.icon} {cat.name}</span>
                      <span className="text-xs font-semibold text-slate-700 tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Who paid bar */}
          <div className="card p-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Paid by
            </h3>
            <ResponsiveContainer width="100%" height={140}>
              <BarChart data={chartData.spendByPerson} layout="vertical" barSize={18}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  width={70}
                  tickFormatter={(v) => v.split(' ')[0]}
                />
                <Tooltip content={<ChartTooltip currency={baseCurrency} />} />
                <Bar dataKey="value" name="Paid" radius={[0, 6, 6, 0]}>
                  {chartData.spendByPerson.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── BY CATEGORY TAB ── */}
      {activeTab === 'By category' && (
        <div className="card p-4">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Spend by category
          </h3>
          {chartData.spendByCategory.length === 0 ? (
            <EmptyChart message="No categorised expenses yet" />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={chartData.spendByCategory}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    strokeWidth={2}
                    stroke="#fff"
                    label={({ name, percent }) =>
                      percent > 0.06 ? `${(percent * 100).toFixed(0)}%` : ''
                    }
                    labelLine={false}
                  >
                    {chartData.spendByCategory.map((entry, i) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color || PALETTE[i % PALETTE.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip currency={baseCurrency} showLabel={false} />} />
                </PieChart>
              </ResponsiveContainer>

              {/* Full category list */}
              <div className="space-y-2 mt-3 border-t border-slate-100 pt-3">
                {chartData.spendByCategory.map((cat, i) => {
                  const pct = chartData.summary.totalSpent > 0
                    ? ((cat.value / chartData.summary.totalSpent) * 100).toFixed(1)
                    : 0
                  return (
                    <div key={cat.name} className="flex items-center gap-2">
                      <span className="text-sm">{cat.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-xs text-slate-600 truncate">{cat.name}</span>
                          <span className="text-xs font-semibold text-slate-700 tabular-nums ml-2">
                            {formatCurrency(cat.value, baseCurrency)}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              background: cat.color || PALETTE[i % PALETTE.length],
                            }}
                          />
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 tabular-nums w-8 text-right">
                        {pct}%
                      </span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── BY PERSON TAB ── */}
      {activeTab === 'By person' && (
        <div className="space-y-3">
          {/* Paid vs share */}
          <div className="card p-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Paid vs share
            </h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart
                data={members.map((m) => ({
                  name: m.profiles.display_name.split(' ')[0],
                  paid:  chartData.spendByPerson.find(p => p.name === m.profiles.display_name)?.value ?? 0,
                  share: chartData.shareByPerson.find(s => s.name === m.profiles.display_name)?.value ?? 0,
                }))}
                barGap={3}
                barSize={18}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} width={45}
                  tickFormatter={(v) => `${(v/1000).toFixed(0)}k`}
                />
                <Tooltip content={<ChartTooltip currency={baseCurrency} />} />
                <Bar dataKey="paid" name="Paid" fill="#0ea5e9" radius={[4,4,0,0]} />
                <Bar dataKey="share" name="Share" fill="#e0f2fe" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Net balance */}
          <div className="card p-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Net balance
            </h3>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={chartData.balanceByPerson} barSize={22}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) => v.split(' ')[0]}
                />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} width={45} />
                <Tooltip content={<ChartTooltip currency={baseCurrency} />} />
                <Bar dataKey="value" name="Balance" radius={[4,4,0,0]}>
                  {chartData.balanceByPerson.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={entry.value >= 0 ? '#10b981' : '#ef4444'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <p className="text-[10px] text-slate-400 mt-2 text-center">
              Green = gets money back · Red = owes money
            </p>
          </div>
        </div>
      )}

      {/* ── OVER TIME TAB ── */}
      {activeTab === 'Over time' && (
        <div className="card p-4">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Cumulative spend
          </h3>
          {chartData.spendOverTime.length < 2 ? (
            <EmptyChart message="Add more expenses across different days to see the trend" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData.spendOverTime}>
                <defs>
                  <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#0ea5e9" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  width={50}
                  tickFormatter={(v) =>
                    v >= 1000 ? `${(v/1000).toFixed(1)}k` : String(v)
                  }
                />
                <Tooltip content={<ChartTooltip currency={baseCurrency} />} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  fill="url(#spendGrad)"
                  dot={{ r: 3, fill: '#0ea5e9', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  )
}