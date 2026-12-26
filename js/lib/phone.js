export function normalizePhone(value) {
  let number = String(value ?? '').replace(/[\s()./-]/g, '');
  if (!/^\+?\d+$/.test(number)) return '';
  if (number.startsWith('00')) number = '+' + number.slice(2);
  if (!number.startsWith('+')) {
    number = number.startsWith('49') ? '+' + number : '+49' + number.replace(/^0/, '');
  }
  number = number.replace(/^\+490/, '+49');
  return /^\+[1-9]\d{5,14}$/.test(number) ? number : '';
}

// A customer can be reached by phone, by email or both. Invalid emails become ''.
export function normalizeEmail(value) {
  const email = String(value ?? '').trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

// Name plus a valid phone or email. A typed but invalid value is an error, never dropped.
export function checkContact(values) {
  const phone = normalizePhone(values.phone);
  const email = normalizeEmail(values.email);
  const typed = key => String(values[key] ?? '').trim() !== '';
  if (!typed('name') || (!phone && !email)) throw new Error('Bitte Namen und Telefonnummer oder E-Mail eingeben.');
  if (typed('phone') && !phone) throw new Error('Bitte eine gültige Telefonnummer eingeben.');
  if (typed('email') && !email) throw new Error('Bitte eine gültige E-Mail-Adresse eingeben.');
  return { phone: phone || null, email };
}

export function mailLink(email, subject = '', text = '') {
  const address = normalizeEmail(email);
  if (!address) return '';
  const query = [subject && 'subject=' + encodeURIComponent(subject), text && 'body=' + encodeURIComponent(text.replace(/\r?\n/g, '\r\n'))]
    .filter(Boolean).join('&');
  return 'mailto:' + encodeURIComponent(address).replace('%40', '@') + (query ? '?' + query : '');
}

export function waLink(phone, text = '') {
  const digits = normalizePhone(phone).slice(1);
  return digits ? 'https://wa.me/' + digits + (text ? '?text=' + encodeURIComponent(text) : '') : '';
}

export function displayPhone(phone) {
  phone = String(phone ?? '');
  if (!phone.startsWith('+49')) return phone;
  const local = '0' + phone.slice(3);
  const length = /^0(30|40|69|89)/.test(local) ? 3 : 4;
  const rest = local.slice(length);
  const groups = rest.length > 4 ? [rest.slice(0, -4), rest.slice(-4, -2), rest.slice(-2)] : [rest];
  return [local.slice(0, length), ...groups].join(' ');
}
