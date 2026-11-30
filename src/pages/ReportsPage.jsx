import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Printer,
  Filter
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  Card,
  Button,
  PageHeader,
  SelectField
} from '../components/common/UI';
import {
  formatCurrency,
  formatDate,
  exportToPDF,
  exportToExcel
} from '../utils/formatters';
import { computeLoanSummary, computeMemberLedger } from '../utils/finance';

const REPORT_TYPES = [
  { id: 'monthly_savings', label: '1. Monthly Savings Report' },
  { id: 'member_savings', label: '2. Member-wise Savings Report' },
  { id: 'loan_distribution', label: '3. Loan Distribution Report' },
  { id: 'loan_outstanding', label: '4. Loan Outstanding Report' },
  { id: 'loan_repayment', label: '5. Loan Repayment Report' },
  { id: 'meeting_attendance', label: '6. Meeting Attendance Report' },
  { id: 'income_expenditure', label: '7. Income and Expenditure Report' },
  { id: 'cash_book', label: '8. Group Cash Book Report' },
  { id: 'member_ledger', label: '9. Individual Member Ledger' },
  { id: 'financial_summary', label: '10. Overall Financial Summary' }
];

export default function ReportsPage() {
  const { db, group, cashBookSummary } = useApp();

  const [reportType, setReportType] = useState('monthly_savings');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [memberId, setMemberId] = useState(db.members[0]?.id || '');
  const [generatedAt, setGeneratedAt] = useState(() => new Date().toLocaleTimeString());

  const inRange = (d) => {
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  // Compute selected report dataset dynamically from live database
  const reportData = useMemo(() => {
    switch (reportType) {
      case 'monthly_savings': {
        const map = {};
        db.savings
          .filter((s) => !s.isReversed && inRange(s.date))
          .forEach((s) => {
            const month = String(s.date).slice(0, 7);
            if (!map[month]) map[month] = { count: 0, total: 0 };
            map[month].count += 1;
            map[month].total += Number(s.amount || 0);
          });
        const columns = ['Month', 'Contributions Count', 'Total Collected (INR)'];
        const rows = Object.keys(map)
          .sort()
          .map((m) => [m, map[m].count, formatCurrency(map[m].total)]);
        const rawRows = Object.keys(map)
          .sort()
          .map((m) => [m, map[m].count, map[m].total]);
        return { title: 'Monthly Savings Report', columns, rows, rawRows };
      }

      case 'member_savings': {
        const columns = ['Member ID', 'Member Name', 'Deposits', 'Total Savings (INR)'];
        const list = db.members.map((m) => {
          const listSav = db.savings.filter(
            (s) => !s.isReversed && s.memberId === m.id && inRange(s.date)
          );
          const total = listSav.reduce((sum, s) => sum + Number(s.amount || 0), 0);
          return { code: m.memberCode, name: m.fullName, count: listSav.length, total };
        });
        return {
          title: 'Member-wise Savings Report',
          columns,
          rows: list.map((x) => [x.code, x.name, x.count, formatCurrency(x.total)]),
          rawRows: list.map((x) => [x.code, x.name, x.count, x.total])
        };
      }

      case 'loan_distribution': {
        const filtered = db.loans.filter((l) => inRange(l.issueDate || l.requestDate));
        const columns = ['Loan ID', 'Member', 'Purpose', 'Issue Date', 'Principal', 'Interest', 'Status'];
        return {
          title: 'Loan Distribution Report',
          columns,
          rows: filtered.map((l) => [
            l.loanCode,
            l.memberName,
            l.purpose,
            l.issueDate ? formatDate(l.issueDate) : 'Pending',
            formatCurrency(l.principal),
            formatCurrency(l.interestAmount),
            l.status
          ]),
          rawRows: filtered.map((l) => [
            l.loanCode,
            l.memberName,
            l.purpose,
            l.issueDate || 'Pending',
            l.principal,
            l.interestAmount,
            l.status
          ])
        };
      }

      case 'loan_outstanding': {
        const active = db.loans.filter((l) => l.status === 'active');
        const columns = ['Loan ID', 'Member', 'Total Payable', 'Repaid', 'Remaining Balance', 'Next Due'];
        const mapped = active.map((l) => ({ l, sum: computeLoanSummary(l, db.repayments) }));
        return {
          title: 'Loan Outstanding Report',
          columns,
          rows: mapped.map(({ l, sum }) => [
            l.loanCode,
            l.memberName,
            formatCurrency(sum.totalPayable),
            formatCurrency(sum.amountRepaid),
            formatCurrency(sum.remainingBalance),
            sum.nextInstallmentDate ? formatDate(sum.nextInstallmentDate) : '-'
          ]),
          rawRows: mapped.map(({ l, sum }) => [
            l.loanCode,
            l.memberName,
            sum.totalPayable,
            sum.amountRepaid,
            sum.remainingBalance,
            sum.nextInstallmentDate || '-'
          ])
        };
      }

      case 'loan_repayment': {
        const list = db.repayments.filter((r) => !r.isReversed && inRange(r.date));
        const columns = ['Receipt', 'Date', 'Loan ID', 'Member', 'Principal', 'Interest', 'Total Paid'];
        return {
          title: 'Loan Repayment Report',
          columns,
          rows: list.map((r) => [
            r.receiptNumber,
            formatDate(r.date),
            r.loanCode,
            r.memberName,
            formatCurrency(r.principalAllocated),
            formatCurrency(r.interestAllocated),
            formatCurrency(r.amount)
          ]),
          rawRows: list.map((r) => [
            r.receiptNumber,
            r.date,
            r.loanCode,
            r.memberName,
            r.principalAllocated,
            r.interestAllocated,
            r.amount
          ])
        };
      }

      case 'meeting_attendance': {
        const completed = db.meetings.filter((m) => m.status === 'completed' && inRange(m.date));
        const columns = ['Meeting ID', 'Date', 'Location', 'Present', 'Absent', 'Attendance %'];
        return {
          title: 'Meeting Attendance Report',
          columns,
          rows: completed.map((m) => {
            const p = m.attendingMemberIds?.length || 0;
            const a = m.absentMemberIds?.length || 0;
            const pct = p + a > 0 ? `${Math.round((p / (p + a)) * 100)}%` : '0%';
            return [m.meetingCode, formatDate(m.date), m.location, p, a, pct];
          }),
          rawRows: completed.map((m) => {
            const p = m.attendingMemberIds?.length || 0;
            const a = m.absentMemberIds?.length || 0;
            const pct = p + a > 0 ? Math.round((p / (p + a)) * 100) : 0;
            return [m.meetingCode, m.date, m.location, p, a, `${pct}%`];
          })
        };
      }

      case 'income_expenditure': {
        const catMap = {};
        db.transactions
          .filter((tx) => tx.status === 'confirmed' && !tx.isReversal && inRange(tx.date))
          .forEach((tx) => {
            const key = `${tx.type === 'receipt' ? 'Income' : 'Expenditure'}::${tx.category}`;
            catMap[key] = (catMap[key] || 0) + Number(tx.amount || 0);
          });
        const columns = ['Flow Type', 'Category', 'Amount (INR)'];
        const entries = Object.entries(catMap).map(([k, v]) => {
          const [flow, cat] = k.split('::');
          return { flow, cat, v };
        });
        return {
          title: 'Income and Expenditure Report',
          columns,
          rows: entries.map((e) => [e.flow, e.cat, formatCurrency(e.v)]),
          rawRows: entries.map((e) => [e.flow, e.cat, e.v])
        };
      }

      case 'cash_book': {
        const list = cashBookSummary.entries.filter((e) => inRange(e.date));
        const columns = ['Date', 'TXN ID', 'Category', 'Description', 'Receipt (+)', 'Payment (-)', 'Balance'];
        return {
          title: 'Group Cash Book Report',
          columns,
          rows: list.map((e) => [
            formatDate(e.date),
            e.transactionCode,
            e.category,
            e.description,
            e.receiptAmount ? formatCurrency(e.receiptAmount) : '-',
            e.paymentAmount ? formatCurrency(e.paymentAmount) : '-',
            formatCurrency(e.runningBalance)
          ]),
          rawRows: list.map((e) => [
            e.date,
            e.transactionCode,
            e.category,
            e.description,
            e.receiptAmount,
            e.paymentAmount,
            e.runningBalance
          ])
        };
      }

      case 'member_ledger': {
        const mem = db.members.find((m) => m.id === memberId);
        const rowsList = computeMemberLedger(memberId, db.ledgerEntries).filter((r) =>
          inRange(r.date)
        );
        const columns = ['Date', 'Description', 'Savings', 'Loan Issued', 'Repayment', 'Net Balance'];
        return {
          title: `Member Ledger: ${mem?.fullName || ''}`,
          columns,
          rows: rowsList.map((r) => [
            formatDate(r.date),
            r.description,
            r.displaySavings ? formatCurrency(r.displaySavings) : '-',
            r.displayLoanIssued ? formatCurrency(r.displayLoanIssued) : '-',
            r.displayLoanRepayment ? formatCurrency(r.displayLoanRepayment) : '-',
            formatCurrency(r.runningBalance)
          ]),
          rawRows: rowsList.map((r) => [
            r.date,
            r.description,
            r.displaySavings,
            r.displayLoanIssued,
            r.displayLoanRepayment,
            r.runningBalance
          ])
        };
      }

      case 'financial_summary':
      default: {
        const totalSavings = db.savings
          .filter((s) => !s.isReversed)
          .reduce((sum, s) => sum + Number(s.amount || 0), 0);
        const issued = db.loans.filter((l) => l.status === 'active' || l.status === 'completed');
        const totalLoans = issued.reduce((sum, l) => sum + Number(l.principal || 0), 0);
        const totalOut = issued.reduce(
          (sum, l) => sum + computeLoanSummary(l, db.repayments).remainingBalance,
          0
        );
        const totalRepaid = db.repayments
          .filter((r) => !r.isReversed)
          .reduce((sum, r) => sum + Number(r.amount || 0), 0);

        const summaryList = [
          ['Group Name', group.name],
          ['Total Active Members', db.members.filter((m) => m.status === 'active').length],
          ['Opening Cash Balance', formatCurrency(cashBookSummary.openingBalance)],
          ['Total Group Savings', formatCurrency(totalSavings)],
          ['Total Loans Disbursed (Principal)', formatCurrency(totalLoans)],
          ['Total Loan Repayments Received', formatCurrency(totalRepaid)],
          ['Current Outstanding Loan Balance', formatCurrency(totalOut)],
          ['Total Cash Receipts', formatCurrency(cashBookSummary.totalReceipts)],
          ['Total Cash Payments', formatCurrency(cashBookSummary.totalPayments)],
          ['Current Closing Cash Balance', formatCurrency(cashBookSummary.closingBalance)]
        ];
        return {
          title: 'Overall Financial Summary',
          columns: ['Financial Metric', 'Value'],
          rows: summaryList,
          rawRows: summaryList
        };
      }
    }
  }, [reportType, db, group, cashBookSummary, fromDate, toDate, memberId]);

  // Analytics Chart: Monthly Cash Inflow vs Outflow
  const chartData = useMemo(() => {
    const map = {};
    db.transactions
      .filter((tx) => tx.status === 'confirmed' && !tx.isReversal)
      .forEach((tx) => {
        const m = String(tx.date || '').slice(0, 7);
        if (!m) return;
        if (!map[m]) map[m] = { month: m, receipts: 0, payments: 0 };
        if (tx.type === 'receipt') map[m].receipts += Number(tx.amount || 0);
        else map[m].payments += Number(tx.amount || 0);
      });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [db.transactions]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Generate official SHG financial reports, export to PDF/Excel, or print for group records"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print Report
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportToPDF({
                  title: reportData.title,
                  subtitle: `${fromDate || 'All'} to ${toDate || 'Present'}`,
                  groupName: group.name,
                  columns: reportData.columns,
                  rows: reportData.rows,
                  filename: `shg_${reportType}.pdf`
                })
              }
            >
              <Download className="w-4 h-4" /> Download PDF
            </Button>
            <Button
              size="sm"
              onClick={() =>
                exportToExcel({
                  sheetName: reportData.title,
                  columns: reportData.columns,
                  rows: reportData.rawRows,
                  filename: `shg_${reportType}.xlsx`
                })
              }
            >
              <FileSpreadsheet className="w-4 h-4" /> Export Excel
            </Button>
          </>
        }
      />

      {/* Analytics Chart */}
      <Card className="no-print">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Monthly Receipts vs Payments Analytics
            </h3>
            <p className="text-xs text-slate-500">Live comparison from group cash book</p>
          </div>
          <BarChart3 className="w-5 h-5 text-[#198754]" />
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(val) => formatCurrency(val)} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="receipts" name="Receipts (+)" fill="#198754" radius={[4, 4, 0, 0]} />
              <Bar dataKey="payments" name="Payments (-)" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Report Selector & Filters */}
      <Card padding="p-4" className="no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <SelectField
            label="Report Category"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="lg:col-span-2"
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.label}
              </option>
            ))}
          </SelectField>

          {reportType === 'member_ledger' ? (
            <SelectField
              label="Select Member"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
            >
              {db.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </SelectField>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <Button onClick={() => setGeneratedAt(new Date().toLocaleTimeString())}>
            <Filter className="w-4 h-4" /> Generate Report
          </Button>
        </div>
      </Card>

      {/* Report Table Output */}
      <Card className="print-container">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-[#14532D]">{reportData.title}</h2>
            <p className="text-xs text-slate-500">
              {group.name} • Generated at {generatedAt}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#E8F5E9] text-[#14532D] text-xs uppercase">
              <tr>
                {reportData.columns.map((col) => (
                  <th key={col} className="px-4 py-3 font-bold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={reportData.columns.length}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    No records found for this report criteria.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5 text-slate-800">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
