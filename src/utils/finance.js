/**
 * Pure financial calculations for SHG savings, loans, repayments, cash book & ledgers.
 */

export function addMonthsToDate(dateStr, months) {
  const d = new Date(dateStr || Date.now());
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function addDaysToDate(dateStr, days) {
  const d = new Date(dateStr || Date.now());
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Transparent Simple Interest calculation
 * Methods:
 * - simple_annual: P * (R/100) * (tenureMonths / 12)
 * - simple_monthly: P * (R/100) * tenureMonths
 * - flat_total: P * (R/100)
 */
export function calculateLoanTerms({
  principal = 0,
  interestRate = 12,
  interestMethod = 'simple_annual',
  tenureMonths = 12,
  installmentFrequency = 'Monthly',
  issueDate
}) {
  const P = Math.max(0, Number(principal) || 0);
  const R = Math.max(0, Number(interestRate) || 0);
  const T = Math.max(1, Number(tenureMonths) || 1);

  let interestAmount = 0;
  if (interestMethod === 'simple_monthly') {
    interestAmount = Math.round(P * (R / 100) * T);
  } else if (interestMethod === 'flat_total') {
    interestAmount = Math.round(P * (R / 100));
  } else {
    // Default: simple_annual
    interestAmount = Math.round(P * (R / 100) * (T / 12));
  }

  const totalRepaymentAmount = P + interestAmount;
  const installmentCount =
    installmentFrequency === 'Weekly' ? Math.max(1, T * 4) : T;
  const installmentAmount = Math.ceil(totalRepaymentAmount / installmentCount);

  const baseDate = issueDate || new Date().toISOString().slice(0, 10);
  const schedule = [];
  for (let i = 1; i <= installmentCount; i += 1) {
    const dueDate =
      installmentFrequency === 'Weekly'
        ? addDaysToDate(baseDate, i * 7)
        : addMonthsToDate(baseDate, i);
    const isLast = i === installmentCount;
    const prevTotal = installmentAmount * (installmentCount - 1);
    const amount = isLast
      ? Math.max(0, totalRepaymentAmount - prevTotal)
      : installmentAmount;

    schedule.push({
      installmentNo: i,
      dueDate,
      amount
    });
  }

  return {
    principal: P,
    interestRate: R,
    interestMethod,
    tenureMonths: T,
    installmentFrequency,
    interestAmount,
    totalRepaymentAmount,
    installmentCount,
    installmentAmount,
    schedule
  };
}

/**
 * Computes live loan status & remaining balance from actual confirmed repayments.
 */
export function computeLoanSummary(loan, allRepayments = []) {
  const loanRepayments = allRepayments.filter(
    (r) => r.loanId === loan.id && !r.isReversed
  );

  const totalPayable = Number(
    loan.totalRepaymentAmount ?? Number(loan.principal || 0) + Number(loan.interestAmount || 0)
  );
  const principalTotal = Number(loan.principal || 0);
  const interestTotal = Number(loan.interestAmount || 0);

  const amountRepaid = loanRepayments.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const principalRepaid = loanRepayments.reduce(
    (sum, r) => sum + Number(r.principalAllocated || 0),
    0
  );
  const interestRepaid = loanRepayments.reduce(
    (sum, r) => sum + Number(r.interestAllocated || 0),
    0
  );

  const remainingBalance = Math.max(0, totalPayable - amountRepaid);
  const remainingPrincipal = Math.max(0, principalTotal - principalRepaid);
  const remainingInterest = Math.max(0, interestTotal - interestRepaid);

  // Determine next installment date from schedule
  const terms = calculateLoanTerms({
    principal: principalTotal,
    interestRate: loan.interestRate,
    interestMethod: loan.interestMethod,
    tenureMonths: loan.tenureMonths,
    installmentFrequency: loan.installmentFrequency,
    issueDate: loan.issueDate || loan.requestDate
  });

  let cumulativeScheduled = 0;
  let nextInstallment = null;
  for (const item of terms.schedule) {
    cumulativeScheduled += item.amount;
    if (amountRepaid < cumulativeScheduled) {
      nextInstallment = item;
      break;
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const isActive = loan.status === 'active';
  const isOverdue = Boolean(
    isActive && remainingBalance > 0 && nextInstallment && nextInstallment.dueDate < today
  );

  const pendingInstallmentAmount =
    remainingBalance === 0
      ? 0
      : nextInstallment
      ? Math.min(remainingBalance, cumulativeScheduled - amountRepaid)
      : remainingBalance;

  return {
    totalPayable,
    principalTotal,
    interestTotal,
    amountRepaid,
    principalRepaid,
    interestRepaid,
    remainingBalance,
    remainingPrincipal,
    remainingInterest,
    nextInstallmentDate: remainingBalance === 0 ? null : nextInstallment?.dueDate || null,
    pendingInstallmentAmount,
    isOverdue,
    repaymentCount: loanRepayments.length,
    repayments: loanRepayments
  };
}

/**
 * Allocates a repayment amount cleanly into principal & interest without exceeding totals.
 */
export function allocateRepayment({
  loan,
  existingRepayments = [],
  paymentAmount,
  allowExcess = false
}) {
  const summary = computeLoanSummary(loan, existingRepayments);
  const amt = Math.max(0, Number(paymentAmount) || 0);

  if (!allowExcess && amt > summary.remainingBalance) {
    return {
      valid: false,
      error: `Payment exceeds remaining balance (${summary.remainingBalance}).`,
      summary
    };
  }

  const appliedToLoan = Math.min(amt, summary.remainingBalance);
  const excessAmount = Math.max(0, amt - summary.remainingBalance);

  if (appliedToLoan === 0) {
    return {
      valid: true,
      appliedToLoan: 0,
      principalAllocated: 0,
      interestAllocated: 0,
      excessAmount,
      newRemainingBalance: summary.remainingBalance,
      willCompleteLoan: summary.remainingBalance === 0
    };
  }

  // If this payment settles the remaining balance, clear exact remaining principal & interest
  let principalAllocated = 0;
  let interestAllocated = 0;

  if (appliedToLoan >= summary.remainingBalance) {
    principalAllocated = summary.remainingPrincipal;
    interestAllocated = summary.remainingInterest;
  } else if (summary.remainingBalance > 0) {
    const interestRatio = summary.interestTotal / (summary.totalPayable || 1);
    interestAllocated = Math.min(
      summary.remainingInterest,
      Math.round(appliedToLoan * interestRatio)
    );
    principalAllocated = Math.min(
      summary.remainingPrincipal,
      appliedToLoan - interestAllocated
    );
    // Adjust rounding remainder so principalAllocated + interestAllocated === appliedToLoan
    const diff = appliedToLoan - (principalAllocated + interestAllocated);
    if (diff !== 0) {
      if (principalAllocated + diff <= summary.remainingPrincipal && principalAllocated + diff >= 0) {
        principalAllocated += diff;
      } else {
        interestAllocated += diff;
      }
    }
  }

  const newRemainingBalance = Math.max(0, summary.remainingBalance - appliedToLoan);

  return {
    valid: true,
    appliedToLoan,
    principalAllocated,
    interestAllocated,
    excessAmount,
    newRemainingBalance,
    willCompleteLoan: newRemainingBalance === 0
  };
}

/**
 * Computes Cash Book totals and chronological running balance.
 * Reversal entries carry signed delta so original + reversal net to 0 while keeping audit trail.
 */
export function computeCashBook(openingBalance = 0, transactions = []) {
  const opening = Number(openingBalance || 0);
  const sorted = [...transactions].sort((a, b) => {
    const dateDiff = String(a.date || '').localeCompare(String(b.date || ''));
    if (dateDiff !== 0) return dateDiff;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });

  let runningBalance = opening;
  let totalReceipts = 0;
  let totalPayments = 0;

  const entriesWithBalance = sorted.map((tx) => {
    const amt = Number(tx.amount || 0);
    // Note: reversal entries have negative effect on their corresponding side (or explicit signedAmount)
    let receiptAmount = 0;
    let paymentAmount = 0;

    if (tx.isReversal) {
      if (tx.originalType === 'receipt') {
        receiptAmount = -amt;
        totalReceipts -= amt;
        runningBalance -= amt;
      } else {
        paymentAmount = -amt;
        totalPayments -= amt;
        runningBalance += amt;
      }
    } else if (tx.type === 'receipt') {
      receiptAmount = amt;
      totalReceipts += amt;
      runningBalance += amt;
    } else {
      paymentAmount = amt;
      totalPayments += amt;
      runningBalance -= amt;
    }

    return {
      ...tx,
      receiptAmount,
      paymentAmount,
      runningBalance
    };
  });

  return {
    openingBalance: opening,
    totalReceipts,
    totalPayments,
    closingBalance: opening + totalReceipts - totalPayments,
    entries: entriesWithBalance
  };
}

/**
 * Computes Member Ledger with chronological running savings & loan balances.
 */
export function computeMemberLedger(memberId, ledgerEntries = []) {
  const filtered = ledgerEntries
    .filter((e) => e.memberId === memberId)
    .sort((a, b) => {
      const dateDiff = String(a.date || '').localeCompare(String(b.date || ''));
      if (dateDiff !== 0) return dateDiff;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });

  let runningSavings = 0;
  let runningLoanDue = 0;
  let runningNetBalance = 0;

  return filtered.map((entry) => {
    const sign = entry.isReversal ? -1 : 1;
    const savingsDep = sign * Number(entry.savingsDeposited || 0);
    const loanIss = sign * Number(entry.loanIssued || 0);
    const loanRep = sign * Number(entry.loanRepayment || 0);
    const otherChg = sign * Number(entry.otherCharges || 0);

    runningSavings += savingsDep;
    // Loan issued increases loan liability; repayment reduces it (approximate ledger view across principal+interest)
    // If entry includes totalPayableIncrease, use that for accurate loan liability tracking
    const loanLiabilityDelta = entry.loanTotalPayable
      ? sign * Number(entry.loanTotalPayable)
      : loanIss;
    runningLoanDue = Math.max(0, runningLoanDue + loanLiabilityDelta - loanRep);
    runningNetBalance = runningSavings - runningLoanDue - otherChg;

    return {
      ...entry,
      displaySavings: savingsDep,
      displayLoanIssued: loanIss,
      displayLoanRepayment: loanRep,
      displayOtherCharges: otherChg,
      runningSavings,
      runningLoanDue,
      runningBalance: runningNetBalance
    };
  });
}
