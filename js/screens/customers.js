import { h, box, btn, span, address, serviceLine, statuses, gallery, empty } from '../ui.js';
import { icon } from '../icons.js';
import { formatDay, today } from '../lib/dates.js';
import { slotLabel } from '../lib/slots.js';
import { normalizePhone, waLink } from '../lib/phone.js';

export function customers(ctx) {
  const search = h('input', { type: 'search', placeholder: 'Name, Telefon oder Straße', 'aria-label': 'Kunden suchen', value: ctx.query });
  const list = box('stack');
  function filter() {
    ctx.query = search.value;
    const term = ctx.query.trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    const found = ctx.customers.filter(c =>
      [c.name, c.street, c.phone].some(v => v.toLowerCase().includes(term)) ||
      (digits && (c.phone.includes(digits) || ('0' + c.phone.slice(3)).includes(digits) ||
        c.phone === normalizePhone(term)))).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    list.replaceChildren(...found.map(c => btn([
      span('description', h('strong', {}, c.name), span('muted', [c.phone, c.area].filter(Boolean).join(' · '))),
      icon('next')], () => ctx.showCustomer(c.id), 'card line')));
    if (!found.length) list.append(empty('Keine Kunden gefunden.'));
  }
  search.oninput = filter;
  filter();
  return box('stack narrow', h('h1', {}, 'Kunden'), search, list);
}

export function customerPage(ctx, id) {
  const c = ctx.customer(id);
  const date = j => j.appointment_date || today(new Date(j.created_at));
  const jobs = ctx.jobs.filter(j => j.customer_id === id).sort((a, b) => date(b).localeCompare(date(a)));
  return box('stack narrow',
    btn([icon('prev'), 'Kunden'], () => ctx.go('customers'), 'plain back'),
    h('h1', {}, c.name),
    box('card stack', h('a', { href: 'tel:' + c.phone }, icon('phone'), c.phone),
      h('a', { href: waLink(c.phone), target: '_blank', rel: 'noopener' }, icon('wa'), 'WhatsApp'),
      [address(c), c.email, c.notes].filter(Boolean).map(value => h('p', {}, value)),
      'Sprache · ' + (c.language === 'en' ? 'Englisch' : 'Deutsch')),
    btn([icon('plus'), 'Neuer Auftrag für diesen Kunden'], () => ctx.form({}, c), 'solid'),
    h('h2', {}, 'Auftragshistorie'),
    jobs.map(j => box('card history',
      btn([span('line', formatDay(date(j), { dateStyle: 'medium' }) + ' ' + slotLabel(j), span('tag', statuses[j.status])),
        serviceLine(ctx, j), j.model, j.problem && h('p', {}, j.problem),
        j.work_notes && h('p', { class: 'muted' }, 'Arbeiten · ' + j.work_notes)], () => ctx.detail(j.id), 'plain'),
      gallery(ctx, j.id))));
}
