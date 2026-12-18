import { weekday } from './dates.js';

function minutes(value) {
  const [hours, mins] = value.split(':').map(Number);
  return hours * 60 + mins;
}

const pad = n => String(n).padStart(2, '0');
const time = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
export const slotLabel = job => [job.slot_start, job.slot_end].filter(Boolean).join('–');
export const moved = (before, after) =>
  ['appointment_date', 'slot_start', 'slot_end'].some(key => before[key] !== after[key]);

export function slotsFor(business, day, jobs = [], excludeId) {
  const hours = business.hours[weekday(day)];
  if (!hours) return [];
  const { length, exact, capacity } = business.slots;
  if (!Number.isInteger(length) || length < 1) throw new RangeError('Ungültige Terminlänge');
  const end = minutes(hours[1]);
  const slots = [];
  for (let i = minutes(hours[0]); i + (exact ? 0 : length) <= end; i += length) {
    const start = time(i);
    const count = jobs.filter(j => j.id !== excludeId && j.appointment_date === day &&
      j.slot_start === start && !['neu', 'abgesagt'].includes(j.status)).length;
    slots.push({ slot_start: start, slot_end: exact ? null : time(i + length), count, full: count >= capacity });
  }
  return slots;
}
