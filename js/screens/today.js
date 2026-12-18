import { h, box, btn, span, jobsOn, empty, whatsapp, serviceLine, money, timeline, call, route } from '../ui.js';
import { icon } from '../icons.js';
import { addDays, shortDay, today, berlinTime } from '../lib/dates.js';
import { slotLabel } from '../lib/slots.js';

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
        span('line', h('strong', {}, c.name), job.fee != null && span('fee', money(job.fee))),
        span('location', icon('pin'), c.area || c.city || c.street || 'Adresse fehlt'),
        serviceLine(ctx, job), job.problem && span('problem', job.problem))
    ], () => ctx.detail(job.id), 'overview plain'),
    box('shortcuts', route(ctx, c), call(c), whatsapp(ctx, job, null, 'WhatsApp')),
    box('pair', whatsapp(ctx, job, 'onTheWay', 'Bin unterwegs', 'solid'),
      btn([icon('done'), 'Erledigt'], () => ctx.changeStatus(job, { status: 'erledigt' }), 'soft', { 'data-write': true })));
}

export function todayScreen(ctx) {
  const day = today();
  const jobs = jobsOn(ctx.jobs, day);
  const tomorrow = jobsOn(ctx.jobs, addDays(day, 1)).filter(j => j.status === 'geplant');
  const planned = jobs.filter(j => j.status === 'geplant');
  const now = berlinTime();
  const next = planned.find(j => j.slot_end ? j.slot_end > now : j.slot_start >= now) || planned[0];
  const rest = jobs.filter(j => j !== next);
  const open = jobs.filter(j => j.status !== 'erledigt').length;
  return box('home',
    box('heading',
      box('line', h('h1', {}, 'Heute'), span('date', shortDay(day))),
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
