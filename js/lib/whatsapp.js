import { normalizePhone, normalizeEmail } from './phone.js';

// Reads a copied WhatsApp message with simple rules, no AI. The technician always
// checks the filled form, so a missed field is typed by hand and nothing is guessed wildly.
// tests/messages.test.js lists example messages. Add a new one there before changing a rule.

// "[21.12.26, 14:03] Name: Text" (iPhone), "21.12.26, 14:03 - Name: Text" (Android) or
// "[14:03, 21.12.2026] Name: Text" (WhatsApp on a computer).
const day = '\\d{1,2}[./]\\d{1,2}[./]\\d{2,4}';
const clock = '\\d{1,2}:\\d{2}(?::\\d{2})?(?: ?[AaPp][Mm])?';
const header = new RegExp(`^\\[?(?:${day},? ${clock}|${clock}, ${day})\\]?(?: -)? ([^:]{1,60}): ?`);
const phonePattern = /(?:\+|\b00) ?49[ /-]*(?:\(0\)[ /-]*)?[1-9][\d /-]{6,16}\d|\(?\b0[1-9]\d*\)?[\d /-]{5,16}\d/g;
const emailPattern = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}/i;

// Words that are never part of a name.
const notNames = new Set(('danke dank vielen viele liebe lieben beste besten grüße grüßen gruß bitte bis hallo hi hey guten gute tag ' +
  'morgen abend schönen freundliche freundlichen mit termin adresse tel telefon telefonnummer nummer handy mobil mail email anschrift ' +
  'name vorname nachname mein meine meiner neue neuer unser unsere die der das den dem ein eine ich wir sie er es und oder ist sind ' +
  'moin servus hat habe haben geht nicht kaputt defekt kommen können wann wo wohne wohnt wohnung haus etage stock klingel klingeln plz ort stadt straße ' +
  'strasse str platz zuhause zu hause da hier heute übermorgen gestern montag dienstag mittwoch donnerstag freitag samstag sonntag ' +
  'uhr ab um von-bis herr techniker team kunde kundin mieter hello dear good thanks thank best kind many regards address my the and ' +
  'is are am i we you your please bell doorbell floor street city phone urgent available home monday tuesday wednesday thursday ' +
  'friday saturday sunday tomorrow today germany deutschland gerät maschine kühlschrank gefrierschrank mikrowelle problem fehler').split(' '));
const isWord = w => notNames.has(w.toLowerCase());

// A name word in any alphabet with capitals (Yıldız, Łukasz, O'Brien). Case matters where
// nothing else marks a name: "ich bin morgen da" is no name.
const word = "\\p{Lu}[\\p{L}'’]*\\p{Ll}";
const title = '(?:(?:Herrn?|Frau|Familie|Fam\\.|Dr\\.|Prof\\.|Mrs?\\.?|Ms\\.?) ){0,3}';
const particle = '(?:(?:von|van|de|der|den|da|dos|del|di|al|el|bin|zu) ){0,2}';
const person = `(${title}${word}(?:[ -]${particle}${word}){0,2})(?![\\p{L}])`;
const unicode = (source, flags = '') => new RegExp(source, 'u' + flags);
const nameLine = unicode(`^${person}$`);
const phrases = [
  unicode(`(?:[Hh]ier ist|[Ii]ch bin|[Tt]his is|\\bI['’]?m|\\bI am),? ${person}`),
  // "Viele Grüße, Eva Klein"
  unicode(`(?:[Gg]rü(?:ß|ss)en?|[Gg]ru(?:ß|ss)|\\bM[Ff][Gg]|\\bV[Gg]|[Rr]egards)[,.!]?\\s+${person}`),
  // LG is also a brand: it is a greeting on its own line or in the last one.
  unicode(`^L[Gg][,.!]?\\s*\\n\\s*${person}`, 'm'),
  unicode(`(?:^|\\n|[.!?] )L[Gg][,.!]? ${person}[.!]?\\s*$`),
  // "Hallo, Ahmed hier" at the start of a line.
  unicode(`^(?:(?:Hallo|Hi|Hey|Moin|Servus|Guten (?:Tag|Morgen|Abend))[,!.]?\\s+)?${person},? hier\\b`, 'm'),
  // "Frau Schmidt", but not when greeting the technician ("Hallo Herr …").
  unicode(`(?<!(?:Hallo|Hi|Hey|Tag|Morgen|Abend|geehrter?|[Ll]iebe[r]?),?\\s)((?:Herr|Frau|Familie) ${word}(?:[ -]${word})?)`)
];

