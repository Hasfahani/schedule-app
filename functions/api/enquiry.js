import { businesses, areaFee } from '../../js/businesses.js';
import { normalizePhone } from '../../js/lib/phone.js';

const maxBytes = 64 * 1024;
const encoder = new TextEncoder();

function reply(status, body) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

const error = (status, message) => reply(status, { ok: false, error: message });

async function authorized(header, secret) {
  if (!header || !secret) return false;
  const digest = value => crypto.subtle.digest('SHA-256', encoder.encode(value));
  const [a, b] = await Promise.all([digest(header), digest(secret)]);
  // Workers supplies timingSafeEqual. Node's Web Crypto lacks this extension.
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function payload(request) {
  const type = request.headers.get('Content-Type') || '';
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > maxBytes) throw new RangeError();
  if (/^application\/json\b/i.test(type)) return JSON.parse(new TextDecoder().decode(bytes));
  if (!/^(application\/x-www-form-urlencoded|multipart\/form-data)\b/i.test(type)) return null;

  const fields = await new Response(bytes, { headers: { 'Content-Type': type } }).formData();
  const raw = Object.create(null);
  for (const [key, value] of fields) {
    if (typeof value !== 'string') return null;
    if (!Object.hasOwn(raw, key)) raw[key] = value;
    else if (Array.isArray(raw[key])) raw[key].push(value);
    else raw[key] = [raw[key], value];
  }
  return raw;
}

// Keep the original payload separate from bounded fields used by the app.
function fields(raw) {
  return (limit, ...names) => {
    for (const name of names) {
      const values = Array.isArray(raw[name]) ? raw[name] : [raw[name]];
      for (const value of values) {
        if (typeof value !== 'string' && typeof value !== 'number') continue;
        const text = String(value).trim();
        if (text) return Array.from(text).slice(0, limit).join('');
      }
    }
    return '';
  };
}

function mapEnquiry(raw, businessId, phone, get) {
  const name = get(160, 'name') || [get(80, 'vorname'), get(79, 'nachname')].filter(Boolean).join(' ');
  const language = get(16, 'lang', 'language').toLowerCase();
  const area = get(120, 'bezirk', 'area');
  const ads = Boolean(get(256, 'gclid')) ||
    (get(128, 'utm_source').toLowerCase() === 'google' && get(128, 'utm_medium').toLowerCase() === 'cpc');

  return {
    p_business: businessId,
    p_customer: {
      name, phone, email: get(254, 'email'), street: get(240, 'address', 'adresse', 'strasse', 'straße'),
      zip: get(20, 'plz', 'zip'), city: get(120, 'ort', 'city'), area,
      language: ['de', 'en'].includes(language) ? language : null
    },
    p_job: {
      service: get(160, 'geraet', 'gerät', 'service'), brand: get(100, 'marke', 'brand'),
      model: get(120, 'modell', 'model'), problem: get(4000, 'problem', 'nachricht', 'message'),
      fee: areaFee(businesses[businessId], area), source: ads ? 'Google Ads' : 'Website'
    },
    p_raw: raw
  };
}

async function insert(env, args) {
  const url = new URL(env.SUPABASE_URL);
  if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error();
  const key = env.SUPABASE_SERVICE_KEY;
  const headers = { 'Content-Type': 'application/json', apikey: key };
  // Only legacy service_role JWTs belong in the Authorization header.
  if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + key;
  const result = await fetch(new URL('/rest/v1/rpc/receive_enquiry', url), {
    method: 'POST', headers, body: JSON.stringify(args), redirect: 'manual',
    signal: AbortSignal.timeout(5000)
  });
  if (!result.ok) throw new Error();
  const data = await result.json();
  if (data?.ok !== true) throw new Error();
  return reply(200, data.duplicate === true ? { ok: true, duplicate: true } : { ok: true });
}

export async function onRequest({ request, env }) {
  try {
    if (request.method !== 'POST') return error(405, 'POST required');
    if (!await authorized(request.headers.get('X-Form-Secret'), env.FORM_SECRET)) {
      return error(401, 'Unauthorized');
    }
    if (request.headers.has('Origin') || request.headers.has('Sec-Fetch-Site')) {
      return error(403, 'Server requests only');
    }
    if (Number(request.headers.get('Content-Length')) > maxBytes) return error(413, 'Payload too large');
    let raw;
    try {
      raw = await payload(request);
    } catch (e) {
      return e instanceof RangeError ? error(413, 'Payload too large') : error(400, 'Invalid body');
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return error(400, 'Invalid body');
    const businessId = typeof raw.business_id === 'string' ? raw.business_id.trim() : '';
    if (!Object.hasOwn(businesses, businessId)) return error(400, 'Unknown business_id');
    const get = fields(raw);
    if (get(1, '_honey', 'honeypot', '_gotcha')) return reply(200, { ok: true });
    const phone = normalizePhone(get(maxBytes, 'phone', 'telefon', 'tel'));
    if (!phone) return error(400, 'Valid phone required');
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return error(503, 'Service unavailable');
    return await insert(env, mapEnquiry(raw, businessId, phone, get));
  } catch {
    return error(502, 'Enquiry could not be saved');
  }
}
