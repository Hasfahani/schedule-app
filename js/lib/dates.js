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

export function formatDay(day, options = { weekday: 'long', day: 'numeric', month: 'long' }, language = 'de') {
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'de-DE', { timeZone, ...options }).format(noon(day));
}

export function shortDay(day) {
  return formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' })
    .replace('.,', ',').replace(/\.$/, '');
}

// "Heute", "Morgen", "Gestern", otherwise the weekday, e.g. "Mittwoch".
export function dayTitle(day, now = today()) {
  const names = { [now]: 'Heute', [addDays(now, 1)]: 'Morgen', [addDays(now, -1)]: 'Gestern' };
  return names[day] || formatDay(day, { weekday: 'long' });
}

export function receivedAt(timestamp, now = new Date()) {
  const age = Math.floor((now - new Date(timestamp)) / 60000);
  if (age < 1) return 'Gerade eben';
  if (age < 60) return 'vor ' + age + ' Min.';
  if (age < 1440) return 'vor ' + Math.floor(age / 60) + ' Std.';
  return shortDay(today(new Date(timestamp)));
}

export function berlinTime(now = new Date()) {
  return new Intl.DateTimeFormat('de-DE', { timeZone, hour: '2-digit', minute: '2-digit' }).format(now);
}