const capitalise = text => text.replace(/(^|[ -])(\p{Ll})(?=\p{L})/gu, (all, gap, letter, at) =>
  /^(?:von|van|de|der|den|da|dos|del|di|al|el|bin|zu) /.test(text.slice(at + gap.length)) && at ? all : gap + letter.toUpperCase());

// Streets. "Str" is often written without the dot: "Bernauer Str 7".
const suffix = 'straße|strasse|str\\.?|weg|allee|platz|damm|ring|gasse|ufer|chaussee|steig|pfad|zeile|markt|promenade|brücke';
const number = '(?:Nr\\.? ?)?(\\d{1,4}(?: ?[a-z](?![a-zäöüß]))?(?:[-–/]\\d{1,4}[a-z]?)?)(?![\\da-zäöüß])';
const streetPatterns = [
  // "Straße des 17. Juni 135"
  new RegExp('((?:Straße|Platz) (?:des|der) (?:\\d{1,2}\\. )?[a-zäöüß]+(?: [a-zäöüß]+)?),? ' + number, 'i'),
  // "Sonnenallee 112", "Karl-Marx-Str. 5", "Bernauer Straße 7"
  new RegExp('(?<![a-zäöüß-])([a-zäöüß]+(?:-[a-zäöüß]+)*(?:' + suffix + ')|[a-zäöüß]+(?:-[a-zäöüß]+)*[ -](?:' + suffix + ')),? ?' + number, 'i'),
  // "Unter den Linden 5", "Am Treptower Park 12", "Alt-Moabit 90"
  new RegExp('(?<![a-zäöüß-])((?:Unter|Am|An|Im|In|Auf|Zum|Zur|Vor|Hinter|Alt|Neue?r?)(?: de[rnm])?[ -][A-ZÄÖÜ][a-zäöüß]+(?:[ -][A-ZÄÖÜ][a-zäöüß]+)?),? ' +
    number.replace('[a-z](', '[a-zA-Z](') + '(?=\\s*(?:[,.\\n]|$|\\d{5}))')
];
const labelStreet = new RegExp('(?:Adresse|Anschrift|Address|Straße|Strasse|Street|Str\\.?) ?[:=–-]\\s*([a-zäöüß][a-zäöüß .\\-]*?),? ' + number, 'i');
// Any words with a house number right before the postcode: "Kottbusser Tor 3, 10999 Berlin".
const beforeZip = new RegExp('(?:^|[\\n,:])[ ]*([a-zäöüß][a-zäöüß .\\-]{2,40}?) ' + number + '[,\\s]+(?:D-)?\\d{5}\\b', 'i');
const notStreets = /(?:^|[ -])(?:hause?|erdgeschoss|during|bring|spring|string|boring|supermarkt|baumarkt|unterweg|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)$/i;

function findStreet(text) {
  for (const pattern of [...streetPatterns, labelStreet, beforeZip]) {
    const match = pattern.exec(text);
    if (!match || (pattern !== streetPatterns[0] && notStreets.test(match[1]))) continue;
    let [, name, house] = match;
    let at = match.index + match[0].indexOf(name);
    if (pattern === streetPatterns[1]) {
      const first = name.split(' ')[0];
      if (name.includes(' ') && isWord(first)) continue;
      // "Karl Marx Str. 5": a first name belongs to it. "Bernauer Straße" is complete.
      const before = /([A-ZÄÖÜ][a-zäöüß]+) $/.exec(text.slice(0, at))?.[1];
      if (name.includes(' ') && before && !/(?:er|sche|e|isches?)$/.test(first) && !isWord(before)) {
        name = before + ' ' + name;
        at -= before.length + 1;
      }
    }
    return { text: capitalise(name.replace(/\s+/g, ' ').trim()).replace(/ De([rnms]) /g, ' de$1 ') + ' ' + house, at, end: match.index + match[0].length };
  }
  return null;
}

