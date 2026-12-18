import test from 'node:test';
import assert from 'node:assert/strict';
import { today, addDays, monday, formatDay } from '../js/lib/dates.js';

test('Berlin midnight in winter and summer', () => {
  assert.equal(today(new Date('2026-01-01T22:59Z')), '2026-01-01');
  assert.equal(today(new Date('2026-01-01T23:00Z')), '2026-01-02');
  assert.equal(today(new Date('2026-06-30T22:00Z')), '2026-07-01');
});

test('Calendar arithmetic across DST, year and leap day boundaries', () => {
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  assert.equal(addDays('2024-03-01', -1), '2024-02-29');
  assert.equal(monday('2027-01-03'), '2026-12-28');
  assert.equal(formatDay('2026-12-18', { weekday: 'long' }), 'Freitag');
});
