import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  RotateCcw,
  Search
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
import { formatCurrency, formatDate, todayISO } from '../utils/formatters';

const RECEIPT_CATEGORIES = ['Other income', 'Interest received', 'Member savings', 'Loan repayments'];
const PAYMENT_CATEGORIES = ['Administrative expenses', 'Meeting expenses', 'Other expenses', 'Loans issued'];

export default function CashBookPage() {
  const {
    canEdit,
    cashBookSummary,
    recordCashBookEntry,
    reverseTransaction
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const [form, setForm] = useState({
    date: todayISO(),
    type: 'payment',
    category: 'Administrative expenses',
    amount: '',
    description: '',
    paymentMethod: 'Cash',
    reference: ''
  });

  const handleTypeChange = (type) => {
    setForm((prev) => ({
      ...prev,
      type,
      category: type === 'receipt' ? 'Other income' : 'Administrative expenses'
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await recordCashBookEntry(form);
    if (ok) {
      setModalOpen(false);
      setForm({
        date: todayISO(),
        type: 'payment',
        category: 'Administrative expenses',
        amount: '',
        description: '',
        paymentMethod: 'Cash',
        reference: ''
      });
    }
  };

  const handleConfirmReverse = async (e) => {
    e.preventDefault();
    if (!reverseTarget) return;
    await reverseTransaction(reverseTarget.id, reverseReason || 'Authorized correction');
    setReverseTarget(null);
    setReverseReason('');
  };

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...cashBookSummary.entries]
      .reverse()
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (!q) return true;
        return (
          tx.transactionCode.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          tx.description.toLowerCase().includes(q) ||
          String(tx.memberName || '').toLowerCase().includes(q)
        );
      });
  }, [cashBookSummary.entries, search, typeFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Cash Book"
        subtitle="Unified receipts, payments & closing balance (Savings, Loans & Repayments sync automatically)"
        actions={
          canEdit && (
            <Button onClick={() => setModalOpen(true)}>
              <PlusCircle className="w-4 h-4" /> Record Income / Expense
            </Button>
          )
        }
      />

      {/* Accounting Equation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Opening Cash Balance"
          value={formatCurrency(cashBookSummary.openingBalance)}
          subtitle="Initial group balance"
          icon={BookOpenCheck}
          color="slate"
        />
        <StatCard
          title="Total Receipts (+)"
          value={formatCurrency(cashBookSummary.totalReceipts)}
          subtitle="Savings, repayments, income"
          icon={ArrowDownLeft}
          color="green"
        />
        <StatCard
          title="Total Payments (-)"
          value={formatCurrency(cashBookSummary.totalPayments)}
          subtitle="Loans issued & expenses"
          icon={ArrowUpRight}
          color="amber"
        />
        <StatCard
          title="Closing Cash Balance"
          value={formatCurrency(cashBookSummary.closingBalance)}
          subtitle="Opening + Receipts - Payments"
          icon={Landmark}
          color="emerald"
        />
      </div>

      {/* Filters */}
      <Card padding="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Transaction ID, category, member, or description..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex gap-2">
            {[
              { k: 'all', label: 'All' },
              { k: 'receipt', label: 'Receipts' },
              { k: 'payment', label: 'Payments' }
            ].map((item) => (
              <Button
                key={item.k}
                size="sm"
                variant={typeFilter === item.k ? 'primary' : 'outline'}
                onClick={() => setTypeFilter(item.k)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Cash Book Register Table */}
      <Card padding="p-0 overflow-hidden">
        {filteredEntries.length === 0 ? (
          <EmptyState
            icon={BookOpenCheck}
            title="No cash book transactions"
            description="Transactions from Savings, Loans, Repayments and Expenses appear here automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">TXN ID</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Receipt (+)</th>
                  <th className="px-4 py-3 text-right">Payment (-)</th>
                  <th className="px-4 py-3 text-right">Cash Balance</th>
                  {canEdit && <th className="px-4 py-3 text-right">Audit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map((tx) => (
                  <tr
                    key={tx.id}
                    className={`hover:bg-slate-50 ${
                      tx.status === 'reversed' ? 'bg-rose-50/40 text-slate-400' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#14532D]">
                      {tx.transactionCode}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(tx.date)}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          tx.status === 'reversed'
                            ? 'red'
                            : tx.isReversal
                            ? 'amber'
                            : tx.type === 'receipt'
                            ? 'green'
                            : 'default'
                        }
                      >
                        {tx.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className={tx.status === 'reversed' ? 'line-through' : 'text-slate-800'}>
                        {tx.description}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        By {tx.recordedBy} {tx.status === 'reversed' ? '• REVERSED' : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">{tx.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-semibold text-[#198754]">
                      {tx.receiptAmount !== 0 ? formatCurrency(tx.receiptAmount) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-rose-700">
                      {tx.paymentAmount !== 0 ? formatCurrency(tx.paymentAmount) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatCurrency(tx.runningBalance)}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-right">
                        {tx.status === 'confirmed' && !tx.isReversal ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-amber-700"
                            onClick={() => setReverseTarget(tx)}
                            title="Reverse / Correct entry in audit trail"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Reverse
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Audited</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Manual Income / Expense Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Group Income or Expense"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 rounded-lg bg-[#E8F5E9] text-xs text-[#14532D]">
            Note: Member Savings, Loan Issues, and Loan Repayments are recorded automatically from their dedicated modules to prevent double counting. Use this form for group expenses and other income.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Transaction Type"
              value={form.type}
              onChange={(e) => handleTypeChange(e.target.value)}
            >
              <option value="payment">Money Spent (Payment)</option>
              <option value="receipt">Money Received (Receipt)</option>
            </SelectField>

            <SelectField
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {(form.type === 'receipt' ? RECEIPT_CATEGORIES : PAYMENT_CATEGORIES)
                .filter(
                  (c) =>
                    !['Member savings', 'Loan repayments', 'Loans issued'].includes(c)
                )
                .map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
            </SelectField>

            <InputField
              label="Amount (₹)"
              type="number"
              min="1"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />

            <InputField
              label="Date"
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

            <InputField
              label="Bill / Reference No (Optional)"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
            />
          </div>

          <InputField
            label="Description"
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="e.g. Register book & pen purchase for SHG"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Cash Book Entry</Button>
          </div>
        </form>
      </Modal>

      {/* Reversal Audit Modal */}
      <Modal
        isOpen={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title="Reverse Confirmed Transaction (Audit Trail)"
        maxWidth="max-w-md"
      >
        {reverseTarget && (
          <form onSubmit={handleConfirmReverse} className="space-y-4">
            <p className="text-sm text-slate-600">
              Confirmed transactions are never deleted. Reversing{' '}
              <span className="font-mono font-bold">{reverseTarget.transactionCode}</span> (
              {formatCurrency(reverseTarget.amount)}) creates a compensating reversal entry and updates linked balances.
            </p>
            <InputField
              label="Reason for Reversal / Correction"
              required
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="e.g. Entered wrong amount or duplicate bill"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReverseTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger">
                Confirm Reversal
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