// Floors: "1 OG", "3. Etage", "im 5ten Stock", "Etage: 4", "2nd floor", "dritter Stock", "EG".
const storey = '(?:OG|Obergeschoss|Etage|Stock(?:werk)?|floor)\\b';
const floorNumbers = [
  new RegExp('(?<![\\d.,])\\b(\\d{1,2}) ?\\.? ?(?:st|nd|rd|th|te[rnsm]?)? ?' + storey, 'i'),
  /\b(?:Etage|Stockwerk|Stock|floor|OG|Obergeschoss|Geschoss) ?[:.-]? ?(\d{1,2})\b(?![.,]\d)/i
];
const ordinals = ['erste|first', 'zweite|second', 'dritte|third', 'vierte|fourth', 'fünfte|fifth', 'sechste|sixth']
  .map(words => new RegExp('\\b(?:' + words + ')[rnms]? ' + storey, 'i'));
const floorWords = [
  [/\b(?:EG|[Ee]rdgescho(?:ss|ß)|[Pp]arterre|[Gg]round floor)\b/, 'EG'],
  [/\b[Hh]ochparterre\b/, 'Hochparterre'],
  [/\b(?:DG|[Dd]achgescho(?:ss|ß))/, 'DG'],
  [/\b(?:UG|[Uu]ntergescho(?:ss|ß)|[Ss]outerrain|[Bb]asement)/, 'UG'],
  [/(?:^|[,\n]) ?eg\b/, 'EG'], [/(?:^|[,\n]) ?dg\b/, 'DG']
];
// Berlin buildings: VH, HH, SF. Small letters count only after a comma or a floor ("3.og hh").
const small = name => new RegExp('(?:^|[,\\n]|og|eg|dg|stock|etage) ?' + name + '\\b');
const housePatterns = [
  [/\b[Vv]order[ -]?[Hh]aus|\bVH\b|\b[Ff]ront (?:building|house)\b/, 'Vorderhaus'], [small('vh'), 'Vorderhaus'],
  [/\b[Hh]inter[ -]?(?:[Hh]aus|[Hh]of)|\bHH\b|\b(?:[Bb]ack|[Rr]ear) ?(?:building|house)\b/, 'Hinterhaus'], [small('hh'), 'Hinterhaus'],
  [/\b[Ss]eitenflügel|\bSF\b|\b[Ss]ide wing\b/, 'Seitenflügel']
];
// Doorbell: "Klingel: Sharma", "Bell Name :Sharma", "bei Sharma klingeln", "ring at Sharma".
const bellPatterns = [
  /(?:klingel(?:schild|name)?|name (?:an|auf) der klingel|door ?bell(?: ?name)?|bell(?: ?name)?|name on (?:the )?(?:door ?)?bell) ?[:=–-] ?([^\n,;]+)/i,
  unicode(`[Kk]lingel(?:n|t)?(?: \\p{L}+){0,3}? (?:bei|an) ${person}`),
  unicode(`\\bbei ${person} (?:bitte )?(?:klingeln|läuten)`),
  unicode(`(?:[Kk]lingel(?:schild|name)?|[Dd]oorbell) (?:ist |is )?${person}(?=\\s*(?:[,.;\\n]|$))`),
  unicode(`\\b[Rr]ing (?:the bell )?(?:at|for) ${person}`)
];

function findPhone(text) {
  for (const match of text.matchAll(phonePattern)) {
    // A number can run into a postcode ("0176 1234567 12043 Berlin"): drop trailing groups.
    const parts = match[0].split(/(?=[ /-])/);
    for (let n = parts.length; n > 0; n--) {
      const raw = parts.slice(0, n).join('');
      const phone = normalizePhone(raw);
      // At least 8 digits after +49, so postcodes and dates never count.
      if (phone.startsWith('+49') && phone.length >= 11) return { phone, raw };
    }
  }
  return { phone: '', raw: '' };
}

