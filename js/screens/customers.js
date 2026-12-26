import { h, box, btn, span, place, mailTo, accessLine, accessOf, serviceLine, statusPill, gallery, empty, link, route, call } from '../ui.js';
import { icon } from '../icons.js';
import { shortDay, today, formatDay } from '../lib/dates.js';
import { slotLabel } from '../lib/slots.js';
import { normalizePhone, waLink } from '../lib/phone.js';
import { jobNotes, zipPlace } from '../lib/job-form.js';

const date = job => job.appointment_date || today(new Date(job.created_at));

export function customers(ctx) {
  const search = h('input', { type: 'search', placeholder: 'Name, Telefon, Straße, Ortsteil oder Bezirk', 'aria-label': 'Kunden suchen', value: ctx.query });
  const list = box('list card');
  const latest = new Map();
  for (const j of ctx.jobs) {
    const prev = latest.get(j.customer_id);
    if (j.service && (!prev || date(j) > date(prev) || (date(j) === date(prev) && j.created_at > prev.created_at))) {
      latest.set(j.customer_id, j);
    }
  }
  function filter() {
    ctx.query = search.value;
    const term = ctx.query.trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    // Email-only customers have no phone.
    const found = ctx.customers.filter(c => {
      const phone = c.phone || '';
      return [c.name, c.street, phone, c.email, c.zip, zipPlace(ctx.business, c.zip), c.area].some(v => (v || '').toLowerCase().includes(term)) ||
        (digits && phone && (phone.includes(digits) || ('0' + phone.slice(3)).includes(digits) ||
          phone === normalizePhone(term)));
    }).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    list.replaceChildren(...found.map(c => {
      const job = latest.get(c.id);
      return btn([span('column', h('strong', {}, c.name),
        span('muted', place(ctx.business, c) || 'Adresse fehlt'),
        job && span('caption', [job.service, job.brand].filter(Boolean).join(' · '))),
      icon('next')], () => ctx.showCustomer(c.id), 'plain customer-row');
    }));
    if (!found.length) list.append(empty('Keine Kunden gefunden.'));
  }
  search.oninput = filter;
  filter();
  return box('stack narrow', h('h1', {}, 'Kunden'), box('search', icon('search'), search), list);
}

export function customerPage(ctx, id) {
  const c = ctx.customer(id);
  const jobs = ctx.jobs.filter(j => j.customer_id === id).sort((a, b) => date(b).localeCompare(date(a)));
  return box('stack narrow',
    btn([icon('prev'), 'Kunden'], () => ctx.go('customers'), 'plain back'),
    h('h1', {}, c.name),
    box('card profile', route(ctx, c, true), call(ctx, c, true),
      c.phone && link([icon('wa'), 'WhatsApp'], waLink(c.phone), 'plain'),
      [c.phone && mailTo(ctx, c), accessLine(c), accessOf(c.notes).rest].filter(Boolean).map(value => typeof value === 'string' ? h('p', {}, value) : value)),
    btn([icon('plus'), 'Neuer Auftrag für diesen Kunden'], () => ctx.form({}, c), 'solid'),
    h('h2', {}, 'Aufträge'),
    box('history', jobs.map(j => box('history-row',
      btn([span('line', shortDay(date(j)) + ' ' + formatDay(date(j), { year: 'numeric' }), statusPill(j.status)),
        j.slot_start && span('muted', slotLabel(j) + ' Uhr'), serviceLine(ctx, j),
        jobNotes(j) && span('problem', jobNotes(j))], () => ctx.detail(j.id), 'plain column'),
      gallery(ctx, j.id)))));
}
