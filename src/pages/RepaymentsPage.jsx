import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ReceiptIndianRupee,
  PlusCircle,
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import jsPDF from 'jspdf';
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
import { allocateRepayment, computeLoanSummary } from '../utils/finance';

export default function RepaymentsPage() {
  const {
    db,
    group,
    currentUser,
    isMember,
    canEdit,
    recordRepayment
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [receiptModal, setReceiptModal] = useState(null);
  const [memberFilter, setMemberFilter] = useState('all');

  const activeLoans = useMemo(
    () => db.loans.filter((l) => l.status === 'active'),
    [db.loans]
  );

  const [form, setForm] = useState({
    memberId: '',
    loanId: '',
    amount: '',
    date: todayISO(),
    paymentMethod: 'Cash',
    reference: '',
    notes: '',
    allowExcess: false
  });

  useEffect(() => {
    const paramLoanId = searchParams.get('loanId');
    const action = searchParams.get('action');
    if (canEdit && (paramLoanId || action === 'add')) {
      const targetLoan = paramLoanId
        ? activeLoans.find((l) => l.id === paramLoanId)
        : activeLoans[0];
      if (targetLoan) {
        const sum = computeLoanSummary(targetLoan, db.repayments);
        setForm({
          memberId: targetLoan.memberId,
          loanId: targetLoan.id,
          amount: String(sum.pendingInstallmentAmount || sum.remainingBalance),
          date: todayISO(),
          paymentMethod: 'Cash',
          reference: '',
          notes: '',
          allowExcess: false
        });
      }
      setModalOpen(true);
      setSearchParams({});
    }
  }, [searchParams, canEdit, activeLoans, db.repayments]);

  const membersWithActiveLoans = useMemo(() => {
    const ids = new Set(activeLoans.map((l) => l.memberId));
    return db.members.filter((m) => ids.has(m.id));
  }, [db.members, activeLoans]);

  const memberActiveLoans = useMemo(
    () => activeLoans.filter((l) => l.memberId === form.memberId),
    [activeLoans, form.memberId]
  );

  const selectedLoan = useMemo(
    () => activeLoans.find((l) => l.id === form.loanId) || null,
    [activeLoans, form.loanId]
  );

  const selectedLoanSummary = useMemo(
    () => (selectedLoan ? computeLoanSummary(selectedLoan, db.repayments) : null),
    [selectedLoan, db.repayments]
  );

  const allocationPreview = useMemo(() => {
    if (!selectedLoan || !form.amount) return null;
    return allocateRepayment({
      loan: selectedLoan,
      existingRepayments: db.repayments,
      paymentAmount: Number(form.amount),
      allowExcess: form.allowExcess
    });
  }, [selectedLoan, db.repayments, form.amount, form.allowExcess]);

  const openModal = () => {
    const firstLoan = activeLoans[0];
    if (firstLoan) {
      const sum = computeLoanSummary(firstLoan, db.repayments);
      setForm({
        memberId: firstLoan.memberId,
        loanId: firstLoan.id,
        amount: String(sum.pendingInstallmentAmount || sum.remainingBalance),
        date: todayISO(),
        paymentMethod: 'Cash',
        reference: '',
        notes: '',
        allowExcess: false
      });
    } else {
      setForm({
        memberId: '',
        loanId: '',
        amount: '',
        date: todayISO(),
        paymentMethod: 'Cash',
        reference: '',
        notes: '',
        allowExcess: false
      });
    }
    setModalOpen(true);
  };

  const handleMemberChange = (memberId) => {
    const loansForMem = activeLoans.filter((l) => l.memberId === memberId);
    const first = loansForMem[0];
    const sum = first ? computeLoanSummary(first, db.repayments) : null;
    setForm((prev) => ({
      ...prev,
      memberId,
      loanId: first ? first.id : '',
      amount: sum ? String(sum.pendingInstallmentAmount || sum.remainingBalance) : ''
    }));
  };

  const handleLoanChange = (loanId) => {
    const loan = activeLoans.find((l) => l.id === loanId);
    const sum = loan ? computeLoanSummary(loan, db.repayments) : null;
    setForm((prev) => ({
      ...prev,
      loanId,
      amount: sum ? String(sum.pendingInstallmentAmount || sum.remainingBalance) : ''
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await recordRepayment(form);
    if (res.success) {
      setModalOpen(false);
      setReceiptModal(res.repayment);
    }
  };

  const visibleRepayments = useMemo(() => {
    return db.repayments
      .filter((r) => !r.isReversed)
      .filter((r) => (!isMember ? true : r.memberId === currentUser?.memberId))
      .filter((r) => (memberFilter === 'all' ? true : r.memberId === memberFilter))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [db.repayments, isMember, currentUser, memberFilter]);

  const totals = useMemo(() => {
    return visibleRepayments.reduce(
      (acc, r) => {
        acc.total += Number(r.amount || 0);
        acc.principal += Number(r.principalAllocated || 0);
        acc.interest += Number(r.interestAllocated || 0);
        return acc;
      },
      { total: 0, principal: 0, interest: 0 }
    );
  }, [visibleRepayments]);

  const downloadReceiptPDF = (rep) => {
    const doc = new jsPDF({ unit: 'mm', format: [148, 210] }); // A5 receipt
    doc.setFillColor(20, 83, 45);
    doc.rect(0, 0, 148, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(group.name || 'SHG Digital Record Keeping System', 10, 11);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.text('LOAN REPAYMENT RECEIPT', 10, 18);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    const rows = [
      ['Receipt Number', rep.receiptNumber],
      ['Member Name', rep.memberName],
      ['Loan ID', rep.loanCode],
      ['Payment Date', formatDate(rep.date)],
      ['Payment Method', rep.paymentMethod],
      ['Reference', rep.reference || '-'],
      ['Principal Allocated', formatCurrency(rep.principalAllocated)],
      ['Interest Allocated', formatCurrency(rep.interestAllocated)],
      ['Total Amount Paid', formatCurrency(Number(rep.amount) + Number(rep.excessAmount || 0))],
      ['Remaining Loan Balance', formatCurrency(rep.remainingBalanceAfter)]
    ];

    let y = 36;
    rows.forEach(([k, v]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(`${k}:`, 12, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(v), 68, y);
      doc.setDrawColor(230);
      doc.line(12, y + 2, 136, y + 2);
      y += 9;
    });

    doc.setFontSize(8.5);
    doc.setTextColor(100);
    doc.text('Authorized Digital Receipt - SHG Digital Record Keeping System', 12, y + 10);
    doc.save(`${rep.receiptNumber}_receipt.pdf`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isMember ? 'My Loan Repayments' : 'Loan Repayment Management'}
        subtitle="Record repayments with automatic principal/interest allocation & printable receipts"
        actions={
          canEdit && (
            <Button onClick={openModal} disabled={activeLoans.length === 0}>
              <PlusCircle className="w-4 h-4" /> Record Repayment
            </Button>
          )
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Repayments Collected"
          value={formatCurrency(totals.total)}
          subtitle={`${visibleRepayments.length} payments`}
          icon={ReceiptIndianRupee}
          color="green"
        />
        <StatCard
          title="Principal Recovered"
          value={formatCurrency(totals.principal)}
          subtitle="Returned to group capital"
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="Interest Earned"
          value={formatCurrency(totals.interest)}
          subtitle="Group interest income"
          icon={ReceiptIndianRupee}
          color="blue"
        />
      </div>

      {/* Filter & Repayment History */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-bold text-slate-900">Repayment History</h3>
          {!isMember && (
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">All Members</option>
              {db.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>
          )}
        </div>

        {visibleRepayments.length === 0 ? (
          <EmptyState
            icon={ReceiptIndianRupee}
            title="No repayments recorded yet"
            description="Select an active loan to record the first repayment installment."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Receipt No</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Member</th>
                  <th className="px-3 py-2.5">Loan ID</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5 text-right">Principal</th>
                  <th className="px-3 py-2.5 text-right">Interest</th>
                  <th className="px-3 py-2.5 text-right">Paid</th>
                  <th className="px-3 py-2.5 text-right">Balance After</th>
                  <th className="px-3 py-2.5 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRepayments.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-xs font-bold text-[#14532D]">
                      {r.receiptNumber}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{r.memberName}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">{r.loanCode}</td>
                    <td className="px-3 py-2.5">
                      <Badge>{r.paymentMethod}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right">{formatCurrency(r.principalAllocated)}</td>
                    <td className="px-3 py-2.5 text-right">{formatCurrency(r.interestAllocated)}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#198754]">
                      {formatCurrency(r.amount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-slate-700">
                      {formatCurrency(r.remainingBalanceAfter)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setReceiptModal(r)}
                      >
                        <Printer className="w-4 h-4" /> View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Record Repayment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Loan Repayment"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Select Member"
              required
              value={form.memberId}
              onChange={(e) => handleMemberChange(e.target.value)}
            >
              <option value="">-- Choose Member --</option>
              {membersWithActiveLoans.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode})
                </option>
              ))}
            </SelectField>

            <SelectField
              label="Select Active Loan"
              required
              value={form.loanId}
              onChange={(e) => handleLoanChange(e.target.value)}
            >
              <option value="">-- Choose Loan --</option>
              {memberActiveLoans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.loanCode} - {l.purpose}
                </option>
              ))}
            </SelectField>
          </div>

          {selectedLoanSummary && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Total Payable</p>
                <p className="font-bold text-slate-900">
                  {formatCurrency(selectedLoanSummary.totalPayable)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Already Repaid</p>
                <p className="font-bold text-[#198754]">
                  {formatCurrency(selectedLoanSummary.amountRepaid)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Remaining Balance</p>
                <p className="font-bold text-amber-700">
                  {formatCurrency(selectedLoanSummary.remainingBalance)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Pending Installment</p>
                <p className="font-bold text-slate-900">
                  {formatCurrency(selectedLoanSummary.pendingInstallmentAmount)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Repayment Amount (₹)"
              type="number"
              min="1"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <InputField
              label="Repayment Date"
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
              label="Transaction Reference (Optional)"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              placeholder="UPI ID / Ref No"
            />
          </div>

          <InputField
            label="Notes (Optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Installment remarks"
          />

          {/* Allocation Preview & Overpayment Guard */}
          {allocationPreview && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                allocationPreview.valid
                  ? 'bg-[#E8F5E9] border-emerald-200 text-[#14532D]'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {allocationPreview.valid ? (
                <>
                  <p className="font-bold">Automatic Payment Allocation Preview</p>
                  <div className="flex flex-wrap gap-4">
                    <span>Principal: {formatCurrency(allocationPreview.principalAllocated)}</span>
                    <span>Interest: {formatCurrency(allocationPreview.interestAllocated)}</span>
                    <span>
                      Balance After: {formatCurrency(allocationPreview.newRemainingBalance)}
                    </span>
                    {allocationPreview.excessAmount > 0 && (
                      <span className="font-bold text-amber-800">
                        Separate Excess Income: {formatCurrency(allocationPreview.excessAmount)}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">{allocationPreview.error}</p>
                    <label className="inline-flex items-center gap-1.5 mt-1.5 cursor-pointer text-slate-800">
                      <input
                        type="checkbox"
                        checked={form.allowExcess}
                        onChange={(e) =>
                          setForm({ ...form, allowExcess: e.target.checked })
                        }
                      />
                      Explicitly record excess amount separately as Group Other Income
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!allocationPreview || !allocationPreview.valid}
            >
              Confirm Repayment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Printable Repayment Receipt Modal */}
      <Modal
        isOpen={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Loan Repayment Receipt"
        maxWidth="max-w-md"
      >
        {receiptModal && (
          <div className="space-y-4">
            <div className="p-5 border-2 border-dashed border-emerald-300 rounded-xl bg-white print-container">
              <div className="text-center border-b border-slate-200 pb-3 mb-3">
                <p className="text-sm font-bold text-[#14532D]">{group.name}</p>
                <p className="text-xs text-slate-500">OFFICIAL REPAYMENT RECEIPT</p>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt No:</span>
                  <span className="font-mono font-bold">{receiptModal.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Member Name:</span>
                  <span className="font-semibold">{receiptModal.memberName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Loan ID:</span>
                  <span className="font-mono">{receiptModal.loanCode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Date:</span>
                  <span>{formatDate(receiptModal.date)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method:</span>
                  <span>{receiptModal.paymentMethod}</span>
                </div>
                <hr className="my-2 border-slate-200" />
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Principal Allocated:</span>
                  <span>{formatCurrency(receiptModal.principalAllocated)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Interest Allocated:</span>
                  <span>{formatCurrency(receiptModal.interestAllocated)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#198754] pt-1">
                  <span>Amount Paid:</span>
                  <span>{formatCurrency(receiptModal.amount)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 pt-1">
                  <span>Remaining Balance:</span>
                  <span>{formatCurrency(receiptModal.remainingBalanceAfter)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> Print
              </Button>
              <Button onClick={() => downloadReceiptPDF(receiptModal)}>
                <Download className="w-4 h-4" /> Download PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
