import { normalizePhone, normalizeEmail } from './phone.js';

// Reads a copied WhatsApp message with simple rules, no AI. The technician always
// checks the filled form, so a missed field is typed by hand and nothing is guessed wildly.

// "[21.12.26, 14:03] Name: Text" (iPhone) or "21.12.26, 14:03 - Name: Text" (Android).
const header = /^\u200e?\[?(\d{1,2}[./]\d{1,2}[./]\d{2,4}),? (\d{1,2}:\d{2})(?::\d{2})?\]?(?: -)? ([^:]{1,60}): ?/;
const phonePattern = /(?:\+|00)\s?49[\s/-]*(?:\(0\)[\s/-]*)?[1-9][\d\s/-]{6,16}\d|\b0[1-9][\d\s/-]{6,16}\d/g;
const emailPattern = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}/i;
// "13355 Berlin" or "13355, Berlin"; a known postcode alone ("Sonnenallee 112, 12045") also counts.
const zipCity = /\b(\d{5})(?:,\s*|\s+)([A-ZÄÖÜ][a-zäöüß]+(?:[ -][A-ZÄÖÜ][a-zäöüß]+)*)/g;
// Words that follow a number but are no town: "Fehlercode 99999, Tel …".
const notTowns = new Set(['Tel', 'Telefon', 'Handy', 'Mobil', 'Uhr', 'Euro', 'Fehler', 'Code', 'Bitte', 'Danke', 'Mail', 'E']);
const zipAlone = /(?<![\d+])\b\d{5}\b(?![\d])/g;
// "Str" is often written without the dot: "Bernauer Str 7".
const suffix = 'straße|strasse|str\\.?|weg|allee|platz|damm|ring|gasse|ufer|chaussee|steig|pfad|zeile|markt|promenade';
const capital = suffix.replace(/(^|\|)(\w)/g, (_, bar, letter) => bar + letter.toUpperCase());
const street = new RegExp('([A-ZÄÖÜa-zäöü][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)*(?:' + suffix + '|[ -](?:' + capital +
  '))) ?(\\d{1,4} ?[a-zA-Z]?)(?![\\da-zA-Zäöüß])');
// A name is one or two capitalised words in any alphabet (Yıldız, Łukasz), maybe after Herr/Frau.
// Case matters: "ich bin morgen da" is no name, and LG is a brand, not a greeting.
const word = "\\p{Lu}[\\p{Ll}'’]+";
const person = `((?:Herr |Frau )?${word}(?:[ -]${word})?)`;
const namePatterns = [
  // "Hier ist …", "Mein Name ist …", "Viele Grüße …"
  new RegExp('(?:[Mm]ein [Nn]ame ist|[Hh]ier ist|[Ii]ch hei(?:ß|ss)e|[Ii]ch bin|[Mm]y name is|[Gg]rü(?:ß|ss)e|' +
    `[Gg]ruß|M[Ff][Gg]|[Rr]egards),?\\s+${person}`, 'u'),
  // "Name: Ahmed Yilmaz"
  new RegExp(`(?<!(?:[Bb]ell|[Kk]lingel|[Dd]oorbell)\\s?)\\b[Nn]ame\\s*:\\s*${person}`, 'u'),
  // "Hallo, Ahmed hier" at the start of a line.
  new RegExp(`^(?:(?:Hallo|Hi|Hey|Moin|Servus|Guten (?:Tag|Morgen|Abend))[,!.]?\\s+)?${person},? hier\\b`, 'mu'),
  // "Frau Schmidt", but not when greeting the technician ("Hallo Herr …").
  new RegExp(`(?<!(?:Hallo|Hi|Tag|Morgen|Abend|geehrter?|[Ll]iebe[r]?),?\\s)((?:Herr|Frau) ${word}(?:[ -]${word})?)`, 'u')
];
const notNames = new Set(['Danke', 'Dank', 'Vielen', 'Viele', 'Liebe', 'Beste', 'Grüße', 'Gruß', 'Bitte', 'Bis',
  'Hallo', 'Guten', 'Tag', 'Morgen', 'Abend', 'Schönen', 'Freundliche', 'Mit', 'Termin', 'Adresse', 'Tel',
  'Anschrift', 'Name', 'Mein', 'Meine', 'Neue', 'Die', 'Der', 'Das', 'Ich', 'Wir', 'Hello', 'Dear', 'Good', 'Thanks',
  'Thank', 'Best', 'Kind', 'Many', 'Address', 'My', 'The', 'Germany', 'Deutschland']);

