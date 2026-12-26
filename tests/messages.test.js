import test from 'node:test';
import assert from 'node:assert/strict';
import { businesses } from '../js/businesses.js';
import { parseMessage } from '../js/lib/whatsapp.js';

// Made-up messages the way customers write them, and what the form must show.
// Only listed fields are compared; '' means the field must stay empty.
const cases = [
  ['peter beispiel\nbernauer straße 7\n13355 berlin', { name: 'Peter Beispiel', street: 'Bernauer Straße 7', zip: '13355', city: 'Berlin' }],
  ['name: peter beispiel, adresse: sonnenallee 112, 12045 berlin', { name: 'Peter Beispiel', street: 'Sonnenallee 112', zip: '12045', city: 'Berlin' }],
  ['PETER BEISPIEL\nSONNENALLEE 112\n12045 BERLIN', { name: 'Peter Beispiel', street: 'Sonnenallee 112', zip: '12045', city: 'Berlin' }],
  ['Unter den Linden 5, 10117 Berlin', { street: 'Unter den Linden 5', zip: '10117', name: '' }],
  ['Am Treptower Park 12\n12435 Berlin\nEva Klein', { street: 'Am Treptower Park 12', name: 'Eva Klein' }],
  ['An der Wuhlheide 20a, 12459', { street: 'An der Wuhlheide 20a', zip: '12459', name: '' }],
  ['Straße des 17. Juni 135, 10623 Berlin', { street: 'Straße des 17. Juni 135', zip: '10623' }],
  ['Alt-Moabit 90, 10559 Berlin', { street: 'Alt-Moabit 90', zip: '10559' }],
  ['Karl-Marx-Straße 12-14, 12043 Berlin', { street: 'Karl-Marx-Straße 12-14', zip: '12043' }],
  ['Karl Marx Str. 12 A, 12043 Berlin', { street: 'Karl Marx Str. 12 A', zip: '12043' }],
  ['Sonnenallee Nr. 112, 12045 Berlin', { street: 'Sonnenallee 112', zip: '12045' }],
  ['Adresse: Kottbusser Tor 3, 10999 Berlin', { street: 'Kottbusser Tor 3', zip: '10999' }],
  ['Address: Moritzburg 8, 10999 Berlin', { street: 'Moritzburg 8', zip: '10999' }],
  ['Prenzlauer Allee 200 12, 10405 Berlin', { zip: '10405' }],
  ['Berlin 13355, Bernauer Str. 7', { street: 'Bernauer Str. 7', zip: '13355', city: 'Berlin' }],
  ['D-13355 Berlin, Bernauer Str. 7', { street: 'Bernauer Str. 7', zip: '13355', city: 'Berlin' }],
  ['Vorname: Eva\nNachname: Klein\nStraße: Sonnenallee 112\nPLZ: 12045\nOrt: Berlin\nEtage: 3\nKlingel: Klein\nTelefon: 0176 12345678',
    { name: 'Eva Klein', street: 'Sonnenallee 112', zip: '12045', city: 'Berlin', floor: '3. OG', bell: 'Klein', phone: '+4917612345678' }],
  ['Name - Eva Klein\nStr - Sonnenallee 112', { name: 'Eva Klein', street: 'Sonnenallee 112' }],
  ['My name is Eva Klein and my washing machine is broken. I live at Sonnenallee 112, 12045 Berlin, third floor, back house', { name: 'Eva Klein', street: 'Sonnenallee 112', floor: '3. OG', house: 'Hinterhaus', service: 'Waschmaschine' }],
  ["Hi, I'm Eva Klein. My dryer is not heating", { name: 'Eva Klein', service: 'Trockner' }],
  ['Hi this is Eva, the dishwasher leaks', { name: 'Eva', service: 'Geschirrspüler' }],
  ['Hallo mein Name ist eva klein, Spülmaschine defekt', { name: 'Eva Klein', service: 'Geschirrspüler' }],
  ['Ich heisse Eva Klein und mein Herd geht nicht', { name: 'Eva Klein', service: 'Herd/Kochfeld' }],
  ['Hallo, ich bin Zuhause ab 14 Uhr. Waschmachine kaputt', { name: '', service: 'Waschmaschine' }],
  ['Meine Waschmaschiene schleudert nicht', { service: 'Waschmaschine', name: '' }],
  ['LG\nEva Klein', { name: 'Eva Klein' }],
  ['Backofen heizt nicht. Mit freundlichen Grüßen\nEva Klein\n0176/12345678', { name: 'Eva Klein', phone: '+4917612345678', service: 'Backofen' }],
  ['Danke und viele Grüße, Familie Klein', { name: 'Familie Klein' }],
  ['Dr. Eva Klein\nSonnenallee 112', { name: 'Dr. Eva Klein' }],
  ['Eva von Klein\nSonnenallee 112', { name: 'Eva von Klein' }],
  ['Sonnenallee 112, 2. Hinterhof, 4.OG rechts, bei Klein klingeln', { floor: '4. OG', house: 'Hinterhaus', bell: 'Klein' }],
  ['Sonnenallee 112, Hochparterre, Vorderhaus. Klingelt bitte bei Klein', { floor: 'Hochparterre', house: 'Vorderhaus', bell: 'Klein' }],
  ['Sonnenallee 112, dritter Stock, Klingel Klein', { floor: '3. OG', bell: 'Klein' }],
  ['Please ring at Klein, ground floor', { bell: 'Klein', floor: 'EG' }],
  ['Kein Aufzug, ganz oben im 5ten Stock', { floor: '5. OG' }],
  ['Tel.: 0176-123 456 78, Mail: eva@example.com', { phone: '+4917612345678', email: 'eva@example.com', name: '' }],
  ['Meine Nummer ist +49 (0)176 12345678', { phone: '+4917612345678' }],
  ['0049 176 12345678 eva klein', { phone: '+4917612345678' }],
  ['Fehler E18 bei Bosch Geschirrspüler, Kauf 12.05.2020, Rechnung 482913', { service: 'Geschirrspüler', phone: '', zip: '', street: '', name: '', floor: '' }],
  ['3.og hh, klingel: klein', { floor: '3. OG', house: 'Hinterhaus', bell: 'Klein' }],
  ['*Eva Klein*\n(030) 1234567\nSonnenallee 112', { name: 'Eva Klein', phone: '+49301234567', street: 'Sonnenallee 112' }],
  ['Eva Klein Karl Marx Str 5 12043 Berlin', { name: 'Eva Klein', street: 'Karl Marx Str 5', zip: '12043' }],
  ['Eva Klein, Am Markt 2, 14467 Potsdam', { name: 'Eva Klein', street: 'Am Markt 2', zip: '14467', city: 'Potsdam' }],
  ['Ringstraße 3\n16321 Rüdnitz\n0176 12345678\nEva Klein', { name: 'Eva Klein', street: 'Ringstraße 3', zip: '16321', city: 'Rüdnitz', phone: '+4917612345678' }],
  ['Prenzlauer Berg\nSonnenallee 112', { name: '' }],
  ['The washing mashine is broken since Monday, can you come during 10 to 12?', { service: 'Waschmaschine', street: '', name: '' }],
  ['Die Klingel ist kaputt, bitte anrufen: 0176 12345678', { bell: '', name: '', phone: '+4917612345678' }],
  ['Am Montag 12 Uhr oder am Dienstag 14, geht das?', { street: '', floor: '', name: '' }],
  ['Guten Tag Herr Techniker, unsere Spülmaschine pumpt nicht ab. Wir wohnen in der Wilmersdorfer Str. 45, 10627 Berlin im 3. OG. Gruß Maria Lehmann, 0151 23456789',
    { name: 'Maria Lehmann', street: 'Wilmersdorfer Str. 45', zip: '10627', floor: '3. OG', phone: '+4915123456789', service: 'Geschirrspüler' }],
  ['Oven not working. Address is Torstraße 88, 10119. Name on bell: Rossi. 4th floor, front house. Thanks, Luca Rossi',
    { street: 'Torstraße 88', zip: '10119', floor: '4. OG', house: 'Vorderhaus', bell: 'Rossi', service: 'Backofen' }],
  ['moin, trockner macht komische geräusche. jana vogt, seestr. 14, 13353 berlin, 0170 9876543',
    { name: 'Jana Vogt', street: 'Seestr. 14', zip: '13353', city: 'Berlin', phone: '+491709876543', service: 'Trockner' }],
  ['Fatima El Amrani\nHermannplatz 4\n10967 Berlin\nKlingelname El Amrani', { name: 'Fatima El Amrani', street: 'Hermannplatz 4', bell: 'El Amrani' }],
  ['Wohnung 34, 7. Stock, Landsberger Allee 180 b, 10369 Berlin, klingel bitte bei Nguyen Thi',
    { street: 'Landsberger Allee 180 b', floor: '7. OG', bell: 'Nguyen Thi' }],
  ['Its for my mother, Helga Braun, Kurfürstendamm 210, 10719 Berlin. Her number is 0172 5556677',
    { name: 'Helga Braun', street: 'Kurfürstendamm 210', phone: '+491725556677' }],
  ['Müller\nBadstr 5\n13357 Berlin', { name: 'Müller', street: 'Badstr 5', zip: '13357' }],
  ['Kunde: Frau Neumann\nTel: 030 / 987 65 43\nGreifswalder Straße 201\n2. Etage links', { name: 'Frau Neumann', phone: '+49309876543', floor: '2. OG' }],
  ['Hallo, können Sie mir sagen was die Anfahrt nach Spandau kostet?', { name: '', street: '', zip: '', city: '' }],
  ['Können Sie am Montag um 10 Uhr kommen? Was kostet das?', { name: '', street: '', zip: '', city: '', floor: '', bell: '' }]
];

for (const [text, expected] of cases) {
  test('Reads: ' + text.replace(/\n/g, ' / ').slice(0, 70), () => {
    const found = parseMessage(businesses.fixwerk, text);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map(key => [key, found[key]])), expected);
  });
}
