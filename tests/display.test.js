import test from 'node:test';
import assert from 'node:assert/strict';
import { berlinTime, receivedAt, shortDay } from '../js/lib/dates.js';
import { normalizePhone, displayPhone } from '../js/lib/phone.js';

test('Short German dates and local time use Berlin even near midnight', () => {
  assert.equal(shortDay('2026-12-22'), 'Di, 22. Dez');
  assert.equal(berlinTime(new Date('2026-12-21T23:10:00Z')), '00:10');
  assert.equal(berlinTime(new Date('2026-06-21T23:10:00Z')), '01:10');
});

test('Inbox age changes from minutes to hours and eventually to a calendar date', () => {
  const now = new Date('2026-12-23T09:30:00Z');
  assert.equal(receivedAt('2026-12-23T09:29:59Z', now), 'Gerade eben');
  assert.equal(receivedAt('2026-12-23T09:18:00Z', now), 'vor 12 Min.');
  assert.equal(receivedAt('2026-12-23T08:30:00Z', now), 'vor 1 Std.');
  assert.equal(receivedAt('2026-12-22T09:30:00Z', now), 'Di, 22. Dez');
});

test('Phone display preserves the number when an existing customer is edited', () => {
  assert.equal(displayPhone('+491761234567'), '0176 123 45 67');
  for (const phone of ['+491761234567', '+49301234567', '+492219876543', '+44123456789']) {
    assert.equal(normalizePhone(displayPhone(phone)), phone);
  }
});
