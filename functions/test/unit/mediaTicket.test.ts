import * as assert from 'node:assert/strict';
import test from 'node:test';

process.env.FUNCTIONS_EMULATOR = 'true';
process.env.MEDIA_TICKET_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

import { createMediaTicket, verifyMediaTicket } from '../../src/services/mediaTicket.ts';

test('Media ticket creation and verification succeeds for valid ticket', async () => {
  const { ticket } = await createMediaTicket({
    uid: 'user-123',
    mediaId: 'drive-file-abc',
    mode: 'stream',
    ttlSeconds: 60,
  });

  const payload = await verifyMediaTicket(ticket);
  assert.ok(payload);
  assert.equal(payload.uid, 'user-123');
  assert.equal(payload.mediaId, 'drive-file-abc');
  assert.equal(payload.mode, 'stream');
});

test('Tampered or expired media tickets are rejected', async () => {
  const { ticket } = await createMediaTicket({
    uid: 'user-123',
    mediaId: 'drive-file-abc',
    mode: 'stream',
    ttlSeconds: 60,
  });

  const [body, sig] = ticket.split('.');
  const tampered = `${body}.${sig.slice(0, -2)}AA`;
  assert.equal(await verifyMediaTicket(tampered), null);

  const expired = await createMediaTicket({
    uid: 'user-123',
    mediaId: 'drive-file-abc',
    mode: 'stream',
    ttlSeconds: -10,
  });
  assert.equal(await verifyMediaTicket(expired.ticket), null);
});
