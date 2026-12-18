import { h, box, btn, span, jobsOn, serviceLine, empty } from '../ui.js';
import { addDays, formatDay, monday, today } from '../lib/dates.js';
import { slotsFor, slotLabel } from '../lib/slots.js';
import { icon } from '../icons.js';

function dayView(ctx, day, week) {
  const jobs = jobsOn(ctx.jobs, day);
  const slots = slotsFor(ctx.business, day);
  const rows = week ? [] : slots.map(s => s.slot_start);
  const times = [...new Set([...rows, ...jobs.map(j => j.slot_start)])].sort();
  return box('card day',
    h('h2', {}, formatDay(day), day === today() && span('tag', 'Heute')),
    times.length ? times.map(start => {
      const booked = jobs.filter(j => j.slot_start === start);
      const slot = slots.find(s => s.slot_start === start) || booked[0];
      return box('period', span('muted', slotLabel(slot)), box('visits',
        booked.length ? booked.map(j => btn([h('strong', {}, ctx.customer(j.customer_id).name),
          serviceLine(ctx, j), j.status === 'erledigt' && span('tag', 'Erledigt')],
        () => ctx.detail(j.id), 'plain')) : span('muted', 'Frei')));
    }) : empty(slots.length ? 'Keine Termine' : 'Geschlossen'));
}

export function calendar(ctx) {
  const { date, week } = ctx.calendar;
  const start = week ? monday(date) : date;
  function change(day, weekly = week) {
    ctx.calendar = { date: day, week: weekly };
    ctx.go('calendar');
  }
  const short = day => formatDay(day, { day: 'numeric', month: 'short', year: 'numeric' });
  return box('narrow stack', box('line', h('h1', {}, 'Kalender'), btn('Heute', () => change(today()), 'soft')),
    box('pair', ['Tag', 'Woche'].map((label, i) => btn(label, () => change(date, !!i), week === !!i ? 'solid' : ''))),
    box('line',
      btn(icon('prev'), () => change(addDays(date, week ? -7 : -1)), '', { 'aria-label': 'Zurück' }),
      h('strong', {}, short(start) + (week ? ' – ' + short(addDays(start, 6)) : '')),
      btn(icon('next'), () => change(addDays(date, week ? 7 : 1)), '', { 'aria-label': 'Weiter' })),
    Array.from({ length: week ? 7 : 1 }, (_, n) => dayView(ctx, addDays(start, n), week)));
}
