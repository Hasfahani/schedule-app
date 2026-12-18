import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, waLink } from '../js/lib/phone.js';

test('Normalize German landlines, mobile numbers and optional trunk prefixes', () => {
  for (const phone of ['0176 1234567', '+49 (0)176 1234567', '0049-176-1234567', '491761234567', '1761234567']) {
    assert.equal(normalizePhone(phone), '+491761234567');
  }
  assert.equal(normalizePhone('0221/9876543'), '+492219876543');
  for (const bad of ['', ' ', '0', '+49', 'abc123456', '++49']) assert.equal(normalizePhone(bad), '');
});

test('wa.me uses digits with safely encoded message content', () => {
  assert.equal(waLink('0176 1234567', 'A & B?'), 'https://wa.me/491761234567?text=A%20%26%20B%3F');
});
