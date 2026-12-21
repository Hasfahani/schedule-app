import test from 'node:test';
import assert from 'node:assert/strict';
import { businesses, areaFee } from '../js/businesses.js';
import { slotsFor, slotLabel, customSlot, addMinutes, ownWindows } from '../js/lib/slots.js';

const { fixwerk, plumber } = businesses;
const day = '2026-12-25';

const fixwerkWindows = ['10:00–12:00', '11:00–14:00', '12:00–15:00', '14:00–16:00', '15:00–18:00',
  '16:00–18:00', '17:00–19:00'];
// A business with generated two-hour windows and two jobs each.
const twoHour = { ...fixwerk, slots: { length: 120, capacity: 2, exact: false } };

test('Fixwerk offers its own windows on public holidays and Saturdays, not on Sundays', () => {
  assert.deepEqual(slotsFor(fixwerk, day).map(slotLabel), fixwerkWindows);
  assert.deepEqual(slotsFor(fixwerk, '2026-12-26').map(slotLabel), fixwerkWindows);
  assert.deepEqual(slotsFor(fixwerk, '2026-12-27'), []);
});

test('Generated two-hour windows fill the working day', () => {
  assert.deepEqual(slotsFor(twoHour, day).map(slotLabel), [
    '08:00–10:00', '10:00–12:00', '12:00–14:00', '14:00–16:00', '16:00–18:00', '18:00–20:00'
  ]);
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
  assert.equal(slotsFor(twoHour, day, jobs)[0].full, true);
  assert.equal(slotsFor(twoHour, day, jobs, 0)[0].full, false);
  assert.equal(slotsFor(twoHour, day, jobs)[0].count, 2);
});

test('Area suggestions are specific to the business', () => {
  assert.equal(areaFee(fixwerk, 'Mitte'), 9.99);
  assert.equal(areaFee(fixwerk, 'Potsdam'), 28.99);
  assert.equal(areaFee(plumber, 'Mitte'), null);
});

test('In generated windows an own time like 15:00–17:00 fills 14–16 and 16–18, not their neighbours', () => {
  const jobs = [{ id: 1, status: 'geplant', appointment_date: day, slot_start: '15:00', slot_end: '17:00' }];
  const counts = Object.fromEntries(slotsFor(twoHour, day, jobs).map(s => [slotLabel(s), s.count]));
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
    { slot_start: '15:00', slot_end: '17:00', jobs: [], outside: false });
  assert.equal(customSlot(fixwerk, day, '09:00', '11:00', jobs).jobs.length, 2);
  assert.equal(customSlot(fixwerk, day, '09:00', '11:00', jobs, 0).jobs.length, 1);
  assert.equal(customSlot(fixwerk, day, '10:00', '12:00', jobs).jobs.length, 0);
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
  assert.equal(customSlot(fixwerk, day, '16:00', '18:00', jobs.slice(0, 1)).jobs.length, 0);
  assert.equal(slotsFor(twoHour, day, jobs)[4].count, 1);
});

test('An own time takes any number of jobs and lists them earliest first', () => {
  const jobs = booked([['16:00', '17:00'], ['15:00', '18:00'], ['15:00', '18:00'], ['15:00', '18:00'], ['14:00', '16:00']]);
  const slot = customSlot(fixwerk, day, '15:00', '18:00', jobs);
  assert.equal('full' in slot, false);
  assert.deepEqual(slot.jobs.map(slotLabel),
    ['14:00–16:00', '15:00–18:00', '15:00–18:00', '15:00–18:00', '16:00–17:00']);
  // Editing one of them leaves it out of the list.
  assert.equal(customSlot(fixwerk, day, '15:00', '18:00', jobs, 1).jobs.length, 4);
});

test('Every overlapping job counts in generated windows, also back-to-back hourly ones', () => {
  const hourly = booked([['15:00', '16:00'], ['16:00', '17:00'], ['17:00', '18:00']]);
  assert.equal(slotsFor(twoHour, day, hourly)[4].count, 2);
  assert.equal(slotsFor(twoHour, day, hourly)[4].full, true);
});

test('A Fixwerk window takes any number of customers and lists exactly its own jobs', () => {
  const jobs = booked([['15:00', '18:00'], ['15:00', '18:00'], ['16:00', '18:00'], ['15:00', '18:00'],
    ['15:00', '18:00'], ['15:00', '18:00'], ['15:00', '17:00']]);
  const slots = Object.fromEntries(slotsFor(fixwerk, day, jobs).map(s => [slotLabel(s), s]));
  assert.equal(slots['15:00–18:00'].count, 5);
  assert.equal(slots['15:00–18:00'].full, false);
  assert.deepEqual(slots['15:00–18:00'].jobs.map(j => j.id), [0, 1, 3, 4, 5]);
  // Overlapping windows do not borrow each other's jobs.
  assert.equal(slots['16:00–18:00'].count, 1);
  assert.equal(slots['14:00–16:00'].count, 0);
  assert.equal(slotsFor(fixwerk, day, jobs, 0)[4].count, 4);
});

test('Jobs in the same window are listed in the order their enquiries came in', () => {
  const jobs = ['2026-12-21T10:00:00Z', '2026-12-20T09:00:00Z', '2026-12-21T08:00:00Z'].map((created_at, id) =>
    ({ id, created_at, status: 'geplant', appointment_date: day, slot_start: '15:00', slot_end: '18:00' }));
  assert.deepEqual(slotsFor(fixwerk, day, jobs)[4].jobs.map(j => j.id), [1, 2, 0]);
});

test('Own times used on a day become buttons with their job count', () => {
  const jobs = [...booked([['13:00', '16:00'], ['10:00', '12:00'], ['13:00', '16:00'], ['08:00', '10:00'],
    ['13:00', '16:00'], ['18:00', '20:00']]),
  { id: 'new', status: 'neu', appointment_date: day, slot_start: '12:30', slot_end: '15:00' },
  { id: 'other', status: 'geplant', appointment_date: '2026-12-26', slot_start: '12:30', slot_end: '15:00' }];
  assert.deepEqual(ownWindows(fixwerk, day, jobs), [
    { slot_start: '08:00', slot_end: '10:00', count: 1 },
    { slot_start: '13:00', slot_end: '16:00', count: 3 },
    { slot_start: '18:00', slot_end: '20:00', count: 1 }
  ]);
  assert.equal(ownWindows(fixwerk, day, jobs, 0)[1].count, 2);
  assert.deepEqual(ownWindows(plumber, day, booked([['08:15', null], ['08:30', null]])),
    [{ slot_start: '08:15', slot_end: null, count: 1 }]);
});
