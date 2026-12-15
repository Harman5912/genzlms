import { cert, getApps, initializeApp, ServiceAccount } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export let firebaseInitError: string | null = null;

function normalizePrivateKey(key: string): string {
  return key.replace(/\\n/g, '\n').trim();
}

function escapeNewlinesInsideJsonStrings(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString && ch === '\n') {
      out += '\\n';
      continue;
    }
    if (inString && ch === '\r') {
      continue;
    }
    out += ch;
  }
  return out;
}

function parseServiceAccountRaw(raw: string): ServiceAccount & {
  project_id?: string;
  private_key?: string;
  client_email?: string;
} {
  let trimmed = raw.trim();
  // Strip accidental wrapping quotes from copy-pasting into env UI
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      const unwrapped = JSON.parse(trimmed);
      if (typeof unwrapped === 'string') trimmed = unwrapped.trim();
    } catch {
      trimmed = trimmed.slice(1, -1).trim();
    }
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    parsed = JSON.parse(escapeNewlinesInsideJsonStrings(trimmed)) as Record<string, unknown>;
  }

  if (typeof parsed.private_key === 'string') {
    parsed.private_key = normalizePrivateKey(parsed.private_key);
  }
  if (typeof parsed.privateKey === 'string') {
    parsed.privateKey = normalizePrivateKey(parsed.privateKey);
  }

  return parsed as ServiceAccount & {
    project_id?: string;
    private_key?: string;
    client_email?: string;
  };
}

if (getApps().length === 0) {
  try {
    const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;

    if (saJson && saJson.trim()) {
      const parsed = parseServiceAccountRaw(saJson);
      initializeApp({
        credential: cert(parsed),
        projectId:
          parsed.projectId || parsed.project_id || process.env.GOOGLE_CLOUD_PROJECT || undefined,
      });
    } else if (clientEmail && privateKey) {
      initializeApp({
        credential: cert({
          projectId: process.env.GOOGLE_CLOUD_PROJECT,
          clientEmail: clientEmail.trim(),
          privateKey: normalizePrivateKey(privateKey),
        }),
        projectId: process.env.GOOGLE_CLOUD_PROJECT || undefined,
      });
    } else {
      initializeApp();
    }
  } catch (err: unknown) {
    firebaseInitError =
      err instanceof Error ? err.message : 'Failed to initialize Firebase Admin SDK';
    console.error('Firebase Admin init error:', firebaseInitError);
    // Initialize bare app so module exports do not throw at import time; routes check firebaseInitError
    if (getApps().length === 0) {
      initializeApp({
        projectId: process.env.GOOGLE_CLOUD_PROJECT || 'genz-lms-unconfigured',
      });
    }
  }
}

export const adminAuth = getAuth();
export const db = getFirestore();
try {
  db.settings({ ignoreUndefinedProperties: true });
} catch {
  // Ignore if settings were already applied in warm runtime
}
export const adminAppCheck = getAppCheck();
