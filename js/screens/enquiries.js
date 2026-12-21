import { h, box, btn, span, empty, serviceLine, statusPill, landingPage, address } from '../ui.js';
import { icon } from '../icons.js';
import { receivedAt } from '../lib/dates.js';
import { jobNotes } from '../lib/job-form.js';

export function enquiries(ctx) {
  const jobs = ctx.jobs.filter(j => j.status === 'neu').sort((a, b) => b.created_at.localeCompare(a.created_at));
  return box('stack narrow', h('h1', {}, 'Anfragen ', span('amount', jobs.length)),
    jobs.length ? jobs.map(job => {
      const c = ctx.customer(job.customer_id);
      const open = () => ctx.detail(job.id);
      return h('article', { class: 'card enquiry' },
        btn([span('line', statusPill(job.status), span('caption', receivedAt(job.created_at))),
          h('strong', {}, c.name), address(c) && span('location', icon('pin'), address(c)),
          serviceLine(ctx, job), jobNotes(job) && span('problem', jobNotes(job)), landingPage(job)], open, 'description plain'),
        btn([icon('calendar'), 'Termin geben'], open, 'solid book-now'));
    }) : empty('Keine offenen Anfragen.'));
}
