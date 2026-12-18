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

export function displayPhone(phone) {
  if (!phone.startsWith('+49')) return phone;
  const local = '0' + phone.slice(3);
  const length = /^0(30|40|69|89)/.test(local) ? 3 : 4;
  const rest = local.slice(length);
  const groups = rest.length > 4 ? [rest.slice(0, -4), rest.slice(-4, -2), rest.slice(-2)] : [rest];
  return [local.slice(0, length), ...groups].join(' ');
}
