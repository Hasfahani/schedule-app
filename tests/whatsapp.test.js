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
    zip: '10405', city: 'Berlin', floor: '', house: '', bell: '', service: 'Waschmaschine', notes: text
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
    name: '', phone: '', email: '', street: '', zip: '', city: '', floor: '', house: '', bell: '', service: '', notes: ''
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

test('More ways a customer gives their name', () => {
  const name = text => parseMessage(fixwerk, text).name;
  assert.equal(name('Frau Schmidt, Hauptstraße 5. Backofen geht nicht.'), 'Frau Schmidt');
  assert.equal(name('Hallo, Ahmed hier. Waschmaschine kaputt'), 'Ahmed');
  assert.equal(name('Emine Yıldız hier, der Trockner wird nicht warm'), 'Emine Yıldız');
  assert.equal(name('Name: Łukasz Nowak\nTel 0176 12345678'), 'Łukasz Nowak');
  assert.equal(name('Die Waschmaschine leckt.\nAnna Becker'), 'Anna Becker');
  assert.equal(name('Hier ist Herr Becker, Spülmaschine läuft aus'), 'Herr Becker');
});

test('Greetings, thanks, places and appliances are never taken as a name', () => {
  const name = text => parseMessage(fixwerk, text).name;
  assert.equal(name('Hallo Herr Techniker, mein Ofen ist kaputt'), '');
  assert.equal(name('Guten Tag Frau Meier, kommen Sie morgen?'), '');
  assert.equal(name('Die Waschmaschine leckt.\nVielen Dank'), '');
  assert.equal(name('Bitte morgen kommen.\nBerlin Mitte'), '');
  assert.equal(name('Bitte schnell.\nBosch Waschmaschine'), '');
  assert.equal(name('Waschmaschine hier kaputt'), '');
});

test('Addresses written the quick way: Str without a dot, a comma before the city, a postcode alone', () => {
  const pick = text => { const r = parseMessage(fixwerk, text); return [r.street, r.zip, r.city]; };
  assert.deepEqual(pick('Address:\n\nBernauer Str 7, 13355, Berlin'), ['Bernauer Str 7', '13355', 'Berlin']);
  assert.deepEqual(pick('Hauptstr 5, 12043 Berlin'), ['Hauptstr 5', '12043', 'Berlin']);
  assert.deepEqual(pick('Adresse: Karl-Marx-Str. 12a,\n12043,Berlin'), ['Karl-Marx-Str. 12a', '12043', 'Berlin']);
  assert.deepEqual(pick('Sonnenallee 112, 12045'), ['Sonnenallee 112', '12045', '']);
  // A five-digit number that is no Berlin postcode, or part of a phone number, is not taken.
  assert.deepEqual(pick('Fehlercode 99999, Tel 0176 12345678'), ['', '', '']);
  assert.equal(parseMessage(fixwerk, 'Ich bin am Strand, 0176 1234567').street, '');
});

test('Two typical chats: floor, doorbell and name are found', () => {
  const marco = parseMessage(fixwerk, 'Address:\n\nBernauer Str 7, 13355, Berlin\nName: Marco Santos\nFloor: 1 OG');
  assert.deepEqual([marco.name, marco.street, marco.zip, marco.floor], ['Marco Santos', 'Bernauer Str 7', '13355', '1. OG']);
  const sharma = parseMessage(fixwerk, 'Hallo !\nAddress : Beispielstraße 13\nBell Name :Sharma\n' +
    'Please give me an appointment on Monday .\nThanks a lot');
  // "Bell Name" is the doorbell; with no other name it is also the best guess for the name.
  assert.deepEqual([sharma.street, sharma.bell, sharma.name], ['Beispielstraße 13', 'Sharma', 'Sharma']);
  assert.equal(parseMessage(fixwerk, 'Ahmed Yilmaz hier, Klingel: Yilmaz/Kaya').name, 'Ahmed Yilmaz');
});

test('Floors are written many ways and saved one way', () => {
  const floor = text => parseMessage(fixwerk, text).floor;
  assert.equal(floor('3. Etage'), '3. OG');
  assert.equal(floor('wohne im 2. Stock'), '2. OG');
  assert.equal(floor('Etage: 4'), '4. OG');
  assert.equal(floor('2nd floor'), '2. OG');
  assert.equal(floor('1OG links'), '1. OG');
  assert.equal(floor('Erdgeschoss'), 'EG');
  assert.equal(floor('EG rechts'), 'EG');
  assert.equal(floor('Etage 0'), 'EG');
  assert.equal(floor('DG'), 'DG');
  assert.equal(floor('3. etage links'), '3. OG');
  assert.equal(floor('1.og'), '1. OG');
  assert.equal(floor('Hauptstr 12 OG 3'), '3. OG');
  // Times, postcodes and house numbers are no floors.
  assert.equal(floor('Sonnenallee 112, 12045 Berlin, ab 14 Uhr'), '');
});

