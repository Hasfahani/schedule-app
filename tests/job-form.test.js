import test from 'node:test';
import assert from 'node:assert/strict';
import { openData } from '../js/data.js';
import { businesses } from '../js/businesses.js';
import { checkContact } from '../js/lib/phone.js';
import { address, formRecords, formValues, jobNotes, notesChange, manualSource } from '../js/lib/job-form.js';
import { toEnquiry } from '../website/planer-enquiry.js';

function demo(business = '') {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  return openData(new URLSearchParams(business && 'demo=1&business=' + business), storage, false).data;
}

const hidden = ['brand', 'model', 'fee', 'source', 'done_by', 'partner_name', 'area', 'language'];

test('The form saves with only a name and a phone, as a new enquiry with defaults', async () => {
  for (const business of ['fixwerk', 'plumber']) {
    const data = demo(business);
    const { job, customer } = formRecords({}, undefined, { name: ' Eva Test ', phone: '0176 1234567' }, null);
    assert.doesNotThrow(() => checkContact(customer));
    const saved = await data.saveJob(job, customer);
    const stored = (await data.listCustomers()).find(c => c.id === saved.customer_id);
    assert.equal(stored.name, 'Eva Test');
    assert.equal(stored.phone, '+491761234567');
    assert.equal(stored.language, 'de');
    assert.equal(saved.status, 'neu');
    assert.equal(saved.source, manualSource);
    assert.deepEqual([saved.fee, saved.model, saved.brand, saved.done_by, saved.partner_name],
      [null, '', '', 'selbst', '']);
    assert.deepEqual([saved.appointment_date, saved.slot_start, saved.problem, saved.work_notes], [null, null, '', '']);
  }
});

test('A name alone is not enough, and a picked time makes the new job planned', async () => {
  assert.throws(() => checkContact(formRecords({}, undefined, { name: 'Eva' }, null).customer), /Telefonnummer/);
  const time = { appointment_date: '2040-06-05', slot_start: '15:00', slot_end: '18:00' };
  const { job } = formRecords({}, undefined, { name: 'Eva', phone: '0176 1234567' }, time);
  assert.equal(job.status, 'geplant');
  assert.equal(job.slot_end, '18:00');
});

test('Editing an older job never sends or changes model, fee, brand, source or partner', async () => {
  const data = demo();
  const old = await data.saveJob({ service: 'Backofen', brand: 'Neff', model: 'B57CR22N0', fee: 28.99,
    source: 'Google Ads', done_by: 'partner', partner_name: 'Kältetechnik Nord', problem: 'Heizt nicht' },
  { name: 'Kurt Alt', phone: '0171 2345678', area: 'Potsdam', language: 'en' });
  const customer = (await data.listCustomers()).find(c => c.id === old.customer_id);
  const values = { ...formValues(businesses.fixwerk, old, customer), service: 'Herd/Kochfeld' };
  const { job, customer: contact } = formRecords(old, customer.id, values, null);
  for (const key of hidden) {
    assert.equal(key in job, false, key);
    assert.equal(key in contact, false, key);
  }
  const saved = await data.saveJob(job, contact);
  assert.deepEqual([saved.service, saved.brand, saved.model, saved.fee, saved.source, saved.done_by, saved.partner_name],
    ['Herd/Kochfeld', 'Neff', 'B57CR22N0', 28.99, 'Google Ads', 'partner', 'Kältetechnik Nord']);
  assert.equal(saved.problem, 'Heizt nicht');
  const after = (await data.listCustomers()).find(c => c.id === customer.id);
  assert.deepEqual([after.area, after.language], ['Potsdam', 'en']);
});

test('Problem and work notes show as one Notizen text and save back as one', () => {
  const job = { problem: 'Pumpt nicht ab', work_notes: 'Pumpe getauscht' };
  assert.equal(jobNotes(job), 'Pumpt nicht ab\n\nPumpe getauscht');
  assert.equal(jobNotes({ problem: 'Gleich', work_notes: 'Gleich' }), 'Gleich');
  assert.equal(jobNotes({ problem: null }), '');
  assert.deepEqual(notesChange(job, ' Pumpt nicht ab\n\nPumpe getauscht '), {});
  assert.deepEqual(notesChange(job, 'Pumpt nicht ab\n\nPumpe getauscht, Filter gereinigt'),
    { problem: 'Pumpt nicht ab\n\nPumpe getauscht, Filter gereinigt', work_notes: '' });
  assert.deepEqual(notesChange({}, ''), {});
});

test('A new customer starts in the business city, an existing one keeps an empty city', () => {
  assert.equal(formValues(businesses.fixwerk).city, 'Berlin');
  assert.equal(formValues(businesses.plumber).city, 'Köln');
  assert.equal(formValues(businesses.fixwerk, {}, { id: 'c1', name: 'Ohne Ort', city: '' }).city, '');
});

test('A website enquiry still shows name, phone, address and notes', async () => {
  const data = demo();
  const { p_customer, p_job, p_raw } = toEnquiry({
    vorname: 'Lena', nachname: 'Fischer', telefon: '030 1234567', adresse: 'Teltower Damm 5',
    plz: '14169', ort: 'Berlin', bezirk: 'Steglitz-Zehlendorf', geraet: 'Geschirrspüler',
    marke: 'Miele', nachricht: 'Läuft aus', page_url: 'https://fixwerkserviceberlin.de/geschirrspueler'
  });
  // The demo adapter stores it the way receive_enquiry does.
  const job = await data.saveJob({ ...p_job, raw_enquiry: p_raw }, p_customer);
  const customer = (await data.listCustomers()).find(c => c.id === job.customer_id);
  assert.equal(job.source, 'Website');
  assert.equal(job.status, 'neu');
  const shown = formValues(businesses.fixwerk, job, customer);
  assert.deepEqual(shown, {
    name: 'Lena Fischer', phone: '030 123 45 67', street: 'Teltower Damm 5', zip: '14169', city: 'Berlin',
    email: '', service: 'Geschirrspüler', notes: 'Läuft aus'
  });
  assert.equal(address(customer), 'Teltower Damm 5, 14169 Berlin, Steglitz-Zehlendorf');
  assert.equal(jobNotes(job), 'Läuft aus');
});
