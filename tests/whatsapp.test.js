import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMessage } from '../js/lib/whatsapp.js';
import { businesses } from '../js/businesses.js';

const { fixwerk, plumber } = businesses;

test('A plain message gives phone, street, postcode, city, appliance and notes', () => {
  const text = 'Hallo, meine Waschmaschine von Bosch pumpt nicht mehr ab.\n' +
    'Adresse: Kollwitzstraße 38, 10405 Berlin. Tel. 0176 1234 5678\nViele Grüße\nAnna Becker';
  assert.deepEqual(parseMessage(fixwerk, text), {
    name: 'Anna Becker', phone: '+4917612345678', email: '', street: 'Kollwitzstraße 38',
    zip: '10405', city: 'Berlin', service: 'Waschmaschine', notes: text
  });
});

test('Copied iPhone chat lines give the sender as name or phone, and only their text', () => {
  const named = '[21.12.26, 14:03] Lena Fischer: Guten Tag, unsere Spülmaschine läuft aus.\n' +
    '[21.12.26, 14:05] Fixwerk: Gern, wo wohnen Sie?\n' +
    '[21.12.26, 14:06] Lena Fischer: Teltower Damm 5, 14169 Berlin';
  const a = parseMessage(fixwerk, named);
  assert.equal(a.name, 'Lena Fischer');
  assert.equal(a.service, 'Geschirrspüler');
  assert.equal(a.street, 'Teltower Damm 5');
  assert.equal(a.notes, 'Guten Tag, unsere Spülmaschine läuft aus.\nTeltower Damm 5, 14169 Berlin');
  const unsaved = parseMessage(fixwerk, '[21.12.26, 09:14:22] +49 152 98765432: Backofen heizt nicht');
  assert.deepEqual([unsaved.name, unsaved.phone, unsaved.service], ['', '+4915298765432', 'Backofen']);
});

test('Android chat lines work too', () => {
  const a = parseMessage(fixwerk, '21.12.26, 14:03 - Kurt Alt: Trockner wird nicht warm. Karl-Marx-Allee 12a');
  assert.deepEqual([a.name, a.service, a.street], ['Kurt Alt', 'Trockner', 'Karl-Marx-Allee 12a']);
});

test('Postcodes, dates and times are never taken as a phone number', () => {
  const a = parseMessage(fixwerk, 'Am 23.12.2026 um 15:30 in 12043 Berlin, Hermannstr. 23. Herd geht nicht.');
  assert.equal(a.phone, '');
  assert.deepEqual([a.street, a.zip, a.city, a.service], ['Hermannstr. 23', '12043', 'Berlin', 'Herd/Kochfeld']);
  const b = parseMessage(fixwerk, 'Nummer 0176 1234567 12043 Berlin');
  assert.equal(b.phone, '+491761234567');
});

test('The first appliance mentioned wins, and BORA means the hob with extractor', () => {
  assert.equal(parseMessage(fixwerk, 'Unser BORA Kochfeld zieht nicht mehr ab').service, 'Kochfeld mit Abzug');
  assert.equal(parseMessage(fixwerk, 'Kochfeld mit Abzug defekt').service, 'Kochfeld mit Abzug');
  assert.equal(parseMessage(fixwerk, 'my dishwasher is broken, the washer is fine').service, 'Geschirrspüler');
  assert.equal(parseMessage(fixwerk, 'LG Waschmaschine piept').name, '');
  assert.equal(parseMessage(fixwerk, 'ich bin morgen ab 10 zu Hause').name, '');
  assert.equal(parseMessage(plumber, 'Toilette verstopft, bitte schnell').service, 'Verstopfung');
});

test('An email is found, nothing is invented, and empty text stays empty', () => {
  const a = parseMessage(fixwerk, 'Bitte melden: eva.test@example.invalid');
  assert.equal(a.email, 'eva.test@example.invalid');
  assert.deepEqual(parseMessage(fixwerk, ''), {
    name: '', phone: '', email: '', street: '', zip: '', city: '', service: '', notes: ''
  });
  assert.equal(parseMessage(fixwerk, 'Die Maschine ist kaputt').service, '');
});

test('"Hallo, hier ist …" gives the name, the rest of the message fills the form', () => {
  const a = parseMessage(fixwerk, 'Hallo, hier ist Ahmed Yilmaz. Meine Waschmaschine pumpt nicht ab.\n' +
    'Adresse: Sonnenallee 112, 12045 Berlin. Tel 0176 12345678. Geht morgen?');
  assert.deepEqual([a.name, a.phone, a.street, a.zip, a.city, a.service],
    ['Ahmed Yilmaz', '+4917612345678', 'Sonnenallee 112', '12045', 'Berlin', 'Waschmaschine']);
  assert.equal(parseMessage(fixwerk, 'Hallo, hier ist die Adresse: Sonnenallee 112').name, '');
});