// The number of typing mistakes between two words.
function typos(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

// The service a customer mentions first. "words" in businesses.js lists what they write.
function findService(business, text, withTypos = false) {
  const lower = text.toLowerCase();
  const names = business.services.flatMap(service => [service.name, service.en, ...(service.words || [])]
    .filter(Boolean).map(name => ({ name: name.toLowerCase(), service: service.name })));
  let best;
  for (const { name, service } of names) {
    const match = new RegExp('(^|[^a-zäöüß])' + name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).exec(lower);
    if (!match) continue;
    const at = match.index + match[1].length;
    if (!best || at < best.at || (at === best.at && name.length > best.length)) best = { at, length: name.length, service };
  }
  if (best || !withTypos) return best?.service || '';
  // "Waschmachine", "Spühlmaschine", "washing mashine": one mistake, two in long words.
  const words = lower.split(/[^a-zäöüß]+/).filter(Boolean);
  for (const [i, one] of words.entries()) {
    for (const wrote of [one, one + ' ' + words[i + 1]]) {
      const found = names.find(({ name }) => name.length >= 8 && wrote[0] === name[0] &&
        Math.abs(name.length - wrote.length) < 3 && typos(wrote, name) <= (name.length >= 11 ? 2 : 1));
      if (found) return found.service;
    }
  }
  return '';
}

function findFloor(text) {
  for (const pattern of floorNumbers) {
    const value = pattern.exec(text)?.[1];
    if (value) return Number(value) === 0 ? 'EG' : Number(value) + '. OG';
  }
  const nth = ordinals.findIndex(pattern => pattern.test(text));
  return nth >= 0 ? nth + 1 + '. OG' : floorWords.find(([pattern]) => pattern.test(text))?.[1] || '';
}

const findHouse = text => housePatterns.find(([pattern]) => pattern.test(text))?.[1] || '';

function findBell(text) {
  for (const pattern of bellPatterns) {
    const found = pattern.exec(text)?.[1]?.replace(/(\p{Ll}{2})[.!?](?:\s.*)?$/u, '$1').trim();
    if (!found || /\b(?:nicht|kaputt|defekt|broken|not|geht)\b/i.test(found) || isWord(found.split(' ')[0])) continue;
    return capitalise(found).slice(0, 40);
  }
  return '';
}

// Every town the business knows, in small letters.
const towns = business => [business.city, ...business.areas.flatMap(area => [area.name, ...area.places])];
const quarters = business => Object.values(business.areasByZip || {}).flatMap(name => name.split(' / '));

function findTown(business, text) {
  const known = towns(business);
  const town = name => known.find(t => t.toLowerCase() === name?.toLowerCase());
  const label = /(?:^|[\n,;]) *(?:Ort|Stadt|City) ?[:=–-] ?([^\n,;]+)/i.exec(text)?.[1].trim();
  let zip = '';
  let city = '';
  for (const match of text.matchAll(/(?<![\d+])(\d{5})(?!\d)(,?\s*)([a-zäöüß]+(?:[ -][a-zäöüß]+)*)?/gi)) {
    const [, code, gap, words = ''] = match;
    const before = text.slice(0, match.index);
    const named = known.filter(t => new RegExp('^' + t.replace(/[^\p{L} -]/gu, '.') + '(?![a-zäöüß])', 'i').test(words))
      .sort((a, b) => b.length - a.length)[0];
    if (named || business.areasByZip?.[code]) {
      const spelled = /^[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)*/.exec(words)?.[0];
      zip = code;
      // Keep "Berlin-Neukölln" as written. A street or other word after the postcode is no town.
      city = named ? (spelled?.toLowerCase().startsWith(named.toLowerCase()) ? spelled : named) : '';
      break;
    }
    // An unknown town: only where an address has its postcode, and never before a street.
    const place = /^[A-ZÄÖÜ][a-zäöüß]+(?:[ -][A-ZÄÖÜ][a-zäöüß]+)*/.exec(words)?.[0];
    const rest = text.slice(match.index + 5 + gap.length + (place?.length || 0));
    if (!zip && place && !gap.includes('\n') && !isWord(place.split(/[ -]/)[0]) && !/^\.? ?\d/.test(rest) &&
      !findService(business, place) && !business.brands.includes(place) && /(?:^|[\n,:]|D-|\d ?[a-z]?|\bin) *$/i.test(before)) {
      [zip, city] = [code, place];
    }
  }
  if (label) city = town(label) || capitalise(label);
  if (zip && !city && new RegExp('(?<![a-zäöüß])' + business.city + '(?![a-zäöüß])', 'i').test(text)) city = business.city;
  return { zip, city: city.replace(/ (?:Germany|Deutschland)$/i, '') };
}

// A line that is only a name: two or more words. Never a place, a brand, an appliance or a greeting.
function onlyName(business, line, anyCase = false) {
  let text = line.trim().replace(/[.!,]+$/, '');
  if (anyCase && /^\p{Ll}[\p{Ll}'’-]+(?: \p{Ll}[\p{Ll}'’-]+){1,2}$/u.test(text)) text = capitalise(text);
  if (!nameLine.test(text) || !text.includes(' ')) return '';
  const known = towns(business);
  const taken = w => (isWord(w) && !/^Herr$/.test(w)) || [...business.brands, ...known].some(n => n.toLowerCase() === w.toLowerCase());
  return text.split(/[ -]/).filter(w => !/^(?:von|van|de|der|den|da|dos|del|di|al|el|bin|zu)$/.test(w)).some(taken) ||
    quarters(business).includes(text) || findService(business, text, true) ? '' : text;
}

