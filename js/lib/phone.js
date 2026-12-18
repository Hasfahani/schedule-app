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

export function waLink(phone, text = '') {
  const digits = normalizePhone(phone).slice(1);
  return digits ? 'https://wa.me/' + digits + (text ? '?text=' + encodeURIComponent(text) : '') : '';
}
