const timeZone = 'Europe/Berlin';
const berlinDay = new Intl.DateTimeFormat('sv-SE', { timeZone });
export const today = (now = new Date()) => berlinDay.format(now);

// Noon UTC stays on the same calendar day in Berlin, including DST changes.
const noon = day => new Date(day + 'T12:00:00Z');
export const weekday = day => noon(day).getUTCDay();

export function addDays(day, offset) {
  const d = noon(day);
  d.setUTCDate(d.getUTCDate() + offset);
  return today(d);
}

export const monday = day => addDays(day, -((weekday(day) + 6) % 7));

export function formatDay(day, options = { weekday: 'long', day: 'numeric', month: 'long' }, language = 'de') {
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'de-DE', { timeZone, ...options }).format(noon(day));
}

export function receivedAt(timestamp) {
  return new Intl.DateTimeFormat('de-DE', {
    timeZone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
  }).format(new Date(timestamp));
}
