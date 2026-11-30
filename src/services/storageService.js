import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getFirebaseInstances } from './firebase';
import { createDemoDataset } from '../data/demoData';

const LOCAL_DB_KEY = 'shg_digital_records_db_v1';
const SESSION_KEY = 'shg_auth_session_v1';

export const COLLECTIONS = [
  'users',
  'groups',
  'members',
  'savings',
  'loans',
  'repayments',
  'meetings',
  'attendance',
  'transactions',
  'ledgerEntries',
  'documents',
  'notifications'
];

export function loadLocalDatabase() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.groups && parsed.groups.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading local database:', err);
  }
  const demo = createDemoDataset();
  const initialDb = {
    users: demo.users,
    groups: [demo.group],
    members: demo.members,
    savings: demo.savings,
    loans: demo.loans,
    repayments: demo.repayments,
    meetings: demo.meetings,
    attendance: demo.attendance,
    transactions: demo.transactions,
    ledgerEntries: demo.ledgerEntries,
    documents: demo.documents,
    notifications: demo.notifications
  };
  saveLocalDatabase(initialDb);
  return initialDb;
}

export function saveLocalDatabase(dbState) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(dbState));
}

export function resetLocalDatabaseToDemo() {
  const demo = createDemoDataset();
  const initialDb = {
    users: demo.users,
    groups: [demo.group],
    members: demo.members,
    savings: demo.savings,
    loans: demo.loans,
    repayments: demo.repayments,
    meetings: demo.meetings,
    attendance: demo.attendance,
    transactions: demo.transactions,
    ledgerEntries: demo.ledgerEntries,
    documents: demo.documents,
    notifications: demo.notifications
  };
  saveLocalDatabase(initialDb);
  return initialDb;
}

export function saveSessionUser(user, remember = true) {
  const payload = JSON.stringify({ userId: user.id, groupId: user.groupId });
  if (remember) {
    localStorage.setItem(SESSION_KEY, payload);
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, payload);
    localStorage.removeItem(SESSION_KEY);
  }
}

export function getSessionUser() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSessionUser() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

/**
 * Firestore Sync Helpers (used when Firebase is configured & connected)
 */
export async function firestoreUpsert(collectionName, record) {
  const fb = getFirebaseInstances();
  if (!fb) return false;
  await setDoc(doc(fb.db, collectionName, record.id), record, { merge: true });
  return true;
}

export async function firestoreDelete(collectionName, docId) {
  const fb = getFirebaseInstances();
  if (!fb) return false;
  await deleteDoc(doc(fb.db, collectionName, docId));
  return true;
}

export async function firestoreLoadGroupData(groupId) {
  const fb = getFirebaseInstances();
  if (!fb) return null;
  const result = {};
  for (const colName of COLLECTIONS) {
    const q = query(collection(fb.db, colName), where('groupId', '==', groupId));
    const snap = await getDocs(q);
    result[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return result;
}

export async function firestoreUploadFile(groupId, file, docId) {
  const fb = getFirebaseInstances();
  if (!fb) return null;
  const storageRef = ref(fb.storage, `groups/${groupId}/documents/${docId}_${file.name}`);
  await uploadBytes(storageRef, file);
  return await getDownloadURL(storageRef);
}

export async function pushDatabaseToFirestore(dbState) {
  const fb = getFirebaseInstances();
  if (!fb) throw new Error('Firebase is not configured.');
  for (const colName of COLLECTIONS) {
    const items = dbState[colName] || [];
    for (const item of items) {
      await setDoc(doc(fb.db, colName, item.id), item, { merge: true });
    }
  }
}