// Floor: "Floor: 1 OG", "3. Etage", "im 2. Stock", "Etage 4", "2nd floor", "EG", "DG".
const floorNumbers = [
  /(?<![\d.,])\b(\d{1,2}) ?\.? ?(?:st|nd|rd|th)? ?(?:OG|Obergeschoss|Etage|Stock(?:werk)?|floor)\b/i,
  /\b(?:Etage|Stockwerk|Stock|floor|OG|Obergeschoss|Geschoss) ?[:.-]? ?(\d{1,2})\b(?![.,]\d)/i
];
const floorWords = [
  [/\b(?:EG|[Ee]rdgeschoss|Parterre|[Gg]round floor)\b/, 'EG'],
  [/\bHochparterre\b/, 'Hochparterre'],
  [/\b(?:DG|[Dd]achgeschoss)\b/, 'DG'],
  [/\b(?:UG|Untergeschoss|Souterrain|[Bb]asement)\b/, 'UG']
];
// Berlin buildings: VH, HH, SF. The short forms count only in capitals.
const housePatterns = [
  [/\b[Vv]order[ -]?[Hh]aus\b|\bVH\b|\b[Ff]ront (?:building|house)\b/, 'Vorderhaus'],
  [/\b[Hh]inter[ -]?[Hh]aus\b|\bHH\b|\b(?:[Bb]ack|[Rr]ear) (?:building|house)\b/, 'Hinterhaus'],
  [/\b[Ss]eitenflügel|\bSF\b|\b[Ss]ide wing\b/, 'Seitenflügel']
];
// Doorbell: "Klingel: Sharma", "Bell Name :Sharma", "bei Sharma klingeln". A label needs a colon,
// so "die Klingel geht nicht" is never read as a name.
const bellPatterns = [
  /(?:[Kk]lingel(?:schild|name)?|[Nn]ame (?:an|auf) der [Kk]lingel|[Dd]oor ?bell(?: ?[Nn]ame)?|[Bb]ell(?: ?[Nn]ame)?|[Nn]ame on (?:the )?(?:door)?bell) ?[:=–-] ?([^\n,;]+)/,
  new RegExp(`[Kk]lingeln (?:bei|an) (${word}(?:[ -]${word})?)`, 'u'),
  new RegExp(`\\bbei (${word}(?:[ -]${word})?) (?:klingeln|läuten)`, 'u')
];

function findFloor(message) {
  // Without the street, so "Hauptstr 12 OG 3" is the third floor, not the twelfth.
  const text = message.replace(street, ' ');
  for (const pattern of floorNumbers) {
    const number = pattern.exec(text)?.[1];
    if (number) return Number(number) === 0 ? 'EG' : Number(number) + '. OG';
  }
  return floorWords.find(([pattern]) => pattern.test(text))?.[1] || '';
}

const findHouse = text => housePatterns.find(([pattern]) => pattern.test(text))?.[1] || '';

function findBell(text) {
  for (const pattern of bellPatterns) {
    const found = pattern.exec(text)?.[1]?.replace(/[.!?]+$/, '').trim();
    if (found) return found.slice(0, 40);
  }
  return '';
}

function firstPhone(text) {
  for (const match of text.matchAll(phonePattern)) {
    // A number can run into a postcode ("0176 1234567 12043 Berlin"): drop trailing groups.
    const parts = match[0].split(/(?=[\s/-])/);
    for (let n = parts.length; n > 0; n--) {
      const phone = normalizePhone(parts.slice(0, n).join(''));
      // At least 8 digits after +49, so postcodes and dates never count.
      if (phone.startsWith('+49') && phone.length >= 11) return phone;
    }
  }
  return '';
}

// The service a customer mentions first. "words" in businesses.js lists what they write.
function findService(business, text) {
  const lower = text.toLowerCase();
  let best;
  for (const service of business.services) {
    for (const word of [service.name, service.en, ...(service.words || [])].filter(Boolean)) {
      const match = new RegExp('(^|[^a-zäöüß])' + word.toLowerCase().replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).exec(lower);
      if (!match) continue;
      const at = match.index + match[1].length;
      if (!best || at < best.at || (at === best.at && word.length > best.length)) {
        best = { at, length: word.length, name: service.name };
      }
    }
  }
  return best?.name || '';
}

