import { h, btn, box, span } from '../ui.js';
import { icon } from '../icons.js';
import { today, addDays, shortDay } from '../lib/dates.js';
import { slotsFor, slotLabel, customSlot, addMinutes, minutes } from '../lib/slots.js';

function workdays(business, first) {
  const days = [];
  for (let i = 0; i < 49 && days.length < 7; i++) {
    const day = addDays(first, i);
    if (slotsFor(business, day).length) days.push(day);
  }
  return days;
}

export function picker(ctx, job = {}) {
  const { business } = ctx;
  const days = workdays(business, today());
  let date = job.appointment_date || days[0] || today();
  let selected = job.slot_start;
  const input = h('input', { type: 'date', 'aria-label': 'Anderes Datum', value: date });
  const calendar = box('picker');
  const strip = box('days');
  const grid = box('slots' + (business.slots.exact ? ' exact' : ''));
  const alert = h('p', { class: 'warning', role: 'status' });
  const dateLabel = span('', shortDay(date));
  const custom = h('label', { class: 'custom-date' }, icon('calendar'), dateLabel, input);

  // Own time: any start and end, e.g. 15:00–17:00, next to the fixed windows.
  let own = false;
  let duration = business.slots.length;
  const from = h('input', { type: 'time', step: 300 });
  const until = h('input', { type: 'time', step: 300 });
  const ownToggle = btn([icon('clock'), 'Eigene Uhrzeit eingeben'], () => setOwn(!own), 'own-toggle',
    { 'aria-pressed': 'false', 'aria-expanded': 'false' });
  const example = business.slots.exact ? 'Zum Beispiel 15:15 Uhr.' : 'Zum Beispiel 15:00 bis 18:00 Uhr.';
  const room = h('p', { class: 'muted', 'aria-live': 'polite' }, example);
  const ownFields = box('own-time',
    box('pair', h('label', {}, 'Von', from), !business.slots.exact && h('label', {}, 'Bis', until)), room);
  ownFields.hidden = true;

  const slots = () => slotsFor(business, date, ctx.jobs, job.id);
  const markGrid = () => {
    for (const button of grid.children) button.setAttribute('aria-pressed', String(!own && button.dataset.start === selected));
  };

  function setOwn(on) {
    ctx.dirty = true;
    own = on;
    ownToggle.setAttribute('aria-pressed', String(on));
    ownToggle.setAttribute('aria-expanded', String(on));
    ownFields.hidden = !on;
    if (on && !from.value) {
      // Start from the chosen window, so moving 14:00–16:00 to 15:00 is one change.
      const slot = slots().find(s => s.slot_start === selected);
      if (slot) { from.value = slot.slot_start; until.value = slot.slot_end || ''; }
    }
    markGrid();
    checkOwn();
    if (on) ownFields.scrollIntoView({ block: 'nearest' });
  }
  function checkOwn() {
    room.textContent = example;
    if (!own || !from.value) { alert.textContent = ''; return; }
    try {
      const slot = customSlot(business, date, from.value.slice(0, 5), until.value.slice(0, 5), ctx.jobs, job.id);
      // E.g. "Platz für 3 Aufträge, 1 schon geplant, 2 frei."
      if (slot.slot_end) {
        room.textContent = `Platz für ${slot.capacity} ${slot.capacity === 1 ? 'Auftrag' : 'Aufträge'}, ` +
          `${slot.count} schon geplant, ${Math.max(slot.capacity - slot.count, 0)} frei.`;
      }
      alert.textContent = slot.full ? `Diese Zeit ist voll (${slot.count} von ${slot.capacity} geplant). Sie können trotzdem buchen.`
        : slot.outside ? 'Außerhalb der Arbeitszeit. Sie können trotzdem buchen.' : '';
    } catch (error) { alert.textContent = error.message; }
  }
  from.oninput = () => {
    ctx.dirty = true;
    // Keep the length when the start moves: 14–16 becomes 15–17.
    if (!business.slots.exact && from.value) until.value = addMinutes(from.value.slice(0, 5), duration);
    checkOwn();
  };
  until.oninput = () => {
    ctx.dirty = true;
    if (from.value && until.value && until.value > from.value) {
      duration = minutes(until.value.slice(0, 5)) - minutes(from.value.slice(0, 5));
    }
    checkOwn();
  };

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
    if (own) setOwn(false);
    markGrid();
    alert.textContent = slot.full ? 'Zeitfenster voll. Sie können trotzdem buchen.' : '';
    if (slot.full) alert.scrollIntoView({ block: 'nearest' });
    ctx.dirty = true;
  }
  function render() {
    for (const button of strip.children) button.setAttribute('aria-pressed', String(button.dataset.day === date));
    const list = slots();
    grid.replaceChildren(...list.map(slot => btn([slotLabel(slot),
      span('', slot.full ? 'voll' : Math.max(business.slots.capacity - slot.count, 0) + ' frei')],
    () => select(slot), slot.full ? 'full' : '', { 'data-start': slot.slot_start })));
    markGrid();
    if (own) checkOwn();
    else alert.textContent = list.length ? '' : 'Geschlossen. Bitte einen anderen Tag wählen.';
  }

  input.onchange = () => change(input.value);
  calendar.append(box('line', h('h3', {}, 'Termin wählen'), custom), strip, grid, ownToggle, ownFields, alert);
  render();
  // A saved time that is not one of the windows opens as an own time.
  if (job.slot_start && !slots().some(s => s.slot_start === job.slot_start && s.slot_end === job.slot_end)) {
    from.value = job.slot_start;
    until.value = job.slot_end || '';
    if (job.slot_end) duration = minutes(job.slot_end) - minutes(job.slot_start);
    const dirty = ctx.dirty;
    setOwn(true);
    ctx.dirty = dirty;
  }
  return {
    el: calendar,
    value() {
      if (own) {
        const slot = customSlot(business, date, from.value.slice(0, 5), until.value.slice(0, 5));
        return { appointment_date: date, slot_start: slot.slot_start, slot_end: slot.slot_end };
      }
      const slot = slotsFor(business, date).find(s => s.slot_start === selected);
      if (!slot) throw new Error('Bitte eine Uhrzeit wählen.');
      return { appointment_date: date, slot_start: slot.slot_start, slot_end: slot.slot_end };
    }
  };
}