// The name at the start of a labelled text, in any case: "eva klein und mein Herd …".
function takeName(text) {
  const words = [];
  for (const part of text.trim().split(/\s+/)) {
    const clean = part.replace(/[,;.!?]+$/, '');
    const isTitle = /^(?:Herr|Frau|Familie|Dr|Prof|Mrs?|Ms)$/i.test(clean);
    if (!/^\p{L}[\p{L}'’.-]*$/u.test(clean) || (!isTitle && isWord(clean) && !/^(?:der|den)$/.test(clean))) break;
    words.push(isTitle && part.endsWith('.') ? clean + '.' : clean);
    if ((clean !== part && !isTitle) || words.length === 4 || (words.length === 2 && /^\p{Ll}/u.test(words[0]))) break;
  }
  return capitalise(words.join(' '));
}

const label = (names, text) => new RegExp('(?<!(?:bell|klingel|firmen|user|datei) ?)(?<![a-zäöüß])(?:' + names +
  ') ?(?:[:=]|[–-] )[ ]*([^\\n]+)', 'i').exec(text)?.[1] || '';

function findName(business, sender, text, street) {
  // Written names are more exact than the contact name in the chat.
  const both = [takeName(label('vorname|first name', text)), takeName(label('nachname|familienname|last name|surname', text))].filter(Boolean);
  if (both.length === 2) return both.join(' ');
  const labelled = takeName(label('name|full name', text)) ||
    takeName(/(?:mein name ist|ich hei(?:ß|ss)e|my name is|name is)[:,]? +([^\n]+)/i.exec(text)?.[1] || '') || both[0];
  if (labelled) return labelled;
  // Directly above or before the street, as on a letter. All in small letters only if the street is too.
  if (street) {
    const above = text.slice(0, street.at).split(/[\n,:]|(?<=\p{Ll}{3}[.!?]) /u).filter(part => part.trim() &&
      !/^\s*(?:adresse|anschrift|address|straße|strasse|street|meine adresse|my address)\s*$/i.test(part)).at(-1) || '';
    const found = onlyName(business, above, /\p{Ll}/u.test(text[street.at]));
    if (found) return found;
    // "Müller" alone in the first line, then the street.
    const first = above.trim();
    if (text.slice(0, street.at).trim() === first && unicode(`^${word}$`).test(first) &&
      onlyName(business, first + ' ' + first)) return first;
  }
  if (sender && !normalizePhone(sender) && !/^[+\d\s()/-]+$/.test(sender)) return sender;
  for (const pattern of phrases) {
    const found = pattern.exec(text)?.[1];
    const words = found?.split(' ').filter(w => !/^(?:Herrn?|Frau)$/.test(w)) || [];
    if (found && !words.some(isWord) && !findService(business, found, true)) return found;
  }
  // A line with only a name at the end, or next to a phone, email or address.
  const lines = text.split('\n').filter(line => line.trim());
  const contact = line => /\d{3}|@/.test(line || '');
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines.length < 2 || !(i === lines.length - 1 || contact(lines[i + 1]) || contact(lines[i - 1]))) continue;
    const found = onlyName(business, lines[i]);
    if (found) return found;
  }
  return '';
}

