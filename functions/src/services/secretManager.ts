import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
import * as crypto from 'node:crypto';
import { getEnvConfig, isEmulatorEnvironment } from '../config/env';
import { db } from '../config/firebase';

let smClient: SecretManagerServiceClient | null = null;
function getSecretManagerClient(): SecretManagerServiceClient {
  if (!smClient) {
    smClient = new SecretManagerServiceClient();
  }
  return smClient;
}
const LOCAL_SECRETS_DOC = 'privateSecrets/localDev';
const ENCRYPTED_SECRETS_DOC = 'privateSecrets/encryptedVault';

function useEncryptedFirestoreVault(): boolean {
  return (
    process.env.SECRET_STORAGE_MODE === 'encrypted_firestore' ||
    process.env.STANDALONE_SERVER === 'true' ||
    process.env.VERCEL === '1'
  );
}

function getVaultKey(): Buffer {
  const raw = process.env.SECRET_ENCRYPTION_KEY || process.env.MEDIA_TICKET_SECRET || '';
  if (raw.length < 16) {
    throw new Error(
      'MEDIA_TICKET_SECRET (or SECRET_ENCRYPTION_KEY) must be set (min 16 chars) when using encrypted_firestore secret storage.'
    );
  }
  return crypto.createHash('sha256').update(raw).digest();
}

function encryptSecretText(plain: string): string {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`;
}

function decryptSecretText(packed: string): string {
  const [ivB64, tagB64, encB64] = packed.split('.');
  if (!ivB64 || !tagB64 || !encB64) return '';
  const key = getVaultKey();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivB64, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(encB64, 'base64url')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

// In-memory cache with short TTL so rotated secrets propagate without redeployment
const secretCache = new Map<string, { value: string; expiresAt: number }>();
const CACHE_TTL_MS = 60_000;

async function readSecretManagerLatest(secretId: string): Promise<string | null> {
  const { projectId } = getEnvConfig();
  const name = `projects/${projectId}/secrets/${secretId}/versions/latest`;
  try {
    const [version] = await getSecretManagerClient().accessSecretVersion({ name });
    const payload = version.payload?.data;
    if (!payload) return null;
    return typeof payload === 'string' ? payload : Buffer.from(payload).toString('utf8');
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    // 5 = NOT_FOUND
    if (code === 5) return null;
    throw err;
  }
}

async function writeSecretManagerVersion(secretId: string, value: string): Promise<void> {
  const { projectId } = getEnvConfig();
  const parent = `projects/${projectId}`;
  const secretName = `${parent}/secrets/${secretId}`;

  try {
    await getSecretManagerClient().getSecret({ name: secretName });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 5) {
      await getSecretManagerClient().createSecret({
        parent,
        secretId,
        secret: { replication: { automatic: {} } },
      });
    } else {
      throw err;
    }
  }

  await getSecretManagerClient().addSecretVersion({
    parent: secretName,
    payload: { data: Buffer.from(value, 'utf8') },
  });
}

async function getSecretValue(secretId: string, envFallbackKey: string): Promise<string | null> {
  const cached = secretCache.get(secretId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let value: string | null = null;

  if (isEmulatorEnvironment()) {
    const envVal = process.env[envFallbackKey];
    if (envVal) {
      value = envVal;
    } else {
      const snap = await db.doc(LOCAL_SECRETS_DOC).get();
      const data = snap.data();
      if (data && typeof data[secretId] === 'string') {
        value = data[secretId] as string;
      }
    }
  } else if (useEncryptedFirestoreVault()) {
    if (process.env[envFallbackKey]) {
      value = process.env[envFallbackKey] || null;
    } else {
      const snap = await db.doc(ENCRYPTED_SECRETS_DOC).get();
      const packed = snap.data()?.[secretId];
      if (typeof packed === 'string' && packed.length > 0) {
        value = decryptSecretText(packed);
      }
    }
  } else {
    value = await readSecretManagerLatest(secretId);
    if (!value && process.env[envFallbackKey]) {
      value = process.env[envFallbackKey] || null;
    }
  }

  if (value !== null) {
    secretCache.set(secretId, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  }
  return value;
}

async function setSecretValue(secretId: string, envFallbackKey: string, value: string): Promise<void> {
  secretCache.set(secretId, { value, expiresAt: Date.now() + CACHE_TTL_MS });

  if (isEmulatorEnvironment()) {
    process.env[envFallbackKey] = value;
    await db.doc(LOCAL_SECRETS_DOC).set(
      {
        [secretId]: value,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return;
  }

  if (useEncryptedFirestoreVault()) {
    await db.doc(ENCRYPTED_SECRETS_DOC).set(
      {
        [secretId]: value ? encryptSecretText(value) : '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return;
  }

  await writeSecretManagerVersion(secretId, value);
}

async function deleteSecretValue(secretId: string, envFallbackKey: string): Promise<void> {
  secretCache.delete(secretId);

  if (isEmulatorEnvironment()) {
    delete process.env[envFallbackKey];
    await db.doc(LOCAL_SECRETS_DOC).set(
      {
        [secretId]: '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return;
  }

  if (useEncryptedFirestoreVault()) {
    await db.doc(ENCRYPTED_SECRETS_DOC).set(
      {
        [secretId]: '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return;
  }

  // Disable/overwrite latest version with empty marker when disconnecting
  await writeSecretManagerVersion(secretId, '');
}

export async function getOAuthClientSecret(): Promise<string> {
  const { secretNames } = getEnvConfig();
  const val = await getSecretValue(secretNames.oauthClientSecret, 'GOOGLE_OAUTH_CLIENT_SECRET');
  return val ? val.trim() : '';
}

export async function getOAuthRefreshToken(): Promise<string> {
  const { secretNames } = getEnvConfig();
  const val = await getSecretValue(secretNames.oauthRefreshToken, 'GOOGLE_OAUTH_REFRESH_TOKEN');
  return val ? val.trim() : '';
}

export async function setOAuthRefreshToken(token: string): Promise<void> {
  const { secretNames } = getEnvConfig();
  await setSecretValue(secretNames.oauthRefreshToken, 'GOOGLE_OAUTH_REFRESH_TOKEN', token);
}

export async function clearOAuthRefreshToken(): Promise<void> {
  const { secretNames } = getEnvConfig();
  await deleteSecretValue(secretNames.oauthRefreshToken, 'GOOGLE_OAUTH_REFRESH_TOKEN');
}

export async function getMediaTicketSecret(): Promise<string> {
  const { secretNames } = getEnvConfig();
  let secret = await getSecretValue(secretNames.mediaTicketSecret, 'MEDIA_TICKET_SECRET');
  if (!secret) {
    // Ephemeral generated secret for local emulator if not configured
    if (isEmulatorEnvironment()) {
      secret = crypto.randomBytes(32).toString('hex');
      await setSecretValue(secretNames.mediaTicketSecret, 'MEDIA_TICKET_SECRET', secret);
    } else {
      throw new Error(
        'MEDIA_TICKET_SECRET is not configured in Secret Manager. Refusing to sign media tickets.'
      );
    }
  }
  return secret;
}
