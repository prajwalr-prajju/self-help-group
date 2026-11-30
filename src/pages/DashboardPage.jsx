import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  PiggyBank,
  HandCoins,
  Wallet,
  ReceiptIndianRupee,
  Landmark,
  CalendarDays,
  UserPlus,
  PlusCircle,
  Bell,
  ArrowRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  Card,
  StatCard,
  Button,
  Badge,
  PageHeader
} from '../components/common/UI';
import { formatCurrency, formatDate, todayISO } from '../utils/formatters';
import { computeLoanSummary } from '../utils/finance';

export default function DashboardPage() {
  const {
    db,
    group,
    currentUser,
    isMember,
    canEdit,
    cashBookSummary,
    allNotifications,
    t
  } = useApp();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const totalMembers = db.members.length;
    const activeMembers = db.members.filter((m) => m.status === 'active').length;

    const validSavings = db.savings.filter((s) => !s.isReversed);
    const totalSavings = validSavings.reduce((sum, s) => sum + Number(s.amount || 0), 0);

    const issuedLoans = db.loans.filter(
      (l) => l.status === 'active' || l.status === 'completed'
    );
    const totalLoansDistributed = issuedLoans.reduce(
      (sum, l) => sum + Number(l.principal || 0),
      0
    );

    const validRepayments = db.repayments.filter((r) => !r.isReversed);
    const totalRepaymentsReceived = validRepayments.reduce(
      (sum, r) => sum + Number(r.amount || 0) + Number(r.excessAmount || 0),
      0
    );

    const outstandingLoanBalance = issuedLoans.reduce((sum, loan) => {
      const loanSum = computeLoanSummary(loan, db.repayments);
      return sum + loanSum.remainingBalance;
    }, 0);

    const totalLoanPayable = issuedLoans.reduce(
      (sum, l) => sum + Number(l.totalRepaymentAmount || l.principal || 0),
      0
    );

    const today = todayISO();
    const upcomingMeetings = db.meetings
      .filter((m) => m.status === 'upcoming' && m.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));

    // Member-specific summary if logged in as SHG Member
    const myMemberId = currentUser?.memberId;
    const mySavings = myMemberId
      ? validSavings
          .filter((s) => s.memberId === myMemberId)
          .reduce((sum, s) => sum + Number(s.amount || 0), 0)
      : 0;
    const myRepayments = myMemberId
      ? validRepayments
          .filter((r) => r.memberId === myMemberId)
          .reduce((sum, r) => sum + Number(r.amount || 0), 0)
      : 0;
    const myOutstandingLoan = myMemberId
      ? issuedLoans
          .filter((l) => l.memberId === myMemberId)
          .reduce((sum, l) => sum + computeLoanSummary(l, db.repayments).remainingBalance, 0)
      : 0;

    return {
      totalMembers,
      activeMembers,
      totalSavings,
      totalLoansDistributed,
      totalRepaymentsReceived,
      outstandingLoanBalance,
      totalLoanPayable,
      upcomingMeetings,
      mySavings,
      myRepayments,
      myOutstandingLoan
    };
  }, [db, currentUser]);

  // A. Monthly Savings Bar Chart data
  const monthlySavingsChart = useMemo(() => {
    const map = {};
    db.savings
      .filter((s) => !s.isReversed)
      .forEach((s) => {
        const key = String(s.date || '').slice(0, 7);
        if (!key) return;
        map[key] = (map[key] || 0) + Number(s.amount || 0);
      });

    return Object.keys(map)
      .sort()
      .slice(-6)
      .map((monthKey) => {
        const [yr, mo] = monthKey.split('-');
        const label = new Date(Number(yr), Number(mo) - 1, 1).toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit'
        });
        return { month: label, amount: map[monthKey] };
      });
  }, [db.savings]);

  // B. Loan Overview Chart data
  const loanPieData = useMemo(() => {
    const repaid = Math.max(0, stats.totalLoanPayable - stats.outstandingLoanBalance);
    return [
      { name: 'Repaid (Principal + Interest)', value: repaid },
      { name: 'Outstanding Balance', value: stats.outstandingLoanBalance }
    ];
  }, [stats]);

  // C. Recent Transactions
  const recentTransactions = useMemo(() => {
    return [...db.transactions]
      .sort((a, b) => {
        const d = String(b.date || '').localeCompare(String(a.date || ''));
        if (d !== 0) return d;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      })
      .filter((tx) => (!isMember ? true : tx.memberId === currentUser?.memberId))
      .slice(0, 6);
  }, [db.transactions, isMember, currentUser]);

  const PIE_COLORS = ['#198754', '#F59E0B'];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dashboard.title')}
        subtitle={`${group.name} • Reg: ${group.registrationNumber || 'N/A'}`}
        actions={
          canEdit && (
            <>
              <Button size="sm" onClick={() => navigate('/savings')}>
                <PlusCircle className="w-4 h-4" />
                {t('dashboard.recordSavings')}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/repayments')}>
                <ReceiptIndianRupee className="w-4 h-4" />
                {t('dashboard.recordRepayment')}
              </Button>
            </>
          )
        }
      />

      {/* Personal Member Summary Banner when logged in as SHG Member */}
      {isMember && (
        <Card className="bg-gradient-to-r from-[#14532D] to-[#198754] text-white border-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-emerald-200 font-semibold">
                Personal Member Account
              </p>
              <h2 className="text-lg font-bold">{currentUser?.name}</h2>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="bg-white/10 text-white border-white/30 hover:bg-white/20"
              onClick={() => navigate('/ledger')}
            >
              View My Ledger <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white/10 rounded-xl p-3.5">
              <p className="text-xs text-emerald-100">{t('dashboard.mySavings')}</p>
              <p className="text-xl font-bold mt-1">{formatCurrency(stats.mySavings)}</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3.5">
              <p className="text-xs text-emerald-100">{t('dashboard.myRepayments')}</p>
              <p className="text-xl font-bold mt-1">{formatCurrency(stats.myRepayments)}</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3.5">
              <p className="text-xs text-emerald-100">{t('dashboard.myOutstandingLoan')}</p>
              <p className="text-xl font-bold mt-1">{formatCurrency(stats.myOutstandingLoan)}</p>
            </div>
          </div>
        </Card>
      )}

      {/* E. Quick Actions (Group Leader) */}
      {canEdit && (
        <Card padding="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
            {t('dashboard.quickActions')}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" size="sm" onClick={() => navigate('/members?action=add')}>
              <UserPlus className="w-4 h-4" /> {t('dashboard.addMember')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/savings?action=add')}>
              <PiggyBank className="w-4 h-4" /> {t('dashboard.recordSavings')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/loans?action=add')}>
              <HandCoins className="w-4 h-4" /> {t('dashboard.issueLoan')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/repayments?action=add')}>
              <ReceiptIndianRupee className="w-4 h-4" /> {t('dashboard.recordRepayment')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/meetings?action=add')}>
              <CalendarDays className="w-4 h-4" /> {t('dashboard.scheduleMeeting')}
            </Button>
          </div>
        </Card>
      )}

      {/* 7 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('dashboard.totalMembers')}
          value={stats.totalMembers}
          subtitle={`${stats.activeMembers} Active`}
          icon={Users}
          color="green"
        />
        <StatCard
          title={t('dashboard.totalSavings')}
          value={formatCurrency(stats.totalSavings)}
          subtitle={`Default: ${formatCurrency(group.defaultSavingsAmount || 100)} / ${group.defaultSavingsFrequency || 'Monthly'}`}
          icon={PiggyBank}
          color="emerald"
        />
        <StatCard
          title={t('dashboard.loansDistributed')}
          value={formatCurrency(stats.totalLoansDistributed)}
          subtitle={`${db.loans.filter((l) => l.status === 'active').length} Active Loans`}
          icon={HandCoins}
          color="blue"
        />
        <StatCard
          title={t('dashboard.outstandingLoans')}
          value={formatCurrency(stats.outstandingLoanBalance)}
          subtitle="Principal + Interest due"
          icon={Wallet}
          color="amber"
        />
        <StatCard
          title={t('dashboard.repaymentsReceived')}
          value={formatCurrency(stats.totalRepaymentsReceived)}
          subtitle="Principal & interest collected"
          icon={ReceiptIndianRupee}
          color="green"
        />
        <StatCard
          title={t('dashboard.cashBalance')}
          value={formatCurrency(cashBookSummary.closingBalance)}
          subtitle={`Opening: ${formatCurrency(cashBookSummary.openingBalance)}`}
          icon={Landmark}
          color="emerald"
        />
        <StatCard
          title={t('dashboard.upcomingMeetings')}
          value={stats.upcomingMeetings.length}
          subtitle={
            stats.upcomingMeetings[0]
              ? `Next: ${formatDate(stats.upcomingMeetings[0].date)}`
              : 'No meeting scheduled'
          }
          icon={CalendarDays}
          color="blue"
        />
        <StatCard
          title="Active Reminders"
          value={allNotifications.length}
          subtitle="In-app alerts & notices"
          icon={Bell}
          color="rose"
        />
      </div>

      {/* Charts Section: A. Savings Overview & B. Loan Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t('dashboard.savingsOverview')}</h3>
              <p className="text-xs text-slate-500">Monthly savings collected across group</p>
            </div>
            <Badge variant="green">INR (₹)</Badge>
          </div>
          <div className="h-64">
            {monthlySavingsChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySavingsChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Bar dataKey="amount" name="Savings" fill="#198754" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No savings data yet
              </div>
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t('dashboard.loanOverview')}</h3>
              <p className="text-xs text-slate-500">
                Total Payable: {formatCurrency(stats.totalLoanPayable)} | Repaid vs Outstanding
              </p>
            </div>
            <Badge variant="blue">{db.loans.length} Loans</Badge>
          </div>
          <div className="h-64">
            {stats.totalLoanPayable > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={loanPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                  >
                    {loanPieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No loans issued yet
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* C. Recent Transactions & D. Upcoming Meetings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">{t('dashboard.recentTransactions')}</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(isMember ? '/ledger' : '/cashbook')}
            >
              View All <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Member</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Description</th>
                  <th className="py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      No transactions recorded yet
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                        {formatDate(tx.date)}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {tx.memberName || 'Group'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge
                          variant={
                            tx.status === 'reversed'
                              ? 'red'
                              : tx.type === 'receipt'
                              ? 'green'
                              : 'amber'
                          }
                        >
                          {tx.isReversal
                            ? 'Reversal'
                            : tx.type === 'receipt'
                            ? 'Receipt'
                            : 'Payment'}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 max-w-xs truncate">
                        {tx.description}
                      </td>
                      <td
                        className={`py-2.5 text-right font-semibold whitespace-nowrap ${
                          tx.type === 'receipt' && !tx.isReversal
                            ? 'text-[#198754]'
                            : 'text-slate-800'
                        }`}
                      >
                        {tx.type === 'receipt' && !tx.isReversal ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900">
                {t('dashboard.upcomingMeetings')}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/meetings')}>
                Open <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
            {stats.upcomingMeetings.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No upcoming meetings scheduled.</p>
            ) : (
              <div className="space-y-3">
                {stats.upcomingMeetings.slice(0, 3).map((mtg) => (
                  <div
                    key={mtg.id}
                    className="p-3 rounded-xl bg-[#E8F5E9]/60 border border-emerald-200"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#14532D]">{mtg.meetingCode}</span>
                      <Badge variant="green">{formatDate(mtg.date)}</Badge>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1">{mtg.agenda}</p>
                    <p className="text-xs text-slate-600 mt-1">
                      {mtg.time} • {mtg.location}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900">Latest Reminders</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/notifications')}>
                All <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-2.5">
              {allNotifications.slice(0, 3).map((n) => (
                <div
                  key={n.id}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">{n.title}</span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {formatDate(n.date)}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
