import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  HandCoins,
  PlusCircle,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Banknote,
  Calculator
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Card,
  StatCard,
  Button,
  Badge,
  PageHeader,
  Modal,
  ConfirmDialog,
  InputField,
  SelectField,
  EmptyState
} from '../components/common/UI';
import { formatCurrency, formatDate, todayISO } from '../utils/formatters';
import { calculateLoanTerms, computeLoanSummary } from '../utils/finance';

export default function LoansPage() {
  const {
    db,
    group,
    currentUser,
    isMember,
    canEdit,
    createLoanRequest,
    approveLoan,
    rejectLoan,
    issueApprovedLoan
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailLoan, setDetailLoan] = useState(null);
  const [issueConfirm, setIssueConfirm] = useState(null);
  const [rejectConfirm, setRejectConfirm] = useState(null);

  const activeMembers = useMemo(
    () => db.members.filter((m) => m.status === 'active'),
    [db.members]
  );

  const defaultForm = () => ({
    memberId: isMember ? currentUser?.memberId || '' : activeMembers[0]?.id || '',
    principal: '5000',
    purpose: '',
    interestRate: String(group.defaultInterestRate || 12),
    interestMethod: group.defaultInterestMethod || 'simple_annual',
    tenureMonths: String(group.defaultTenureMonths || 12),
    installmentFrequency: group.defaultInstallmentFrequency || 'Monthly',
    requestDate: todayISO(),
    paymentMethod: 'Bank',
    issueImmediately: canEdit,
    notes: ''
  });

  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (searchParams.get('action') === 'add' && (canEdit || isMember)) {
      setForm(defaultForm());
      setModalOpen(true);
      setSearchParams({});
    }
  }, [searchParams, canEdit, isMember]);

  // Live transparent calculation preview
  const previewTerms = useMemo(
    () =>
      calculateLoanTerms({
        principal: form.principal,
        interestRate: form.interestRate,
        interestMethod: form.interestMethod,
        tenureMonths: form.tenureMonths,
        installmentFrequency: form.installmentFrequency,
        issueDate: form.requestDate
      }),
    [
      form.principal,
      form.interestRate,
      form.interestMethod,
      form.tenureMonths,
      form.installmentFrequency,
      form.requestDate
    ]
  );

  const enrichedLoans = useMemo(() => {
    return db.loans
      .filter((l) => (!isMember ? true : l.memberId === currentUser?.memberId))
      .map((l) => ({
        ...l,
        summary: computeLoanSummary(l, db.repayments)
      }))
      .sort((a, b) => String(b.requestDate).localeCompare(String(a.requestDate)));
  }, [db.loans, db.repayments, isMember, currentUser]);

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedLoans.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.loanCode.toLowerCase().includes(q) ||
        l.memberName.toLowerCase().includes(q) ||
        l.purpose.toLowerCase().includes(q)
      );
    });
  }, [enrichedLoans, search, statusFilter]);

  const portfolioStats = useMemo(() => {
    const active = enrichedLoans.filter((l) => l.status === 'active');
    const completed = enrichedLoans.filter((l) => l.status === 'completed');
    const pending = enrichedLoans.filter((l) => l.status === 'pending' || l.status === 'approved');
    const totalOut = active.reduce((s, l) => s + l.summary.remainingBalance, 0);
    return {
      activeCount: active.length,
      completedCount: completed.length,
      pendingCount: pending.length,
      totalOut
    };
  }, [enrichedLoans]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.memberId || !form.purpose.trim()) return;
    const res = await createLoanRequest(form);
    if (res.success) {
      setModalOpen(false);
    }
  };

  const statusBadge = (status) => {
    const map = {
      pending: { label: 'Pending Approval', variant: 'amber' },
      approved: { label: 'Approved (Ready)', variant: 'blue' },
      active: { label: 'Active', variant: 'green' },
      completed: { label: 'Completed', variant: 'default' },
      rejected: { label: 'Rejected', variant: 'red' }
    };
    const cfg = map[status] || { label: status, variant: 'default' };
    return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
  };

  const methodLabel = (m) => {
    if (m === 'simple_monthly') return 'Simple Interest (% per month)';
    if (m === 'flat_total') return 'Flat Rate (% of principal)';
    return 'Simple Interest (% per annum)';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isMember ? 'My Loans' : 'Loan Management'}
        subtitle="Manage loan applications, transparent simple interest calculations, approvals & active loans"
        actions={
          (canEdit || isMember) && (
            <Button
              onClick={() => {
                setForm(defaultForm());
                setModalOpen(true);
              }}
            >
              <PlusCircle className="w-4 h-4" />{' '}
              {canEdit ? 'New Loan / Request' : 'Request New Loan'}
            </Button>
          )
        }
      />

      {/* Portfolio Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Loans"
          value={portfolioStats.activeCount}
          subtitle="Currently under repayment"
          icon={HandCoins}
          color="green"
        />
        <StatCard
          title="Outstanding Balance"
          value={formatCurrency(portfolioStats.totalOut)}
          subtitle="Principal + Interest remaining"
          icon={Banknote}
          color="amber"
        />
        <StatCard
          title="Pending Requests"
          value={portfolioStats.pendingCount}
          subtitle="Awaiting approval or issue"
          icon={Calculator}
          color="blue"
        />
        <StatCard
          title="Completed Loans"
          value={portfolioStats.completedCount}
          subtitle="Fully settled loans"
          icon={CheckCircle2}
          color="emerald"
        />
      </div>

      {/* Filters */}
      <Card padding="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Loan ID (LN-001), member name, or purpose..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['all', 'pending', 'approved', 'active', 'completed', 'rejected'].map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'primary' : 'outline'}
                onClick={() => setStatusFilter(st)}
                className="capitalize"
              >
                {st}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Loans Table */}
      <Card padding="p-0 overflow-hidden">
        {filteredLoans.length === 0 ? (
          <EmptyState
            icon={HandCoins}
            title="No loans found"
            description="Create a new loan request or change the status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Loan ID</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3 text-right">Principal</th>
                  <th className="px-4 py-3 text-right">Total Payable</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLoans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#14532D]">
                      {loan.loanCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{loan.memberName}</p>
                      <p className="text-xs text-slate-500">
                        {loan.interestRate}% • {loan.tenureMonths}m ({loan.installmentFrequency})
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-xs truncate">{loan.purpose}</td>
                    <td className="px-4 py-3 text-right font-medium">
                      {formatCurrency(loan.principal)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-700">
                      {formatCurrency(loan.totalRepaymentAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-700">
                      {loan.status === 'rejected'
                        ? '-'
                        : formatCurrency(loan.summary.remainingBalance)}
                    </td>
                    <td className="px-4 py-3">{statusBadge(loan.status)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDetailLoan(loan)}
                        >
                          <Eye className="w-4 h-4" /> Details
                        </Button>

                        {canEdit && loan.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => approveLoan(loan.id)}
                            >
                              <CheckCircle2 className="w-4 h-4" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-600"
                              onClick={() => setRejectConfirm(loan)}
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </>
                        )}

                        {canEdit && loan.status === 'approved' && (
                          <Button
                            size="sm"
                            onClick={() => setIssueConfirm(loan)}
                          >
                            <Banknote className="w-4 h-4" /> Issue Loan
                          </Button>
                        )}

                        {canEdit && loan.status === 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/repayments?loanId=${loan.id}`)}
                          >
                            Repay
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* New Loan Modal with Transparent Interest Calculator */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Loan Application & Interest Calculator"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Member"
              required
              disabled={isMember}
              value={form.memberId}
              onChange={(e) => setForm({ ...form, memberId: e.target.value })}
            >
              <option value="">-- Select Member --</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode})
                </option>
              ))}
            </SelectField>

            <InputField
              label="Loan Amount (₹)"
              type="number"
              min="100"
              required
              value={form.principal}
              onChange={(e) => setForm({ ...form, principal: e.target.value })}
            />

            <InputField
              label="Loan Purpose"
              required
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              placeholder="e.g. Tailoring Machine, Dairy Cow"
            />

            <InputField
              label="Date"
              type="date"
              required
              value={form.requestDate}
              onChange={(e) => setForm({ ...form, requestDate: e.target.value })}
            />

            <SelectField
              label="Interest Calculation Method"
              value={form.interestMethod}
              onChange={(e) => setForm({ ...form, interestMethod: e.target.value })}
            >
              <option value="simple_annual">Simple Interest (% per annum)</option>
              <option value="simple_monthly">Simple Interest (% per month)</option>
              <option value="flat_total">Flat Interest (% total)</option>
            </SelectField>

            <InputField
              label="Interest Rate (%)"
              type="number"
              step="0.5"
              min="0"
              required
              value={form.interestRate}
              onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
            />

            <InputField
              label="Repayment Period (Months)"
              type="number"
              min="1"
              max="60"
              required
              value={form.tenureMonths}
              onChange={(e) => setForm({ ...form, tenureMonths: e.target.value })}
            />

            <SelectField
              label="Installment Frequency"
              value={form.installmentFrequency}
              onChange={(e) => setForm({ ...form, installmentFrequency: e.target.value })}
            >
              <option value="Monthly">Monthly</option>
              <option value="Weekly">Weekly</option>
            </SelectField>
          </div>

          {/* Transparent Simple Interest Calculation Preview */}
          <div className="p-4 rounded-xl bg-[#E8F5E9] border border-emerald-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#14532D]">
              <Calculator className="w-4 h-4" /> Transparent Interest & Repayment Preview
            </div>
            <p className="text-xs text-slate-700">
              Formula ({methodLabel(form.interestMethod)}):{' '}
              {form.interestMethod === 'simple_annual'
                ? `${formatCurrency(previewTerms.principal)} × ${previewTerms.interestRate}% × (${previewTerms.tenureMonths}/12)`
                : form.interestMethod === 'simple_monthly'
                ? `${formatCurrency(previewTerms.principal)} × ${previewTerms.interestRate}% × ${previewTerms.tenureMonths} months`
                : `${formatCurrency(previewTerms.principal)} × ${previewTerms.interestRate}%`}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <p className="text-[11px] text-slate-600">Principal</p>
                <p className="text-sm font-bold text-slate-900">
                  {formatCurrency(previewTerms.principal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-600">Total Interest</p>
                <p className="text-sm font-bold text-[#14532D]">
                  {formatCurrency(previewTerms.interestAmount)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-600">Total Repayment</p>
                <p className="text-sm font-bold text-[#14532D]">
                  {formatCurrency(previewTerms.totalRepaymentAmount)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-600">
                  {previewTerms.installmentCount} {form.installmentFrequency} Installments
                </p>
                <p className="text-sm font-bold text-slate-900">
                  ~{formatCurrency(previewTerms.installmentAmount)}
                </p>
              </div>
            </div>
          </div>

          {canEdit && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.issueImmediately}
                  onChange={(e) => setForm({ ...form, issueImmediately: e.target.checked })}
                  className="rounded text-[#198754]"
                />
                Approve & Issue Loan Immediately (updates Cash Book)
              </label>

              {form.issueImmediately && (
                <select
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Bank">Disburse via Bank</option>
                  <option value="Cash">Disburse via Cash</option>
                  <option value="UPI">Disburse via UPI</option>
                </select>
              )}
            </div>
          )}

          <InputField
            label="Notes (Optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Any remarks or guarantor details"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {form.issueImmediately && canEdit ? 'Approve & Issue Loan' : 'Submit Loan Request'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Loan Details Modal */}
      <Modal
        isOpen={Boolean(detailLoan)}
        onClose={() => setDetailLoan(null)}
        title={detailLoan ? `Loan Details • ${detailLoan.loanCode}` : 'Loan Details'}
        maxWidth="max-w-2xl"
      >
        {detailLoan && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {detailLoan.memberName} ({detailLoan.memberCode})
                </h3>
                <p className="text-xs text-slate-500">
                  Purpose: {detailLoan.purpose} • Rate: {detailLoan.interestRate}% ({methodLabel(detailLoan.interestMethod)})
                </p>
              </div>
              {statusBadge(detailLoan.status)}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">Original Loan Amount</p>
                <p className="text-base font-bold text-slate-900">
                  {formatCurrency(detailLoan.principal)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">Interest Amount</p>
                <p className="text-base font-bold text-slate-900">
                  {formatCurrency(detailLoan.interestAmount)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#E8F5E9] border border-emerald-200">
                <p className="text-[11px] text-[#14532D]">Total Repayment Amount</p>
                <p className="text-base font-bold text-[#14532D]">
                  {formatCurrency(detailLoan.totalRepaymentAmount)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] text-emerald-800">Amount Repaid</p>
                <p className="text-base font-bold text-emerald-800">
                  {formatCurrency(detailLoan.summary.amountRepaid)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-[11px] text-amber-900">Remaining Balance</p>
                <p className="text-base font-bold text-amber-900">
                  {formatCurrency(detailLoan.summary.remainingBalance)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                <p className="text-[11px] text-sky-900">Next Installment Date</p>
                <p className="text-sm font-bold text-sky-900 mt-0.5">
                  {detailLoan.summary.nextInstallmentDate
                    ? formatDate(detailLoan.summary.nextInstallmentDate)
                    : detailLoan.status === 'completed'
                    ? 'Settled'
                    : 'Not issued yet'}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 flex flex-wrap gap-4">
              <span>Request Date: {formatDate(detailLoan.requestDate)}</span>
              <span>Issue Date: {detailLoan.issueDate ? formatDate(detailLoan.issueDate) : 'Pending'}</span>
              <span>Approved By: {detailLoan.approvedBy || 'Pending'}</span>
            </div>

            {/* Repayment History */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">Repayment History</h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Receipt</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Method</th>
                      <th className="px-3 py-2 text-right">Principal</th>
                      <th className="px-3 py-2 text-right">Interest</th>
                      <th className="px-3 py-2 text-right">Total Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailLoan.summary.repayments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-4 text-center text-slate-400">
                          No repayments recorded yet
                        </td>
                      </tr>
                    ) : (
                      detailLoan.summary.repayments.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-2 font-mono">{r.receiptNumber}</td>
                          <td className="px-3 py-2">{formatDate(r.date)}</td>
                          <td className="px-3 py-2">{r.paymentMethod}</td>
                          <td className="px-3 py-2 text-right">{formatCurrency(r.principalAllocated)}</td>
                          <td className="px-3 py-2 text-right">{formatCurrency(r.interestAllocated)}</td>
                          <td className="px-3 py-2 text-right font-bold text-[#198754]">
                            {formatCurrency(r.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(issueConfirm)}
        onClose={() => setIssueConfirm(null)}
        onConfirm={() => issueApprovedLoan(issueConfirm.id, todayISO(), 'Bank')}
        title="Confirm Loan Disbursement"
        message={`Issue ${formatCurrency(issueConfirm?.principal)} for ${issueConfirm?.loanCode} to ${issueConfirm?.memberName}? This will record a payment in the group Cash Book and Member Ledger.`}
        confirmText="Issue Loan"
        danger={false}
      />

      <ConfirmDialog
        isOpen={Boolean(rejectConfirm)}
        onClose={() => setRejectConfirm(null)}
        onConfirm={() => rejectLoan(rejectConfirm.id, 'Rejected by Sanchalika')}
        title="Reject Loan Request"
        message={`Reject loan application ${rejectConfirm?.loanCode} from ${rejectConfirm?.memberName}?`}
        confirmText="Reject"
        danger
      />
    </div>
  );
}
