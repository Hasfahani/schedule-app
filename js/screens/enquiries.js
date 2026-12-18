import { h, box, card, empty, span } from '../ui.js';

export function enquiries(ctx) {
  const jobs = ctx.jobs.filter(j => j.status === 'neu').sort((a, b) => b.created_at.localeCompare(a.created_at));
  return box('stack narrow', h('h1', {}, 'Neue Anfragen ', span('amount', jobs.length)),
    jobs.length ? jobs.map(j => card(ctx, j)) : empty('Keine neuen Anfragen.'));
}
