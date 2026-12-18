import { icon } from '../icons.js';
import { displayPhone, normalizePhone } from '../lib/phone.js';
import { h, box, btn, span, money } from '../ui.js';
import { picker } from './picker.js';
import { areaFee } from '../businesses.js';

const label = (name, field) => h('label', {}, name, field);
const field = (name, title, value, attrs = {}) =>
  label(title, h('input', { name, value, ...attrs }));
const notes = (name, title, value) => label(title, h('textarea', { name, rows: 2 }, value));
function options(name, title, choices, value) {
  return label(title, h('select', { name }, choices.map(([key, text]) =>
    h('option', { value: key, selected: key === value }, text))));
}

function chips(name, title, groups, current, onPick) {
  const value = h('input', { type: 'hidden', name, value: current || '' });
  const container = h('fieldset', {}, h('legend', {}, title), value);
  const buttons = [];
  function select(next) {
    value.value = next;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.value === next)));
    onPick(next);
    value.dispatchEvent(new Event('input', { bubbles: true }));
  }
  for (const group of groups) {
    if (group.title) container.append(h('p', { class: 'muted' }, group.title));
    const row = box('chips');
    for (const item of group.items) {
      const key = item.name || item;
      const button = btn([key, item.detail && ' (' + item.detail + ')'],
        () => select(value.value === key ? '' : key), '',
        { value: key, 'aria-pressed': String(current === key) });
      buttons.push(button);
      row.append(button);
    }
    container.append(row);
  }
  return { el: container, select };
}

export function jobForm(ctx, job = {}, initial = {}) {
  const { business } = ctx;
  const form = h('form', { class: 'stack' });
  let customerId = initial.id;
  const match = box('match');
  const hint = h('p', { class: 'warning' });
  const fee = h('input', { name: 'fee', type: 'number', min: 0, step: '0.01', inputmode: 'decimal',
    value: job.id ? job.fee : areaFee(business, initial.area) });
  const service = chips('service', 'Leistung', [{ items: business.services }], job.service, value => {
    hint.textContent = business.services.find(s => s.name === value)?.hint || '';
  });
  hint.textContent = business.services.find(s => s.name === job.service)?.hint || '';
  const area = chips('area', 'Gebiet', business.areas.map(g => ({
    title: g.name + (g.fee != null ? ' · ' + money(g.fee) : ''), items: g.places
  })), initial.area, value => {
    fee.value = areaFee(business, value) ?? '';
  });
  const appointment = picker(ctx, job);
  const schedule = h('details', { open: Boolean(job.appointment_date) },
    h('summary', {}, job.appointment_date ? 'Termin bearbeiten' : 'Termin direkt festlegen'), appointment.el);
  const partner = field('partner_name', 'Partnername (intern)', job.partner_name);
  const assignment = options('done_by', 'Ausgeführt von', [['selbst', business.shortName], ['partner', 'Partner']], job.done_by);
  const togglePartner = () => { partner.hidden = assignment.querySelector('select').value !== 'partner'; };
  assignment.onchange = togglePartner;
  togglePartner();

  const details = box('stack', notes('problem', 'Problem', job.problem),
    !business.brands.length && field('brand', 'Marke', job.brand),
    field('model', 'Modell', job.model), label('Anfahrt / Gebühr (€)', fee),
    field('street', 'Straße und Hausnummer', initial.street),
    box('pair', field('zip', 'PLZ', initial.zip, { inputmode: 'numeric' }), field('city', 'Ort', initial.city)),
    field('email', 'E-Mail', initial.email, { type: 'email' }),
    options('language', 'Nachrichtensprache', [['de', 'Deutsch'], ['en', 'Englisch']], initial.language),
    notes('notes', 'Kundennotizen', initial.notes),
    options('source', 'Quelle', [...new Set([...business.sources, job.source])].filter(Boolean).map(s => [s, s]), job.source || 'Telefon'),
    schedule, notes('work_notes', 'Arbeitsnotizen', job.work_notes));
  if (business.flags.partnerJobs) {
    details.append(span('inline caption', icon('lock'), 'Ausführung · nur intern'), assignment, partner);
  }
  const more = h('details', { open: Boolean(job.id) }, h('summary', {}, 'Mehr Details'), details);
  form.append(
    field('name', 'Name *', initial.name, { required: true, inputmode: 'text', autocomplete: 'name' }),
    field('phone', 'Telefon *', displayPhone(initial.phone || ''), { type: 'tel', inputmode: 'tel', required: true, autocomplete: 'tel' }),
    match, service.el, hint);
  if (business.brands.length) {
    form.append(chips('brand', 'Marke', [{ items: business.brands }], job.brand, () => {}).el);
  }
  form.append(area.el, more, box('footer', h('button', { type: 'submit', class: 'solid', 'data-write': true }, icon('done'), 'Auftrag speichern')));

  const get = key => form.elements.namedItem(key);
  async function lookup() {
    const number = normalizePhone(get('phone').value);
    match.replaceChildren();
    if (!number) return;
    const existing = ctx.demo ? await ctx.data.findCustomerByPhone(number)
      : ctx.customers.find(c => c.phone === number);
    if (!existing || customerId === existing.id || normalizePhone(get('phone').value) !== number) return;
    match.append(btn(existing.name + ' übernehmen', () => {
      customerId = existing.id;
      for (const key of ['name', 'phone', 'street', 'zip', 'city', 'email', 'notes', 'language']) {
        get(key).value = key === 'phone' ? displayPhone(existing.phone) : existing[key];
      }
      area.select(existing.area);
      match.replaceChildren(span('tag', 'Kundendaten übernommen'));
    }, 'soft'));
  }
  get('phone').oninput = () => ctx.run(lookup);
  form.oninput = () => { ctx.dirty = true; };
  form.addEventListener('invalid', event => {
    const details = event.target.closest('details');
    if (details) details.open = true;
  }, true);
  form.onsubmit = event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    if (button.disabled) return;
    ctx.run(async () => {
      const values = new FormData(form);
      const pick = keys => Object.fromEntries(keys.map(k => [k, String(values.get(k) || '').trim()]));
      const customer = { id: customerId, ...pick(['name', 'phone', 'area', 'street', 'zip', 'city', 'email', 'language', 'notes']) };
      if (!customer.name || !normalizePhone(customer.phone)) throw new Error('Bitte Namen und gültige Telefonnummer eingeben.');
      const planned = Boolean(job.appointment_date) || schedule.open;
      const date = planned ? appointment.value() : { appointment_date: null, slot_start: null, slot_end: null };
      const fields = pick(['service', 'brand', 'model', 'problem', 'source', 'work_notes']);
      if (business.flags.partnerJobs) {
        fields.done_by = get('done_by').value;
        fields.partner_name = fields.done_by === 'partner' ? get('partner_name').value.trim() : '';
      }
      const status = !job.status || ['neu', 'geplant'].includes(job.status)
        ? (planned ? 'geplant' : 'neu') : job.status;
      form.inert = true;
      try {
        const saved = await ctx.data.saveJob({
          id: job.id, ...fields, ...date, status, fee: fee.value === '' ? null : Number(fee.value)
        }, customer);
        // If the write succeeded but the following reload fails, retry as an edit.
        const wasEdit = Boolean(job.id);
        job = { ...job, id: saved.id };
        customerId = saved.customer_id;
        await ctx.refresh();
        if (!form.isConnected) return;
        ctx.dirty = false;
        ctx.detail(saved.id, planned && status === 'geplant');
        if (wasEdit && status !== job.status) ctx.offerUndo(job, saved);
      } finally {
        form.inert = false;
      }
    }, button);
  };
  return form;
}
