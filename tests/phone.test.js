import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, normalizeEmail, checkContact, mailLink, waLink } from '../js/lib/phone.js';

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

test('A name plus a valid phone or email is enough, typos are errors', () => {
  assert.deepEqual(checkContact({ name: 'Max', phone: '0176 1234567' }), { phone: '+491761234567', email: '' });
  assert.deepEqual(checkContact({ name: 'Eva', phone: '', email: ' eva@example.invalid ' }),
    { phone: null, email: 'eva@example.invalid' });
  assert.throws(() => checkContact({ name: 'Leer', phone: '', email: '' }), /Telefonnummer oder E-Mail/);
  assert.throws(() => checkContact({ name: ' ', phone: '0176 1234567' }), /Namen/);
  assert.throws(() => checkContact({ name: 'Tipp', phone: 'abc', email: 'eva@example.invalid' }), /gültige Telefonnummer/);
  assert.throws(() => checkContact({ name: 'Tipp', phone: '0176 1234567', email: 'kaputt' }), /gültige E-Mail/);
  for (const bad of ['', 'a', 'a@b', 'a @b.de', 'x@' + 'y'.repeat(250) + '.de']) assert.equal(normalizeEmail(bad), '');
});

test('Email links encode subject and message and need a valid address', () => {
  assert.equal(mailLink('kaputt', 'S', 'T'), '');
  assert.equal(mailLink('eva@example.invalid'), 'mailto:eva@example.invalid');
  assert.equal(mailLink('eva@example.invalid', 'Fixwerk & Co', 'Termin am 2.1. um 10:00?\nGruß'),
    'mailto:eva@example.invalid?subject=Fixwerk%20%26%20Co&body=Termin%20am%202.1.%20um%2010%3A00%3F%0D%0AGru%C3%9F');
});
