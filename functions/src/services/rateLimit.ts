import { db } from '../config/firebase';

export async function enforceRateLimit(options: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const safeKey = options.key.replace(/[^a-zA-Z0-9_:-]/g, '_').slice(0, 120);
  const ref = db.collection('rateLimits').doc(safeKey);
  const now = Date.now();

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as { count?: number; windowStart?: number } | undefined;

    if (!data || !data.windowStart || now - data.windowStart >= options.windowMs) {
      tx.set(ref, { count: 1, windowStart: now, updatedAt: new Date(now).toISOString() });
      return { allowed: true };
    }

    const currentCount = data.count || 0;
    if (currentCount >= options.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((data.windowStart + options.windowMs - now) / 1000)
      );
      return { allowed: false, retryAfterSeconds };
    }

    tx.update(ref, {
      count: currentCount + 1,
      updatedAt: new Date(now).toISOString(),
    });
    return { allowed: true };
  });
}
