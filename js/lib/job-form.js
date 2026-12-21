import { displayPhone } from './phone.js';

// The source of jobs typed into the app. Website enquiries bring their own.
export const manualSource = 'Manuell';

export const address = c => [c.street, [c.zip, c.city].filter(Boolean).join(' '), c.area !== c.city && c.area]
  .filter(Boolean).join(', ');

// Older jobs kept the problem and the work notes apart. The app shows them as one text.
export function jobNotes(job = {}) {
  const texts = [job.problem, job.work_notes].map(text => String(text ?? '').trim()).filter(Boolean);
  return [...new Set(texts)].join('\n\n');
}

// The one text is saved as the problem. Unchanged notes leave both columns as they are.
export function notesChange(job, text) {
  const value = String(text ?? '').trim();
  return value === jobNotes(job) ? {} : { problem: value, work_notes: '' };
}

// What the form shows. A new customer starts in the business's city.
export function formValues(business, job = {}, customer = {}) {
  return {
    name: customer.name || '',
    phone: displayPhone(customer.phone || ''),
    street: customer.street || '',
    zip: customer.zip || '',
    city: customer.id ? customer.city || '' : customer.city || business.city,
    email: customer.email || '',
    service: job.service || '',
    notes: jobNotes(job)
  };
}

const contact = ['name', 'phone', 'street', 'zip', 'city', 'email'];

// The customer and job one form save writes. Fields the form does not show are left out,
// so an edit keeps their saved values and a new job gets the defaults.
export function formRecords(job, customerId, values, appointment) {
  const text = key => String(values[key] ?? '').trim();
  const customer = { id: customerId, ...Object.fromEntries(contact.map(key => [key, text(key)])) };
  const status = !job.status || ['neu', 'geplant'].includes(job.status)
    ? (appointment ? 'geplant' : 'neu') : job.status;
  return {
    customer,
    job: {
      id: job.id,
      service: text('service'),
      ...notesChange(job, values.notes),
      ...(appointment || { appointment_date: null, slot_start: null, slot_end: null }),
      status,
      ...(!job.id && { source: manualSource })
    }
  };
}
