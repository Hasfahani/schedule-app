import { h, box, btn, span, card, jobsOn, empty, whatsapp } from '../ui.js';
import { icon } from '../icons.js';
import { addDays, formatDay, today } from '../lib/dates.js';
import { slotLabel } from '../lib/slots.js';

function reminder(ctx, job) {
  const name = ctx.customer(job.customer_id).name;
  const sent = Boolean(job.reminder_sent_at);
  const mark = () => ctx.run(async () => {
    await ctx.data.saveJob({ id: job.id, reminder_sent_at: new Date().toISOString() });
    await ctx.refresh();
  });
  return box('reminder',
    btn([h('strong', {}, name), span('muted', slotLabel(job) + ' Uhr')], () => ctx.detail(job.id), 'plain'),
    sent ? span('sent', icon('done'), 'Erinnert')
      : whatsapp(ctx, job, 'reminder', 'Erinnern', 'soft', mark));
}

export function todayScreen(ctx) {
  const day = today();
  const jobs = jobsOn(ctx.jobs, day);
  const tomorrow = jobsOn(ctx.jobs, addDays(day, 1)).filter(j => j.status === 'geplant');
  const done = jobs.filter(j => j.status === 'erledigt').length;
  return box('home',
    box('heading',
      box('', h('h1', {}, 'Heute'), h('p', { class: 'muted' }, formatDay(day))),
      btn([icon('inbox'), ctx.newCount + (ctx.newCount === 1 ? ' offene Anfrage' : ' offene Anfragen'), icon('arrow')],
        () => ctx.go('enquiries'), 'inbox')),
    h('aside', { class: 'card reminders' },
      box('reminder-head', h('h2', {}, 'Erinnerungen für morgen'),
        h('img', { src: '/icons/reminders.svg', alt: '' })),
      tomorrow.length ? tomorrow.map(j => reminder(ctx, j)) : empty('Keine Termine für morgen.')),
    h('section', { class: 'agenda' },
      box('section-title', h('h2', {}, 'Termine ', span('amount', jobs.length)), span('muted', done + ' erledigt')),
      jobs.length ? jobs.map(j => card(ctx, j, true)) : empty('Keine Termine für heute.'))
  );
}
