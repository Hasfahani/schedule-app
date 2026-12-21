import { normalizePhone, normalizeEmail } from './phone.js';

// Reads a copied WhatsApp message with simple rules, no AI. The technician always
// checks the filled form, so a missed field is typed by hand and nothing is guessed wildly.

// "[21.12.26, 14:03] Name: Text" (iPhone) or "21.12.26, 14:03 - Name: Text" (Android).
const header = /^\u200e?\[?(\d{1,2}[./]\d{1,2}[./]\d{2,4}),? (\d{1,2}:\d{2})(?::\d{2})?\]?(?: -)? ([^:]{1,60}): ?/;
const phonePattern = /(?:\+|00)\s?49[\s/-]*(?:\(0\)[\s/-]*)?[1-9][\d\s/-]{6,16}\d|\b0[1-9][\d\s/-]{6,16}\d/g;
const emailPattern = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}/i;
const zipCity = /\b(\d{5}) ([A-ZÄÖÜ][a-zäöüß]+(?:[ -][A-ZÄÖÜ][a-zäöüß]+)*)/;
const suffix = 'straße|strasse|str\\.|weg|allee|platz|damm|ring|gasse|ufer|chaussee|steig|pfad|zeile|markt|promenade';
const capital = suffix.replace(/(^|\|)(\w)/g, (_, bar, letter) => bar + letter.toUpperCase());
const street = new RegExp('([A-ZÄÖÜa-zäöü][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)*(?:' + suffix + '|[ -](?:' + capital +
  '))) ?(\\d{1,4} ?[a-zA-Z]?)(?![\\da-zA-Zäöüß])');
// Case matters: "ich bin morgen da" is no name, and LG is a brand, not a greeting.
const intro = /(?:[Mm]ein [Nn]ame ist|[Hh]ier ist|[Ii]ch hei(?:ß|ss)e|[Ii]ch bin|[Mm]y name is|[Gg]rü(?:ß|ss)e|[Gg]ruß|M[Ff][Gg]|[Rr]egards),?\s+([A-ZÄÖÜ][a-zäöüß]+(?:[ -][A-ZÄÖÜ][a-zäöüß]+)?)/;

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

// Splits copied chat lines into the first sender and their own text.
function messages(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  let sender = '';
  let current = '';
  const own = [];
  for (const line of lines) {
    const match = header.exec(line);
    if (match) {
      current = match[3].trim();
      if (!sender) sender = current;
      if (current === sender) own.push(line.slice(match[0].length));
    } else if (!current || current === sender) {
      own.push(line);
    }
  }
  return { sender, text: own.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}

export function parseMessage(business, raw) {
  const { sender, text } = messages(String(raw ?? '').slice(0, 5000));
  const senderPhone = normalizePhone(sender);
  const place = street.exec(text);
  const postal = zipCity.exec(text);
  const name = (!senderPhone && sender && !/^[+\d\s()/-]+$/.test(sender) ? sender : intro.exec(text)?.[1]) || '';
  return {
    name: name.trim().slice(0, 80),
    phone: senderPhone || firstPhone(text),
    email: normalizeEmail(text.match(emailPattern)?.[0]),
    street: place ? (place[1] + ' ' + place[2]).replace(/\s+/g, ' ').trim() : '',
    zip: postal?.[1] || '',
    city: postal?.[2] || '',
    service: findService(business, text),
    notes: text.slice(0, 2000)
  };
}
