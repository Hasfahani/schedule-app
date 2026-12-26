import test from 'node:test';
import assert from 'node:assert/strict';
import { message, subject } from '../js/lib/templates.js';
import { businesses } from '../js/businesses.js';

const job = { service: 'Backofen', appointment_date: '2026-12-18', slot_start: '08:00',
  slot_end: '10:00', fee: 9.99, partner_name: 'SECRET', work_notes: 'INTERNAL' };

test('Messages use only customer-facing fields, correct locale and service label', () => {
  for (const b of Object.values(businesses)) {
    for (const language of ['de', 'en']) {
      const customer = { name: 'Becker', language };
      for (const kind of ['confirmation', 'reminder', 'onTheWay', 'review']) {
        const text = message(b, kind, customer, job);
        assert.doesNotMatch(text, /SECRET|INTERNAL|\{/);
        assert.match(text, /Becker/);
        if (kind === 'review') assert.ok(text.includes(b.reviewLink));
      }
    }
  }
  const en = message(businesses.fixwerk, 'confirmation', { name: 'Anna', language: 'en' }, job);
  assert.match(en, /Oven.*Friday.*08:00 and 10:00.*9\.99/);
  const de = message(businesses.fixwerk, 'confirmation', { name: 'Anna' }, job);
  assert.match(de, /Backofen.*Freitag.*08:00 und 10:00.*9,99/);
});

test('Exact times and optional fees never produce empty ranges or invented prices', () => {
  const text = message(businesses.fixwerk, 'confirmation', { name: 'Anna' }, { ...job, slot_end: null, fee: null });
  assert.match(text, /um 08:00 Uhr/);
  assert.doesNotMatch(text, /zwischen|€/);
});

test('Emails get a clear subject in the customer language', () => {
  const job = { appointment_date: '2026-12-28', slot_start: '10:00', slot_end: '12:00' };
  const { fixwerk } = businesses;
  assert.equal(subject(fixwerk, 'confirmation', { language: 'de' }, job), 'Terminbestätigung: Montag, 28. Dezember – Fixwerk');
  assert.equal(subject(fixwerk, 'reminder', { language: 'en' }, job), 'Appointment reminder – Fixwerk');
  assert.match(subject(fixwerk, 'confirmation', { language: 'en' }, job), /^Appointment confirmation: .*Monday.* – Fixwerk$/);
  assert.equal(subject(fixwerk, null, {}), 'Ihre Anfrage – Fixwerk');
});

test('Without an appliance the confirmation leaves it out', () => {
  const plain = { appointment_date: '2026-12-28', slot_start: '10:00', slot_end: '12:00' };
  assert.match(message(businesses.fixwerk, 'confirmation', { name: 'Eva', language: 'de' }, plain), /Ihr Termin ist am Montag/);
  assert.match(message(businesses.fixwerk, 'confirmation', { name: 'Eva', language: 'en' }, plain), /Your appointment is on Monday/);
});
