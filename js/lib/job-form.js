import { displayPhone } from './phone.js';

// The source of jobs typed into the app. Website enquiries bring their own.
export const manualSource = 'Manuell';

// For maps and routes.
export const address = c => [c.street, [c.zip, c.city].filter(Boolean).join(' '), c.area !== c.city && c.area]
  .filter(Boolean).join(', ');

// The Ortsteil of a postcode, if the business has a table for its city.
export const zipArea = (business, zip) => business.areasByZip?.[String(zip ?? '').trim()] || '';

// The Ortsteil with its district: "Halensee, Charlottenburg-Wilmersdorf". A district that
// has the same name as the Ortsteil is not repeated.
export function zipPlace(business, zip) {
  const area = zipArea(business, zip);
  const names = area.split(' / ');
  const all = Object.keys(business.districts || {});
  const districts = names.map(part => all.find(name => business.districts[name].includes(part)))
    .filter(name => name && !names.includes(name));
  return [area, [...new Set(districts)].join(' / ')].filter(Boolean).join(', ');
}

// For reading: "Müllerstr. 1, 13351 Berlin (Wedding, Mitte)". Without a known postcode the
// saved area is shown as before.
export function place(business, c) {
  const area = zipPlace(business, c.zip) || (c.area !== c.city ? c.area : '');
  const town = [c.zip, c.city].filter(Boolean).join(' ');
  const where = town && area ? town + ' (' + area + ')' : town || area;
  return [c.street, where].filter(Boolean).join(', ');
}

// Floor, building part and doorbell are kept as labelled lines in the customer's notes,
// so the database needs no new column: "Etage: 1. OG", "Haus: Hinterhaus", "Klingel: Sharma".
export const houses = ['Vorderhaus', 'Hinterhaus', 'Seitenflügel'];
const access = [['floor', 'Etage'], ['house', 'Haus'], ['bell', 'Klingel']];

// "Bernauer Str 7" and "Bernauer Straße 7" are the same address.
export function sameStreet(a, b) {
  const plain = text => String(text ?? '').toLowerCase().replace(/stra(?:ß|ss)e/g, 'str').replace(/[\s.]/g, '');
  return Boolean(plain(a)) && plain(a) === plain(b);
}

export function accessOf(notes) {
  const found = { floor: '', house: '', bell: '' };
  const rest = [];
  for (const line of String(notes ?? '').split('\n')) {
    const item = access.find(([, title]) => line.startsWith(title + ': '));
    if (item) found[item[0]] = line.slice(item[1].length + 2).trim();
    else rest.push(line);
  }
  return { ...found, rest: rest.join('\n').trim() };
}

// The notes with new floor, building and bell lines. Any other text stays below them.
export function withAccess(notes, values) {
  const one = key => String(values[key] ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const lines = access.filter(([key]) => one(key)).map(([key, title]) => title + ': ' + one(key));
  return [...lines, accessOf(notes).rest].filter(Boolean).join('\n');
}

// For reading under the address: "1. OG · Hinterhaus · Klingel: Sharma".
export function accessLine(c = {}) {
  const { floor, house, bell } = accessOf(c.notes);
  return [floor, house, bell && 'Klingel: ' + bell].filter(Boolean).join(' · ');
}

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
    floor: accessOf(customer.notes).floor,
    house: accessOf(customer.notes).house,
    bell: accessOf(customer.notes).bell,
    service: job.service || '',
    notes: jobNotes(job)
  };
}

const contact = ['name', 'phone', 'street', 'zip', 'city', 'email'];

// The customer and job one form save writes. Fields the form does not show are left out,
// so an edit keeps their saved values and a new job gets the defaults. "notes" are the
// customer's saved notes: they change only when floor, building or bell change.
export function formRecords(job, customerId, values, appointment, notes = '') {
  const text = key => String(values[key] ?? '').trim();
  const customer = { id: customerId, ...Object.fromEntries(contact.map(key => [key, text(key)])) };
  const nextNotes = withAccess(notes, values);
  if (nextNotes !== String(notes ?? '').trim()) customer.notes = nextNotes;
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
