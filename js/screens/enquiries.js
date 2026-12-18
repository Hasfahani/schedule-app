import { h, box, btn, span, empty, serviceLine, statusPill, landingPage } from '../ui.js';
import { icon } from '../icons.js';
import { receivedAt } from '../lib/dates.js';

export function enquiries(ctx) {
  const jobs = ctx.jobs.filter(j => j.status === 'neu').sort((a, b) => b.created_at.localeCompare(a.created_at));
  return box('stack narrow', h('h1', {}, 'Anfragen ', span('amount', jobs.length)),
    jobs.length ? jobs.map(job => {
      const c = ctx.customer(job.customer_id);
      const open = () => ctx.detail(job.id);
      return h('article', { class: 'card enquiry' },
        btn([span('line', statusPill(job.status), span('caption', job.source + ' · ' + receivedAt(job.created_at))),
          h('strong', {}, c.name), c.area && span('location', icon('pin'), c.area),
          serviceLine(ctx, job), job.problem && span('problem', job.problem), landingPage(job)], open, 'description plain'),
        btn([icon('calendar'), 'Termin geben'], open, 'solid book-now'));
    }) : empty('Keine offenen Anfragen.'));
}
