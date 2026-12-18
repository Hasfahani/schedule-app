import test from 'node:test';
import assert from 'node:assert/strict';
import { localAdapter } from '../js/data-local.js';
import { openData, openLive, subscribeJobs } from '../js/data.js';
import { ConnectionError, result, supabaseAdapter } from '../js/data-supabase.js';

function fakeClient(tables = {}) {
  const calls = [];
  const writes = [];
  const bucket = {
    async upload(path, bytes, options) { writes.push({ path, bytes, options }); return {}; },
    async createSignedUrls(paths, lifetime) {
      return { data: paths.map(path => ({ path, signedUrl: 'signed/' + lifetime + '/' + path })) };
    }
  };
  return {
    calls, writes,
    storage: { from(name) { assert.equal(name, 'job-photos'); return bucket; } },
    from(table) {
      let rows = tables[table] || [];
      return {
        select() { return this; },
        eq(key, value) { rows = rows.filter(row => row[key] === value); return this; },
        order() { return this; },
        range(start, end) { return { data: rows.slice(start, end + 1) }; },
        maybeSingle() { return { data: rows[0] }; },
        insert(row) { rows.push(row); return this; },
        single() { return { data: rows.at(-1) }; }
      };
    },
    rpc(name, args) {
      assert.equal(name, 'save_job');
      calls.push(args);
      return { single: () => ({ data: args.p_job }) };
    }
  };
}

test('Configured mode ignores business switches until explicitly opened as a demo', () => {
  const open = query => openData(new URLSearchParams(query), {}, true);
  assert.deepEqual(open('business=plumber'), { demo: false });
  assert.equal(open('demo=1').businessId, 'fixwerk');
  assert.equal(open('demo=1&business=plumber').businessId, 'plumber');
});

test('Live identity requires a known profile and exposes the local interface without a live reset', async () => {
  const client = fakeClient({
    profiles: [{ user_id: 'a', business_id: 'plumber' }, { user_id: 'b', business_id: 'unknown' }]
  });
  const live = await openLive(client, 'a');
  assert.equal(live.businessId, 'plumber');
  assert.deepEqual(Object.keys(live.data).sort(), Object.keys(localAdapter('plumber', {})).sort());
  await assert.rejects(live.data.resetDemo, /Demo/);
  await assert.rejects(openLive(client, 'b'), /Betrieb/);
  await assert.rejects(openLive(client, 'c'), /Betrieb/);
});

test('Lists past the first page, normalizes customer phones and submits one combined edit', async () => {
  const customers = Array.from({ length: 1040 }, (_, id) => ({ id, business_id: 'fixwerk' }));
  customers.push({ business_id: 'plumber', phone: '+491761234567' });
  const client = fakeClient({ customers });
  const data = supabaseAdapter(client, 'fixwerk');
  assert.equal((await data.listCustomers()).length, 1040);
  assert.equal(await data.findCustomerByPhone('0176 1234567'), undefined);
  const c = await data.saveCustomer({ name: ' Tim ', phone: '0176 1234567', business_id: 'plumber' });
  assert.equal(c.business_id, 'fixwerk');
  assert.equal((await data.findCustomerByPhone('0176 1234567')).name, 'Tim');
  await data.saveJob({ service: 'Backofen' }, c);
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].p_customer.phone, '+491761234567');
  assert.equal(client.calls[0].p_job.service, 'Backofen');
});

test('Live date, start or end changes clear reminders, unrelated patches leave them untouched', async () => {
  const job = { business_id: 'fixwerk', id: 'a', appointment_date: '2040-03-03', slot_start: '08:00', slot_end: '10:00' };
  const data = supabaseAdapter(fakeClient({ jobs: [job] }), 'fixwerk');
  for (const change of [{ appointment_date: '2040-03-04' }, { slot_start: '09:00' }, { slot_end: null }]) {
    const saved = await data.saveJob({ id: job.id, ...change, reminder_sent_at: 'old' });
    assert.equal(saved.reminder_sent_at, null);
  }
  assert.ok(!('reminder_sent_at' in await data.saveJob({ id: job.id, work_notes: 'OK' })));
  assert.ok(!('reminder_sent_at' in await data.saveJob(job)));
});

test('Private JPEG uploads use the metadata ID and only expose signed URLs to the gallery', async () => {
  const client = fakeClient({ job_photos: [] });
  const data = supabaseAdapter(client, 'fixwerk');
  await assert.rejects(data.uploadPhoto('job', 'data:image/png;base64,AA=='));
  const photo = await data.uploadPhoto('job', 'data:image/jpeg;base64,/9j/2Q==');
  const upload = client.writes[0];
  assert.equal(upload.path, 'fixwerk/job/' + photo.id + '.jpg');
  assert.equal(upload.options.contentType, 'image/jpeg');
  assert.equal((await data.listPhotos())[0].path, 'signed/900/' + upload.path);
});

test('Realtime filters job inserts and updates, catches up after reconnect and unsubscribes', () => {
  const listeners = {};
  let status, removed, reloads = 0;
  const channel = {
    on(type, filter, callback) {
      assert.equal(type, 'postgres_changes');
      assert.equal(filter.table, 'jobs');
      assert.equal(filter.filter, 'business_id=eq.fixwerk');
      listeners[filter.event] = callback;
    },
    subscribe(callback) { status = callback; }
  };
  const client = { channel: () => channel, removeChannel: ch => { removed = ch; } };
  const stop = subscribeJobs(client, 'fixwerk', () => reloads++, () => {});
  status('SUBSCRIBED');
  listeners.INSERT({ new: { business_id: 'plumber' } });
  assert.equal(reloads, 1);
  listeners.INSERT({ new: { business_id: 'fixwerk' } });
  listeners.UPDATE({ new: { business_id: 'fixwerk' } });
  status('CHANNEL_ERROR');
  status('SUBSCRIBED');
  assert.equal(reloads, 4);
  stop();
  assert.equal(removed, channel);
});

test('Live failures use German errors without leaking database diagnostics', async () => {
  await assert.rejects(result({ error: { code: '23505', message: 'private' } }), /Telefonnummer/);
  await assert.rejects(result({ error: { message: 'private' }, status: 0 }), ConnectionError);
  await assert.rejects(result(Promise.reject(new Error('private'))), ConnectionError);
});
