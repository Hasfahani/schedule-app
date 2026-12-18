import { h, box, btn, span, money, serviceLine, call, route, gallery, statusPill, whatsapp, landingPage } from '../ui.js';
import { icon } from '../icons.js';
import { shortDay } from '../lib/dates.js';
import { slotLabel } from '../lib/slots.js';
import { message } from '../lib/templates.js';
import { compressPhoto } from '../lib/photos.js';
import { picker } from './picker.js';

export function detail(ctx, job, preview) {
  const c = ctx.customer(job.customer_id);
  const completed = job.status === 'erledigt';
  const scheduled = job.status === 'geplant';
  const fresh = job.status === 'neu';
  const el = box('stack detail');
  const work = h('textarea', { rows: 2, placeholder: 'Material, ausgeführte Arbeiten …' }, job.work_notes);
  const noteState = span('caption');
  work.oninput = () => { ctx.dirty = true; noteState.textContent = ''; };
  const saveNotes = async () => {
    if (work.value === job.work_notes) return;
    await ctx.data.saveJob({ id: job.id, work_notes: work.value });
    job.work_notes = work.value;
    noteState.textContent = 'Gespeichert ✓';
    await ctx.refresh();
  };
  work.onchange = () => ctx.run(saveNotes);
  ctx.beforeClose = saveNotes;

  const when = job.appointment_date && shortDay(job.appointment_date) + ' · ' + slotLabel(job) + ' Uhr';
  el.append(box('info',
    box('line', statusPill(job.status), span('caption', [job.source, job.fee == null ? null : money(job.fee)].filter(Boolean).join(' · '))),
    when && h('h3', {}, when), serviceLine(ctx, job), job.model && span('muted', job.model),
    job.problem && h('p', {}, job.problem),
    landingPage(job),
    job.done_by === 'partner' && span('internal', icon('lock'), 'Partner · nur intern', job.partner_name && ' · ' + job.partner_name)));

  const save = changes => ctx.changeStatus(job, { ...changes, work_notes: work.value });
  const assignment = picker(ctx, job);
  const book = btn([icon('calendar'), fresh ? 'Termin geben' : 'Termin speichern'], () => ctx.run(() =>
    save({ ...assignment.value(), status: 'geplant' })), 'solid book-save');
  const finish = btn([icon('done'), 'Erledigt'], () => save({ status: 'erledigt' }), 'solid finish');
  const actions = box('footer job-actions');
  const booking = h('details', {}, h('summary', {}, scheduled ? 'Termin verschieben' : 'Termin festlegen'),
    assignment.el);
  function showActions() {
    if (fresh || booking.open) actions.replaceChildren(book);
    else if (preview) actions.replaceChildren(whatsapp(ctx, job, 'confirmation', 'Termin per WhatsApp bestätigen', 'solid'));
    else if (completed) actions.replaceChildren(whatsapp(ctx, job, 'review', 'Bewertung anfragen', 'solid'));
    else if (scheduled) actions.replaceChildren(route(ctx, c), whatsapp(ctx, job, 'onTheWay', 'Unterwegs', 'soft'), finish);
    else actions.replaceChildren(btn('Termin geben', () => {
      booking.open = true;
      booking.scrollIntoView({ block: 'center' });
    }, 'soft'), finish);
  }
  if (fresh) el.append(assignment.el);
  if (scheduled || completed) {
    const kind = completed ? 'review' : 'confirmation';
    const title = preview ? 'Nachrichtenvorschau' : completed ? 'Bewertungstext' : 'Termin bestätigen';
    el.append(h('details', { open: preview }, h('summary', {}, title),
      h('p', { class: 'message' }, message(ctx.business, kind, c, job)),
      scheduled && !preview && whatsapp(ctx, job, kind, 'Termin per WhatsApp bestätigen', 'soft')));
  }
  el.append(box('contacts', route(ctx, c, true), box('line', call(c, true), whatsapp(ctx, job, null, 'WhatsApp', 'plain'))));
  if (!fresh) {
    booking.ontoggle = showActions;
    el.append(booking);
  }
  if (preview) {
    el.append(box('pair', whatsapp(ctx, job, 'onTheWay', 'Unterwegs', 'soft'), finish));
  }
  el.append(btn([icon('edit'), 'Auftrag bearbeiten'], () => ctx.run(async () => {
    await saveNotes();
    ctx.form(job, c);
  })), h('label', {}, 'Arbeitsnotizen ', noteState, work));
  const photos = box('stack', gallery(ctx, job.id));
  function photoInput(camera) {
    const file = h('input', { type: 'file', hidden: true, accept: 'image/*', capture: camera ? 'environment' : null });
    const button = btn([icon(camera ? 'camera' : 'photo'), camera ? 'Kamera' : 'Galerie'], () => file.click());
    file.onchange = () => ctx.run(async () => {
      if (!file.files.length) return;
      let jpeg;
      try { jpeg = await compressPhoto(file.files[0]); }
      catch { throw new Error('Das Foto konnte nicht gelesen werden. Bitte ein anderes Bild wählen.'); }
      await ctx.data.uploadPhoto(job.id, jpeg);
      await ctx.refresh();
      photos.replaceChildren(gallery(ctx, job.id));
      file.value = '';
    }, button);
    return box('', file, button);
  }
  el.append(box('photo-section', h('h3', {}, 'Fotos'), photos, box('pair', photoInput(true), photoInput(false))));

  const changes = box('chips');
  if (!fresh) changes.append(btn('Zurück zu Anfragen', () =>
    save({ status: 'neu', appointment_date: null, slot_start: null, slot_end: null })));
  if (job.status !== 'warten_auf_teil') changes.append(btn('Wartet auf Teil', () => save({ status: 'warten_auf_teil' })));
  if (fresh) changes.append(finish);
  if (job.status !== 'abgesagt') changes.append(btn('Absagen', () => save({ status: 'abgesagt' })));
  el.append(h('details', {}, h('summary', {}, 'Status ändern'), changes), actions);
  showActions();
  return el;
}
