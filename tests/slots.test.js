import test from 'node:test';
import assert from 'node:assert/strict';
import { businesses, areaFee } from '../js/businesses.js';
import { slotsFor, slotLabel } from '../js/lib/slots.js';

const { fixwerk, plumber } = businesses;
const day = '2026-12-25';

test('Normal working windows on public holidays, Saturdays and closed Sundays', () => {
  assert.deepEqual(slotsFor(fixwerk, day).map(slotLabel), [
    '08:00–10:00', '10:00–12:00', '12:00–14:00', '14:00–16:00', '16:00–18:00', '18:00–20:00'
  ]);
  assert.equal(slotsFor(fixwerk, '2026-12-26').length, 6);
  assert.deepEqual(slotsFor(fixwerk, '2026-12-27'), []);
});

test('Binfet offers 19 exact times, including 17:00', () => {
  const slots = slotsFor(plumber, day);
  assert.equal(slots.length, 19);
  assert.equal(slotLabel(slots[1]), '08:30');
  assert.equal(slotLabel(slots.at(-1)), '17:00');
});

test('Capacity excludes the edited job and cancellations, and still lists a full slot', () => {
  const jobs = ['geplant', 'geplant', 'abgesagt'].map((status, id) =>
    ({ id, status, appointment_date: day, slot_start: '08:00' }));
  assert.equal(slotsFor(fixwerk, day, jobs)[0].full, true);
  assert.equal(slotsFor(fixwerk, day, jobs, 0)[0].full, false);
  assert.equal(slotsFor(fixwerk, day, jobs)[0].count, 2);
});

test('Area suggestions are specific to the business', () => {
  assert.equal(areaFee(fixwerk, 'Mitte'), 9.99);
  assert.equal(areaFee(fixwerk, 'Potsdam'), 28.99);
  assert.equal(areaFee(plumber, 'Mitte'), null);
});