// Splits copied chat lines by sender and keeps the customer's text. A copied chat can
// start with the business's own message, so its sender is skipped (by name, or because
// the other side wrote more details: phone, address, postcode, floor, bell or "Name:").
const squash = text => text.toLowerCase().replace(/[^a-zäöüß]/g, '');
function details(business, text) {
  return [findPhone(text).phone, emailPattern.test(text), findStreet(text), findTown(business, text).zip,
    findFloor(text), findBell(text), /\bname ?:/i.test(text)].filter(Boolean).length;
}

function messages(business, text) {
  const loose = [];
  const senders = new Map();
  let current = '';
  for (const line of text.split('\n')) {
    const match = header.exec(line);
    if (match) current = match[1].trim();
    const own = match ? line.slice(match[0].length) : line;
    if (!current) loose.push(own);
    else senders.set(current, [...(senders.get(current) || []), own]);
  }
  const clean = list => list.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const isOwn = name => squash(name).includes(squash(business.shortName));
  const others = [...senders].filter(([name]) => !isOwn(name));
  const score = entry => details(business, clean(entry[1]));
  const pick = (others.length ? others : [...senders])
    .reduce((best, entry) => !best || score(entry) > score(best) ? entry : best, null);
  // Details the business forwarded itself are read too, but its name is not the customer's.
  return { sender: pick && !isOwn(pick[0]) ? pick[0] : '', text: clean([...loose, ...(pick?.[1] || [])]) };
}

// Copied text can hold invisible marks, fixed spaces, split umlauts and WhatsApp's *bold* signs.
const tidy = raw => String(raw ?? '').slice(0, 5000).normalize('NFC').replace(/\r\n?|[\u2028\u2029]/g, '\n')
  .replace(/[\u00a0\u202f\t]/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '');
// For reading only: no bold signs or double spaces, and lines all in capitals become normal words.
const plain = text => text.replace(/[*_~]/g, '').split('\n').map(line => {
  const one = line.replace(/ {2,}/g, ' ').trim();
  return /\p{Ll}/u.test(one) ? one : one.replace(/\p{Lu}{3,}/gu, w => w[0] + w.slice(1).toLowerCase());
}).join('\n');

export function parseMessage(business, raw) {
  const { sender, text: notes } = messages(business, tidy(raw));
  const all = plain(notes);
  const { phone, raw: written } = findPhone(all);
  const email = all.match(emailPattern)?.[0] || '';
  // Read the address without phone and email, and the floor without the street:
  // "Hauptstr 12 OG 3" is the third floor, not the twelfth.
  const text = email ? all.replace(email, '@') : all;
  const address = written ? text.replace(written, '@') : text;
  const street = findStreet(address);
  const inside = street ? address.slice(0, street.at) + ' , ' + address.slice(street.end) : address;
  const bell = findBell(address);
  return {
    // Without any name the doorbell name is the best guess; he checks it before saving.
    name: (findName(business, sender, address, street) || bell).trim().slice(0, 80),
    phone: normalizePhone(sender) || phone,
    email: normalizeEmail(email),
    street: street?.text || '',
    ...findTown(business, address),
    floor: findFloor(inside),
    house: findHouse(inside),
    bell,
    service: findService(business, all, true),
    notes: notes.slice(0, 2000)
  };
}
