import test from 'node:test';
import assert from 'node:assert/strict';
import { openData } from '../js/data.js';
import { csv } from '../js/lib/export.js';

function setup() {
  const values = new Map();
  const storage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value)
  };
  const open = query => openData(new URLSearchParams(query), storage, false);
  return { storage, open, data: open('').data };
}

test('Fixwerk is the default, with separate storage, exports, IDs and resets', async () => {
  const { open, data } = setup();
  assert.equal(open('').businessId, 'fixwerk');
  assert.equal(open('business=constructor').businessId, 'fixwerk');
  const other = open('demo=1&business=plumber').data;
  const before = await other.exportAll();
  const c = await data.saveCustomer({ name: 'Max', phone: '0176 1234567' });
  assert.equal((await data.findCustomerByPhone('0049 176 1234567')).id, c.id);
  await assert.rejects(() => data.saveCustomer({ name: 'Max', phone: '+49 (0)176 1234567' }));
  await assert.rejects(() => other.saveJob({ customer_id: c.id }));
  await data.resetDemo();
  assert.equal(await data.findCustomerByPhone(c.phone), undefined);
  assert.deepEqual(await other.exportAll(), before);
});

test('Email-only customers save without a phone and never block each other', async () => {
  const { data } = setup();
  const a = await data.saveCustomer({ name: 'Nur Mail', phone: '', email: 'a@example.invalid' });
  const b = await data.saveCustomer({ name: 'Auch Mail', phone: '', email: 'b@example.invalid' });
  assert.equal(a.phone, null);
  assert.notEqual(a.id, b.id);
  await assert.rejects(() => data.saveCustomer({ name: 'Leer', phone: '', email: '' }), /Telefonnummer oder E-Mail/);
  const later = await data.saveCustomer({ ...a, phone: '0176 7654321' });
  assert.equal(later.phone, '+491767654321');
  assert.equal(later.id, a.id);
});

test('Moving date, start or end clears reminders, unrelated edits keep them', async () => {
  const { data } = setup();
  const { id } = (await data.listJobs()).find(j => j.status === 'geplant');
  for (const change of [{ appointment_date: '2040-06-07' }, { slot_start: '07:45' }, { slot_end: '09:45' }]) {
    const reminder_sent_at = '2026-01-02T03:04:05Z';
    await data.saveJob({ id, reminder_sent_at });
    await data.saveJob({ id, work_notes: 'Test' });
    assert.equal((await data.getJob(id)).reminder_sent_at, reminder_sent_at);
    await data.saveJob({ id, ...change, reminder_sent_at });
    assert.equal((await data.getJob(id)).reminder_sent_at, null);
  }
});

test('No partial customer after failed booking or storage failure', async () => {
  const { data, storage } = setup();
  const before = await data.exportAll();
  const c = { name: 'Test', phone: '0171 1234567' };
  await assert.rejects(() => data.saveJob({ status: 'geplant' }, c));
  storage.setItem = () => { throw new Error('Quota'); };
  await assert.rejects(() => data.saveJob({}, c), /Browserspeicher/);
  assert.deepEqual(await data.exportAll(), before);
});

test('CSV escapes delimiters, newlines and spreadsheet formulas', () => {
  const text = csv([{ name: 'A;"B"\nC', notes: '=1+2' }]);
  assert.ok(text.includes('"A;""B""\nC"'));
  assert.ok(text.includes('"\u0027=1+2"'));
});
