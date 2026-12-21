import { h, box, btn, span, jobsOn, empty, whatsapp, serviceLine, timeline, call, route, address } from '../ui.js';
import { icon } from '../icons.js';
import { addDays, shortDay, today, berlinTime, dayTitle } from '../lib/dates.js';
import { slotLabel, slotsFor } from '../lib/slots.js';
import { jobNotes } from '../lib/job-form.js';

function reminder(ctx, job) {
  const name = ctx.customer(job.customer_id).name;
  const sent = Boolean(job.reminder_sent_at);
  const mark = () => ctx.run(async () => {
    await ctx.data.saveJob({ id: job.id, reminder_sent_at: new Date().toISOString() });
    await ctx.refresh();
  });
  return box('reminder',
    btn([span('check' + (sent ? ' checked' : ''), sent && icon('done')),
      span('column', h('strong', {}, name), span('caption', slotLabel(job) + ' Uhr'))],
    () => ctx.detail(job.id), 'plain'),
    sent ? span('sent', 'Erinnert') : whatsapp(ctx, job, 'reminder', 'Erinnern', 'soft', mark));
}

function nextCard(ctx, job) {
  const c = ctx.customer(job.customer_id);
  return h('article', { class: 'card next-job' },
    btn([
      span('banner', span('column', span('inline', icon('clock'), 'Nächster Termin'),
        span('window', slotLabel(job), span('unit', ' Uhr')))),
      span('description',
        h('strong', {}, c.name),
        span('location', icon('pin'), address(c) || 'Adresse fehlt'),
        serviceLine(ctx, job), jobNotes(job) && span('problem', jobNotes(job)))
    ], () => ctx.detail(job.id), 'overview plain'),
    box('shortcuts', call(c), whatsapp(ctx, job, null, 'WhatsApp'), route(ctx, c)),
    box('pair', whatsapp(ctx, job, 'onTheWay', 'Bin unterwegs', 'solid'),
      btn([icon('done'), 'Erledigt'], () => ctx.changeStatus(job, { status: 'erledigt' }), 'soft', { 'data-write': true })));
}

// ‹ Heute › with the date below. Tapping the date opens the phone's date picker.
function dayNav(ctx, day) {
  const show = next => { if (next) { ctx.day = next; ctx.go('today'); } };
  const input = h('input', { type: 'date', value: day, 'aria-label': 'Tag wählen' });
  input.onchange = () => show(input.value);
  return box('day-nav',
    btn(icon('prev'), () => show(addDays(day, -1)), 'step', { 'aria-label': 'Vorheriger Tag' }),
    h('label', { class: 'day-pick' }, h('h1', {}, dayTitle(day)), span('date', shortDay(day), icon('calendar')), input),
    btn(icon('next'), () => show(addDays(day, 1)), 'step', { 'aria-label': 'Nächster Tag' }));
}

function otherDay(ctx, day) {
  const jobs = jobsOn(ctx.jobs, day);
  return box('home single',
    box('heading', dayNav(ctx, day), btn([icon('today'), 'Zurück zu heute'], () => { ctx.day = today(); ctx.go('today'); }, 'soft')),
    box('agenda', jobs.length
      ? [h('h2', {}, jobs.length + (jobs.length === 1 ? ' Termin' : ' Termine')), timeline(ctx, jobs)]
      : box('card free', icon('today'), h('h2', {}, slotsFor(ctx.business, day).length ? 'Keine Termine' : 'Geschlossen'),
        empty('Neue Termine vergeben Sie unter „Anfragen“.'))));
}

export function todayScreen(ctx) {
  const day = today();
  if (ctx.day && ctx.day !== day) return otherDay(ctx, ctx.day);
  const jobs = jobsOn(ctx.jobs, day);
  const tomorrow = jobsOn(ctx.jobs, addDays(day, 1)).filter(j => j.status === 'geplant');
  const planned = jobs.filter(j => j.status === 'geplant');
  const now = berlinTime();
  const next = planned.find(j => j.slot_end ? j.slot_end > now : j.slot_start >= now) || planned[0];
  const rest = jobs.filter(j => j !== next);
  const open = jobs.filter(j => j.status !== 'erledigt').length;
  return box('home',
    box('heading', dayNav(ctx, day),
      btn([span('', jobs.length + (jobs.length === 1 ? ' Termin' : ' Termine') + ' · ' + open + ' offen ·'),
        span('inline', ctx.newCount + (ctx.newCount === 1 ? ' Anfrage' : ' Anfragen'), icon('next'))],
      () => ctx.go('enquiries'), 'plain day-summary')),
    box('agenda',
      next && nextCard(ctx, next),
      !jobs.length && box('card free', icon('today'), h('h2', {}, 'Heute ist frei'),
        empty('Für heute sind keine Termine geplant.')),
      rest.length > 0 && [h('h2', {}, next ? 'Weitere Termine' : 'Tagesübersicht'), timeline(ctx, rest)]),
    h('aside', { class: 'card reminders' },
      h('h2', {}, icon('bell'), 'Erinnerungen für morgen'),
      tomorrow.length ? tomorrow.map(j => reminder(ctx, j)) : empty('Keine Termine für morgen.')));
}
