import { formatDay } from './dates.js';

export function message(business, kind, customer, job) {
  const en = customer.language === 'en';
  const date = job.appointment_date;
  const service = business.services.find(item => item.name === job.service);
  const values = {
    name: customer.name,
    service: (en && service?.en) || job.service || (en ? 'service visit' : 'Kundendienst'),
    date: date && formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' }, customer.language),
    weekday: date && formatDay(date, { weekday: 'long' }, customer.language),
    slot_start: job.slot_start,
    slot_end: job.slot_end,
    fee: job.fee == null ? '' : job.fee.toFixed(2).replace('.', en ? '.' : ','),
    phone: business.phone,
    review_link: business.reviewLink
  };
  let text = business.templates[en ? 'en' : 'de'][kind];
  if (!job.slot_end) {
    text = text.replace('zwischen {slot_start} und {slot_end}', 'um {slot_start}')
      .replace('between {slot_start} and {slot_end}', 'at {slot_start}');
  }
  if (job.fee == null) {
    text = text.replace(' Anfahrt und Diagnose: {fee} €.', '').replace(' Travel and diagnosis: €{fee}.', '');
  }
  return text.replace(/\{(\w+)\}/g, (_, key) => Object.hasOwn(values, key) ? values[key] ?? '' : '');
}
