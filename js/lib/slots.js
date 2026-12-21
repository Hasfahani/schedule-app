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

const booked = (day, jobs, excludeId) => jobs.filter(j => j.id !== excludeId && j.appointment_date === day &&
  j.slot_start && !['neu', 'abgesagt'].includes(j.status));
const span = j => [minutes(j.slot_start), j.slot_end ? minutes(j.slot_end) : minutes(j.slot_start) + 1];
// Earliest time first; jobs with the same time in the order their enquiries came in.
export const byTime = (a, b) => a.slot_start.localeCompare(b.slot_start) ||
  (a.slot_end || '').localeCompare(b.slot_end || '') || (a.created_at || '').localeCompare(b.created_at || '');

// The booked jobs whose time overlaps [from, to) minutes, earliest first.
// A job without an end only holds its start minute, so 14–16 and 16–18 do not overlap.
function during(day, from, to, jobs, excludeId) {
  return booked(day, jobs, excludeId).filter(j => { const [start, end] = span(j); return start < to && end > from; })
    .sort(byTime);
}

// Own times already booked on a day, e.g. 15:00–18:00 with 2 jobs, so the next job can join with one tap.
export function ownWindows(business, day, jobs = [], excludeId) {
  const fixed = new Set(slotsFor(business, day).map(slotLabel));
  const windows = new Map();
  for (const j of booked(day, jobs, excludeId).sort(byTime)) {
    const label = slotLabel(j);
    if (fixed.has(label)) continue;
    if (!windows.has(label)) windows.set(label, { slot_start: j.slot_start, slot_end: j.slot_end || null, count: 0 });
    windows.get(label).count++;
  }
  return [...windows.values()];
}

// The bookable windows of a day with the jobs already in each, earliest first.
// Fixed windows (slots.windows) hold the jobs booked for exactly that window;
// generated windows hold every job that overlaps them. capacity null means no limit.
export function slotsFor(business, day, jobs = [], excludeId) {
  const hours = business.hours[weekday(day)];
  if (!hours) return [];
  const { length, exact, capacity, windows } = business.slots;
  const full = n => capacity != null && n >= capacity;
  if (windows) {
    return windows.map(([slot_start, slot_end]) => {
      const inside = booked(day, jobs, excludeId).filter(j => j.slot_start === slot_start && j.slot_end === slot_end)
        .sort(byTime);
      return { slot_start, slot_end, jobs: inside, count: inside.length, full: full(inside.length) };
    });
  }
  if (!Number.isInteger(length) || length < 1) throw new RangeError('Ungültige Terminlänge');
  const end = minutes(hours[1]);
  const slots = [];
  for (let i = minutes(hours[0]); i + (exact ? 0 : length) <= end; i += length) {
    const inside = during(day, i, i + length, jobs, excludeId);
    slots.push({ slot_start: time(i), slot_end: exact ? null : time(i + length), jobs: inside,
      count: inside.length, full: full(inside.length) });
  }
  return slots;
}

// Checks a time the user typed in. Returns the slot with the jobs already booked
// during it, or throws a German message. An own time has no limit.
export function customSlot(business, day, start, end, jobs = [], excludeId) {
  const valid = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (!valid(start)) throw new Error('Bitte eine Startzeit eingeben.');
  if (end && !valid(end)) throw new Error('Bitte eine gültige Endzeit eingeben.');
  if (end && minutes(end) <= minutes(start)) throw new Error('Die Endzeit muss nach der Startzeit liegen.');
  const to = end ? minutes(end) : minutes(start) + 1;
  const others = during(day, minutes(start), to, jobs, excludeId);
  const hours = business.hours[weekday(day)];
  const outside = !hours || minutes(start) < minutes(hours[0]) || minutes(end || start) > minutes(hours[1]);
  return { slot_start: start, slot_end: end || null, jobs: others, outside };
}
