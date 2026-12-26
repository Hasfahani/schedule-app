import { icon } from './icons.js';
import { waLink, mailLink, displayPhone } from './lib/phone.js';
import { message, subject } from './lib/templates.js';
import { slotLabel, byTime } from './lib/slots.js';
import { address, place, accessLine, accessOf } from './lib/job-form.js';

export { address, place, accessLine, accessOf };

export const statuses = {
  neu: 'Neu', geplant: 'Geplant', warten_auf_teil: 'Wartet auf Teil',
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
export const empty = text => h('p', { class: 'empty' }, text);
export const jobsOn = (jobs, date) => jobs.filter(j => j.appointment_date === date &&
  !['neu', 'abgesagt'].includes(j.status)).sort(byTime);

// WhatsApp when the customer has a phone, otherwise the same text by email.
export function whatsapp(ctx, job, kind, label, cls, onclick) {
  const customer = ctx.customer(job.customer_id);
  const text = kind ? message(ctx.business, kind, customer, job) : '';
  const wa = waLink(customer.phone, text);
  if (!wa) return email(ctx, job, kind, label.replace('WhatsApp', 'E-Mail'), cls, onclick);
  const action = link([icon('wa'), label], wa, cls, onclick);
  if (onclick) action.dataset.write = '';
  return action;
}

// The same message by email, with a subject. Without a message, call() and mailTo()
// already offer the plain email link.
export function email(ctx, job, kind, label, cls, onclick) {
  const customer = ctx.customer(job.customer_id);
  const mail = kind && mailLink(customer.email, subject(ctx.business, kind, customer, job),
    message(ctx.business, kind, customer, job));
  if (!mail) return null;
  const action = link([icon('mail'), label], mail, cls, onclick);
  if (onclick) action.dataset.write = '';
  return action;
}

// The customer's email address, ready to tap.
export const mailTo = (ctx, customer) => customer.email &&
  link([icon('mail'), customer.email], mailLink(customer.email, subject(ctx.business, null, customer)), 'plain mail-to');


const symbols = { neu: 'inbox', geplant: 'calendar', warten_auf_teil: 'part', erledigt: 'done', abgesagt: 'close' };
export const statusPill = status => span('status ' + status, icon(symbols[status]), statuses[status]);

export function landingPage(job) {
  const raw = Array.isArray(job.raw_enquiry?.page_url) ? job.raw_enquiry.page_url : job.page_url ?? job.raw_enquiry?.page_url;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim().slice(0, 2048), 'https://relative.invalid');
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const page = (url.hostname === 'relative.invalid' ? '' : url.host) + url.pathname;
    return span('caption', 'Einstiegsseite · ' + page);
  } catch {
    return null;
  }
}

// The address with its Ortsteil, and below it floor, building and doorbell if known.
export function where(ctx, c, missing = '') {
  const text = place(ctx.business, c) || missing;
  return [text && span('location', icon('pin'), text), accessLine(c) && span('access', accessLine(c))];
}

export function route(ctx, customer, full = false) {
  // Maps get the plain address, people also see the Ortsteil.
  const target = address(customer);
  if (!target) return full ? null : btn([icon('route'), 'Route'], () => ctx.notify('Bitte zuerst die Adresse ergänzen.'));
  return link([icon(full ? 'pin' : 'route'), full ? place(ctx.business, customer) : 'Route'],
    'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(target), full ? 'plain address' : '');
}

export function call(ctx, customer, full = false) {
  if (!customer.phone) {
    const mail = mailLink(customer.email, subject(ctx.business, null, customer));
    return mail && h('a', { href: mail, class: full ? 'plain' : '' }, icon('mail'), full ? customer.email : 'E-Mail');
  }
  return h('a', { href: 'tel:' + customer.phone, class: full ? 'plain' : '' },
    icon('phone'), full ? displayPhone(customer.phone) : 'Anrufen');
}

export function serviceLine(ctx, job) {
  const service = ctx.business.services.find(s => s.name === job.service);
  return span('service', [job.service, job.brand].filter(Boolean).join(' · ') || (ctx.business.serviceLabel || 'Leistung') + ' offen',
    service?.highValue && span('premium', icon('star'), 'Premium'));
}


export function timeline(ctx, jobs) {
  const slots = new Map();
  for (const job of jobs) {
    const time = slotLabel(job);
    if (!slots.has(time)) slots.set(time, []);
    slots.get(time).push(job);
  }
  return box('timeline', [...slots].map(([time, group]) =>
    // Several jobs in one time show under it one after another, e.g. "15:00–18:00 · 3 Aufträge".
    box('period', span('time', time, group.length > 1 && span('caption', group.length + ' Aufträge')),
      box('visits', group.map(job => {
      const c = ctx.customer(job.customer_id);
      return btn([
        span('line', h('strong', {}, c.name), icon('next')),
        where(ctx, c),
        serviceLine(ctx, job),
        span('line', statusPill(job.status))
      ], () => ctx.detail(job.id), 'visit card');
      })))));
}

export function gallery(ctx, id) {
  return box('photos', ctx.photos.filter(p => p.job_id === id).map(p => {
    if (!p.path) return span('caption', 'Foto nicht verfügbar');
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
