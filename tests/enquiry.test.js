import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/enquiry.js';

// Exercise the real HTTP handler. The SQL test checks the database side of the RPC.
const env = {
  FORM_SECRET: crypto.randomUUID(),
  SUPABASE_URL: 'https://test.invalid',
  SUPABASE_SERVICE_KEY: crypto.randomUUID()
};
const valid = { business_id: 'fixwerk', name: 'Test Kunde', phone: '0176 1234567' };

async function submit(data, { headers, method = 'POST', config = env } = {}) {
  const request = new Request('https://app.invalid/api/enquiry', {
    method,
    headers: {
      'X-Form-Secret': env.FORM_SECRET,
      ...(data?.constructor === Object ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    },
    body: data?.constructor === Object ? JSON.stringify(data) : data
  });
  const result = await onRequest({ request, env: config });
  assert.equal(result.headers.get('access-control-allow-origin'), null);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  return { status: result.status, body: await result.json() };
}

function mockDatabase(t, result = { ok: true }) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url: String(url), options, args: JSON.parse(options.body) });
    return Response.json(result);
  });
  return calls;
}

test('one RPC submits normalized customer, mapped job, and unchanged original JSON', async t => {
  const calls = mockDatabase(t);
  const raw = {
    business_id: 'fixwerk', telefon: '+49 (0)176 1234567', vorname: ' Eva ', nachname: ' Test ',
    adresse: ' Hauptstr. 7 ', plz: '10115', ort: 'Berlin', bezirk: 'Mitte', lang: 'en',
    email: 'demo@example.invalid', geraet: 'Waschmaschine', marke: 'Bosch', nachricht: ' Pumpe defekt ',
    page_url: 'https://example.invalid/repair', utm_source: 'google', utm_medium: 'organic',
    utm_campaign: 'demo', extra: { custom: true }, source: 'Google Ads', status: 'erledigt'
  };
  assert.deepEqual(await submit(raw), { status: 200, body: { ok: true } });
  assert.equal(calls.length, 1);
  const { url, options, args } = calls[0];
  assert.equal(url, env.SUPABASE_URL + '/rest/v1/rpc/receive_enquiry');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.apikey, env.SUPABASE_SERVICE_KEY);
  assert.equal(options.headers['X-Form-Secret'], undefined);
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

test('missing or wrong secret, unknown business, missing phone, malformed input and browsers never reach storage', async t => {
  const calls = mockDatabase(t);
  for (const [data, options, expected] of [
    [valid, { headers: { 'X-Form-Secret': '' } }, 401],
    [valid, { headers: { 'X-Form-Secret': crypto.randomUUID() } }, 401],
    [valid, { config: { ...env, FORM_SECRET: '' } }, 401],
    [{ ...valid, business_id: 'unknown' }, {}, 400],
    [{ ...valid, business_id: '__proto__' }, {}, 400],
    [{ business_id: 'fixwerk' }, {}, 400],
    [{ ...valid, phone: '   ' }, {}, 400],
    ['{', { headers: { 'Content-Type': 'application/json' } }, 400],
    [valid, { headers: { Origin: 'https://example.invalid' } }, 403],
    [valid, { headers: { 'Sec-Fetch-Site': 'same-origin' } }, 403],
    [undefined, { method: 'OPTIONS' }, 405],
    [undefined, { method: 'GET' }, 405],
    [{ ...valid, problem: 'a'.repeat(65536) }, {}, 413]
  ]) {
    const { status, body } = await submit(data, options);
    assert.equal(status, expected);
    assert.equal(body.ok, false);
    assert.deepEqual(Object.keys(body), ['ok', 'error']);
  }
  assert.deepEqual((await submit({ ...valid, _honey: 'spam' })).body, { ok: true });
  assert.equal(calls.length, 0);
});

test('gclid or Google CPC selects Google Ads, with multi-value form fields preserved', async t => {
  const calls = mockDatabase(t);
  const form = new FormData();
  for (const [key, val] of Object.entries(valid)) form.append(key, val);
  form.append('gclid', 'click-id');
  form.append('service', 'Backofen');
  form.append('service', 'Trockner');
  await submit(form);
  await submit(new URLSearchParams({ business_id: 'plumber', tel: '0221 9876543', utm_source: ' Google ', utm_medium: 'CPC' }));
  assert.equal(calls.length, 2);
  assert.ok(calls.every(({ args }) => args.p_job.source === 'Google Ads'));
  assert.deepEqual(calls[0].args.p_raw.service, ['Backofen', 'Trockner']);
  assert.equal(calls[1].args.p_customer.phone, '+492219876543');
});

test('duplicate acknowledgement and bounded fields, with no second database call', async t => {
  const calls = mockDatabase(t, { ok: true, duplicate: true });
  const { body } = await submit({ ...valid, message: 'A'.repeat(4010) });
  assert.deepEqual(body, { ok: true, duplicate: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].args.p_job.problem.length, 4000);
  assert.equal(calls[0].args.p_raw.message.length, 4010);
});

test('upstream diagnostics and unexpected fields are never echoed', async t => {
  const stub = t.mock.method(globalThis, 'fetch', async () => { throw new Error('private data'); });
  const { status, body } = await submit(valid);
  assert.equal(status, 502);
  assert.deepEqual(body, { ok: false, error: 'Enquiry could not be saved' });
  stub.mock.mockImplementation(async () => Response.json({ ok: true, private: 'data' }));
  assert.deepEqual((await submit(valid)).body, { ok: true });
});
