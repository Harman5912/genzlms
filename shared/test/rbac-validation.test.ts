import * as assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAssignRole,
  hasPermission,
  isSafeHttpUrl,
  sanitizeFileName,
  validateUploadMetadata,
} from '../src/index.ts';

test('RBAC role permissions enforce strict boundaries', () => {
  assert.equal(hasPermission('owner', 'drive:connect'), true);
  assert.equal(hasPermission('owner', 'users:assign_owner_role'), true);

  assert.equal(hasPermission('admin', 'users:invite'), true);
  assert.equal(hasPermission('admin', 'drive:connect'), false);
  assert.equal(hasPermission('admin', 'settings:manage'), false);

  assert.equal(hasPermission('content_manager', 'content:publish'), true);
  assert.equal(hasPermission('content_manager', 'users:invite'), false);

  assert.equal(hasPermission('media_contributor', 'media:upload'), true);
  assert.equal(hasPermission('media_contributor', 'content:publish'), false);

  assert.equal(hasPermission('learner', 'lms:read_published'), true);
  assert.equal(hasPermission('learner', 'admin:access'), false);
  assert.equal(hasPermission('learner', 'media:upload'), false);
});

test('canAssignRole blocks privilege escalation', () => {
  assert.equal(canAssignRole('owner', 'owner'), true);
  assert.equal(canAssignRole('owner', 'admin'), true);
  assert.equal(canAssignRole('admin', 'content_manager'), true);
  assert.equal(canAssignRole('admin', 'learner'), true);
  assert.equal(canAssignRole('admin', 'admin'), false);
  assert.equal(canAssignRole('admin', 'owner'), false);
  assert.equal(canAssignRole('learner', 'admin'), false);
});

test('validateUploadMetadata rejects spoofed extensions, unsupported MIME, and oversized files', () => {
  const validMp4 = validateUploadMetadata({
    fileName: 'lecture 01.mp4',
    mimeType: 'video/mp4',
    sizeBytes: 1024 * 1024,
  });
  assert.equal(validMp4.ok, true);

  const spoofed = validateUploadMetadata({
    fileName: 'malware.exe',
    mimeType: 'video/mp4',
    sizeBytes: 5000,
  });
  assert.equal(spoofed.ok, false);

  const mismatch = validateUploadMetadata({
    fileName: 'slides.pdf',
    mimeType: 'image/png',
    sizeBytes: 5000,
  });
  assert.equal(mismatch.ok, false);

  const oversized = validateUploadMetadata({
    fileName: 'huge.mp4',
    mimeType: 'video/mp4',
    sizeBytes: 5000,
    maxSizeBytes: 1000,
  });
  assert.equal(oversized.ok, false);
});

test('sanitizeFileName and isSafeHttpUrl prevent path traversal and javascript URLs', () => {
  assert.equal(sanitizeFileName('../../etc/passwd'), 'passwd');
  assert.equal(isSafeHttpUrl('https://genzschool.edu/docs'), true);
  assert.equal(isSafeHttpUrl('http://localhost:5173'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>'), false);
});
