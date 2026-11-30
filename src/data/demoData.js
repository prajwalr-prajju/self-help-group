import { calculateLoanTerms } from '../utils/finance';

function monthsAgoDate(monthsAgo, day = 10) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return d.toISOString().slice(0, 10);
}

function daysFromToday(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function createDemoDataset() {
  const nowIso = new Date().toISOString();
  const groupId = 'grp_mahila_shakti_demo';
  const leaderId = 'usr_leader_demo';

  const group = {
    id: groupId,
    groupId,
    name: 'Mahila Shakti Self-Help Group',
    registrationNumber: 'KA-SHG-2024-0482',
    village: 'Nanjangud Rural',
    district: 'Mysuru, Karnataka',
    formationDate: '2024-04-15',
    leaderName: 'Lakshmi Devi',
    leaderPhone: '9845011223',
    openingCashBalance: 15000,
    defaultSavingsFrequency: 'Monthly',
    defaultSavingsAmount: 100,
    currency: 'INR',
    defaultInterestRate: 12,
    defaultInterestMethod: 'simple_annual',
    defaultTenureMonths: 12,
    defaultInstallmentFrequency: 'Monthly',
    language: 'en',
    isDemo: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    createdBy: leaderId
  };

  const memberSpecs = [
    { code: 'SHG-M001', name: 'Lakshmi Devi', age: 38, mobile: '9845011223', address: '1st Cross, Gandhi Nagar, Nanjangud', occupation: 'Tailoring', status: 'active' },
    { code: 'SHG-M002', name: 'Kavitha Gowda', age: 34, mobile: '9845022334', address: 'Temple Road, Nanjangud', occupation: 'Dairy Farming', status: 'active' },
    { code: 'SHG-M003', name: 'Savitha Patil', age: 41, mobile: '9845033445', address: 'Kaveri Street, Nanjangud', occupation: 'Vegetable Vendor', status: 'active' },
    { code: 'SHG-M004', name: 'Suma Kulkarni', age: 29, mobile: '9845044556', address: 'Main Bazaar, Nanjangud', occupation: 'Grocery Shop', status: 'active' },
    { code: 'SHG-M005', name: 'Radha Naik', age: 45, mobile: '9845055667', address: 'Bus Stand Road, Nanjangud', occupation: 'Papad & Pickle Making', status: 'active' },
    { code: 'SHG-M006', name: 'Anitha Shetty', age: 32, mobile: '9845066778', address: 'School Lane, Nanjangud', occupation: 'Beauty Parlour', status: 'active' },
    { code: 'SHG-M007', name: 'Geetha Rao', age: 36, mobile: '9845077889', address: '2nd Cross, Vidya Nagar', occupation: 'Poultry', status: 'active' },
    { code: 'SHG-M008', name: 'Manjula Hegde', age: 40, mobile: '9845088990', address: 'Lake View Colony', occupation: 'Handicrafts', status: 'active' },
    { code: 'SHG-M009', name: 'Deepa Bhat', age: 27, mobile: '9845099001', address: 'River Bank Road', occupation: 'Flower Garland Seller', status: 'active' },
    { code: 'SHG-M010', name: 'Rekha Joshi', age: 43, mobile: '9845010101', address: 'Old Post Office Road', occupation: 'Home Bakery', status: 'active' }
  ];

  const members = memberSpecs.map((m, idx) => ({
    id: `mem_demo_${idx + 1}`,
    memberCode: m.code,
    groupId,
    fullName: m.name,
    age: m.age,
    mobile: m.mobile,
    address: m.address,
    joiningDate: '2024-04-15',
    occupation: m.occupation,
    status: m.status,
    photoDataUrl: '',
    isDemo: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    createdBy: leaderId
  }));

  const users = [
    {
      id: leaderId,
      groupId,
      name: 'Lakshmi Devi',
      username: 'sanchalika',
      email: 'leader@mahilashakti.org',
      password: 'Password@123',
      role: 'leader',
      memberId: 'mem_demo_1',
      status: 'active',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: leaderId
    },
    {
      id: 'usr_member_demo',
      groupId,
      name: 'Kavitha Gowda',
      username: 'kavitha',
      email: 'kavitha@mahilashakti.org',
      password: 'Password@123',
      role: 'member',
      memberId: 'mem_demo_2',
      status: 'active',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: leaderId
    },
    {
      id: 'usr_supervisor_demo',
      groupId,
      name: 'Prakash Kulkarni (NGO)',
      username: 'supervisor',
      email: 'supervisor@gramavikas.org',
      password: 'Password@123',
      role: 'supervisor',
      memberId: null,
      status: 'active',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: leaderId
    }
  ];

  const savings = [];
  const transactions = [];
  const ledgerEntries = [];
  let txSeq = 1;
  let savSeq = 1;
  let ledSeq = 1;

  const nextTxCode = () => `TXN-${String(txSeq++).padStart(4, '0')}`;
  const nextLedId = () => `led_demo_${ledSeq++}`;

  // 5 completed prior months: all 10 members paid ₹100 each = ₹1,000/month
  for (let mAgo = 5; mAgo >= 1; mAgo -= 1) {
    const savDate = monthsAgoDate(mAgo, 10);
    members.forEach((member, idx) => {
      const savId = `sav_demo_${savSeq++}`;
      const txId = `txn_demo_${txSeq}`;
      const txCode = nextTxCode();
      const method = idx % 3 === 0 ? 'UPI' : 'Cash';
      const ref = method === 'UPI' ? `UPI${mAgo}0${idx + 1}88` : '';

      savings.push({
        id: savId,
        groupId,
        memberId: member.id,
        memberName: member.fullName,
        memberCode: member.memberCode,
        frequency: 'Monthly',
        amount: 100,
        date: savDate,
        paymentMethod: method,
        reference: ref,
        notes: 'DEMO DATA - Monthly savings contribution',
        transactionId: txId,
        isReversed: false,
        isDemo: true,
        createdAt: `${savDate}T10:00:00.000Z`,
        updatedAt: `${savDate}T10:00:00.000Z`,
        createdBy: leaderId
      });

      transactions.push({
        id: txId,
        transactionCode: txCode,
        groupId,
        date: savDate,
        type: 'receipt',
        category: 'Member savings',
        amount: 100,
        description: `Monthly savings - ${member.fullName}`,
        paymentMethod: method,
        reference: ref,
        memberId: member.id,
        memberName: member.fullName,
        linkedEntityType: 'savings',
        linkedEntityId: savId,
        recordedBy: 'Lakshmi Devi',
        status: 'confirmed',
        isReversal: false,
        isDemo: true,
        createdAt: `${savDate}T10:00:00.000Z`,
        updatedAt: `${savDate}T10:00:00.000Z`,
        createdBy: leaderId
      });

      ledgerEntries.push({
        id: nextLedId(),
        groupId,
        date: savDate,
        transactionId: txId,
        transactionCode: txCode,
        memberId: member.id,
        memberName: member.fullName,
        description: `Monthly savings (${method})`,
        category: 'Member savings',
        savingsDeposited: 100,
        loanIssued: 0,
        loanRepayment: 0,
        otherCharges: 0,
        moneyReceived: 100,
        moneyPaid: 0,
        isReversal: false,
        isDemo: true,
        createdAt: `${savDate}T10:00:00.000Z`,
        updatedAt: `${savDate}T10:00:00.000Z`,
        createdBy: leaderId
      });
    });
  }

  // Current month: 7 members paid ₹100 so 3 members appear in Pending Contributions!
  const currentMonthDate = monthsAgoDate(0, 5);
  members.slice(0, 7).forEach((member, idx) => {
    const savId = `sav_demo_${savSeq++}`;
    const txId = `txn_demo_${txSeq}`;
    const txCode = nextTxCode();
    const method = idx % 2 === 0 ? 'UPI' : 'Cash';
    const ref = method === 'UPI' ? `UPI00${idx + 1}99` : '';

    savings.push({
      id: savId,
      groupId,
      memberId: member.id,
      memberName: member.fullName,
      memberCode: member.memberCode,
      frequency: 'Monthly',
      amount: 100,
      date: currentMonthDate,
      paymentMethod: method,
      reference: ref,
      notes: 'DEMO DATA - Current month savings',
      transactionId: txId,
      isReversed: false,
      isDemo: true,
      createdAt: `${currentMonthDate}T10:30:00.000Z`,
      updatedAt: `${currentMonthDate}T10:30:00.000Z`,
      createdBy: leaderId
    });

    transactions.push({
      id: txId,
      transactionCode: txCode,
      groupId,
      date: currentMonthDate,
      type: 'receipt',
      category: 'Member savings',
      amount: 100,
      description: `Monthly savings - ${member.fullName}`,
      paymentMethod: method,
      reference: ref,
      memberId: member.id,
      memberName: member.fullName,
      linkedEntityType: 'savings',
      linkedEntityId: savId,
      recordedBy: 'Lakshmi Devi',
      status: 'confirmed',
      isReversal: false,
      isDemo: true,
      createdAt: `${currentMonthDate}T10:30:00.000Z`,
      updatedAt: `${currentMonthDate}T10:30:00.000Z`,
      createdBy: leaderId
    });

    ledgerEntries.push({
      id: nextLedId(),
      groupId,
      date: currentMonthDate,
      transactionId: txId,
      transactionCode: txCode,
      memberId: member.id,
      memberName: member.fullName,
      description: `Monthly savings (${method})`,
      category: 'Member savings',
      savingsDeposited: 100,
      loanIssued: 0,
      loanRepayment: 0,
      otherCharges: 0,
      moneyReceived: 100,
      moneyPaid: 0,
      isReversal: false,
      isDemo: true,
      createdAt: `${currentMonthDate}T10:30:00.000Z`,
      updatedAt: `${currentMonthDate}T10:30:00.000Z`,
      createdBy: leaderId
    });
  });

  // Loans: 1 Completed, 2 Active, 1 Pending Request
  const loan1Date = monthsAgoDate(4, 15);
  const loan1Terms = calculateLoanTerms({
    principal: 3000,
    interestRate: 12,
    interestMethod: 'simple_annual',
    tenureMonths: 3,
    installmentFrequency: 'Monthly',
    issueDate: loan1Date
  });

  const loan2Date = monthsAgoDate(2, 12);
  const loan2Terms = calculateLoanTerms({
    principal: 5000,
    interestRate: 12,
    interestMethod: 'simple_annual',
    tenureMonths: 6,
    installmentFrequency: 'Monthly',
    issueDate: loan2Date
  });

  const loan3Date = monthsAgoDate(1, 14);
  const loan3Terms = calculateLoanTerms({
    principal: 4000,
    interestRate: 12,
    interestMethod: 'simple_annual',
    tenureMonths: 4,
    installmentFrequency: 'Monthly',
    issueDate: loan3Date
  });

  const loan4Date = daysFromToday(-2);
  const loan4Terms = calculateLoanTerms({
    principal: 6000,
    interestRate: 12,
    interestMethod: 'simple_annual',
    tenureMonths: 6,
    installmentFrequency: 'Monthly',
    issueDate: loan4Date
  });

  const loans = [
    {
      id: 'loan_demo_1',
      loanCode: 'LN-001',
      groupId,
      memberId: 'mem_demo_3',
      memberName: 'Savitha Patil',
      memberCode: 'SHG-M003',
      principal: 3000,
      purpose: 'Vegetable Cart Inventory',
      interestRate: 12,
      interestMethod: 'simple_annual',
      tenureMonths: 3,
      installmentFrequency: 'Monthly',
      interestAmount: loan1Terms.interestAmount,
      totalRepaymentAmount: loan1Terms.totalRepaymentAmount,
      installmentAmount: loan1Terms.installmentAmount,
      requestDate: loan1Date,
      issueDate: loan1Date,
      status: 'completed',
      approvedBy: 'Lakshmi Devi',
      notes: 'DEMO DATA - Repaid in full on schedule',
      isDemo: true,
      createdAt: `${loan1Date}T11:00:00.000Z`,
      updatedAt: `${monthsAgoDate(1, 16)}T11:00:00.000Z`,
      createdBy: leaderId
    },
    {
      id: 'loan_demo_2',
      loanCode: 'LN-002',
      groupId,
      memberId: 'mem_demo_2',
      memberName: 'Kavitha Gowda',
      memberCode: 'SHG-M002',
      principal: 5000,
      purpose: 'Dairy Cow Feed & Equipment',
      interestRate: 12,
      interestMethod: 'simple_annual',
      tenureMonths: 6,
      installmentFrequency: 'Monthly',
      interestAmount: loan2Terms.interestAmount,
      totalRepaymentAmount: loan2Terms.totalRepaymentAmount,
      installmentAmount: loan2Terms.installmentAmount,
      requestDate: loan2Date,
      issueDate: loan2Date,
      status: 'active',
      approvedBy: 'Lakshmi Devi',
      notes: 'DEMO DATA - Active livelihood loan',
      isDemo: true,
      createdAt: `${loan2Date}T11:30:00.000Z`,
      updatedAt: `${loan2Date}T11:30:00.000Z`,
      createdBy: leaderId
    },
    {
      id: 'loan_demo_3',
      loanCode: 'LN-003',
      groupId,
      memberId: 'mem_demo_5',
      memberName: 'Radha Naik',
      memberCode: 'SHG-M005',
      principal: 4000,
      purpose: 'Papad Raw Materials & Packaging',
      interestRate: 12,
      interestMethod: 'simple_annual',
      tenureMonths: 4,
      installmentFrequency: 'Monthly',
      interestAmount: loan3Terms.interestAmount,
      totalRepaymentAmount: loan3Terms.totalRepaymentAmount,
      installmentAmount: loan3Terms.installmentAmount,
      requestDate: loan3Date,
      issueDate: loan3Date,
      status: 'active',
      approvedBy: 'Lakshmi Devi',
      notes: 'DEMO DATA - Small business expansion',
      isDemo: true,
      createdAt: `${loan3Date}T12:00:00.000Z`,
      updatedAt: `${loan3Date}T12:00:00.000Z`,
      createdBy: leaderId
    },
    {
      id: 'loan_demo_4',
      loanCode: 'LN-004',
      groupId,
      memberId: 'mem_demo_6',
      memberName: 'Anitha Shetty',
      memberCode: 'SHG-M006',
      principal: 6000,
      purpose: 'Parlour Equipment Upgrade',
      interestRate: 12,
      interestMethod: 'simple_annual',
      tenureMonths: 6,
      installmentFrequency: 'Monthly',
      interestAmount: loan4Terms.interestAmount,
      totalRepaymentAmount: loan4Terms.totalRepaymentAmount,
      installmentAmount: loan4Terms.installmentAmount,
      requestDate: loan4Date,
      issueDate: '',
      status: 'pending',
      approvedBy: '',
      notes: 'DEMO DATA - Awaiting Sanchalika approval',
      isDemo: true,
      createdAt: `${loan4Date}T09:00:00.000Z`,
      updatedAt: `${loan4Date}T09:00:00.000Z`,
      createdBy: leaderId
    }
  ];

  // Record Cash Book & Ledger disbursements for issued loans (LN-001, LN-002, LN-003)
  loans
    .filter((l) => l.status === 'active' || l.status === 'completed')
    .forEach((loan) => {
      const txId = `txn_demo_${txSeq}`;
      const txCode = nextTxCode();
      transactions.push({
        id: txId,
        transactionCode: txCode,
        groupId,
        date: loan.issueDate,
        type: 'payment',
        category: 'Loans issued',
        amount: loan.principal,
        description: `Loan issued (${loan.loanCode}) - ${loan.memberName}`,
        paymentMethod: 'Bank',
        reference: `BANK-${loan.loanCode}`,
        memberId: loan.memberId,
        memberName: loan.memberName,
        linkedEntityType: 'loan',
        linkedEntityId: loan.id,
        recordedBy: 'Lakshmi Devi',
        status: 'confirmed',
        isReversal: false,
        isDemo: true,
        createdAt: `${loan.issueDate}T12:00:00.000Z`,
        updatedAt: `${loan.issueDate}T12:00:00.000Z`,
        createdBy: leaderId
      });

      ledgerEntries.push({
        id: nextLedId(),
        groupId,
        date: loan.issueDate,
        transactionId: txId,
        transactionCode: txCode,
        memberId: loan.memberId,
        memberName: loan.memberName,
        description: `Loan issued (${loan.loanCode}: ${loan.purpose})`,
        category: 'Loans issued',
        savingsDeposited: 0,
        loanIssued: loan.principal,
        loanTotalPayable: loan.totalRepaymentAmount,
        loanRepayment: 0,
        otherCharges: 0,
        moneyReceived: 0,
        moneyPaid: loan.principal,
        isReversal: false,
        isDemo: true,
        createdAt: `${loan.issueDate}T12:00:00.000Z`,
        updatedAt: `${loan.issueDate}T12:00:00.000Z`,
        createdBy: leaderId
      });
    });

  // Repayments for LN-001 (settled in full: ₹3,000 + ₹90 = ₹3,090) and LN-002 (2 installments)
  const repayments = [
    {
      id: 'rep_demo_1',
      receiptNumber: 'RCP-0001',
      groupId,
      loanId: 'loan_demo_1',
      loanCode: 'LN-001',
      memberId: 'mem_demo_3',
      memberName: 'Savitha Patil',
      date: monthsAgoDate(3, 15),
      amount: 1545,
      principalAllocated: 1500,
      interestAllocated: 45,
      excessAmount: 0,
      remainingBalanceAfter: 1545,
      paymentMethod: 'Cash',
      reference: '',
      notes: 'DEMO DATA - Installment 1',
      isReversed: false,
      isDemo: true,
      createdAt: `${monthsAgoDate(3, 15)}T14:00:00.000Z`,
      updatedAt: `${monthsAgoDate(3, 15)}T14:00:00.000Z`,
      createdBy: leaderId
    },
    {
      id: 'rep_demo_2',
      receiptNumber: 'RCP-0002',
      groupId,
      loanId: 'loan_demo_1',
      loanCode: 'LN-001',
      memberId: 'mem_demo_3',
      memberName: 'Savitha Patil',
      date: monthsAgoDate(1, 16),
      amount: 1545,
      principalAllocated: 1500,
      interestAllocated: 45,
      excessAmount: 0,
      remainingBalanceAfter: 0,
      paymentMethod: 'UPI',
      reference: 'UPI992817',
      notes: 'DEMO DATA - Final settlement',
      isReversed: false,
      isDemo: true,
      createdAt: `${monthsAgoDate(1, 16)}T14:00:00.000Z`,
      updatedAt: `${monthsAgoDate(1, 16)}T14:00:00.000Z`,
      createdBy: leaderId
    },
    {
      id: 'rep_demo_3',
      receiptNumber: 'RCP-0003',
      groupId,
      loanId: 'loan_demo_2',
      loanCode: 'LN-002',
      memberId: 'mem_demo_2',
      memberName: 'Kavitha Gowda',
      date: monthsAgoDate(1, 12),
      amount: 884,
      principalAllocated: 834,
      interestAllocated: 50,
      excessAmount: 0,
      remainingBalanceAfter: 4416,
      paymentMethod: 'UPI',
      reference: 'UPI442211',
      notes: 'DEMO DATA - Installment 1',
      isReversed: false,
      isDemo: true,
      createdAt: `${monthsAgoDate(1, 12)}T15:00:00.000Z`,
      updatedAt: `${monthsAgoDate(1, 12)}T15:00:00.000Z`,
      createdBy: leaderId
    }
  ];

  repayments.forEach((rep) => {
    // Principal cash book entry
    const pTxId = `txn_demo_${txSeq}`;
    const pTxCode = nextTxCode();
    if (rep.principalAllocated > 0) {
      transactions.push({
        id: pTxId,
        transactionCode: pTxCode,
        groupId,
        date: rep.date,
        type: 'receipt',
        category: 'Loan repayments',
        amount: rep.principalAllocated,
        description: `Loan principal repaid (${rep.loanCode}) - ${rep.memberName}`,
        paymentMethod: rep.paymentMethod,
        reference: rep.reference,
        memberId: rep.memberId,
        memberName: rep.memberName,
        linkedEntityType: 'repayment',
        linkedEntityId: rep.id,
        recordedBy: 'Lakshmi Devi',
        status: 'confirmed',
        isReversal: false,
        isDemo: true,
        createdAt: rep.createdAt,
        updatedAt: rep.updatedAt,
        createdBy: leaderId
      });
    }

    // Interest cash book entry
    if (rep.interestAllocated > 0) {
      const iTxId = `txn_demo_${txSeq}`;
      const iTxCode = nextTxCode();
      transactions.push({
        id: iTxId,
        transactionCode: iTxCode,
        groupId,
        date: rep.date,
        type: 'receipt',
        category: 'Interest received',
        amount: rep.interestAllocated,
        description: `Loan interest (${rep.loanCode}) - ${rep.memberName}`,
        paymentMethod: rep.paymentMethod,
        reference: rep.reference,
        memberId: rep.memberId,
        memberName: rep.memberName,
        linkedEntityType: 'repayment',
        linkedEntityId: rep.id,
        recordedBy: 'Lakshmi Devi',
        status: 'confirmed',
        isReversal: false,
        isDemo: true,
        createdAt: rep.createdAt,
        updatedAt: rep.updatedAt,
        createdBy: leaderId
      });
    }

    ledgerEntries.push({
      id: nextLedId(),
      groupId,
      date: rep.date,
      transactionId: pTxId,
      transactionCode: pTxCode,
      memberId: rep.memberId,
      memberName: rep.memberName,
      description: `Loan repayment ${rep.receiptNumber} (${rep.loanCode})`,
      category: 'Loan repayments',
      savingsDeposited: 0,
      loanIssued: 0,
      loanRepayment: rep.amount,
      otherCharges: 0,
      moneyReceived: rep.amount,
      moneyPaid: 0,
      isReversal: false,
      isDemo: true,
      createdAt: rep.createdAt,
      updatedAt: rep.updatedAt,
      createdBy: leaderId
    });
  });

  // One Administrative Expense in Cash Book
  const expDate = monthsAgoDate(1, 20);
  const expTxId = `txn_demo_${txSeq}`;
  const expTxCode = nextTxCode();
  transactions.push({
    id: expTxId,
    transactionCode: expTxCode,
    groupId,
    date: expDate,
    type: 'payment',
    category: 'Meeting expenses',
    amount: 250,
    description: 'Monthly meeting refreshments & register stationery',
    paymentMethod: 'Cash',
    reference: 'BILL-104',
    memberId: null,
    memberName: 'Group Expense',
    linkedEntityType: 'cashbook',
    linkedEntityId: expTxId,
    recordedBy: 'Lakshmi Devi',
    status: 'confirmed',
    isReversal: false,
    isDemo: true,
    createdAt: `${expDate}T16:00:00.000Z`,
    updatedAt: `${expDate}T16:00:00.000Z`,
    createdBy: leaderId
  });

  ledgerEntries.push({
    id: nextLedId(),
    groupId,
    date: expDate,
    transactionId: expTxId,
    transactionCode: expTxCode,
    memberId: null,
    memberName: 'Group Expense',
    description: 'Monthly meeting refreshments & register stationery',
    category: 'Meeting expenses',
    savingsDeposited: 0,
    loanIssued: 0,
    loanRepayment: 0,
    otherCharges: 0,
    moneyReceived: 0,
    moneyPaid: 250,
    isReversal: false,
    isDemo: true,
    createdAt: `${expDate}T16:00:00.000Z`,
    updatedAt: `${expDate}T16:00:00.000Z`,
    createdBy: leaderId
  });

  // Meetings & Attendance
  const mtg1Date = monthsAgoDate(2, 10);
  const mtg2Date = monthsAgoDate(1, 10);
  const mtg3Date = daysFromToday(5);

  const meetings = [
    {
      id: 'mtg_demo_1',
      meetingCode: 'MTG-001',
      groupId,
      date: mtg1Date,
      time: '10:30',
      location: 'Anganwadi Centre, Nanjangud',
      agenda: 'Monthly savings collection & review of dairy loan request',
      status: 'completed',
      attendingMemberIds: members.slice(0, 9).map((m) => m.id),
      absentMemberIds: [members[9].id],
      minutes: 'Collected ₹1,000 monthly savings. Reviewed Kavitha Gowda dairy cow feed loan application of ₹5,000.',
      decisionsTaken: 'Approved ₹5,000 loan to Kavitha Gowda at 12% p.a. simple interest for 6 months.',
      nextMeetingDate: mtg2Date,
      isDemo: true,
      createdAt: `${mtg1Date}T10:30:00.000Z`,
      updatedAt: `${mtg1Date}T12:00:00.000Z`,
      createdBy: leaderId
    },
    {
      id: 'mtg_demo_2',
      meetingCode: 'MTG-002',
      groupId,
      date: mtg2Date,
      time: '10:30',
      location: 'Anganwadi Centre, Nanjangud',
      agenda: 'Savings collection, Savitha loan closure & Radha business loan',
      status: 'completed',
      attendingMemberIds: members.map((m) => m.id),
      absentMemberIds: [],
      minutes: '100% attendance achieved. Savitha Patil completed final repayment for LN-001. Disbursed ₹4,000 to Radha Naik.',
      decisionsTaken: 'Agreed to maintain ₹100 monthly savings punctually by the 10th of each month.',
      nextMeetingDate: mtg3Date,
      isDemo: true,
      createdAt: `${mtg2Date}T10:30:00.000Z`,
      updatedAt: `${mtg2Date}T12:00:00.000Z`,
      createdBy: leaderId
    },
    {
      id: 'mtg_demo_3',
      meetingCode: 'MTG-003',
      groupId,
      date: mtg3Date,
      time: '11:00',
      location: 'Community Hall, Nanjangud Rural',
      agenda: 'Pending current month savings, Anitha loan approval & quarterly audit review',
      status: 'upcoming',
      attendingMemberIds: [],
      absentMemberIds: [],
      minutes: '',
      decisionsTaken: '',
      nextMeetingDate: '',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: leaderId
    }
  ];

  const attendance = [
    ...members.map((m, idx) => ({
      id: `att_demo_1_${idx + 1}`,
      groupId,
      meetingId: 'mtg_demo_1',
      memberId: m.id,
      memberName: m.fullName,
      present: idx < 9,
      isDemo: true,
      createdAt: `${mtg1Date}T12:00:00.000Z`,
      updatedAt: `${mtg1Date}T12:00:00.000Z`,
      createdBy: leaderId
    })),
    ...members.map((m, idx) => ({
      id: `att_demo_2_${idx + 1}`,
      groupId,
      meetingId: 'mtg_demo_2',
      memberId: m.id,
      memberName: m.fullName,
      present: true,
      isDemo: true,
      createdAt: `${mtg2Date}T12:00:00.000Z`,
      updatedAt: `${mtg2Date}T12:00:00.000Z`,
      createdBy: leaderId
    }))
  ];

  // Sample documents (small inline SVG/text placeholders so preview/download works locally without network)
  const regText = `MAHILA SHAKTI SELF-HELP GROUP\nRegistration No: KA-SHG-2024-0482\nVillage: Nanjangud Rural, Mysuru District\nFormation Date: 15-04-2024\nStatus: Active (DEMO DOCUMENT)`;
  const documents = [
    {
      id: 'doc_demo_1',
      groupId,
      title: 'SHG Registration Certificate (Demo)',
      category: 'Group registration documents',
      fileName: 'mahila_shakti_registration.txt',
      fileType: 'text/plain',
      fileSize: regText.length,
      dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(regText)}`,
      memberId: null,
      memberName: 'Group Level',
      notes: 'DEMO DATA - Official group registration summary',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: leaderId
    },
    {
      id: 'doc_demo_2',
      groupId,
      title: 'MTG-002 Meeting Minutes & Resolution',
      category: 'Meeting records',
      fileName: 'mtg_002_minutes.txt',
      fileType: 'text/plain',
      fileSize: 220,
      dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(
        'Meeting MTG-002 Minutes\nDate: ' + mtg2Date + '\n100% attendance. Approved Radha Naik loan ₹4,000.'
      )}`,
      memberId: null,
      memberName: 'Group Level',
      notes: 'DEMO DATA - Signed meeting resolution copy',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: leaderId
    }
  ];

  const notifications = [
    {
      id: 'not_demo_1',
      groupId,
      type: 'announcement',
      title: 'Quarterly NGO Inspection & Bank Linkage Review',
      message: 'All members are requested to bring their passbooks to the upcoming meeting for quarterly reconciliation.',
      date: daysFromToday(-1),
      read: false,
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: leaderId
    }
  ];

  return {
    group,
    users,
    members,
    savings,
    loans,
    repayments,
    meetings,
    attendance,
    transactions,
    ledgerEntries,
    documents,
    notifications
  };
}
