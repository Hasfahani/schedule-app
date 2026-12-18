import { normalizePhone } from './lib/phone.js';
import { moved } from './lib/slots.js';

export class ConnectionError extends Error {
  constructor() {
    super('Keine Verbindung. Bitte erneut versuchen.');
  }
}

function connected() {
  if (globalThis.navigator?.onLine === false) throw new ConnectionError();
}

export async function result(request) {
  connected();
  let response;
  try { response = await request; }
  catch { throw new ConnectionError(); }
  const { data, error, status } = response;
  if (!error) return data;
  if (status === 0 || status >= 500 || (!error.code && !error.status)) throw new ConnectionError();
  if (error.code === '23505') throw new Error('Telefonnummer bereits vergeben. Bitte vorhandenen Kunden auswählen.');
  if (error.code === '23514') throw new Error('Bitte Termin und Eingaben prüfen.');
  if (error.code === '42501' || status === 401) throw new Error('Kein Zugriff. Bitte Anmeldung prüfen.');
  throw new Error('Daten konnten nicht verarbeitet werden. Bitte Eingaben prüfen und erneut versuchen.');
}

function contact(values) {
  const phone = normalizePhone(values.phone);
  if (!phone || !values.name?.trim()) throw new Error('Bitte Namen und gültige Telefonnummer eingeben.');
  const { id, email, street, zip, city, area, notes, language } = values;
  return { id, name: values.name.trim(), phone, email, street, zip, city, area, notes, language };
}

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Foto konnte nicht exportiert werden.'));
    reader.readAsDataURL(blob);
  });
}

export function supabaseAdapter(client, businessId) {
  const bucket = client.storage.from('job-photos');
  const select = table => client.from(table).select().eq('business_id', businessId);
  async function list(table) {
    const rows = [];
    // The Data API limits response size. Keep pagination deterministic.
    for (;;) {
      const page = await result(select(table).order('id').range(rows.length, rows.length + 499));
      rows.push(...page);
      if (page.length < 500) return rows;
    }
  }
  const getJob = async id => (await result(select('jobs').eq('id', id).maybeSingle())) ?? undefined;
  const signed = new Map();
  async function listPhotos() {
    const photos = await list('job_photos');
    const pending = photos.filter(p => !(signed.get(p.path)?.until > Date.now()));
    for (let i = 0; i < pending.length; i += 100) {
      const paths = pending.slice(i, i + 100).map(p => p.path);
      const urls = await result(bucket.createSignedUrls(paths, 900));
      for (const { path, signedUrl } of urls) {
        if (signedUrl) signed.set(path, { url: signedUrl, until: Date.now() + 840000 });
      }
    }
    return photos.map(photo => ({ ...photo, path: signed.get(photo.path)?.url }));
  }

  return {
    listJobs: () => list('jobs'),
    getJob,
    listCustomers: () => list('customers'),
    async findCustomerByPhone(phone) {
      const normalized = normalizePhone(phone);
      if (!normalized) return;
      return (await result(select('customers').eq('phone', normalized).maybeSingle())) ?? undefined;
    },
    async saveCustomer(customer) {
      const { id, ...fields } = contact(customer);
      const table = client.from('customers');
      const write = id ? table.update(fields).eq('id', id).eq('business_id', businessId)
        : table.insert({ ...fields, business_id: businessId });
      return result(write.select().single());
    },
    async saveJob(job, customer) {
      const patch = { ...job };
      if (['appointment_date', 'slot_start', 'slot_end'].some(key => key in patch)) {
        const previous = job.id ? await getJob(job.id) : {};
        if (!previous) throw new Error('Auftrag nicht gefunden.');
        if (moved(previous, { ...previous, ...patch })) patch.reminder_sent_at = null;
      }
      return result(client.rpc('save_job', {
        p_job: patch, p_customer: customer ? contact(customer) : null
      }).single());
    },
    async uploadPhoto(jobId, jpeg) {
      if (!jpeg.startsWith('data:image/jpeg;base64,')) throw new Error('Bitte ein JPEG-Foto auswählen.');
      const id = crypto.randomUUID();
      const path = businessId + '/' + jobId + '/' + id + '.jpg';
      const bytes = Uint8Array.from(atob(jpeg.split(',')[1]), c => c.charCodeAt(0));
      connected();
      await result(bucket.upload(path, bytes, { contentType: 'image/jpeg', cacheControl: '0' }));
      return result(client.from('job_photos').insert({ id, business_id: businessId, job_id: jobId, path }).select().single());
    },
    listPhotos,
    async exportAll() {
      const [customers, jobs, job_photos] = await Promise.all([list('customers'), list('jobs'), list('job_photos')]);
      // A backup must still open after the viewing links have expired.
      for (const photo of job_photos) photo.path = await dataUrl(await result(bucket.download(photo.path)));
      return { business_id: businessId, customers, jobs, job_photos };
    },
    async resetDemo() { throw new Error('Nur in der Demo verfügbar.'); }
  };
}