test('Vorderhaus, Hinterhaus and Seitenflügel, also as VH, HH and SF', () => {
  const house = text => parseMessage(fixwerk, text).house;
  assert.equal(house('3. OG, HH'), 'Hinterhaus');
  assert.equal(house('VH 2. Stock'), 'Vorderhaus');
  assert.equal(house('Seitenflügel links'), 'Seitenflügel');
  assert.equal(house('im hinterhaus'), 'Hinterhaus');
  assert.equal(house('Hinter Haus, 1. OG'), 'Hinterhaus');
  assert.equal(house('back building, 2nd floor'), 'Hinterhaus');
  assert.equal(house('Ich hh das'), '');
});

test('The doorbell needs a label with a colon or "bei … klingeln"', () => {
  const bell = text => parseMessage(fixwerk, text).bell;
  assert.equal(bell('Klingel: Müller/Schmidt'), 'Müller/Schmidt');
  assert.equal(bell('Klingelschild: Nowak.'), 'Nowak');
  assert.equal(bell('Bitte bei Weber klingeln'), 'Weber');
  assert.equal(bell('einfach klingeln bei Özdemir'), 'Özdemir');
  assert.equal(bell('Die Klingel geht nicht, bitte anrufen'), '');
});

test('A copied chat that starts with the business keeps the customer\'s messages', () => {
  const chat = '[26.12.26, 14:51] Fixwerk: Hallo, Fixwerk hier. Schicken Sie uns Ihre Daten.\n' +
    '[26.12.26, 14:52] +49 176 12345678: Address : Beispielstraße 13\nBell Name :Sharma\n' +
    '[26.12.26, 14:53] Fixwerk: Danke! Wir kommen Montag.';
  const found = parseMessage(fixwerk, chat);
  assert.equal(found.phone, '+4917612345678');
  assert.equal(found.street, 'Beispielstraße 13');
  assert.equal(found.bell, 'Sharma');
  assert.equal(found.notes.includes('Wir kommen'), false);
  // With an unknown own name, the side with the details is the customer.
  const other = '[26.12.26, 12:59] Chef: Hi we need your name please\n' +
    '[26.12.26, 13:06] Marco: Name: Marco Santos\nFloor: 1 OG';
  assert.deepEqual([parseMessage(fixwerk, other).name, parseMessage(fixwerk, other).floor], ['Marco Santos', '1. OG']);
});

test('A name without a label, above or before the street, is found', () => {
  const name = text => parseMessage(fixwerk, text).name;
  const letter = 'Hey, here are the details:\n\nPeter Beispiel\nBernauer Straße 7\n13355 Berlin\nGermany';
  const found = parseMessage(fixwerk, letter);
  assert.deepEqual([found.name, found.street, found.zip, found.city], ['Peter Beispiel', 'Bernauer Straße 7', '13355', 'Berlin']);
  assert.equal(name('Anna Maria Becker, Sonnenallee 112, 12045 Berlin'), 'Anna Maria Becker');
  assert.equal(name('[26.12.26, 13:20] Fixwerk: ' + letter), 'Peter Beispiel');
  assert.equal(name('Meine Adresse\nSonnenallee 112'), '');
  assert.equal(name('Guten Tag,\nSonnenallee 112'), '');
  assert.equal(name('Bosch Waschmaschine\nSonnenallee 112'), '');
  assert.equal(name('Berlin Mitte\nSonnenallee 112, 12045 Berlin'), '');
});

test('The same address is read however WhatsApp copies it', () => {
  const text = 'Hey, here are the details:\n\nPeter Beispiel\nBernauer Straße 7\n13355 Berlin\nGermany';
  const copies = [text, text.replace(/\n/g, '\r\n'), text.replace(/ /g, '\u00a0'), text.replace(/\n/g, '\n\u200e'),
    text.replace(/\n/g, '\u2028'), text.normalize('NFD'), text.replace(/\n+/g, ' '),
    '[13:20, 26.12.2026] Fixwerk: ' + text, '[1:20 PM, 12/26/2026] Chef: ' + text, '\u200e[26.12.26, 13:20:05] Chef: ' + text];
  for (const copy of copies) {
    const found = parseMessage(fixwerk, copy);
    assert.deepEqual([found.name, found.street, found.zip, found.city],
      ['Peter Beispiel', 'Bernauer Straße 7', '13355', 'Berlin'], JSON.stringify(copy));
  }
  const web = parseMessage(fixwerk, '[13:20, 26.12.2026] Fixwerk: Ihre Adresse?\n[13:21, 26.12.2026] +49 176 12345678: Sonnenallee 112');
  assert.deepEqual([web.phone, web.notes], ['+4917612345678', 'Sonnenallee 112']);
});
