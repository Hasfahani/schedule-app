import { weekday } from './dates.js';

export function minutes(value) {
  const [hours, mins] = value.split(':').map(Number);
  return hours * 60 + mins;
}

const pad = n => String(n).padStart(2, '0');
const time = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
export const slotLabel = job => [job.slot_start, job.slot_end].filter(Boolean).join('–');
export const moved = (before, after) =>
  ['appointment_date', 'slot_start', 'slot_end'].some(key => before[key] !== after[key]);
// Adds minutes to HH:MM and stays within the same day.
export const addMinutes = (value, n) => time(Math.min(Math.max(minutes(value) + n, 0), 23 * 60 + 59));

// The most booked jobs running at the same moment within [from, to) minutes.
// A job without an end only holds its start minute.
function overlapping(day, from, to, jobs, excludeId) {
  const spans = jobs.filter(j => j.id !== excludeId && j.appointment_date === day && j.slot_start &&
    !['neu', 'abgesagt'].includes(j.status))
    .map(j => [minutes(j.slot_start), j.slot_end ? minutes(j.slot_end) : minutes(j.slot_start) + 1])
    .filter(([start, end]) => start < to && end > from);
  // The busiest moment always begins at the window start or at a job start.
  const moments = [from, ...spans.map(([start]) => start).filter(start => start > from)];
  return Math.max(0, ...moments.map(t => spans.filter(([start, end]) => start <= t && end > t).length));
}

export function slotsFor(business, day, jobs = [], excludeId) {
  const hours = business.hours[weekday(day)];
  if (!hours) return [];
  const { length, exact, capacity } = business.slots;
  if (!Number.isInteger(length) || length < 1) throw new RangeError('Ungültige Terminlänge');
  const end = minutes(hours[1]);
  const slots = [];
  for (let i = minutes(hours[0]); i + (exact ? 0 : length) <= end; i += length) {
    const count = overlapping(day, i, i + length, jobs, excludeId);
    slots.push({ slot_start: time(i), slot_end: exact ? null : time(i + length), count, full: count >= capacity });
  }
  return slots;
}

// Checks a time the user typed in. Returns the slot or throws a German message.
export function customSlot(business, day, start, end, jobs = [], excludeId) {
  const valid = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (!valid(start)) throw new Error('Bitte eine Startzeit eingeben.');
  if (end && !valid(end)) throw new Error('Bitte eine gültige Endzeit eingeben.');
  if (end && minutes(end) <= minutes(start)) throw new Error('Die Endzeit muss nach der Startzeit liegen.');
  const to = end ? minutes(end) : minutes(start) + 1;
  const count = overlapping(day, minutes(start), to, jobs, excludeId);
  const hours = business.hours[weekday(day)];
  const outside = !hours || minutes(start) < minutes(hours[0]) || minutes(end || start) > minutes(hours[1]);
  return { slot_start: start, slot_end: end || null, count, full: count >= business.slots.capacity, outside };
}
