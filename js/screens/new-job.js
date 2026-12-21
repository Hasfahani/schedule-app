import { icon } from '../icons.js';
import { checkContact, displayPhone, normalizePhone } from '../lib/phone.js';
import { formValues, formRecords } from '../lib/job-form.js';
import { parseMessage } from '../lib/whatsapp.js';
import { h, box, btn, span } from '../ui.js';
import { picker } from './picker.js';

const label = (name, field) => h('label', {}, name, field);
const field = (name, title, value, attrs = {}) =>
  label(title, h('input', { name, value, ...attrs }));

function chips(name, title, items, current, onPick) {
  const value = h('input', { type: 'hidden', name, value: current || '' });
  const buttons = items.map(item => btn([item.name, item.detail && ' (' + item.detail + ')'],
    () => select(value.value === item.name ? '' : item.name), '',
    { value: item.name, 'aria-pressed': String(current === item.name) }));
  function select(next) {
    value.value = next;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.value === next)));
    onPick(next);
    value.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return { el: h('fieldset', {}, h('legend', {}, title), value, box('chips', buttons)), select };
}

// Name, phone, address, email, appliance, appointment and notes. Nothing else.
export function jobForm(ctx, job = {}, initial = {}) {
  const { business } = ctx;
  const start = formValues(business, job, initial);
  const form = h('form', { class: 'stack' });
  let customerId = initial.id;
  const match = box('match');
  const hint = h('p', { class: 'warning' });
  const hintFor = value => { hint.textContent = business.services.find(s => s.name === value)?.hint || ''; };
  hintFor(start.service);
  const phone = h('input', { name: 'phone', value: start.phone, type: 'tel', inputmode: 'tel', autocomplete: 'tel', enterkeyhint: 'next' });
  const email = h('input', { name: 'email', value: start.email, type: 'email', autocomplete: 'email',
    autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'next' });
  const notes = h('textarea', { name: 'notes', rows: 3, placeholder: 'Problem, Hinweise, ausgeführte Arbeiten …' }, start.notes);
  const service = chips('service', business.serviceLabel, business.services, start.service, hintFor);
  // The phone is required. Only a customer reached by email, like some website enquiries, may go without.
  const needPhone = () => { phone.required = !email.value.trim(); };
  needPhone();
  email.oninput = needPhone;
  const appointment = picker(ctx, job);

  const words = { autocapitalize: 'words', enterkeyhint: 'next' };
  form.append(
    !job.id && pasteBox(),
    field('name', 'Name *', start.name, { required: true, autocomplete: 'name', ...words }),
    label('Telefon *', phone), match,
    field('street', 'Straße und Hausnummer', start.street, { autocomplete: 'address-line1', ...words }),
    box('pair', field('zip', 'PLZ', start.zip, { inputmode: 'numeric', autocomplete: 'postal-code', maxlength: 10, enterkeyhint: 'next' }),
      field('city', 'Ort', start.city, { autocomplete: 'address-level2', ...words })),
    label('E-Mail (optional)', email),
    service.el, hint,
    appointment.el,
    label('Notizen', notes),
    box('footer', h('button', { type: 'submit', class: 'solid', 'data-write': true }, icon('done'), 'Speichern')));

  const get = key => form.elements.namedItem(key);

  // Copy a customer's WhatsApp message, tap the button, and the form fills itself.
  // Only empty fields are filled; he checks everything before saving.
  function pasteBox() {
    const text = h('textarea', { rows: 4, placeholder: 'Hier lange tippen und „Einsetzen“ wählen' });
    const manual = box('stack paste-area', label('WhatsApp-Nachricht', text),
      btn([icon('done'), 'Übernehmen'], () => fill(text.value), 'solid'));
    manual.hidden = true;
    const result = h('p', { class: 'paste-result', role: 'status' });
    const button = btn([icon('wa'), 'Aus WhatsApp einfügen'], async () => {
      let copied = '';
      try { copied = await navigator.clipboard.readText(); } catch { /* not allowed: paste by hand */ }
      if (copied.trim()) return fill(copied);
      manual.hidden = false;
      result.textContent = '';
      text.focus();
    }, 'soft paste');
    function fill(message) {
      const found = parseMessage(business, message);
      const filled = [];
      const fields = [['name', 'Name'], ['phone', 'Telefon'], ['street', 'Straße'], ['zip', 'PLZ'], ['city', 'Ort'], ['email', 'E-Mail']];
      for (const [key, title] of fields) {
        const input = get(key);
        const empty = !input.value.trim() || (key === 'city' && input.value === start.city);
        if (!found[key] || !empty) continue;
        input.value = key === 'phone' ? displayPhone(found.phone) : found[key];
        filled.push(title);
      }
      if (found.service && !get('service').value) {
        service.select(found.service);
        filled.push(business.serviceLabel);
      }
      if (found.notes && !notes.value.includes(found.notes)) {
        notes.value = [notes.value.trim(), found.notes].filter(Boolean).join('\n\n');
        filled.push('Notizen');
      }
      manual.hidden = true;
      text.value = '';
      result.textContent = filled.length ? 'Übernommen: ' + filled.join(', ') + '. Bitte kurz prüfen.'
        : 'Nichts gefunden. Bitte von Hand eintragen.';
      ctx.dirty = true;
      needPhone();
      ctx.run(lookup);
    }
    return box('stack paste', button, manual, result);
  }
  async function lookup() {
    const number = normalizePhone(phone.value);
    match.replaceChildren();
    if (!number) return;
    const existing = ctx.demo ? await ctx.data.findCustomerByPhone(number)
      : ctx.customers.find(c => c.phone === number);
    if (!existing || customerId === existing.id || normalizePhone(phone.value) !== number) return;
    match.append(btn(existing.name + ' übernehmen', () => {
      customerId = existing.id;
      for (const key of ['name', 'phone', 'street', 'zip', 'city', 'email']) {
        get(key).value = key === 'phone' ? displayPhone(existing.phone) : existing[key] || '';
      }
      needPhone();
      match.replaceChildren(span('tag', 'Kundendaten übernommen'));
    }, 'soft'));
  }
  phone.oninput = () => ctx.run(lookup);
  form.oninput = () => { ctx.dirty = true; };
  form.onsubmit = event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    if (button.disabled) return;
    ctx.run(async () => {
      const values = Object.fromEntries(new FormData(form));
      const date = appointment.chosen() ? appointment.value() : null;
      const records = formRecords(job, customerId, values, date);
      checkContact(records.customer);
      form.inert = true;
      try {
        const saved = await ctx.data.saveJob(records.job, records.customer);
        // If the write succeeded but the following reload fails, retry as an edit.
        const wasEdit = Boolean(job.id);
        job = { ...job, id: saved.id };
        customerId = saved.customer_id;
        await ctx.refresh();
        if (!form.isConnected) return;
        ctx.dirty = false;
        const status = records.job.status;
        ctx.detail(saved.id, Boolean(date) && status === 'geplant');
        if (wasEdit && status !== job.status) ctx.offerUndo(job, saved);
      } finally {
        form.inert = false;
      }
    }, button);
  };
  return form;
}
