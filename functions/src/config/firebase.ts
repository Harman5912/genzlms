import { cert, getApps, initializeApp, ServiceAccount } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

if (getApps().length === 0) {
  const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (saJson) {
    const parsed = JSON.parse(saJson) as ServiceAccount;
    initializeApp({
      credential: cert(parsed),
      projectId: parsed.projectId || process.env.GOOGLE_CLOUD_PROJECT,
    });
  } else {
    initializeApp();
  }
}

export const adminAuth = getAuth();
export const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
export const adminAppCheck = getAppCheck();
