import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Printer,
  Search
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Card,
  Button,
  Badge,
  PageHeader,
  EmptyState
} from '../components/common/UI';
import {
  formatCurrency,
  formatDate,
  exportToPDF,
  exportToExcel
} from '../utils/formatters';
import { computeMemberLedger } from '../utils/finance';

export default function LedgerPage() {
  const {
    db,
    group,
    currentUser,
    isMember,
    cashBookSummary
  } = useApp();

  const [ledgerTab, setLedgerTab] = useState(isMember ? 'member' : 'group');
  const [selectedMemberId, setSelectedMemberId] = useState(
    isMember ? currentUser?.memberId || '' : db.members[0]?.id || ''
  );
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // A. Individual Member Ledger
  const memberLedgerRows = useMemo(() => {
    if (!selectedMemberId) return [];
    const rows = computeMemberLedger(selectedMemberId, db.ledgerEntries);
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      if (!q) return true;
      return (
        r.description.toLowerCase().includes(q) ||
        String(r.transactionCode || '').toLowerCase().includes(q)
      );
    });
  }, [selectedMemberId, db.ledgerEntries, search, fromDate, toDate]);

  // B. Group Financial Ledger (derived directly from Cash Book running balance)
  const groupLedgerRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cashBookSummary.entries.filter((e) => {
      if (fromDate && e.date < fromDate) return false;
      if (toDate && e.date > toDate) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.transactionCode.toLowerCase().includes(q) ||
        String(e.memberName || '').toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [cashBookSummary.entries, search, fromDate, toDate]);

  const selectedMember = db.members.find((m) => m.id === selectedMemberId);

  const handleExportPDF = () => {
    if (ledgerTab === 'member') {
      const cols = [
        'Date',
        'TXN ID',
        'Description',
        'Savings',
        'Loan Issued',
        'Repayment',
        'Other',
        'Net Balance'
      ];
      const rows = memberLedgerRows.map((r) => [
        formatDate(r.date),
        r.transactionCode || '-',
        r.description,
        r.displaySavings ? formatCurrency(r.displaySavings) : '-',
        r.displayLoanIssued ? formatCurrency(r.displayLoanIssued) : '-',
        r.displayLoanRepayment ? formatCurrency(r.displayLoanRepayment) : '-',
        r.displayOtherCharges ? formatCurrency(r.displayOtherCharges) : '-',
        formatCurrency(r.runningBalance)
      ]);
      exportToPDF({
        title: `Individual Member Ledger: ${selectedMember?.fullName || ''}`,
        subtitle: `Member ID: ${selectedMember?.memberCode || '-'}`,
        groupName: group.name,
        columns: cols,
        rows,
        filename: `member_ledger_${selectedMember?.memberCode || 'shg'}.pdf`
      });
    } else {
      const cols = ['Date', 'TXN ID', 'Description', 'Received (+)', 'Paid (-)', 'Running Cash Balance'];
      const rows = groupLedgerRows.map((r) => [
        formatDate(r.date),
        r.transactionCode,
        r.description,
        r.receiptAmount !== 0 ? formatCurrency(r.receiptAmount) : '-',
        r.paymentAmount !== 0 ? formatCurrency(r.paymentAmount) : '-',
        formatCurrency(r.runningBalance)
      ]);
      exportToPDF({
        title: 'Group Financial Ledger',
        subtitle: `Opening Cash: ${formatCurrency(cashBookSummary.openingBalance)}`,
        groupName: group.name,
        columns: cols,
        rows,
        filename: 'group_financial_ledger.pdf',
        summaryRows: [`Closing Cash Balance: ${formatCurrency(cashBookSummary.closingBalance)}`]
      });
    }
  };

  const handleExportExcel = () => {
    if (ledgerTab === 'member') {
      const cols = [
        'Date',
        'TXN ID',
        'Description',
        'Savings Deposited',
        'Loan Issued',
        'Loan Repayment',
        'Other Charges',
        'Running Net Balance'
      ];
      const rows = memberLedgerRows.map((r) => [
        r.date,
        r.transactionCode || '',
        r.description,
        r.displaySavings,
        r.displayLoanIssued,
        r.displayLoanRepayment,
        r.displayOtherCharges,
        r.runningBalance
      ]);
      exportToExcel({
        sheetName: 'Member Ledger',
        columns: cols,
        rows,
        filename: `member_ledger_${selectedMember?.memberCode || 'shg'}.xlsx`
      });
    } else {
      const cols = ['Date', 'TXN ID', 'Category', 'Description', 'Money Received', 'Money Paid', 'Running Balance'];
      const rows = groupLedgerRows.map((r) => [
        r.date,
        r.transactionCode,
        r.category,
        r.description,
        r.receiptAmount,
        r.paymentAmount,
        r.runningBalance
      ]);
      exportToExcel({
        sheetName: 'Group Ledger',
        columns: cols,
        rows,
        filename: 'group_financial_ledger.xlsx'
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automatic Digital Ledger"
        subtitle="Automatically generated from verified Savings, Loans, Repayments, and Cash Book entries"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPDF}>
              <Download className="w-4 h-4" /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="w-4 h-4" /> Excel
            </Button>
          </>
        }
      />

      {/* Ledger Type Tabs & Filters */}
      <Card padding="p-4" className="no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex gap-2">
            {!isMember && (
              <Button
                size="sm"
                variant={ledgerTab === 'group' ? 'primary' : 'outline'}
                onClick={() => setLedgerTab('group')}
              >
                Group Financial Ledger
              </Button>
            )}
            <Button
              size="sm"
              variant={ledgerTab === 'member' ? 'primary' : 'outline'}
              onClick={() => setLedgerTab('member')}
            >
              Individual Member Ledger
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ledgerTab === 'member' && (
              <select
                disabled={isMember}
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium"
              >
                {db.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.memberCode})
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search description or ID..."
                className="pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </Card>

      {/* Print Header */}
      <div className="print-only mb-4">
        <h2 className="text-lg font-bold">{group.name}</h2>
        <p className="text-sm">
          {ledgerTab === 'member'
            ? `Individual Member Ledger: ${selectedMember?.fullName} (${selectedMember?.memberCode})`
            : 'Group Financial Ledger'}
        </p>
      </div>

      {/* Ledger Table */}
      <Card padding="p-0 overflow-hidden" className="print-container">
        {ledgerTab === 'member' ? (
          memberLedgerRows.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="No ledger entries for this member"
              description="Savings, loans, and repayments for this member will appear automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">TXN ID</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Savings (+)</th>
                    <th className="px-4 py-3 text-right">Loan Issued</th>
                    <th className="px-4 py-3 text-right">Repayment</th>
                    <th className="px-4 py-3 text-right">Other Charges</th>
                    <th className="px-4 py-3 text-right">Running Net Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberLedgerRows.map((row) => (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-50 ${row.isReversal ? 'bg-amber-50/50' : ''}`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(row.date)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#14532D]">
                        {row.transactionCode || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-slate-800">{row.description}</span>
                        {row.isReversal && (
                          <Badge variant="amber" className="ml-2">
                            Reversal
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-[#198754] font-medium">
                        {row.displaySavings ? formatCurrency(row.displaySavings) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right text-amber-700 font-medium">
                        {row.displayLoanIssued ? formatCurrency(row.displayLoanIssued) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right text-sky-700 font-medium">
                        {row.displayLoanRepayment ? formatCurrency(row.displayLoanRepayment) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.displayOtherCharges ? formatCurrency(row.displayOtherCharges) : '-'}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          row.runningBalance >= 0 ? 'text-[#14532D]' : 'text-rose-700'
                        }`}
                      >
                        {formatCurrency(row.runningBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : groupLedgerRows.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="No group ledger entries"
            description="Financial transactions will appear here chronologically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">TXN ID</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Money Received</th>
                  <th className="px-4 py-3 text-right">Money Paid</th>
                  <th className="px-4 py-3 text-right">Running Cash Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-[#E8F5E9]/40 font-medium text-xs">
                  <td className="px-4 py-2.5" colSpan={5}>
                    Opening Cash Balance
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-[#14532D]">
                    {formatCurrency(cashBookSummary.openingBalance)}
                  </td>
                </tr>
                {groupLedgerRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`hover:bg-slate-50 ${
                      row.status === 'reversed' ? 'bg-rose-50/40 text-slate-400' : ''
                    }`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(row.date)}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#14532D]">
                      {row.transactionCode}
                    </td>
                    <td className="px-4 py-3">
                      <span className={row.status === 'reversed' ? 'line-through' : ''}>
                        {row.description}
                      </span>
                      {row.isReversal && (
                        <Badge variant="amber" className="ml-2">
                          Reversal
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#198754]">
                      {row.receiptAmount !== 0 ? formatCurrency(row.receiptAmount) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-rose-700">
                      {row.paymentAmount !== 0 ? formatCurrency(row.paymentAmount) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatCurrency(row.runningBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
