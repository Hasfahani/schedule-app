import { h, btn, box, span } from '../ui.js';
import { icon } from '../icons.js';
import { today, addDays, shortDay } from '../lib/dates.js';
import { slotsFor, slotLabel } from '../lib/slots.js';

function workdays(business, first) {
  const days = [];
  for (let i = 0; i < 49 && days.length < 7; i++) {
    const day = addDays(first, i);
    if (slotsFor(business, day).length) days.push(day);
  }
  return days;
}

export function picker(ctx, job = {}) {
  const days = workdays(ctx.business, today());
  let date = job.appointment_date || days[0] || today();
  let selected = job.slot_start;
  const input = h('input', { type: 'date', 'aria-label': 'Anderes Datum', value: date });
  const calendar = box('picker');
  const strip = box('days');
  const grid = box('slots' + (ctx.business.slots.exact ? ' exact' : ''));
  const alert = h('p', { class: 'warning', role: 'status' });
  const dateLabel = span('', shortDay(date));
  const custom = h('label', { class: 'custom-date' }, icon('calendar'), dateLabel, input);

  function change(day) {
    if (!day) { input.value = date; return; }
    ctx.dirty = true;
    date = day;
    dateLabel.textContent = shortDay(day);
    input.value = day;
    selected = null;
    render();
  }

  for (const day of days) {
    const [weekday, number] = shortDay(day).split(', ');
    const label = day === today() ? 'Heute' : day === addDays(today(), 1) ? 'Morgen' : weekday;
    strip.append(btn([label, span('', number)], () => change(day), '', { 'data-day': day }));
  }
  function select(slot) {
    selected = slot.slot_start;
    for (const button of grid.children) button.setAttribute('aria-pressed', String(button.dataset.start === selected));
    alert.textContent = slot.full ? 'Zeitfenster voll. Sie können trotzdem buchen.' : '';
    if (slot.full) alert.scrollIntoView({ block: 'nearest' });
    ctx.dirty = true;
  }
  function render() {
    for (const button of strip.children) button.setAttribute('aria-pressed', String(button.dataset.day === date));
    const slots = slotsFor(ctx.business, date, ctx.jobs, job.id);
    alert.textContent = slots.length ? '' : 'Geschlossen. Bitte einen anderen Tag wählen.';
    grid.replaceChildren(...slots.map(slot => btn([slotLabel(slot),
      span('', slot.full ? 'voll' : (ctx.business.slots.capacity - slot.count) + ' frei')],
    () => select(slot), slot.full ? 'full' : '', {
      'data-start': slot.slot_start, 'aria-pressed': String(slot.slot_start === selected)
    })));
  }

  input.onchange = () => change(input.value);
  calendar.append(box('line', h('h3', {}, 'Termin wählen'), custom), strip, grid, alert);
  render();
  return {
    el: calendar,
    value() {
      const slot = slotsFor(ctx.business, date).find(s => s.slot_start === selected);
      if (!slot) throw new Error('Bitte eine Uhrzeit wählen.');
      return { appointment_date: date, slot_start: slot.slot_start, slot_end: slot.slot_end };
    }
  };
}
