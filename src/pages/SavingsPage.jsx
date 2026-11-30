import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  PiggyBank,
  PlusCircle,
  Search,
  Download,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Card,
  StatCard,
  Button,
  Badge,
  PageHeader,
  Modal,
  InputField,
  SelectField,
  EmptyState
} from '../components/common/UI';
import {
  formatCurrency,
  formatDate,
  todayISO,
  currentMonthKey,
  exportToPDF,
  exportToExcel
} from '../utils/formatters';

export default function SavingsPage() {
  const {
    db,
    group,
    currentUser,
    isMember,
    canEdit,
    recordSavings
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [form, setForm] = useState({
    memberId: '',
    frequency: group.defaultSavingsFrequency || 'Monthly',
    amount: String(group.defaultSavingsAmount || 100),
    date: todayISO(),
    paymentMethod: 'Cash',
    reference: '',
    notes: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const activeMembers = useMemo(
    () => db.members.filter((m) => m.status === 'active'),
    [db.members]
  );

  useEffect(() => {
    if (searchParams.get('action') === 'add' && canEdit) {
      openRecordModal();
      setSearchParams({});
    }
  }, [searchParams, canEdit]);

  const openRecordModal = (preselectedMemberId = '') => {
    setForm({
      memberId: preselectedMemberId || activeMembers[0]?.id || '',
      frequency: group.defaultSavingsFrequency || 'Monthly',
      amount: String(group.defaultSavingsAmount || 100),
      date: todayISO(),
      paymentMethod: 'Cash',
      reference: '',
      notes: ''
    });
    setModalOpen(true);
  };

  const validSavings = useMemo(
    () =>
      db.savings
        .filter((s) => !s.isReversed)
        .filter((s) => (!isMember ? true : s.memberId === currentUser?.memberId)),
    [db.savings, isMember, currentUser]
  );

  const curMonth = currentMonthKey();

  const summary = useMemo(() => {
    const totalGroupSavings = db.savings
      .filter((s) => !s.isReversed)
      .reduce((sum, s) => sum + Number(s.amount || 0), 0);

    const monthlySavings = db.savings
      .filter((s) => !s.isReversed && String(s.date || '').startsWith(curMonth))
      .reduce((sum, s) => sum + Number(s.amount || 0), 0);

    const paidThisMonthIds = new Set(
      db.savings
        .filter((s) => !s.isReversed && String(s.date || '').startsWith(curMonth))
        .map((s) => s.memberId)
    );

    const pendingMembers = activeMembers.filter((m) => !paidThisMonthIds.has(m.id));

    return {
      totalGroupSavings,
      monthlySavings,
      pendingMembers
    };
  }, [db.savings, activeMembers, curMonth]);

  // Member-wise savings balances
  const memberWiseBalances = useMemo(() => {
    const list = isMember
      ? db.members.filter((m) => m.id === currentUser?.memberId)
      : db.members;

    return list.map((m) => {
      const mSav = db.savings.filter((s) => !s.isReversed && s.memberId === m.id);
      const total = mSav.reduce((sum, s) => sum + Number(s.amount || 0), 0);
      const thisMonth = mSav
        .filter((s) => String(s.date || '').startsWith(curMonth))
        .reduce((sum, s) => sum + Number(s.amount || 0), 0);
      return {
        ...m,
        totalSaved: total,
        entriesCount: mSav.length,
        paidThisMonth: thisMonth > 0
      };
    });
  }, [db.members, db.savings, curMonth, isMember, currentUser]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...validSavings]
      .filter((s) => {
        if (memberFilter !== 'all' && s.memberId !== memberFilter) return false;
        if (fromDate && s.date < fromDate) return false;
        if (toDate && s.date > toDate) return false;
        if (!q) return true;
        return (
          s.memberName.toLowerCase().includes(q) ||
          String(s.memberCode || '').toLowerCase().includes(q) ||
          String(s.reference || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [validSavings, search, memberFilter, fromDate, toDate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await recordSavings(form);
      if (res.success) {
        setModalOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportPDF = () => {
    const cols = ['Member ID', 'Member Name', 'Total Contributions', 'Current Month', 'Total Savings (INR)'];
    const rows = memberWiseBalances.map((m) => [
      m.memberCode,
      m.fullName,
      String(m.entriesCount),
      m.paidThisMonth ? 'Paid' : 'Pending',
      formatCurrency(m.totalSaved)
    ]);
    exportToPDF({
      title: 'Member-wise Savings Statement',
      subtitle: `Period up to ${formatDate(todayISO())}`,
      groupName: group.name,
      columns: cols,
      rows,
      filename: 'shg_savings_statement.pdf',
      summaryRows: [`Total Group Savings: ${formatCurrency(summary.totalGroupSavings)}`]
    });
  };

  const handleExportExcel = () => {
    const cols = ['Date', 'Member ID', 'Member Name', 'Frequency', 'Method', 'Reference', 'Amount (INR)', 'Notes'];
    const rows = filteredHistory.map((s) => [
      s.date,
      s.memberCode,
      s.memberName,
      s.frequency,
      s.paymentMethod,
      s.reference || '-',
      Number(s.amount),
      s.notes || ''
    ]);
    exportToExcel({
      sheetName: 'Savings History',
      columns: cols,
      rows,
      filename: 'shg_savings_history.xlsx'
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isMember ? 'My Savings Account' : 'Savings Management'}
        subtitle="Record regular weekly or monthly savings contributions and track member balances"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExportPDF}>
              <Download className="w-4 h-4" /> Statement PDF
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="w-4 h-4" /> Export Excel
            </Button>
            {canEdit && (
              <Button size="sm" onClick={() => openRecordModal()}>
                <PlusCircle className="w-4 h-4" /> Record Savings
              </Button>
            )}
          </>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Group Savings"
          value={formatCurrency(summary.totalGroupSavings)}
          subtitle="Cumulative verified deposits"
          icon={PiggyBank}
          color="green"
        />
        <StatCard
          title={`This Month (${curMonth})`}
          value={formatCurrency(summary.monthlySavings)}
          subtitle={`Expected: ${formatCurrency(activeMembers.length * (group.defaultSavingsAmount || 100))}`}
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="Pending Contributions"
          value={`${summary.pendingMembers.length} Members`}
          subtitle={
            summary.pendingMembers.length === 0
              ? 'All active members paid this month'
              : 'Yet to contribute this month'
          }
          icon={AlertCircle}
          color={summary.pendingMembers.length > 0 ? 'amber' : 'green'}
        />
      </div>

      {/* Pending Contributions Action Bar (Visible if any pending) */}
      {!isMember && summary.pendingMembers.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-amber-900">
              Pending Monthly Savings ({curMonth})
            </h3>
            <Badge variant="amber">{summary.pendingMembers.length} Pending</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {summary.pendingMembers.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-2 bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-xs"
              >
                <span className="font-medium text-slate-800">
                  {m.fullName} ({m.memberCode})
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => openRecordModal(m.id)}
                    className="font-semibold text-[#198754] hover:underline"
                  >
                    + Collect
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Member-wise Savings Summary */}
      <Card>
        <h3 className="text-base font-bold text-slate-900 mb-3">
          Individual Member Savings Balances
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Member ID</th>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Deposits</th>
                <th className="px-3 py-2.5">This Month</th>
                <th className="px-3 py-2.5 text-right">Total Savings Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {memberWiseBalances.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono text-xs text-[#14532D]">{m.memberCode}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">{m.fullName}</td>
                  <td className="px-3 py-2.5 text-slate-600">{m.entriesCount}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant={m.paidThisMonth ? 'green' : 'amber'}>
                      {m.paidThisMonth ? 'Paid' : 'Pending'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-[#198754]">
                    {formatCurrency(m.totalSaved)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Savings History & Filters */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-bold text-slate-900">Savings Transaction History</h3>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search member or ref..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            {!isMember && (
              <select
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">All Members</option>
                {db.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            )}
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
              title="From date"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
              title="To date"
            />
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <EmptyState
            icon={PiggyBank}
            title="No savings records found"
            description="Adjust your search filters or record a new member contribution."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Member</th>
                  <th className="px-3 py-2.5">Frequency</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Notes</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(s.date)}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {s.memberName}{' '}
                      <span className="text-xs text-slate-400 font-mono">({s.memberCode})</span>
                    </td>
                    <td className="px-3 py-2.5">{s.frequency}</td>
                    <td className="px-3 py-2.5">
                      <Badge variant="default">{s.paymentMethod}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">{s.reference || '-'}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-500 max-w-xs truncate">
                      {s.notes || '-'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#198754]">
                      {formatCurrency(s.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Record Savings Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Member Savings Contribution"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <SelectField
            label="Select Active Member"
            required
            value={form.memberId}
            onChange={(e) => setForm({ ...form, memberId: e.target.value })}
          >
            <option value="">-- Choose Member --</option>
            {activeMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.memberCode})
              </option>
            ))}
          </SelectField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Savings Frequency"
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value })}
            >
              <option value="Monthly">Monthly</option>
              <option value="Weekly">Weekly</option>
            </SelectField>

            <InputField
              label="Contribution Amount (₹)"
              type="number"
              min="1"
              step="1"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />

            <InputField
              label="Payment Date"
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />

            <SelectField
              label="Payment Method"
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank">Bank Transfer</option>
            </SelectField>
          </div>

          <InputField
            label="Transaction Reference (Optional)"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
            placeholder="e.g. UPI Ref / Receipt No"
          />

          <InputField
            label="Notes (Optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional remarks"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Contribution
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
