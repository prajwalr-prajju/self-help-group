import { initializeApp, getApps, deleteApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const CONFIG_STORAGE_KEY = 'shg_firebase_config';

export function getStoredFirebaseConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.apiKey && parsed.projectId) {
        return parsed;
      }
    }
  } catch {
    // ignore invalid JSON
  }

  const envConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || ''
  };

  if (envConfig.apiKey && envConfig.projectId) {
    return envConfig;
  }
  return null;
}

export function isFirebaseConfigured() {
  return Boolean(getStoredFirebaseConfig());
}

export async function saveFirebaseConfig(config) {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  const apps = getApps();
  for (const app of apps) {
    await deleteApp(app);
  }
  return getFirebaseInstances();
}

export async function clearFirebaseConfig() {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
  const apps = getApps();
  for (const app of apps) {
    await deleteApp(app);
  }
}

export function getFirebaseInstances() {
  const cfg = getStoredFirebaseConfig();
  if (!cfg) return null;
  try {
    const app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
    return {
      app,
      auth: getAuth(app),
      db: getFirestore(app),
      storage: getStorage(app),
      config: cfg
    };
  } catch (err) {
    console.error('Firebase initialization error:', err);
    return null;
  }
}
