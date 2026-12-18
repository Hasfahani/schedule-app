import { icon } from './icons.js';
import { waLink } from './lib/phone.js';
import { message } from './lib/templates.js';
import { receivedAt } from './lib/dates.js';

export const statuses = {
  neu: 'Neu', geplant: 'Geplant', warten_auf_teil: 'Warten auf Teil',
  erledigt: 'Erledigt', abgesagt: 'Abgesagt'
};

// Append strings as text nodes. Only callers choose element and attribute names.
export function h(tag, attributes = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter(x => x != null && x !== false));
  return el;
}

export const box = (cls, ...children) => h('div', { class: cls }, children);
export const span = (cls, ...children) => h('span', { class: cls }, children);
export const btn = (label, onclick, cls = '', attrs = {}) =>
  h('button', { type: 'button', class: cls, onclick, ...attrs }, label);
export const link = (label, href, cls = '', onclick) =>
  h('a', { class: cls, href, target: '_blank', rel: 'noopener noreferrer', onclick }, label);
export const money = n => n == null ? '–' : n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
export const empty = text => h('p', { class: 'empty' }, text);
export const address = c => [c.street, [c.zip, c.city].filter(Boolean).join(' '), c.area !== c.city && c.area].filter(Boolean).join(', ');
export const jobsOn = (jobs, date) => jobs.filter(j => j.appointment_date === date &&
  !['neu', 'abgesagt'].includes(j.status)).sort((a, b) => a.slot_start.localeCompare(b.slot_start));

export function whatsapp(ctx, job, kind, label, cls, onclick) {
  const customer = ctx.customer(job.customer_id);
  const text = kind ? message(ctx.business, kind, customer, job) : '';
  return link([icon('wa'), label], waLink(customer.phone, text), cls, onclick);
}

export function contact(ctx, job) {
  const customer = ctx.customer(job.customer_id);
  const place = address(customer);
  return box('contact',
    h('a', { href: 'tel:' + customer.phone }, icon('phone'), 'Anrufen'),
    whatsapp(ctx, job, null, 'WhatsApp'),
    place ? link([icon('route'), 'Route'], 'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(place)) : btn([icon('route'), 'Route'], () => ctx.notify('Bitte zuerst die Adresse ergänzen.'))
  );
}

export function serviceLine(ctx, job) {
  const service = ctx.business.services.find(s => s.name === job.service);
  return span('service', [job.service, job.brand].filter(Boolean).join(' · ') || 'Leistung offen',
    service?.highValue && span('premium', icon('star'), 'Premium'));
}

export function card(ctx, job, actions = false) {
  const c = ctx.customer(job.customer_id);
  const fresh = job.status === 'neu';
  const done = job.status === 'erledigt';
  const open = () => ctx.detail(job.id);
  const time = fresh ? span('time new', 'Neu', h('small', {}, job.source))
    : span('time', job.slot_start, h('small', {}, job.slot_end ? '– ' + job.slot_end : 'Uhr'));
  return h('article', { class: 'card job' + (done ? ' finished' : '') },
    btn([time, span('description',
      span('line', h('strong', {}, c.name), !fresh && span('fee', money(job.fee))),
      span('location', c.area && [icon('pin'), c.area], fresh && receivedAt(job.created_at)),
      serviceLine(ctx, job), job.problem && span('problem', job.problem),
      !fresh && job.status !== 'geplant' && span('tag', statuses[job.status])
    ), icon('next')], open, 'overview'),
    actions && contact(ctx, job),
    actions && box('pair', done
      ? whatsapp(ctx, job, 'review', 'Bewertung anfragen', 'solid')
      : [whatsapp(ctx, job, 'onTheWay', 'Bin unterwegs', 'soft'),
        btn([icon('done'), 'Erledigt'], () => ctx.complete(job), 'solid')])
  );
}

export function gallery(ctx, id) {
  return box('photos', ctx.photos.filter(p => p.job_id === id).map(p => {
    const img = h('img', { src: p.path, alt: 'Auftragsfoto' });
    return btn(img, () => {
      const viewer = h('dialog', { class: 'viewer' }, btn('Schließen', () => viewer.close()),
        h('img', { src: p.path, alt: 'Auftragsfoto' }));
      viewer.onclose = () => viewer.remove();
      document.body.append(viewer);
      viewer.showModal();
    });
  }));
}
