import * as assert from 'node:assert/strict';
import test from 'node:test';
import { formatBytes, formatDurationMinutes, formatVideoTime } from '../src/lib/format.ts';

test('formatting helpers format bytes, durations, and video timestamps accurately', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(10 * 1024 * 1024), '10 MB');

  assert.equal(formatDurationMinutes(45), '45 min');
  assert.equal(formatDurationMinutes(90), '1h 30m');

  assert.equal(formatVideoTime(65), '1:05');
  assert.equal(formatVideoTime(3661), '1:01:01');
});
