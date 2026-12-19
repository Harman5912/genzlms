import { initializeAppCheck, ReCaptchaV3Provider, AppCheck } from 'firebase/app-check';
import { connectAuthEmulator, getAuth, Auth } from 'firebase/auth';
import {
  Firestore,
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'genz-school-lms-demo.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'genz-school-lms-demo',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:123456:web:demo',
};

export const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

export const isFirebaseConfigured =
  useEmulators ||
  (Boolean(import.meta.env.VITE_FIREBASE_API_KEY) &&
    import.meta.env.VITE_FIREBASE_API_KEY !== 'your_firebase_web_api_key' &&
    Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID) &&
    import.meta.env.VITE_FIREBASE_PROJECT_ID !== 'your-project-id');

let app: FirebaseApp;
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

export const auth: Auth = getAuth(app);

function initDb(firebaseApp: FirebaseApp): Firestore {
  if (typeof window !== 'undefined' && !useEmulators) {
    try {
      return initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      // Fallback safely when IndexedDB is unavailable (e.g. restricted private browsing)
      // or already initialized during HMR.
    }
  }
  return getFirestore(firebaseApp);
}

export const db: Firestore = initDb(app);
export let appCheck: AppCheck | null = null;

if (useEmulators && typeof window !== 'undefined') {
  const g = window as unknown as { __EMULATORS_CONNECTED__?: boolean };
  if (!g.__EMULATORS_CONNECTED__) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    g.__EMULATORS_CONNECTED__ = true;
  }
}

const appCheckKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
if (appCheckKey && typeof window !== 'undefined' && !useEmulators) {
  appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(appCheckKey),
    isTokenAutoRefreshEnabled: true,
  });
}

export { app };