// A line that is only a name: two or three words, or Herr/Frau and a name. Never a place,
// a brand, an appliance or a greeting.
const nameLine = new RegExp(`^(?:Herr |Frau )?${word}(?:[ -]${word}){0,2}$`, 'u');
function onlyName(business, line) {
  const text = line.trim().replace(/[.!,]+$/, '');
  if (!nameLine.test(text) || !text.includes(' ')) return '';
  const places = [business.city, ...business.areas.flatMap(area => [area.name, ...area.places])];
  const taken = w => notNames.has(w) || business.brands.includes(w) || places.includes(w);
  return text.split(/[ -]/).some(taken) || findService(business, text) ? '' : text;
}

// "Anna Becker" directly above or before the street, as on a letter.
function aboveStreet(business, text) {
  const at = street.exec(text)?.index;
  if (!at) return '';
  return onlyName(business, text.slice(0, at).split(/[\n,]/).filter(part => part.trim()).at(-1) || '');
}

// A name alone on the last line, like a signature.
function signature(business, text) {
  const lines = text.split('\n').filter(line => line.trim());
  return lines.length < 2 ? '' : onlyName(business, lines.at(-1));
}

function findName(business, sender, text) {
  // A written "Name: …" is more exact than the contact name in the chat.
  const labelled = namePatterns[1].exec(text)?.[1];
  if (labelled) return labelled;
  if (sender && !normalizePhone(sender) && !/^[+\d\s()/-]+$/.test(sender)) return sender;
  for (const pattern of namePatterns) {
    const found = pattern.exec(text)?.[1];
    if (found && !notNames.has(found.split(' ')[0]) && !findService(business, found)) return found;
  }
  return aboveStreet(business, text) || signature(business, text);
}

// Splits copied chat lines by sender and keeps the customer's text. A copied chat can
// start with the business's own message, so its sender is skipped (by name, or because
// the other side wrote more details: phone, address, postcode, floor, bell or "Name:").
const squash = text => text.toLowerCase().replace(/[^a-zäöüß]/g, '');
function details(text) {
  return [firstPhone(text), emailPattern.test(text), street.test(text), text.search(zipCity) >= 0,
    findFloor(text), findBell(text), /\b[Nn]ame\s*:/.test(text)].filter(Boolean).length;
}

function messages(business, text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const loose = [];
  const senders = new Map();
  let current = '';
  for (const line of lines) {
    const match = header.exec(line);
    if (match) current = match[3].trim();
    const own = match ? line.slice(match[0].length) : line;
    if (!current) loose.push(own);
    else senders.set(current, [...(senders.get(current) || []), own]);
  }
  const clean = list => list.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const isOwn = name => squash(name).includes(squash(business.shortName));
  const others = [...senders].filter(([name]) => !isOwn(name));
  const pick = (others.length ? others : [...senders])
    .reduce((best, entry) => !best || details(clean(entry[1])) > details(clean(best[1])) ? entry : best, null);
  // Details the business forwarded itself are read too, but its name is not the customer's.
  return { sender: pick && !isOwn(pick[0]) ? pick[0] : '', text: clean([...loose, ...(pick?.[1] || [])]) };
}

export function parseMessage(business, raw) {
  const { sender, text } = messages(business, String(raw ?? '').slice(0, 5000));
  const senderPhone = normalizePhone(sender);
  const place = street.exec(text);
  const postal = [...text.matchAll(zipCity)].find(m => !notTowns.has(m[2].split(/[ -]/)[0]));
  const zip = postal?.[1] || [...text.matchAll(zipAlone)].map(m => m[0]).find(z => business.areasByZip?.[z]) || '';
  return {
    // Without any name the doorbell name is the best guess; he checks it before saving.
    name: (findName(business, sender, text) || findBell(text)).trim().slice(0, 80),
    phone: senderPhone || firstPhone(text),
    email: normalizeEmail(text.match(emailPattern)?.[0]),
    street: place ? (place[1] + ' ' + place[2]).replace(/\s+/g, ' ').trim() : '',
    zip,
    city: postal?.[2] || '',
    floor: findFloor(text),
    house: findHouse(text),
    bell: findBell(text),
    service: findService(business, text),
    notes: text.slice(0, 2000)
  };
}
