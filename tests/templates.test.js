import test from 'node:test';
import assert from 'node:assert/strict';
import { message } from '../js/lib/templates.js';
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
