import { h, btn, box, span } from '../ui.js';
import { today, addDays, formatDay } from '../lib/dates.js';
import { slotsFor, slotLabel } from '../lib/slots.js';

export function picker(ctx, job = {}) {
  const input = h('input', { type: 'date', 'aria-label': 'Termindatum', value: job.appointment_date || today() });
  const calendar = box('stack');
  let chosen = job.slot_start;
  function update(day) {
    input.value = day;
    chosen = null;
    render();
  }

  function render() {
    const day = input.value;
    const slots = day ? slotsFor(ctx.business, day, ctx.jobs, job.id) : [];
    const alert = h('p', { class: 'warning', role: 'status' });
    const grid = box('slots');
    function select(slot) {
      chosen = slot.slot_start;
      for (const button of grid.children) button.setAttribute('aria-pressed', String(button.dataset.start === chosen));
      alert.textContent = slot.full ? 'Dieses Zeitfenster ist voll. Sie können trotzdem buchen.' : '';
      ctx.dirty = true;
    }
    for (const slot of slots) {
      grid.append(btn([slotLabel(slot),
        span('', slot.full ? 'Voll' : (ctx.business.slots.capacity - slot.count) + ' frei')],
      () => select(slot), slot.full ? 'full' : '', {
        'data-start': slot.slot_start, 'aria-pressed': String(slot.slot_start === chosen)
      }));
    }
    calendar.replaceChildren(
      box('pair', ['Heute', 'Morgen'].map((label, n) =>
        btn(label, () => update(addDays(today(), n)), day === addDays(today(), n) ? 'soft' : ''))),
      input, h('strong', {}, day ? formatDay(day) : 'Bitte Datum wählen.'),
      day && !slots.length ? h('p', { class: 'muted' }, 'Geschlossen') : grid, alert);
  }
  input.onchange = () => update(input.value);
  render();
  return {
    el: calendar,
    value() {
      const slot = input.value && slotsFor(ctx.business, input.value).find(s => s.slot_start === chosen);
      if (!slot) throw new Error('Bitte einen geöffneten Tag und eine Uhrzeit wählen.');
      return { appointment_date: input.value, slot_start: slot.slot_start, slot_end: slot.slot_end };
    }
  };
}
