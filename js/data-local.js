import { businesses, areaFee } from './businesses.js';
import { today, addDays } from './lib/dates.js';
import { normalizePhone } from './lib/phone.js';
import { slotsFor, moved } from './lib/slots.js';

const timestamp = () => new Date().toISOString();
const id = () => crypto.randomUUID();

function record(business_id, values) {
  return { ...values, business_id, id: id(), created_at: timestamp() };
}

function putCustomer(store, values) {
  const phone = normalizePhone(values.phone);
  if (!phone || !values.name.trim()) throw new Error('Bitte Namen und gültige Telefonnummer eingeben.');
  const previous = store.customers.find(c => c.id === values.id);
  if (values.id && !previous) throw new Error('Kunde nicht gefunden.');
  if (store.customers.some(c => c.phone === phone && c !== previous)) {
    throw new Error('Diese Telefonnummer ist bereits vergeben. Bitte vorhandenen Kunden auswählen.');
  }
  const customer = previous || record(store.business_id, {
    email: '', street: '', zip: '', city: '', area: '', notes: '', language: 'de'
  });
  const { business_id, id, created_at } = customer;
  Object.assign(customer, values, { business_id, id, created_at, name: values.name.trim(), phone });
  if (!previous) store.customers.push(customer);
  return customer;
}

function putJob(store, values) {
  const previous = store.jobs.find(j => j.id === values.id);
  if (values.id && !previous) throw new Error('Auftrag nicht gefunden.');
  const job = previous || record(store.business_id, {
    service: '', brand: '', model: '', problem: '', source: 'Telefon', status: 'neu',
    appointment_date: null, slot_start: null, slot_end: null, fee: null,
    done_by: 'selbst', partner_name: '', work_notes: '', raw_enquiry: null, reminder_sent_at: null
  });
  const next = { ...job, ...values };
  if (!store.customers.some(c => c.id === next.customer_id)) throw new Error('Kunde nicht gefunden.');
  if (next.status === 'geplant' && !(next.appointment_date && next.slot_start)) {
    throw new Error('Bitte Datum und Uhrzeit festlegen.');
  }
  if (moved(job, next)) next.reminder_sent_at = null;
  const { business_id, id, created_at } = job;
  Object.assign(job, next, { business_id, id, created_at, updated_at: timestamp() });
  if (!previous) store.jobs.push(job);
  return job;
}

function examples(business_id) {
  const business = businesses[business_id];
  const store = { business_id, customers: [], jobs: [], job_photos: [] };
  const day = today();
  for (const [index, row] of business.examples.entries()) {
    const { name, street, area, phone, language, service, brand, problem, source, start, done } = row;
    const customer = putCustomer(store, {
      name, street, area, language: language || 'de', phone: phone || '0152 2881738' + index,
      city: business.areas[0].places.includes(area) ? business.city : area
    });
    let date = start ? addDays(day, row.day) : null;
    for (let n = 0; date && n < 7 && !slotsFor(business, date).length; n++) {
      date = addDays(date, 1);
    }
    const available = date ? slotsFor(business, date) : [];
    const slot = available.find(s => s.slot_start === start) || available[0];
    const job = putJob(store, {
      customer_id: customer.id, service, brand: brand || '', source, problem, fee: areaFee(business, area),
      raw_enquiry: row.raw_enquiry ?? null,
      appointment_date: slot ? date : null, slot_start: slot?.slot_start ?? null, slot_end: slot?.slot_end ?? null,
      status: done ? 'erledigt' : slot ? 'geplant' : 'neu', work_notes: done || ''
    });
    job.created_at = new Date(Date.now() - (index + 1) * 1800000).toISOString();
  }
  return store;
}

export function localAdapter(businessId, storage = localStorage) {
  const key = 'schedule:demo:v1:' + businessId;
  function write(store) {
    try {
      storage.setItem(key, JSON.stringify(store));
    } catch {
      throw new Error('Speichern fehlgeschlagen. Bitte Browserspeicher freigeben oder weniger Fotos wählen.');
    }
  }

  function read() {
    const raw = storage.getItem(key);
    if (!raw) {
      const initial = examples(businessId);
      write(initial);
      return initial;
    }
    const data = JSON.parse(raw);
    if (data.business_id !== businessId) throw new Error('Falscher Betrieb im Speicher.');
    return data;
  }

  // Commit customer and job together. A failed write leaves the old snapshot intact.
  function change(operation) {
    const store = read();
    const result = operation(store);
    write(store);
    return result;
  }

  return {
    async listJobs() { return read().jobs; },
    async getJob(id) { return read().jobs.find(j => j.id === id); },
    async listCustomers() { return read().customers; },
    async findCustomerByPhone(phone) {
      return read().customers.find(c => c.phone === normalizePhone(phone));
    },
    async saveCustomer(customer) { return change(store => putCustomer(store, customer)); },
    async saveJob(job, customer) {
      return change(store => {
        if (customer) return putJob(store, { ...job, customer_id: putCustomer(store, customer).id });
        return putJob(store, job);
      });
    },
    async uploadPhoto(jobId, jpeg) {
      return change(store => {
        if (!store.jobs.some(j => j.id === jobId) || !jpeg.startsWith('data:image/jpeg;base64,')) {
          throw new Error('Foto konnte nicht zugeordnet werden.');
        }
        const photo = record(businessId, { job_id: jobId, path: jpeg });
        store.job_photos.push(photo);
        return photo;
      });
    },
    async listPhotos() { return read().job_photos; },
    async exportAll() { return read(); },
    async resetDemo() { write(examples(businessId)); }
  };
}
