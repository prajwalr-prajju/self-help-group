import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from 'firebase/auth';
import {
  loadLocalDatabase,
  saveLocalDatabase,
  resetLocalDatabaseToDemo,
  getSessionUser,
  saveSessionUser,
  clearSessionUser,
  firestoreUpsert,
  firestoreDelete,
  firestoreUploadFile,
  pushDatabaseToFirestore
} from '../services/storageService';
import {
  getFirebaseInstances,
  isFirebaseConfigured,
  saveFirebaseConfig,
  clearFirebaseConfig
} from '../services/firebase';
import {
  generateId,
  generateSequentialCode,
  todayISO,
  currentMonthKey
} from '../utils/formatters';
import {
  calculateLoanTerms,
  allocateRepayment,
  computeLoanSummary,
  computeCashBook
} from '../utils/finance';
import { getTranslator } from '../i18n/translations';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [db, setDb] = useState(() => loadLocalDatabase());
  const [currentUser, setCurrentUser] = useState(() => {
    const session = getSessionUser();
    const initial = loadLocalDatabase();
    if (session?.userId) {
      return initial.users.find((u) => u.id === session.userId) || null;
    }
    return null;
  });
  const [toasts, setToasts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [firebaseActive, setFirebaseActive] = useState(() => isFirebaseConfigured());

  const group = db.groups[0] || {};
  const groupId = group.id || 'grp_mahila_shakti_demo';
  const language = group.language || 'en';
  const t = useMemo(() => getTranslator(language), [language]);

  const notify = useCallback((message, type = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Persist local DB whenever it changes
  useEffect(() => {
    saveLocalDatabase(db);
  }, [db]);

  const syncToCloud = useCallback(async (collectionName, record) => {
    if (!isFirebaseConfigured()) return;
    try {
      await firestoreUpsert(collectionName, record);
    } catch (err) {
      console.warn(`Firestore sync warning (${collectionName}):`, err.message);
    }
  }, []);

  // Role helpers
  const role = currentUser?.role || null;
  const isLeader = role === 'leader';
  const isMember = role === 'member';
  const isSupervisor = role === 'supervisor';
  const canEdit = isLeader;

  // Dynamic Cash Book summary
  const cashBookSummary = useMemo(
    () => computeCashBook(group.openingCashBalance || 0, db.transactions),
    [group.openingCashBalance, db.transactions]
  );

  // Live computed notifications + stored announcements
  const allNotifications = useMemo(() => {
    const autoList = [];
    const today = todayISO();
    const next7 = new Date();
    next7.setDate(next7.getDate() + 7);
    const next7Iso = next7.toISOString().slice(0, 10);

    // 1. Upcoming meetings
    db.meetings
      .filter((m) => m.status === 'upcoming' && m.date >= today)
      .forEach((m) => {
        autoList.push({
          id: `auto_mtg_${m.id}`,
          type: 'meeting',
          priority: m.date <= next7Iso ? 'high' : 'normal',
          title: `Upcoming Meeting: ${m.meetingCode}`,
          message: `${m.date} at ${m.time} (${m.location}) - ${m.agenda}`,
          date: m.date,
          read: false,
          isAuto: true
        });
      });

    // 2. Pending savings contributions for current month
    const curMonth = currentMonthKey();
    const activeMembers = db.members.filter((m) => m.status === 'active');
    const paidThisMonthIds = new Set(
      db.savings
        .filter((s) => !s.isReversed && String(s.date || '').startsWith(curMonth))
        .map((s) => s.memberId)
    );
    const pendingMembers = activeMembers.filter((m) => !paidThisMonthIds.has(m.id));
    if (pendingMembers.length > 0) {
      autoList.push({
        id: `auto_sav_${curMonth}`,
        type: 'savings',
        priority: 'medium',
        title: `Pending Monthly Savings (${pendingMembers.length} members)`,
        message: `Pending for ${curMonth}: ${pendingMembers.map((m) => m.fullName).join(', ')}`,
        date: today,
        read: false,
        isAuto: true
      });
    }

    // 3. Loan requests awaiting approval
    db.loans
      .filter((l) => l.status === 'pending')
      .forEach((l) => {
        autoList.push({
          id: `auto_loanreq_${l.id}`,
          type: 'loan_request',
          priority: 'high',
          title: `Loan Request Pending: ${l.loanCode}`,
          message: `${l.memberName} requested ₹${l.principal} for ${l.purpose}`,
          date: l.requestDate,
          read: false,
          isAuto: true
        });
      });

    // 4. Overdue or upcoming loan installments
    db.loans
      .filter((l) => l.status === 'active')
      .forEach((l) => {
        const sum = computeLoanSummary(l, db.repayments);
        if (sum.isOverdue) {
          autoList.push({
            id: `auto_overdue_${l.id}`,
            type: 'overdue',
            priority: 'high',
            title: `Overdue Loan Installment: ${l.loanCode}`,
            message: `${l.memberName} had an installment due on ${sum.nextInstallmentDate}. Remaining balance: ₹${sum.remainingBalance}`,
            date: sum.nextInstallmentDate,
            read: false,
            isAuto: true
          });
        } else if (sum.nextInstallmentDate && sum.nextInstallmentDate <= next7Iso) {
          autoList.push({
            id: `auto_due_${l.id}`,
            type: 'installment',
            priority: 'medium',
            title: `Upcoming Installment: ${l.loanCode}`,
            message: `${l.memberName} installment of ₹${sum.pendingInstallmentAmount} due on ${sum.nextInstallmentDate}`,
            date: sum.nextInstallmentDate,
            read: false,
            isAuto: true
          });
        }
      });

    const stored = (db.notifications || []).map((n) => ({ ...n, isAuto: false }));
    return [...autoList, ...stored].sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    );
  }, [db.meetings, db.members, db.savings, db.loans, db.repayments, db.notifications]);

  // --- AUTHENTICATION ---
  const login = async (identifier, password, rememberMe = true) => {
    setLoading(true);
    try {
      const cleanId = String(identifier || '').trim().toLowerCase();
      const fb = getFirebaseInstances();

      if (fb && cleanId.includes('@')) {
        try {
          await signInWithEmailAndPassword(fb.auth, cleanId, password);
        } catch (fbErr) {
          // Allow local user lookup if Firebase user not seeded yet, or surface error
          console.warn('Firebase Auth fallback check:', fbErr.message);
        }
      }

      const found = db.users.find(
        (u) =>
          (u.email?.toLowerCase() === cleanId || u.username?.toLowerCase() === cleanId) &&
          u.password === password
      );

      if (!found) {
        notify('Invalid email/username or password.', 'error');
        return { success: false, error: 'Invalid credentials' };
      }

      if (found.status === 'inactive') {
        notify('This user account is deactivated.', 'error');
        return { success: false, error: 'Account inactive' };
      }

      setCurrentUser(found);
      saveSessionUser(found, rememberMe);
      notify(`Welcome back, ${found.name}!`, 'success');
      return { success: true, user: found };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    const fb = getFirebaseInstances();
    if (fb) {
      try {
        await signOut(fb.auth);
      } catch {
        // ignore
      }
    }
    clearSessionUser();
    setCurrentUser(null);
    notify('You have been logged out.', 'info');
  };

  const requestPasswordReset = async (emailOrUsername) => {
    const clean = String(emailOrUsername || '').trim().toLowerCase();
    const fb = getFirebaseInstances();
    if (fb && clean.includes('@')) {
      try {
        await sendPasswordResetEmail(fb.auth, clean);
        notify('Password reset email sent via Firebase Authentication.', 'success');
        return { success: true };
      } catch (err) {
        notify(err.message, 'error');
        return { success: false, error: err.message };
      }
    }
    const user = db.users.find(
      (u) => u.email?.toLowerCase() === clean || u.username?.toLowerCase() === clean
    );
    if (!user) {
      notify('No account found with that email or username.', 'error');
      return { success: false };
    }
    notify(
      `Local Mode: Contact your Group Leader (Sanchalika) to reset password for "${user.username}", or use demo password "Password@123" if using demo data.`,
      'info'
    );
    return { success: true };
  };

  const changePassword = async (currentPwd, newPwd) => {
    if (!currentUser) return false;
    if (currentUser.password !== currentPwd) {
      notify('Current password is incorrect.', 'error');
      return false;
    }
    if (String(newPwd || '').length < 6) {
      notify('New password must be at least 6 characters.', 'error');
      return false;
    }
    const updatedUser = {
      ...currentUser,
      password: newPwd,
      updatedAt: new Date().toISOString()
    };
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? updatedUser : u))
    }));
    setCurrentUser(updatedUser);
    await syncToCloud('users', updatedUser);
    notify('Password updated successfully.', 'success');
    return true;
  };

  // --- MEMBER MANAGEMENT ---
  const addMember = async (data) => {
    if (!canEdit) return null;
    const nowIso = new Date().toISOString();
    const memberCode = generateSequentialCode('SHG-M', db.members, 'memberCode');
    const newMember = {
      id: generateId('mem'),
      memberCode,
      groupId,
      fullName: data.fullName.trim(),
      age: data.age ? Number(data.age) : '',
      mobile: data.mobile.trim(),
      address: data.address.trim(),
      joiningDate: data.joiningDate || todayISO(),
      occupation: (data.occupation || '').trim(),
      status: data.status || 'active',
      photoDataUrl: data.photoDataUrl || '',
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    setDb((prev) => ({ ...prev, members: [...prev.members, newMember] }));
    await syncToCloud('members', newMember);
    notify(`Member ${newMember.fullName} (${memberCode}) added successfully.`);
    return newMember;
  };

  const updateMember = async (memberId, updates) => {
    if (!canEdit) return false;
    const nowIso = new Date().toISOString();
    let updatedRecord = null;
    setDb((prev) => ({
      ...prev,
      members: prev.members.map((m) => {
        if (m.id !== memberId) return m;
        updatedRecord = { ...m, ...updates, updatedAt: nowIso };
        return updatedRecord;
      })
    }));
    if (updatedRecord) await syncToCloud('members', updatedRecord);
    notify('Member details updated.');
    return true;
  };

  const toggleMemberStatus = async (memberId) => {
    if (!canEdit) return false;
    const target = db.members.find((m) => m.id === memberId);
    if (!target) return false;
    const nextStatus = target.status === 'active' ? 'inactive' : 'active';
    await updateMember(memberId, { status: nextStatus });
    return true;
  };

  // --- SAVINGS MANAGEMENT ---
  const recordSavings = async ({
    memberId,
    frequency,
    amount,
    date,
    paymentMethod,
    reference,
    notes
  }) => {
    if (!canEdit) return { success: false, error: 'Unauthorized' };
    const member = db.members.find((m) => m.id === memberId);
    if (!member) return { success: false, error: 'Member not found' };

    const amt = Number(amount);
    if (!amt || amt <= 0) {
      notify('Savings amount must be greater than ₹0.', 'error');
      return { success: false, error: 'Invalid amount' };
    }

    const cleanRef = String(reference || '').trim();
    // Prevent duplicate savings submission
    const duplicate = db.savings.find(
      (s) =>
        !s.isReversed &&
        ((s.memberId === memberId &&
          s.date === date &&
          Number(s.amount) === amt &&
          s.frequency === frequency) ||
          (cleanRef && s.reference && s.reference.toLowerCase() === cleanRef.toLowerCase()))
    );

    if (duplicate) {
      notify(
        'Duplicate savings detected: a matching contribution or transaction reference already exists.',
        'error'
      );
      return { success: false, error: 'Duplicate transaction prevented' };
    }

    const nowIso = new Date().toISOString();
    const savId = generateId('sav');
    const txId = generateId('txn');
    const txCode = generateSequentialCode('TXN-', db.transactions, 'transactionCode');

    const savingsRecord = {
      id: savId,
      groupId,
      memberId: member.id,
      memberName: member.fullName,
      memberCode: member.memberCode,
      frequency,
      amount: amt,
      date,
      paymentMethod,
      reference: cleanRef,
      notes: (notes || '').trim(),
      transactionId: txId,
      isReversed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const txRecord = {
      id: txId,
      transactionCode: txCode,
      groupId,
      date,
      type: 'receipt',
      category: 'Member savings',
      amount: amt,
      description: `${frequency} savings - ${member.fullName}`,
      paymentMethod,
      reference: cleanRef,
      memberId: member.id,
      memberName: member.fullName,
      linkedEntityType: 'savings',
      linkedEntityId: savId,
      recordedBy: currentUser.name,
      status: 'confirmed',
      isReversal: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const ledgerRecord = {
      id: generateId('led'),
      groupId,
      date,
      transactionId: txId,
      transactionCode: txCode,
      memberId: member.id,
      memberName: member.fullName,
      description: `${frequency} savings (${paymentMethod})`,
      category: 'Member savings',
      savingsDeposited: amt,
      loanIssued: 0,
      loanRepayment: 0,
      otherCharges: 0,
      moneyReceived: amt,
      moneyPaid: 0,
      isReversal: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    setDb((prev) => ({
      ...prev,
      savings: [...prev.savings, savingsRecord],
      transactions: [...prev.transactions, txRecord],
      ledgerEntries: [...prev.ledgerEntries, ledgerRecord]
    }));

    await Promise.all([
      syncToCloud('savings', savingsRecord),
      syncToCloud('transactions', txRecord),
      syncToCloud('ledgerEntries', ledgerRecord)
    ]);

    notify(`Recorded ₹${amt} savings for ${member.fullName}.`);
    return { success: true, record: savingsRecord };
  };

  // --- LOAN MANAGEMENT ---
  const createLoanRequest = async ({
    memberId,
    principal,
    purpose,
    interestRate,
    interestMethod,
    tenureMonths,
    installmentFrequency,
    requestDate,
    notes,
    issueImmediately = false,
    paymentMethod = 'Bank'
  }) => {
    if (!canEdit && !(isMember && currentUser.memberId === memberId && !issueImmediately)) {
      notify('Unauthorized action.', 'error');
      return { success: false };
    }
    const member = db.members.find((m) => m.id === memberId);
    if (!member) return { success: false };

    const P = Number(principal);
    if (!P || P <= 0) {
      notify('Loan amount must be greater than ₹0.', 'error');
      return { success: false };
    }

    if (issueImmediately && P > cashBookSummary.closingBalance) {
      notify(
        `Insufficient group cash balance (₹${cashBookSummary.closingBalance}) to disburse ₹${P}.`,
        'error'
      );
      return { success: false };
    }

    const terms = calculateLoanTerms({
      principal: P,
      interestRate,
      interestMethod,
      tenureMonths,
      installmentFrequency,
      issueDate: requestDate || todayISO()
    });

    const nowIso = new Date().toISOString();
    const loanCode = generateSequentialCode('LN-', db.loans, 'loanCode');
    const loanId = generateId('loan');
    const effDate = requestDate || todayISO();

    const newLoan = {
      id: loanId,
      loanCode,
      groupId,
      memberId: member.id,
      memberName: member.fullName,
      memberCode: member.memberCode,
      principal: P,
      purpose: purpose.trim(),
      interestRate: terms.interestRate,
      interestMethod: terms.interestMethod,
      tenureMonths: terms.tenureMonths,
      installmentFrequency: terms.installmentFrequency,
      interestAmount: terms.interestAmount,
      totalRepaymentAmount: terms.totalRepaymentAmount,
      installmentAmount: terms.installmentAmount,
      requestDate: effDate,
      issueDate: issueImmediately ? effDate : '',
      status: issueImmediately ? 'active' : 'pending',
      approvedBy: issueImmediately ? currentUser.name : '',
      notes: (notes || '').trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const extraTx = [];
    const extraLedger = [];

    if (issueImmediately) {
      const txId = generateId('txn');
      const txCode = generateSequentialCode('TXN-', db.transactions, 'transactionCode');
      extraTx.push({
        id: txId,
        transactionCode: txCode,
        groupId,
        date: effDate,
        type: 'payment',
        category: 'Loans issued',
        amount: P,
        description: `Loan issued (${loanCode}) - ${member.fullName}`,
        paymentMethod,
        reference: `LOAN-${loanCode}`,
        memberId: member.id,
        memberName: member.fullName,
        linkedEntityType: 'loan',
        linkedEntityId: loanId,
        recordedBy: currentUser.name,
        status: 'confirmed',
        isReversal: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: currentUser.id
      });
      extraLedger.push({
        id: generateId('led'),
        groupId,
        date: effDate,
        transactionId: txId,
        transactionCode: txCode,
        memberId: member.id,
        memberName: member.fullName,
        description: `Loan issued (${loanCode}: ${purpose.trim()})`,
        category: 'Loans issued',
        savingsDeposited: 0,
        loanIssued: P,
        loanTotalPayable: terms.totalRepaymentAmount,
        loanRepayment: 0,
        otherCharges: 0,
        moneyReceived: 0,
        moneyPaid: P,
        isReversal: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: currentUser.id
      });
    }

    setDb((prev) => ({
      ...prev,
      loans: [...prev.loans, newLoan],
      transactions: [...prev.transactions, ...extraTx],
      ledgerEntries: [...prev.ledgerEntries, ...extraLedger]
    }));

    await syncToCloud('loans', newLoan);
    for (const tx of extraTx) await syncToCloud('transactions', tx);
    for (const ld of extraLedger) await syncToCloud('ledgerEntries', ld);

    notify(
      issueImmediately
        ? `Loan ${loanCode} of ₹${P} issued to ${member.fullName}.`
        : `Loan request ${loanCode} submitted for approval.`
    );
    return { success: true, loan: newLoan };
  };

  const approveLoan = async (loanId) => {
    if (!canEdit) return false;
    const nowIso = new Date().toISOString();
    let updated = null;
    setDb((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => {
        if (l.id !== loanId) return l;
        updated = { ...l, status: 'approved', approvedBy: currentUser.name, updatedAt: nowIso };
        return updated;
      })
    }));
    if (updated) await syncToCloud('loans', updated);
    notify('Loan request approved. Ready to issue disbursement.');
    return true;
  };

  const rejectLoan = async (loanId, reason = '') => {
    if (!canEdit) return false;
    const nowIso = new Date().toISOString();
    let updated = null;
    setDb((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => {
        if (l.id !== loanId) return l;
        updated = {
          ...l,
          status: 'rejected',
          approvedBy: currentUser.name,
          notes: reason ? `${l.notes ? l.notes + ' | ' : ''}Rejected: ${reason}` : l.notes,
          updatedAt: nowIso
        };
        return updated;
      })
    }));
    if (updated) await syncToCloud('loans', updated);
    notify('Loan request rejected.', 'info');
    return true;
  };

  const issueApprovedLoan = async (loanId, issueDate = todayISO(), paymentMethod = 'Bank') => {
    if (!canEdit) return false;
    const loan = db.loans.find((l) => l.id === loanId);
    if (!loan || (loan.status !== 'approved' && loan.status !== 'pending')) return false;

    if (Number(loan.principal) > cashBookSummary.closingBalance) {
      notify(
        `Insufficient group cash balance (₹${cashBookSummary.closingBalance}) to disburse ₹${loan.principal}.`,
        'error'
      );
      return false;
    }

    const nowIso = new Date().toISOString();
    const updatedLoan = {
      ...loan,
      status: 'active',
      issueDate,
      approvedBy: loan.approvedBy || currentUser.name,
      updatedAt: nowIso
    };

    const txId = generateId('txn');
    const txCode = generateSequentialCode('TXN-', db.transactions, 'transactionCode');
    const txRecord = {
      id: txId,
      transactionCode: txCode,
      groupId,
      date: issueDate,
      type: 'payment',
      category: 'Loans issued',
      amount: Number(loan.principal),
      description: `Loan issued (${loan.loanCode}) - ${loan.memberName}`,
      paymentMethod,
      reference: `LOAN-${loan.loanCode}`,
      memberId: loan.memberId,
      memberName: loan.memberName,
      linkedEntityType: 'loan',
      linkedEntityId: loan.id,
      recordedBy: currentUser.name,
      status: 'confirmed',
      isReversal: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const ledgerRecord = {
      id: generateId('led'),
      groupId,
      date: issueDate,
      transactionId: txId,
      transactionCode: txCode,
      memberId: loan.memberId,
      memberName: loan.memberName,
      description: `Loan issued (${loan.loanCode}: ${loan.purpose})`,
      category: 'Loans issued',
      savingsDeposited: 0,
      loanIssued: Number(loan.principal),
      loanTotalPayable: Number(loan.totalRepaymentAmount),
      loanRepayment: 0,
      otherCharges: 0,
      moneyReceived: 0,
      moneyPaid: Number(loan.principal),
      isReversal: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    setDb((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === loanId ? updatedLoan : l)),
      transactions: [...prev.transactions, txRecord],
      ledgerEntries: [...prev.ledgerEntries, ledgerRecord]
    }));

    await Promise.all([
      syncToCloud('loans', updatedLoan),
      syncToCloud('transactions', txRecord),
      syncToCloud('ledgerEntries', ledgerRecord)
    ]);

    notify(`Loan ${loan.loanCode} (₹${loan.principal}) disbursed to ${loan.memberName}.`);
    return true;
  };

  // --- REPAYMENT MANAGEMENT ---
  const recordRepayment = async ({
    loanId,
    amount,
    date,
    paymentMethod,
    reference,
    notes,
    allowExcess = false
  }) => {
    if (!canEdit) return { success: false };
    const loan = db.loans.find((l) => l.id === loanId);
    if (!loan || loan.status !== 'active') {
      notify('Please select an active loan.', 'error');
      return { success: false };
    }

    const amt = Number(amount);
    if (!amt || amt <= 0) {
      notify('Repayment amount must be greater than ₹0.', 'error');
      return { success: false };
    }

    const cleanRef = String(reference || '').trim();
    if (cleanRef) {
      const dupRef = db.repayments.find(
        (r) => !r.isReversed && r.reference && r.reference.toLowerCase() === cleanRef.toLowerCase()
      );
      if (dupRef) {
        notify('Duplicate transaction reference detected.', 'error');
        return { success: false };
      }
    }

    const alloc = allocateRepayment({
      loan,
      existingRepayments: db.repayments,
      paymentAmount: amt,
      allowExcess
    });

    if (!alloc.valid) {
      notify(alloc.error, 'error');
      return { success: false };
    }

    const nowIso = new Date().toISOString();
    const repId = generateId('rep');
    const receiptNumber = generateSequentialCode('RCP-', db.repayments, 'receiptNumber');

    const repaymentRecord = {
      id: repId,
      receiptNumber,
      groupId,
      loanId: loan.id,
      loanCode: loan.loanCode,
      memberId: loan.memberId,
      memberName: loan.memberName,
      date,
      amount: alloc.appliedToLoan,
      totalPaidInput: amt,
      principalAllocated: alloc.principalAllocated,
      interestAllocated: alloc.interestAllocated,
      excessAmount: alloc.excessAmount,
      remainingBalanceAfter: alloc.newRemainingBalance,
      paymentMethod,
      reference: cleanRef,
      notes: (notes || '').trim(),
      isReversed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const newTxs = [];
    let nextTxCodeNum = db.transactions.length + 1;
    const makeTxCode = () => `TXN-${String(nextTxCodeNum++).padStart(4, '0')}`;

    const firstTxId = generateId('txn');
    const firstTxCode = makeTxCode();

    if (alloc.principalAllocated > 0) {
      newTxs.push({
        id: firstTxId,
        transactionCode: firstTxCode,
        groupId,
        date,
        type: 'receipt',
        category: 'Loan repayments',
        amount: alloc.principalAllocated,
        description: `Loan principal repaid (${loan.loanCode}) - ${loan.memberName}`,
        paymentMethod,
        reference: cleanRef,
        memberId: loan.memberId,
        memberName: loan.memberName,
        linkedEntityType: 'repayment',
        linkedEntityId: repId,
        recordedBy: currentUser.name,
        status: 'confirmed',
        isReversal: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: currentUser.id
      });
    }

    if (alloc.interestAllocated > 0) {
      const iTxId = alloc.principalAllocated > 0 ? generateId('txn') : firstTxId;
      const iTxCode = alloc.principalAllocated > 0 ? makeTxCode() : firstTxCode;
      newTxs.push({
        id: iTxId,
        transactionCode: iTxCode,
        groupId,
        date,
        type: 'receipt',
        category: 'Interest received',
        amount: alloc.interestAllocated,
        description: `Loan interest (${loan.loanCode}) - ${loan.memberName}`,
        paymentMethod,
        reference: cleanRef,
        memberId: loan.memberId,
        memberName: loan.memberName,
        linkedEntityType: 'repayment',
        linkedEntityId: repId,
        recordedBy: currentUser.name,
        status: 'confirmed',
        isReversal: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: currentUser.id
      });
    }

    if (alloc.excessAmount > 0) {
      newTxs.push({
        id: generateId('txn'),
        transactionCode: makeTxCode(),
        groupId,
        date,
        type: 'receipt',
        category: 'Other income',
        amount: alloc.excessAmount,
        description: `Separately recorded excess repayment (${loan.loanCode}) - ${loan.memberName}`,
        paymentMethod,
        reference: cleanRef,
        memberId: loan.memberId,
        memberName: loan.memberName,
        linkedEntityType: 'repayment',
        linkedEntityId: repId,
        recordedBy: currentUser.name,
        status: 'confirmed',
        isReversal: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: currentUser.id
      });
    }

    const ledgerRecord = {
      id: generateId('led'),
      groupId,
      date,
      transactionId: firstTxId,
      transactionCode: firstTxCode,
      memberId: loan.memberId,
      memberName: loan.memberName,
      description: `Loan repayment ${receiptNumber} (${loan.loanCode})${
        alloc.excessAmount > 0 ? ` + ₹${alloc.excessAmount} excess` : ''
      }`,
      category: 'Loan repayments',
      savingsDeposited: 0,
      loanIssued: 0,
      loanRepayment: alloc.appliedToLoan,
      otherCharges: 0,
      moneyReceived: amt,
      moneyPaid: 0,
      isReversal: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const updatedLoan = alloc.willCompleteLoan
      ? { ...loan, status: 'completed', updatedAt: nowIso }
      : loan;

    setDb((prev) => ({
      ...prev,
      repayments: [...prev.repayments, repaymentRecord],
      loans: prev.loans.map((l) => (l.id === loan.id ? updatedLoan : l)),
      transactions: [...prev.transactions, ...newTxs],
      ledgerEntries: [...prev.ledgerEntries, ledgerRecord]
    }));

    await syncToCloud('repayments', repaymentRecord);
    if (alloc.willCompleteLoan) await syncToCloud('loans', updatedLoan);
    for (const tx of newTxs) await syncToCloud('transactions', tx);
    await syncToCloud('ledgerEntries', ledgerRecord);

    notify(
      `Repayment ${receiptNumber} (₹${amt}) recorded.${
        alloc.willCompleteLoan ? ' Loan marked Completed!' : ''
      }`
    );
    return { success: true, repayment: repaymentRecord };
  };

  // --- MEETING MANAGEMENT ---
  const saveMeeting = async (meetingData) => {
    if (!canEdit) return null;
    const nowIso = new Date().toISOString();
    const isEdit = Boolean(meetingData.id);
    const activeMemberIds = db.members.filter((m) => m.status === 'active').map((m) => m.id);
    const attendingIds = meetingData.attendingMemberIds || [];
    const absentIds =
      meetingData.status === 'completed'
        ? activeMemberIds.filter((id) => !attendingIds.includes(id))
        : [];

    const meetingRecord = {
      id: meetingData.id || generateId('mtg'),
      meetingCode:
        meetingData.meetingCode || generateSequentialCode('MTG-', db.meetings, 'meetingCode'),
      groupId,
      date: meetingData.date,
      time: meetingData.time || '10:30',
      location: meetingData.location.trim(),
      agenda: meetingData.agenda.trim(),
      status: meetingData.status || 'upcoming',
      attendingMemberIds: attendingIds,
      absentMemberIds: absentIds,
      minutes: (meetingData.minutes || '').trim(),
      decisionsTaken: (meetingData.decisionsTaken || '').trim(),
      nextMeetingDate: meetingData.nextMeetingDate || '',
      createdAt: meetingData.createdAt || nowIso,
      updatedAt: nowIso,
      createdBy: meetingData.createdBy || currentUser.id
    };

    // Sync attendance collection records for this meeting
    const nextAttendance = db.attendance.filter((a) => a.meetingId !== meetingRecord.id);
    if (meetingRecord.status === 'completed') {
      db.members.forEach((m) => {
        if (m.status === 'active' || attendingIds.includes(m.id)) {
          nextAttendance.push({
            id: `att_${meetingRecord.id}_${m.id}`,
            groupId,
            meetingId: meetingRecord.id,
            memberId: m.id,
            memberName: m.fullName,
            present: attendingIds.includes(m.id),
            createdAt: nowIso,
            updatedAt: nowIso,
            createdBy: currentUser.id
          });
        }
      });
    }

    setDb((prev) => ({
      ...prev,
      meetings: isEdit
        ? prev.meetings.map((m) => (m.id === meetingRecord.id ? meetingRecord : m))
        : [...prev.meetings, meetingRecord],
      attendance: nextAttendance
    }));

    await syncToCloud('meetings', meetingRecord);
    notify(isEdit ? 'Meeting updated.' : `Meeting ${meetingRecord.meetingCode} scheduled.`);
    return meetingRecord;
  };

  // --- CASH BOOK MANUAL ENTRY & REVERSALS ---
  const recordCashBookEntry = async ({
    date,
    type,
    category,
    amount,
    description,
    paymentMethod,
    reference
  }) => {
    if (!canEdit) return false;
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      notify('Amount must be greater than ₹0.', 'error');
      return false;
    }

    if (type === 'payment' && amt > cashBookSummary.closingBalance) {
      notify(
        `Payment exceeds available cash balance (₹${cashBookSummary.closingBalance}).`,
        'error'
      );
      return false;
    }

    const nowIso = new Date().toISOString();
    const txId = generateId('txn');
    const txCode = generateSequentialCode('TXN-', db.transactions, 'transactionCode');

    const txRecord = {
      id: txId,
      transactionCode: txCode,
      groupId,
      date,
      type,
      category,
      amount: amt,
      description: description.trim(),
      paymentMethod,
      reference: (reference || '').trim(),
      memberId: null,
      memberName: 'Group Account',
      linkedEntityType: 'cashbook',
      linkedEntityId: txId,
      recordedBy: currentUser.name,
      status: 'confirmed',
      isReversal: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const ledgerRecord = {
      id: generateId('led'),
      groupId,
      date,
      transactionId: txId,
      transactionCode: txCode,
      memberId: null,
      memberName: 'Group Account',
      description: `${category}: ${description.trim()}`,
      category,
      savingsDeposited: 0,
      loanIssued: 0,
      loanRepayment: 0,
      otherCharges: 0,
      moneyReceived: type === 'receipt' ? amt : 0,
      moneyPaid: type === 'payment' ? amt : 0,
      isReversal: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    setDb((prev) => ({
      ...prev,
      transactions: [...prev.transactions, txRecord],
      ledgerEntries: [...prev.ledgerEntries, ledgerRecord]
    }));

    await Promise.all([
      syncToCloud('transactions', txRecord),
      syncToCloud('ledgerEntries', ledgerRecord)
    ]);

    notify(`Cash book ${type} (${txCode}) recorded.`);
    return true;
  };

  /**
   * Audit-trail safe reversal: marks original transaction as 'reversed' and appends a compensating entry.
   */
  const reverseTransaction = async (transactionId, reason = 'Entry correction') => {
    if (!canEdit) return false;
    const orig = db.transactions.find((tItem) => tItem.id === transactionId);
    if (!orig || orig.status === 'reversed' || orig.isReversal) {
      notify('This transaction cannot be reversed.', 'error');
      return false;
    }

    const nowIso = new Date().toISOString();
    const revTxId = generateId('txn');
    const revTxCode = generateSequentialCode('TXN-', db.transactions, 'transactionCode');

    const updatedOrig = {
      ...orig,
      status: 'reversed',
      reversalReason: reason,
      reversedBy: currentUser.name,
      reversedAt: nowIso,
      updatedAt: nowIso
    };

    const reversalTx = {
      id: revTxId,
      transactionCode: revTxCode,
      groupId,
      date: todayISO(),
      type: orig.type,
      originalType: orig.type,
      category: `Reversal (${orig.category})`,
      amount: Number(orig.amount),
      description: `REVERSAL of ${orig.transactionCode}: ${reason}`,
      paymentMethod: orig.paymentMethod,
      reference: orig.transactionCode,
      memberId: orig.memberId,
      memberName: orig.memberName,
      linkedEntityType: orig.linkedEntityType,
      linkedEntityId: orig.linkedEntityId,
      recordedBy: currentUser.name,
      status: 'confirmed',
      isReversal: true,
      reversedTransactionId: orig.id,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    const origLedger = db.ledgerEntries.find((l) => l.transactionId === orig.id);
    const reversalLedger = {
      id: generateId('led'),
      groupId,
      date: todayISO(),
      transactionId: revTxId,
      transactionCode: revTxCode,
      memberId: orig.memberId,
      memberName: orig.memberName,
      description: `REVERSAL of ${orig.transactionCode}: ${reason}`,
      category: `Reversal (${orig.category})`,
      savingsDeposited: origLedger ? Number(origLedger.savingsDeposited || 0) : 0,
      loanIssued: origLedger ? Number(origLedger.loanIssued || 0) : 0,
      loanTotalPayable: origLedger?.loanTotalPayable || 0,
      loanRepayment: origLedger ? Number(origLedger.loanRepayment || 0) : 0,
      otherCharges: 0,
      moneyReceived: orig.type === 'receipt' ? Number(orig.amount) : 0,
      moneyPaid: orig.type === 'payment' ? Number(orig.amount) : 0,
      isReversal: true,
      reversedTransactionId: orig.id,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    setDb((prev) => {
      let nextSavings = prev.savings;
      let nextRepayments = prev.repayments;
      let nextLoans = prev.loans;

      if (orig.linkedEntityType === 'savings') {
        nextSavings = prev.savings.map((s) =>
          s.id === orig.linkedEntityId ? { ...s, isReversed: true, updatedAt: nowIso } : s
        );
      } else if (orig.linkedEntityType === 'repayment') {
        nextRepayments = prev.repayments.map((r) =>
          r.id === orig.linkedEntityId ? { ...r, isReversed: true, updatedAt: nowIso } : r
        );
        const rep = prev.repayments.find((r) => r.id === orig.linkedEntityId);
        if (rep) {
          nextLoans = prev.loans.map((l) =>
            l.id === rep.loanId && l.status === 'completed'
              ? { ...l, status: 'active', updatedAt: nowIso }
              : l
          );
        }
      }

      return {
        ...prev,
        savings: nextSavings,
        repayments: nextRepayments,
        loans: nextLoans,
        transactions: [
          ...prev.transactions.map((tItem) => (tItem.id === orig.id ? updatedOrig : tItem)),
          reversalTx
        ],
        ledgerEntries: [...prev.ledgerEntries, reversalLedger]
      };
    });

    await Promise.all([
      syncToCloud('transactions', updatedOrig),
      syncToCloud('transactions', reversalTx),
      syncToCloud('ledgerEntries', reversalLedger)
    ]);

    notify(`Transaction ${orig.transactionCode} reversed in audit trail.`, 'info');
    return true;
  };

  // --- DOCUMENTS ---
  const uploadDocument = async ({ title, category, file, memberId, notes }) => {
    if (!canEdit) return null;
    if (!file) return null;

    const docId = generateId('doc');
    const nowIso = new Date().toISOString();
    const member = memberId ? db.members.find((m) => m.id === memberId) : null;

    let fileUrl = '';
    if (isFirebaseConfigured()) {
      try {
        fileUrl = await firestoreUploadFile(groupId, file, docId);
      } catch (err) {
        console.warn('Firebase storage fallback to dataUrl:', err.message);
      }
    }

    if (!fileUrl) {
      if (file.size > 2 * 1024 * 1024) {
        notify('In Local Storage mode, files must be under 2 MB.', 'error');
        return null;
      }
      fileUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    const docRecord = {
      id: docId,
      groupId,
      title: title.trim() || file.name,
      category,
      fileName: file.name,
      fileType: file.type || 'application/octet-stream',
      fileSize: file.size,
      dataUrl: fileUrl,
      memberId: member ? member.id : null,
      memberName: member ? member.fullName : 'Group Level',
      notes: (notes || '').trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };

    setDb((prev) => ({ ...prev, documents: [...prev.documents, docRecord] }));
    await syncToCloud('documents', docRecord);
    notify(`Document "${docRecord.title}" uploaded.`);
    return docRecord;
  };

  const deleteDocument = async (docId) => {
    if (!canEdit) return false;
    setDb((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId)
    }));
    if (isFirebaseConfigured()) {
      try {
        await firestoreDelete('documents', docId);
      } catch {
        // ignore
      }
    }
    notify('Document deleted.', 'info');
    return true;
  };

  // --- NOTIFICATIONS ---
  const addAnnouncement = async ({ title, message }) => {
    if (!canEdit) return false;
    const nowIso = new Date().toISOString();
    const rec = {
      id: generateId('not'),
      groupId,
      type: 'announcement',
      title: title.trim(),
      message: message.trim(),
      date: todayISO(),
      read: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };
    setDb((prev) => ({ ...prev, notifications: [rec, ...prev.notifications] }));
    await syncToCloud('notifications', rec);
    notify('Announcement posted to group dashboard.');
    return true;
  };

  const markNotificationRead = async (id) => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n))
    }));
  };

  // --- SETTINGS & USERS & DEMO CONTROLS ---
  const updateGroupSettings = async (updates) => {
    if (!canEdit && !(Object.keys(updates).length === 1 && updates.language)) {
      notify('Only Group Leaders can change group settings.', 'error');
      return false;
    }
    const nowIso = new Date().toISOString();
    const updatedGroup = { ...group, ...updates, updatedAt: nowIso };
    setDb((prev) => ({ ...prev, groups: [updatedGroup] }));
    await syncToCloud('groups', updatedGroup);
    notify('Settings saved successfully.');
    return true;
  };

  const addUserAccount = async (userData) => {
    if (!canEdit) return false;
    const exists = db.users.some(
      (u) =>
        u.username.toLowerCase() === userData.username.trim().toLowerCase() ||
        u.email.toLowerCase() === userData.email.trim().toLowerCase()
    );
    if (exists) {
      notify('Username or email already exists.', 'error');
      return false;
    }
    const nowIso = new Date().toISOString();
    const newUser = {
      id: generateId('usr'),
      groupId,
      name: userData.name.trim(),
      username: userData.username.trim().toLowerCase(),
      email: userData.email.trim().toLowerCase(),
      password: userData.password,
      role: userData.role,
      memberId: userData.role === 'member' ? userData.memberId || null : null,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id
    };
    setDb((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    await syncToCloud('users', newUser);
    notify(`User account "${newUser.username}" created.`);
    return true;
  };

  const toggleUserStatus = async (userId) => {
    if (!canEdit || userId === currentUser.id) return false;
    let updated = null;
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== userId) return u;
        updated = {
          ...u,
          status: u.status === 'active' ? 'inactive' : 'active',
          updatedAt: new Date().toISOString()
        };
        return updated;
      })
    }));
    if (updated) await syncToCloud('users', updated);
    notify('User account status updated.');
    return true;
  };

  const resetDemoData = () => {
    const fresh = resetLocalDatabaseToDemo();
    setDb(fresh);
    const leader = fresh.users[0];
    setCurrentUser(leader);
    saveSessionUser(leader, true);
    notify('Demo data restored to initial Mahila Shakti SHG state.');
  };

  const clearDemoKeepGroup = () => {
    const nowIso = new Date().toISOString();
    const cleanGroup = {
      ...group,
      isDemo: false,
      openingCashBalance: 0,
      updatedAt: nowIso
    };
    const leader = db.users.find((u) => u.role === 'leader') || currentUser;
    const freshDb = {
      users: [leader],
      groups: [cleanGroup],
      members: [],
      savings: [],
      loans: [],
      repayments: [],
      meetings: [],
      attendance: [],
      transactions: [],
      ledgerEntries: [],
      documents: [],
      notifications: []
    };
    setDb(freshDb);
    notify('Demo records cleared. You can now enter live group records.', 'info');
  };

  const configureFirebase = async (cfg) => {
    try {
      const inst = await saveFirebaseConfig(cfg);
      if (inst) {
        setFirebaseActive(true);
        await pushDatabaseToFirestore(db);
        notify('Firebase configured and current data synced to Firestore!');
        return true;
      }
      notify('Invalid Firebase configuration.', 'error');
      return false;
    } catch (err) {
      notify(`Firebase connection error: ${err.message}`, 'error');
      return false;
    }
  };

  const disconnectFirebase = async () => {
    await clearFirebaseConfig();
    setFirebaseActive(false);
    notify('Switched back to Local Storage mode.', 'info');
  };

  const value = {
    db,
    group,
    groupId,
    currentUser,
    role,
    isLeader,
    isMember,
    isSupervisor,
    canEdit,
    language,
    t,
    loading,
    toasts,
    dismissToast,
    notify,
    firebaseActive,
    isDemoMode: Boolean(group.isDemo),
    cashBookSummary,
    allNotifications,
    login,
    logout,
    requestPasswordReset,
    changePassword,
    addMember,
    updateMember,
    toggleMemberStatus,
    recordSavings,
    createLoanRequest,
    approveLoan,
    rejectLoan,
    issueApprovedLoan,
    recordRepayment,
    saveMeeting,
    recordCashBookEntry,
    reverseTransaction,
    uploadDocument,
    deleteDocument,
    addAnnouncement,
    markNotificationRead,
    updateGroupSettings,
    addUserAccount,
    toggleUserStatus,
    resetDemoData,
    clearDemoKeepGroup,
    configureFirebase,
    disconnectFirebase
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
