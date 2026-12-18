import { h, box, btn, span, jobsOn, timeline, empty } from '../ui.js';
import { addDays, shortDay, monday, today, formatDay } from '../lib/dates.js';
import { slotsFor } from '../lib/slots.js';
import { icon } from '../icons.js';

export function calendar(ctx) {
  const { date, week } = ctx.calendar;
  const start = week ? monday(date) : date;
  function change(day, weekly = week) {
    ctx.calendar = { date: day, week: weekly };
    ctx.go('calendar');
  }
  const short = day => formatDay(day, { day: 'numeric', month: 'short' }).replace(/\.$/, '');
  const days = week ? Array.from({ length: 7 }, (_, n) => {
    const day = addDays(start, n);
    return { day, visits: jobsOn(ctx.jobs, day) };
  }) : [];
  const jobs = jobsOn(ctx.jobs, date);
  return box('narrow stack', box('line', h('h1', {}, 'Kalender'), btn('Heute', () => change(today()), 'soft')),
    box('switch', ['Tag', 'Woche'].map((label, i) =>
      btn(label, () => change(date, !!i), '', { 'aria-pressed': String(week === !!i) }))),
    box('line',
      btn(icon('prev'), () => change(addDays(date, week ? -7 : -1)), '', { 'aria-label': 'Zurück' }),
      h('strong', {}, week ? short(start) + ' – ' + short(addDays(start, 6)) : shortDay(start)),
      btn(icon('next'), () => change(addDays(date, week ? 7 : 1)), '', { 'aria-label': 'Weiter' })),
    week ? [box('card list week', days.map(({ day, visits }) => {
      const count = visits.length;
      return btn([span('', shortDay(day)), day === today() && span('tag', 'Heute'),
        span('count', count + (count === 1 ? ' Termin' : ' Termine')), icon('next')],
      () => change(day, false), 'plain');
    })), days.filter(({ visits }) => visits.length).map(({ day, visits }) =>
      [h('h2', {}, shortDay(day)), timeline(ctx, visits)])] : jobs.length ? timeline(ctx, jobs) :
      empty(slotsFor(ctx.business, date).length ? 'Keine Termine an diesem Tag.' : 'Geschlossen'));
}
