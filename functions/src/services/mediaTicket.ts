import * as crypto from 'node:crypto';
import { getMediaTicketSecret } from './secretManager';

export interface MediaTicketPayload {
  uid: string;
  mediaId: string;
  mode: 'stream' | 'thumbnail' | 'download';
  exp: number;
}

export async function createMediaTicket(params: {
  uid: string;
  mediaId: string;
  mode: 'stream' | 'thumbnail' | 'download';
  ttlSeconds?: number;
}): Promise<{ ticket: string; expiresAt: number }> {
  const secret = await getMediaTicketSecret();
  const expiresAt = Math.floor(Date.now() / 1000) + (params.ttlSeconds ?? 900); // 15 min default

  const payload: MediaTicketPayload = {
    uid: params.uid,
    mediaId: params.mediaId,
    mode: params.mode,
    exp: expiresAt,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return { ticket: `${encoded}.${sig}`, expiresAt };
}

export async function verifyMediaTicket(ticket: string): Promise<MediaTicketPayload | null> {
  const parts = ticket.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const secret = await getMediaTicketSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as MediaTicketPayload;
    if (!parsed.uid || !parsed.mediaId || !parsed.exp) return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
