// Saves a website enquiry straight into the scheduling app's Supabase.
// Copy this file unchanged into the website's server code (e.g. its Worker).
// It needs SUPABASE_URL and SUPABASE_SERVICE_KEY as server secrets and must
// never run in a browser. It has no imports, so it works as a single file.
// Tests in the app repo keep the phone and email rules and area fees in sync.

// Travel fee per business and area, mirroring js/businesses.js.
export const areaFees = {
  fixwerk: [
    [9.99, ['Mitte', 'Friedrichshain-Kreuzberg', 'Pankow', 'Charlottenburg-Wilmersdorf',
      'Spandau', 'Steglitz-Zehlendorf', 'Tempelhof-Schöneberg', 'Neukölln',
      'Treptow-Köpenick', 'Marzahn-Hellersdorf', 'Lichtenberg', 'Reinickendorf']],
    [28.99, ['Potsdam', 'Teltow', 'Kleinmachnow', 'Falkensee', 'Bernau', 'Schönefeld',
      'Königs Wusterhausen', 'Hennigsdorf', 'Oranienburg', 'Sonstiges Umland']]
  ],
  plumber: []
};

const maxRawBytes = 64 * 1024;
const clickIds = ['gclid', 'gbraid', 'wbraid'];

// Same rule as js/lib/phone.js: German numbers become +49…
export function normalizePhone(value) {
  let number = String(value ?? '').replace(/[\s()./-]/g, '');
  if (!/^\+?\d+$/.test(number)) return '';
  if (number.startsWith('00')) number = '+' + number.slice(2);
  if (!number.startsWith('+')) {
    number = number.startsWith('49') ? '+' + number : '+49' + number.replace(/^0/, '');
  }
  number = number.replace(/^\+490/, '+49');
  return /^\+[1-9]\d{5,14}$/.test(number) ? number : '';
}

// Same rule as js/lib/phone.js: a valid email, otherwise ''.
export function normalizeEmail(value) {
  const email = String(value ?? '').trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

// Accept a plain object, FormData or URLSearchParams. Repeated keys become arrays.
function plain(fields) {
  if (typeof fields?.entries !== 'function' || fields.constructor === Object) return { ...fields };
  const raw = {};
  for (const [key, value] of fields.entries()) {
    if (typeof value !== 'string') continue;
    if (!Object.hasOwn(raw, key)) raw[key] = value;
    else if (Array.isArray(raw[key])) raw[key].push(value);
    else raw[key] = [raw[key], value];
  }
  return raw;
}

// Returns the first non-empty value among the aliases, trimmed and bounded.
function reader(raw) {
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

function urlParams(url) {
  try { return new URL(url, 'https://invalid.invalid').searchParams; } catch { return new URLSearchParams(); }
}

// Maps website fields to the receive_enquiry arguments, or returns { error }.
export function toEnquiry(fields, businessId = 'fixwerk') {
  if (!Object.hasOwn(areaFees, businessId)) return { error: 'Unknown business_id' };
  const raw = plain(fields);
  const get = reader(raw);
  if (get(1, '_honey', 'honeypot', '_gotcha', 'bot-field')) return { skip: true };
  // A phone or an email is enough. The original values stay in p_raw.
  const phone = normalizePhone(get(64, 'phone', 'telefon', 'tel'));
  const email = normalizeEmail(get(254, 'email'));
  if (!phone && !email) return { error: 'Valid phone or email required' };

  const pageUrl = get(1000, 'page_url', '_url', 'landing_page', 'source_page');
  if (pageUrl && !get(1, 'page_url')) raw.page_url = pageUrl;
  const language = get(16, 'lang', 'language').toLowerCase();
  const page = urlParams(pageUrl);
  const ads = clickIds.some(name => get(1, name) || page.get(name)) ||
    (get(128, 'utm_source').toLowerCase() === 'google' && get(128, 'utm_medium').toLowerCase() === 'cpc');
  const area = get(120, 'bezirk', 'area');
  const fee = areaFees[businessId].find(([, places]) => places.includes(area))?.[0] ?? null;
  const name = get(160, 'name') || [get(80, 'vorname'), get(79, 'nachname')].filter(Boolean).join(' ');

  if (new TextEncoder().encode(JSON.stringify(raw)).byteLength > maxRawBytes) {
    return { error: 'Payload too large' };
  }
  return {
    p_business: businessId,
    p_customer: {
      name, phone: phone || null, email,
      street: get(240, 'address', 'adresse', 'strasse', 'straße'),
      zip: get(20, 'plz', 'zip'), city: get(120, 'ort', 'city'), area,
      language: ['de', 'en'].includes(language) ? language : null
    },
    p_job: {
      service: get(160, 'geraet', 'gerät', 'service'),
      brand: get(100, 'marke', 'brand', 'appliance_brand'),
      model: get(120, 'modell', 'model'),
      problem: get(4000, 'problem', 'nachricht', 'message'),
      fee, source: ads ? 'Google Ads' : 'Website'
    },
    p_raw: raw
  };
}

// Never throws. Resolves to { ok: true }, { ok: true, duplicate: true }
// or { ok: false, error } without database details.
export async function saveEnquiry(env, fields, businessId = 'fixwerk') {
  try {
    const args = toEnquiry(fields, businessId);
    if (args.error) return { ok: false, error: args.error };
    if (args.skip) return { ok: true };
    if (!env?.SUPABASE_URL || !env?.SUPABASE_SERVICE_KEY) return { ok: false, error: 'Service unavailable' };
    const url = new URL(env.SUPABASE_URL);
    if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      return { ok: false, error: 'Service unavailable' };
    }
    const key = env.SUPABASE_SERVICE_KEY;
    const headers = { 'Content-Type': 'application/json', apikey: key };
    // Only legacy service_role JWTs belong in the Authorization header.
    if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + key;
    const response = await fetch(new URL('/rest/v1/rpc/receive_enquiry', url), {
      method: 'POST', headers, body: JSON.stringify(args), redirect: 'manual',
      signal: AbortSignal.timeout(5000)
    });
    const data = response.ok ? await response.json() : null;
    if (data?.ok !== true) return { ok: false, error: 'Enquiry could not be saved' };
    return data.duplicate === true ? { ok: true, duplicate: true } : { ok: true };
  } catch {
    return { ok: false, error: 'Enquiry could not be saved' };
  }
}
