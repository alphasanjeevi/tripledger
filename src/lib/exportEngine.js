// ─── Export Engine ────────────────────────────────────────────────────────────
// WHY separate file: export logic is complex, has no UI concerns, and we want
// to keep components clean. This module is pure functions — easy to test.
//
// jsPDF v4 uses ESM — import autoTable plugin separately.

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { formatCurrency, formatDate } from '@/lib/utils'

// ─── PDF Export ───────────────────────────────────────────────────────────────
export async function exportToPDF({ group, members, expenses, settlements, chartData }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const currency  = group.base_currency
  const pageW     = doc.internal.pageSize.getWidth()
  const pageH     = doc.internal.pageSize.getHeight()
  const margin    = 16
  const colW      = pageW - margin * 2

  // ── Brand colours ──
  const BRAND  = [14, 165, 233]   // sky-500
  const DARK   = [15, 23, 42]     // slate-900
  const MUTED  = [100, 116, 139]  // slate-500
  const LIGHT  = [241, 245, 249]  // slate-100

  let y = margin

  // ── Header ──────────────────────────────────────────────────────────────────
  doc.setFillColor(...BRAND)
  doc.roundedRect(margin, y, colW, 22, 3, 3, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.text(group.name, margin + 6, y + 9)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.text('TripLedger Expense Report', margin + 6, y + 15)
  doc.text(`Generated ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}`, pageW - margin - 6, y + 15, { align: 'right' })

  y += 28

  // ── Summary strip ────────────────────────────────────────────────────────────
  if (chartData) {
    const cols    = 3
    const boxW    = (colW - 4) / cols
    const summaryItems = [
      { label: 'Total spent',      value: formatCurrency(chartData.summary.totalSpent, currency) },
      { label: 'Per person (avg)', value: formatCurrency(chartData.summary.avgPerPerson, currency) },
      { label: 'Expenses',         value: String(expenses.length) },
    ]

    summaryItems.forEach((item, i) => {
      const x = margin + i * (boxW + 2)
      doc.setFillColor(...LIGHT)
      doc.roundedRect(x, y, boxW, 14, 2, 2, 'F')
      doc.setTextColor(...BRAND)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.text(item.value, x + boxW / 2, y + 6, { align: 'center' })
      doc.setTextColor(...MUTED)
      doc.setFontSize(7)
      doc.setFont('helvetica', 'normal')
      doc.text(item.label, x + boxW / 2, y + 11, { align: 'center' })
    })

    y += 20
  }

  // ── Expense table ────────────────────────────────────────────────────────────
  doc.setTextColor(...DARK)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text('Expenses', margin, y)
  y += 4

  const memberMap = {}
  members.forEach((m) => { memberMap[m.profiles.id] = m.profiles.display_name })

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Date', 'Description', 'Category', 'Paid by', 'Split', 'Amount']],
    body: expenses.map((e) => [
      formatDate(e.expense_date),
      e.description,
      `${e.category?.icon || ''} ${e.category?.name || '—'}`.trim(),
      memberMap[e.paid_by] || '—',
      e.split_type.charAt(0).toUpperCase() + e.split_type.slice(1),
      formatCurrency(e.amount_in_base, currency),
    ]),
    headStyles: {
      fillColor: BRAND,
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      cellPadding: 3,
    },
    bodyStyles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: DARK,
    },
    alternateRowStyles: { fillColor: LIGHT },
    columnStyles: {
      0: { cellWidth: 20 },
      5: { halign: 'right', cellWidth: 24 },
    },
    showFoot: 'lastPage',
    foot: [[
      '', '', '', '', 'Total',
      formatCurrency(chartData?.summary.totalSpent ?? 0, currency),
    ]],
    footStyles: {
      fillColor: LIGHT,
      textColor: DARK,
      fontStyle: 'bold',
      fontSize: 8,
    },
  })

  y = doc.lastAutoTable.finalY + 10

  // ── Balances table ───────────────────────────────────────────────────────────
  if (y + 60 > pageH) { doc.addPage(); y = margin }

  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...DARK)
  doc.text('Balances', margin, y)
  y += 4

  if (chartData) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Member', 'Paid total', 'Their share', 'Net balance']],
      body: chartData.balanceByPerson.map((b) => {
        const paid  = chartData.spendByPerson.find((p) => p.name === b.name)?.value ?? 0
        const share = chartData.shareByPerson.find((s) => s.name === b.name)?.value ?? 0
        return [
          b.name,
          formatCurrency(paid, currency),
          formatCurrency(share, currency),
          (b.value >= 0 ? '+' : '') + formatCurrency(b.value, currency),
        ]
      }),
      headStyles: {
        fillColor: BRAND,
        textColor: [255, 255, 255],
        fontSize: 8,
        fontStyle: 'bold',
        cellPadding: 3,
      },
      bodyStyles: { fontSize: 8, cellPadding: 3 },
      alternateRowStyles: { fillColor: LIGHT },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
      },
    })
    y = doc.lastAutoTable.finalY + 10
  }

  // ── Settlement history ────────────────────────────────────────────────────────
  if (settlements?.length > 0) {
    if (y + 40 > pageH) { doc.addPage(); y = margin }

    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...DARK)
    doc.text('Recorded payments', margin, y)
    y += 4

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Date', 'From', 'To', 'Amount']],
      body: settlements.map((s) => [
        formatDate(s.settled_at),
        s.payer?.display_name || '—',
        s.payee?.display_name || '—',
        formatCurrency(s.amount, currency),
      ]),
      headStyles: {
        fillColor: [16, 185, 129], // emerald-500
        textColor: [255, 255, 255],
        fontSize: 8,
        fontStyle: 'bold',
        cellPadding: 3,
      },
      bodyStyles: { fontSize: 8, cellPadding: 3 },
      alternateRowStyles: { fillColor: [236, 253, 245] }, // emerald-50
      columnStyles: { 3: { halign: 'right' } },
    })
  }

  // ── Footer on every page ─────────────────────────────────────────────────────
  const totalPages = doc.internal.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFontSize(7)
    doc.setTextColor(...MUTED)
    doc.text(
      `TripLedger · ${group.name} · Page ${i} of ${totalPages}`,
      pageW / 2, pageH - 8,
      { align: 'center' }
    )
  }

  doc.save(`${group.name.replace(/\s+/g, '_')}_expenses.pdf`)
}

