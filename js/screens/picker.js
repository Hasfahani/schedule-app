import { h, btn, box, span } from '../ui.js';
import { icon } from '../icons.js';
import { today, addDays, shortDay } from '../lib/dates.js';
import { slotsFor, slotLabel, customSlot, addMinutes, minutes, ownWindows } from '../lib/slots.js';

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

  // Own time: any start and end, e.g. 15:00–18:00, with as many jobs as needed.
  let own = false;
  let duration = business.slots.length;
  const from = h('input', { type: 'time', step: 300 });
  const until = h('input', { type: 'time', step: 300 });
  const ownToggle = btn([icon('clock'), 'Eigene Uhrzeit eingeben'], () => setOwn(!own), 'own-toggle',
    { 'aria-pressed': 'false', 'aria-expanded': 'false' });
  // Own times already used that day, so the next customer joins with one tap.
  const used = box('slots own-windows');
  const booked = h('div', { class: 'booked', 'aria-live': 'polite' });
  const ownFields = box('own-time',
    box('pair', h('label', {}, 'Von', from), !business.slots.exact && h('label', {}, 'Bis', until)),
    h('p', { class: 'muted' }, business.slots.exact ? 'Zum Beispiel 15:15 Uhr.' : 'Zum Beispiel 15:00 bis 18:00 Uhr.'));
  ownFields.hidden = true;

  const slots = () => slotsFor(business, date, ctx.jobs, job.id);
  // The jobs already in the chosen time, one after another. An own time also shows
  // each job's time, since it can overlap jobs with other times.
  function showBooked(list, title, withTime = false) {
    booked.replaceChildren(...(list.length
      ? [h('strong', {}, `${title} (${list.length}):`), h('ol', {}, list.map(j => {
        const name = ctx.customer(j.customer_id)?.name || 'Kunde';
        return h('li', {}, [withTime && slotLabel(j), name, j.service].filter(Boolean).join(' · '));
      }))]
      : [span('muted', 'Noch kein Auftrag in dieser Zeit.')]));
  }
  const ownValue = () => [from.value.slice(0, 5), until.value.slice(0, 5)].filter(Boolean).join('–');
  const markGrid = () => {
    for (const button of grid.children) button.setAttribute('aria-pressed', String(!own && button.dataset.start === selected));
    for (const button of used.children) button.setAttribute('aria-pressed', String(own && button.dataset.time === ownValue()));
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
    markGrid();
    if (!own) {
      const chosen = slots().find(s => s.slot_start === selected);
      if (chosen) showBooked(chosen.jobs, 'Schon in diesem Zeitfenster'); else booked.replaceChildren();
    }
    if (!own || !from.value) { if (own) booked.replaceChildren(); alert.textContent = ''; return; }
    try {
      const slot = customSlot(business, date, from.value.slice(0, 5), until.value.slice(0, 5), ctx.jobs, job.id);
      showBooked(slot.jobs, 'Schon geplant in dieser Zeit', true);
      alert.textContent = slot.outside ? 'Außerhalb der Arbeitszeit. Sie können trotzdem buchen.' : '';
    } catch (error) { alert.textContent = error.message; }
  }
  function useWindow(time) {
    from.value = time.slot_start;
    until.value = time.slot_end || '';
    if (time.slot_end) duration = minutes(time.slot_end) - minutes(time.slot_start);
    if (own) { ctx.dirty = true; checkOwn(); } else setOwn(true);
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
    showBooked(slot.jobs, 'Schon in diesem Zeitfenster');
    alert.textContent = slot.full ? 'Zeitfenster voll. Sie können trotzdem buchen.' : '';
    if (slot.full) alert.scrollIntoView({ block: 'nearest' });
    ctx.dirty = true;
  }
  function render() {
    for (const button of strip.children) button.setAttribute('aria-pressed', String(button.dataset.day === date));
    const list = slots();
    // Without a limit a window shows how many jobs it has, otherwise how many places are free.
    const room = slot => business.slots.capacity == null
      ? (slot.count ? slot.count + (slot.count === 1 ? ' Auftrag' : ' Aufträge') : 'frei')
      : slot.full ? 'voll' : Math.max(business.slots.capacity - slot.count, 0) + ' frei';
    grid.replaceChildren(...list.map(slot => btn([slotLabel(slot), span('', room(slot))],
    () => select(slot), slot.full ? 'full' : '', { 'data-start': slot.slot_start })));
    used.replaceChildren(...ownWindows(business, date, ctx.jobs, job.id).map(time => btn([slotLabel(time),
      span('', time.count + (time.count === 1 ? ' Auftrag' : ' Aufträge'))],
    () => useWindow(time), '', { 'data-time': slotLabel(time) })));
    used.hidden = !used.children.length;
    checkOwn();
    if (!own && !list.length) alert.textContent = 'Geschlossen. Bitte einen anderen Tag wählen.';
  }

  input.onchange = () => change(input.value);
  calendar.append(box('line', h('h3', {}, 'Termin wählen'), custom), strip, grid, used, ownToggle, ownFields, alert, booked);
  render();
  // A saved time that is not one of the windows opens as an own time, and no window
  // is preselected, so switching it off never silently picks a window with the same start.
  if (job.slot_start && !slots().some(s => s.slot_start === job.slot_start && s.slot_end === job.slot_end)) {
    selected = null;
    from.value = job.slot_start;
    until.value = job.slot_end || '';
    if (job.slot_end) duration = minutes(job.slot_end) - minutes(job.slot_start);
    const dirty = ctx.dirty;
    setOwn(true);
    ctx.dirty = dirty;
  }
  return {
    el: calendar,
    // Whether a time was picked. Without one a new job stays an enquiry.
    chosen: () => own ? Boolean(from.value) : selected != null,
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
