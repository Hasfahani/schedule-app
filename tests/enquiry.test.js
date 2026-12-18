import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { saveEnquiry, toEnquiry, areaFees, normalizePhone as websitePhone } from '../website/planer-enquiry.js';
import { normalizePhone } from '../js/lib/phone.js';
import { businesses } from '../js/businesses.js';

// Exercise the website module with a mocked Supabase. The SQL test checks the RPC itself.
const env = { SUPABASE_URL: 'https://test.invalid', SUPABASE_SERVICE_KEY: 'legacy-' + crypto.randomUUID() };
const valid = { name: 'Test Kunde', phone: '0176 1234567' };

function mockDatabase(t, result = { ok: true }) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url: String(url), options, args: JSON.parse(options.body) });
    return Response.json(result);
  });
  return calls;
}

test('one RPC submits normalized customer, mapped job and unchanged original fields', async t => {
  const calls = mockDatabase(t);
  const raw = {
    telefon: '+49 (0)176 1234567', vorname: ' Eva ', nachname: ' Test ',
    adresse: ' Hauptstr. 7 ', plz: '10115', ort: 'Berlin', bezirk: 'Mitte', lang: 'en',
    email: 'demo@example.invalid', geraet: 'Waschmaschine', marke: 'Bosch', nachricht: ' Pumpe defekt ',
    page_url: 'https://example.invalid/repair', utm_source: 'google', utm_medium: 'organic',
    utm_campaign: 'demo', extra: { custom: true }, source: 'Google Ads', status: 'erledigt'
  };
  assert.deepEqual(await saveEnquiry(env, raw), { ok: true });
  assert.equal(calls.length, 1);
  const { url, options, args } = calls[0];
  assert.equal(url, env.SUPABASE_URL + '/rest/v1/rpc/receive_enquiry');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.apikey, env.SUPABASE_SERVICE_KEY);
  assert.equal(options.headers.Authorization, 'Bearer ' + env.SUPABASE_SERVICE_KEY);
  assert.deepEqual(args.p_raw, raw);
  assert.equal(args.p_business, 'fixwerk');
  assert.deepEqual(args.p_customer, {
    name: 'Eva Test', phone: '+491761234567', email: raw.email, street: 'Hauptstr. 7',
    zip: '10115', city: 'Berlin', area: 'Mitte', language: 'en'
  });
  assert.deepEqual(args.p_job, {
    service: 'Waschmaschine', brand: 'Bosch', model: '', problem: 'Pumpe defekt', fee: 9.99, source: 'Website'
  });
});

test('the Fixwerk website field names map, and the page address is kept as page_url', () => {
  const fields = {
    name: 'Lena Fischer', phone: '030 1234567', address: 'Teltower Damm 5, Berlin',
    service: 'Geschirrspüler', appliance_brand: 'Miele', message: 'Läuft aus',
    _url: 'https://fixwerkserviceberlin.de/geschirrspueler-reparatur', lang: 'de', bezirk: 'Teltow'
  };
  const { p_customer, p_job, p_raw } = toEnquiry(fields);
  assert.equal(p_customer.street, fields.address);
  assert.equal(p_customer.phone, '+49301234567');
  assert.deepEqual([p_job.service, p_job.brand, p_job.problem, p_job.fee], ['Geschirrspüler', 'Miele', 'Läuft aus', 28.99]);
  assert.equal(p_raw.page_url, fields._url);
  assert.equal(p_raw._url, fields._url);
  assert.equal(fields.page_url, undefined, 'caller object stays untouched');
  const sb = toEnquiry({ ...valid, page_url: 'https://a.invalid/x', _url: 'https://b.invalid/y' });
  assert.equal(sb.p_raw.page_url, 'https://a.invalid/x');
});

