import { describe, it, expect } from 'vitest';
import {
  calculateLoanTerms,
  allocateRepayment,
  computeLoanSummary,
  computeCashBook,
  computeMemberLedger
} from './finance';

describe('SHG Financial Calculations', () => {
  it('computes simple annual interest accurately', () => {
    const terms = calculateLoanTerms({
      principal: 5000,
      interestRate: 12,
      interestMethod: 'simple_annual',
      tenureMonths: 6,
      installmentFrequency: 'Monthly',
      issueDate: '2026-01-10'
    });

    // 5000 * 12% * (6/12) = 300
    expect(terms.interestAmount).toBe(300);
    expect(terms.totalRepaymentAmount).toBe(5300);
    expect(terms.installmentCount).toBe(6);
    expect(terms.schedule.reduce((s, i) => s + i.amount, 0)).toBe(5300);
  });

  it('prevents repayment exceeding remaining balance unless excess allowed', () => {
    const loan = {
      id: 'l1',
      principal: 3000,
      interestAmount: 90,
      totalRepaymentAmount: 3090,
      interestRate: 12,
      interestMethod: 'simple_annual',
      tenureMonths: 3,
      installmentFrequency: 'Monthly',
      issueDate: '2026-01-10',
      status: 'active'
    };

    const blocked = allocateRepayment({
      loan,
      existingRepayments: [],
      paymentAmount: 3500,
      allowExcess: false
    });
    expect(blocked.valid).toBe(false);

    const allowed = allocateRepayment({
      loan,
      existingRepayments: [],
      paymentAmount: 3500,
      allowExcess: true
    });
    expect(allowed.valid).toBe(true);
    expect(allowed.appliedToLoan).toBe(3090);
    expect(allowed.excessAmount).toBe(410);
    expect(allowed.principalAllocated).toBe(3000);
    expect(allowed.interestAllocated).toBe(90);
    expect(allowed.willCompleteLoan).toBe(true);
  });

  it('computes cash book equation Closing = Opening + Receipts - Payments including reversals', () => {
    const transactions = [
      { id: 't1', date: '2026-01-01', type: 'receipt', amount: 1000, isReversal: false },
      { id: 't2', date: '2026-01-02', type: 'payment', amount: 400, isReversal: false },
      { id: 't3', date: '2026-01-03', type: 'payment', originalType: 'payment', amount: 400, isReversal: true }
    ];

    const cb = computeCashBook(5000, transactions);
    expect(cb.totalReceipts).toBe(1000);
    expect(cb.totalPayments).toBe(0);
    expect(cb.closingBalance).toBe(6000);
  });

  it('computes member ledger running balances accurately', () => {
    const entries = [
      {
        id: 'l1',
        memberId: 'm1',
        date: '2026-01-05',
        savingsDeposited: 100,
        loanIssued: 0,
        loanRepayment: 0,
        otherCharges: 0
      },
      {
        id: 'l2',
        memberId: 'm1',
        date: '2026-01-10',
        savingsDeposited: 0,
        loanIssued: 1000,
        loanTotalPayable: 1120,
        loanRepayment: 0,
        otherCharges: 0
      },
      {
        id: 'l3',
        memberId: 'm1',
        date: '2026-02-10',
        savingsDeposited: 100,
        loanIssued: 0,
        loanRepayment: 500,
        otherCharges: 0
      }
    ];

    const ledger = computeMemberLedger('m1', entries);
    expect(ledger[0].runningSavings).toBe(100);
    expect(ledger[1].runningLoanDue).toBe(1120);
    expect(ledger[2].runningSavings).toBe(200);
    expect(ledger[2].runningLoanDue).toBe(620);
    expect(ledger[2].runningBalance).toBe(-420);
  });

  it('tracks remaining loan balance across multiple repayments', () => {
    const loan = {
      id: 'l2',
      principal: 5000,
      interestAmount: 300,
      totalRepaymentAmount: 5300,
      interestRate: 12,
      interestMethod: 'simple_annual',
      tenureMonths: 6,
      installmentFrequency: 'Monthly',
      issueDate: '2026-01-01',
      status: 'active'
    };
    const reps = [
      { id: 'r1', loanId: 'l2', amount: 1000, principalAllocated: 943, interestAllocated: 57, isReversed: false },
      { id: 'r2', loanId: 'l2', amount: 500, principalAllocated: 472, interestAllocated: 28, isReversed: true }
    ];
    const sum = computeLoanSummary(loan, reps);
    expect(sum.amountRepaid).toBe(1000);
    expect(sum.remainingBalance).toBe(4300);
  });
});