// ─── Excel Export ─────────────────────────────────────────────────────────────
export function exportToExcel({ group, members, expenses, settlements, chartData }) {
  const wb       = XLSX.utils.book_new()
  const currency = group.base_currency

  const memberMap = {}
  members.forEach((m) => { memberMap[m.profiles.id] = m.profiles.display_name })

  // ── Sheet 1: All Expenses ────────────────────────────────────────────────────
  const expenseRows = expenses.map((e) => ({
    Date:        e.expense_date,
    Description: e.description,
    Category:    e.category?.name || 'Uncategorised',
    'Paid by':   memberMap[e.paid_by] || '—',
    'Split type': e.split_type,
    Currency:    e.currency,
    Amount:      parseFloat(e.amount),
    [`Amount (${currency})`]: parseFloat(e.amount_in_base),
    Notes:       e.notes || '',
  }))

  // Add total row
  expenseRows.push({
    Date: '',
    Description: 'TOTAL',
    Category: '',
    'Paid by': '',
    'Split type': '',
    Currency: currency,
    Amount: '',
    [`Amount (${currency})`]: chartData?.summary.totalSpent ?? 0,
    Notes: '',
  })

  const wsExpenses = XLSX.utils.json_to_sheet(expenseRows)
  wsExpenses['!cols'] = [
    { wch: 12 }, { wch: 30 }, { wch: 18 }, { wch: 18 },
    { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 16 }, { wch: 24 },
  ]
  XLSX.utils.book_append_sheet(wb, wsExpenses, 'Expenses')

  // ── Sheet 2: Split Detail ────────────────────────────────────────────────────
  const splitRows = []
  expenses.forEach((e) => {
    e.expense_splits?.forEach((s) => {
      splitRows.push({
        'Expense date':    e.expense_date,
        'Expense':         e.description,
        'Member':          memberMap[s.user_id] || '—',
        'Their share':     parseFloat(s.amount),
        'Percentage':      s.percentage ? `${s.percentage}%` : '',
        'Paid by':         memberMap[e.paid_by] || '—',
        'Currency':        currency,
      })
    })
  })

  const wsSplits = XLSX.utils.json_to_sheet(splitRows)
  wsSplits['!cols'] = [
    { wch: 14 }, { wch: 28 }, { wch: 18 },
    { wch: 14 }, { wch: 12 }, { wch: 18 }, { wch: 10 },
  ]
  XLSX.utils.book_append_sheet(wb, wsSplits, 'Split Detail')

  // ── Sheet 3: Balances ────────────────────────────────────────────────────────
  if (chartData) {
    const balanceRows = chartData.balanceByPerson.map((b) => {
      const paid  = chartData.spendByPerson.find((p) => p.name === b.name)?.value ?? 0
      const share = chartData.shareByPerson.find((s) => s.name === b.name)?.value ?? 0
      return {
        Member:         b.name,
        'Total paid':   paid,
        'Their share':  share,
        'Net balance':  b.value,
        Status:         b.value > 0.01 ? 'Gets back' : b.value < -0.01 ? 'Owes' : 'Settled',
      }
    })

    const wsBalances = XLSX.utils.json_to_sheet(balanceRows)
    wsBalances['!cols'] = [
      { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
    ]
    XLSX.utils.book_append_sheet(wb, wsBalances, 'Balances')
  }

  // ── Sheet 4: Settlement history ───────────────────────────────────────────────
  if (settlements?.length > 0) {
    const settlementRows = settlements.map((s) => ({
      Date:    formatDate(s.settled_at),
      From:    s.payer?.display_name || '—',
      To:      s.payee?.display_name || '—',
      Amount:  parseFloat(s.amount),
      Currency: currency,
      Note:    s.note || '',
    }))

    const wsSettlements = XLSX.utils.json_to_sheet(settlementRows)
    wsSettlements['!cols'] = [
      { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 10 }, { wch: 24 },
    ]
    XLSX.utils.book_append_sheet(wb, wsSettlements, 'Payments')
  }

  // ── Sheet 5: Category summary ─────────────────────────────────────────────────
  if (chartData) {
    const catRows = chartData.spendByCategory.map((c) => ({
      Category: c.name,
      Total:    c.value,
      Currency: currency,
      Share:    chartData.summary.totalSpent > 0
        ? `${((c.value / chartData.summary.totalSpent) * 100).toFixed(1)}%`
        : '0%',
    }))

    const wsCats = XLSX.utils.json_to_sheet(catRows)
    wsCats['!cols'] = [{ wch: 20 }, { wch: 14 }, { wch: 10 }, { wch: 10 }]
    XLSX.utils.book_append_sheet(wb, wsCats, 'By Category')
  }

  XLSX.writeFile(wb, `${group.name.replace(/\s+/g, '_')}_expenses.xlsx`)
}