test('unknown business, missing phone, honeypot and missing config never reach storage', async t => {
  const calls = mockDatabase(t);
  for (const [fields, business, error] of [
    [valid, 'unknown', 'Unknown business_id'],
    [valid, '__proto__', 'Unknown business_id'],
    [{ name: 'Nur Mail', email: 'a@example.invalid' }, 'fixwerk', 'Valid phone required'],
    [{ ...valid, phone: '   ' }, 'fixwerk', 'Valid phone required'],
    [{ ...valid, phone: 'abc' }, 'fixwerk', 'Valid phone required'],
    [{ ...valid, extra: 'a'.repeat(65536) }, 'fixwerk', 'Payload too large']
  ]) {
    assert.deepEqual(await saveEnquiry(env, fields, business), { ok: false, error });
  }
  assert.deepEqual(await saveEnquiry(env, { ...valid, _honey: 'spam' }), { ok: true });
  assert.deepEqual(await saveEnquiry(env, { ...valid, 'bot-field': 'x' }), { ok: true });
  assert.deepEqual(await saveEnquiry({}, valid), { ok: false, error: 'Service unavailable' });
  assert.deepEqual(await saveEnquiry({ ...env, SUPABASE_URL: 'http://test.invalid' }, valid),
    { ok: false, error: 'Service unavailable' });
  assert.equal(calls.length, 0);
});

test('a click id or Google CPC selects Google Ads, otherwise Website', () => {
  const source = fields => toEnquiry({ ...valid, ...fields }).p_job.source;
  assert.equal(source({ gclid: 'click-id' }), 'Google Ads');
  assert.equal(source({ gbraid: 'ios-click' }), 'Google Ads');
  assert.equal(source({ _url: 'https://fixwerkserviceberlin.de/ofen?gclid=abc' }), 'Google Ads');
  assert.equal(source({ utm_source: ' Google ', utm_medium: 'CPC' }), 'Google Ads');
  assert.equal(source({ utm_source: 'google', utm_medium: 'organic' }), 'Website');
  assert.equal(source({}), 'Website');
});

test('form data keeps repeated fields, and a second business uses its own ID', async t => {
  const calls = mockDatabase(t);
  const form = new FormData();
  for (const [key, value] of Object.entries(valid)) form.append(key, value);
  form.append('service', 'Backofen');
  form.append('service', 'Trockner');
  await saveEnquiry(env, form);
  await saveEnquiry(env, new URLSearchParams({ tel: '0221 9876543' }), 'plumber');
  assert.deepEqual(calls[0].args.p_raw.service, ['Backofen', 'Trockner']);
  assert.equal(calls[0].args.p_job.service, 'Backofen');
  assert.equal(calls[1].args.p_business, 'plumber');
  assert.equal(calls[1].args.p_customer.phone, '+492219876543');
  assert.equal(calls[1].args.p_job.fee, null);
});

test('duplicate acknowledgement, bounded fields and new-style secret keys', async t => {
  const calls = mockDatabase(t, { ok: true, duplicate: true });
  const key = { ...env, SUPABASE_SERVICE_KEY: 'sb_secret_' + crypto.randomUUID() };
  assert.deepEqual(await saveEnquiry(key, { ...valid, message: 'A'.repeat(4010) }), { ok: true, duplicate: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(calls[0].args.p_job.problem.length, 4000);
  assert.equal(calls[0].args.p_raw.message.length, 4010);
});

test('database errors are never echoed and never throw', async t => {
  const stub = t.mock.method(globalThis, 'fetch', async () => { throw new Error('private data'); });
  const failed = { ok: false, error: 'Enquiry could not be saved' };
  assert.deepEqual(await saveEnquiry(env, valid), failed);
  stub.mock.mockImplementation(async () => new Response('{"message":"private"}', { status: 401 }));
  assert.deepEqual(await saveEnquiry(env, valid), failed);
  stub.mock.mockImplementation(async () => Response.json({ ok: true, private: 'data' }));
  assert.deepEqual(await saveEnquiry(env, valid), { ok: true });
});

test('the website module stays in sync with the app and has no imports', async () => {
  const expected = Object.fromEntries(Object.entries(businesses).map(([id, business]) =>
    [id, business.areas.filter(area => area.fee != null).map(area => [area.fee, area.places])]));
  assert.deepEqual(areaFees, expected);
  for (const input of ['0176 1234567', '+49 (0)30 123456', '0049 221 9876543', '491761234567',
    '+43 1 234567', '12', 'abc', '', '0176-123/45.67', '+490301234567']) {
    assert.equal(websitePhone(input), normalizePhone(input), input);
  }
  const source = await readFile(new URL('../website/planer-enquiry.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /^\s*import\s/m);
});
