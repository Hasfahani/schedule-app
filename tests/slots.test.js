import test from 'node:test';
import assert from 'node:assert/strict';
import { businesses, areaFee } from '../js/businesses.js';
import { slotsFor, slotLabel, customSlot, addMinutes, ownCapacity } from '../js/lib/slots.js';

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

test('An own time like 15:00–17:00 fills the 14–16 and 16–18 windows, not their neighbours', () => {
  const jobs = [{ id: 1, status: 'geplant', appointment_date: day, slot_start: '15:00', slot_end: '17:00' }];
  const counts = Object.fromEntries(slotsFor(fixwerk, day, jobs).map(s => [slotLabel(s), s.count]));
  assert.deepEqual(counts, {
    '08:00–10:00': 0, '10:00–12:00': 0, '12:00–14:00': 0, '14:00–16:00': 1, '16:00–18:00': 1, '18:00–20:00': 0
  });
});

test('A plumber job at 08:15 counts in the 08:00 slot only', () => {
  const jobs = [{ id: 1, status: 'geplant', appointment_date: day, slot_start: '08:15', slot_end: null }];
  assert.deepEqual(slotsFor(plumber, day, jobs).slice(0, 3).map(s => s.count), [1, 0, 0]);
});

test('Own times are checked, counted and flagged outside working hours', () => {
  const jobs = ['08:00', '08:00'].map((slot_start, id) =>
    ({ id, status: 'geplant', appointment_date: day, slot_start, slot_end: '10:00' }));
  assert.deepEqual(customSlot(fixwerk, day, '15:00', '17:00'),
    { slot_start: '15:00', slot_end: '17:00', count: 0, capacity: 2, full: false, outside: false });
  assert.equal(customSlot(fixwerk, day, '09:00', '11:00', jobs).full, true);
  assert.equal(customSlot(fixwerk, day, '09:00', '11:00', jobs, 0).full, false);
  assert.equal(customSlot(fixwerk, day, '10:00', '12:00', jobs).count, 0);
  assert.equal(customSlot(fixwerk, day, '19:00', '21:00').outside, true);
  assert.equal(customSlot(fixwerk, day, '07:30', '09:30').outside, true);
  assert.equal(customSlot(fixwerk, '2026-12-27', '15:00', '17:00').outside, true);
  assert.equal(customSlot(fixwerk, day, '18:00', '20:00').outside, false);
  assert.equal(customSlot(plumber, day, '08:15', '').slot_end, null);
  assert.throws(() => customSlot(fixwerk, day, '', '17:00'), /Startzeit/);
  assert.throws(() => customSlot(fixwerk, day, '17:00', '15:00'), /nach der Startzeit/);
  assert.throws(() => customSlot(fixwerk, day, '15:00', '15:00'), /nach der Startzeit/);
  assert.throws(() => customSlot(fixwerk, day, '25:00', ''), /Startzeit/);
});

test('addMinutes keeps the time within the day', () => {
  assert.equal(addMinutes('15:00', 120), '17:00');
  assert.equal(addMinutes('23:00', 120), '23:59');
});

const booked = times => times.map(([slot_start, slot_end], id) =>
  ({ id, status: 'geplant', appointment_date: day, slot_start, slot_end }));

test('Jobs that only touch a window at its edge are not counted', () => {
  const jobs = booked([['14:00', '16:00'], ['16:00', '18:00']]);
  assert.equal(customSlot(fixwerk, day, '16:00', '18:00', jobs.slice(0, 1)).count, 0);
  assert.equal(slotsFor(fixwerk, day, jobs)[4].count, 1);
});

test('An own time holds one job per hour, at least one', () => {
  assert.equal(ownCapacity(fixwerk, '15:00', '18:00'), 3);
  assert.equal(ownCapacity(fixwerk, '15:00', '17:00'), 2);
  assert.equal(ownCapacity(fixwerk, '15:00', '16:30'), 1);
  assert.equal(ownCapacity(fixwerk, '15:00', '15:30'), 1);
  assert.equal(ownCapacity(fixwerk, '08:00', '20:00'), 12);
  assert.equal(ownCapacity(plumber, '08:15', ''), 1);
});

test('15:00–18:00 takes three jobs before it is full', () => {
  const two = booked([['15:00', '18:00'], ['15:00', '18:00']]);
  const three = booked([['15:00', '18:00'], ['15:00', '18:00'], ['15:00', '18:00']]);
  assert.deepEqual(customSlot(fixwerk, day, '15:00', '18:00', two),
    { slot_start: '15:00', slot_end: '18:00', count: 2, capacity: 3, full: false, outside: false });
  assert.equal(customSlot(fixwerk, day, '15:00', '18:00', three).full, true);
  // Editing one of the three leaves room for itself.
  assert.equal(customSlot(fixwerk, day, '15:00', '18:00', three, 0).full, false);
});

test('Every overlapping job counts, also back-to-back hourly ones', () => {
  const hourly = booked([['15:00', '16:00'], ['16:00', '17:00'], ['17:00', '18:00']]);
  assert.equal(customSlot(fixwerk, day, '15:00', '18:00', hourly.slice(0, 2)).count, 2);
  assert.equal(customSlot(fixwerk, day, '15:00', '18:00', hourly).full, true);
  assert.equal(slotsFor(fixwerk, day, hourly)[4].full, true);
});
