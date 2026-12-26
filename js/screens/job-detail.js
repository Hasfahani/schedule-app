import { h, box, btn, span, serviceLine, call, route, gallery, statusPill, whatsapp, landingPage, where, email, mailTo } from '../ui.js';
import { syncNetwork } from '../network.js';
import { icon } from '../icons.js';
import { shortDay } from '../lib/dates.js';
import { slotLabel } from '../lib/slots.js';
import { message } from '../lib/templates.js';
import { jobNotes, notesChange } from '../lib/job-form.js';
import { compressPhoto } from '../lib/photos.js';
import { picker } from './picker.js';

// What he needs now is big and on top: call, WhatsApp, route, the notes and one or two
// buttons at the bottom. Everything else waits under „Mehr“.
export function detail(ctx, job, preview) {
  const c = ctx.customer(job.customer_id);
  const completed = job.status === 'erledigt';
  const scheduled = job.status === 'geplant';
  const fresh = job.status === 'neu';
  const el = box('stack detail');
  // One notes text: the enquiry's problem and the technician's notes.
  const work = h('textarea', { rows: 3, placeholder: 'Problem, Hinweise, ausgeführte Arbeiten …' }, jobNotes(job));
  const noteState = span('caption');
  work.oninput = () => { ctx.dirty = true; noteState.textContent = ''; };
  let pending;
  async function saveNotes() {
    if (pending) await pending;
    const change = notesChange(job, work.value);
    if (!Object.keys(change).length) return;
    const value = work.value;
    pending = ctx.data.saveJob({ id: job.id, ...change });
    try {
      await pending;
      Object.assign(job, change);
      if (work.value === value) noteState.textContent = 'Gespeichert ✓';
      await ctx.refresh();
    } finally { pending = null; }
  }
  work.onchange = () => ctx.run(saveNotes);
  ctx.beforeClose = saveNotes;

  const save = changes => ctx.run(async () => {
    if (el.inert) return;
    el.inert = true;
    try {
      if (pending) await pending;
      await ctx.changeStatus(job, { ...notesChange(job, work.value), ...changes });
    } finally { el.inert = false; }
  });

  const when = job.appointment_date && shortDay(job.appointment_date) + ' · ' + slotLabel(job) + ' Uhr';
  el.append(box('info', box('line', statusPill(job.status)), when && h('h3', { class: 'when' }, when),
    serviceLine(ctx, job), where(ctx, c), mailTo(ctx, c), landingPage(job)));
  el.append(box('shortcuts', call(ctx, c), whatsapp(ctx, job, null, 'WhatsApp'), route(ctx, c)));
  el.append(h('label', {}, 'Notizen ', noteState, work));

  const assignment = picker(ctx, job);
  const book = btn([icon('calendar'), fresh ? 'Termin geben' : 'Termin speichern'], () => ctx.run(() =>
    save({ ...assignment.value(), status: 'geplant' })), 'solid book-save', { 'data-write': true });
  const finish = btn([icon('done'), 'Erledigt'], () => save({ status: 'erledigt' }), 'solid finish', { 'data-write': true });
  const actions = box('footer job-actions');
  const booking = h('details', {}, h('summary', {}, icon('calendar'), scheduled ? 'Termin verschieben' : 'Termin festlegen'),
    assignment.el);
  const more = h('details', { class: 'more' }, h('summary', {}, 'Mehr'));
  function showActions() {
    if (fresh || booking.open) actions.replaceChildren(book);
    else if (preview) actions.replaceChildren(whatsapp(ctx, job, 'confirmation', 'Termin per WhatsApp bestätigen', 'solid'));
    else if (completed) actions.replaceChildren();
    else if (scheduled) actions.replaceChildren(whatsapp(ctx, job, 'onTheWay', 'Bin unterwegs', 'soft'), finish);
    else actions.replaceChildren(btn([icon('calendar'), 'Termin geben'], () => {
      more.open = booking.open = true;
      booking.scrollIntoView({ block: 'start' });
    }, 'soft'), finish);
    actions.hidden = !actions.children.length;
    syncNetwork();
  }
  if (fresh) el.append(assignment.el);
  if (preview) {
    el.append(box('stack', h('h3', {}, 'Nachricht an den Kunden'),
      h('p', { class: 'message' }, message(ctx.business, 'confirmation', c, job)),
      // With a phone the big button is WhatsApp; email stays possible.
      c.phone && email(ctx, job, 'confirmation', 'Lieber per E-Mail bestätigen', 'soft')));
  }
  const photos = box('stack', gallery(ctx, job.id));
  el.append(photos);

  function photoInput(camera) {
    const file = h('input', { type: 'file', hidden: true, accept: 'image/*', capture: camera ? 'environment' : null });
    const button = btn([icon(camera ? 'camera' : 'photo'), camera ? 'Foto aufnehmen' : 'Foto aus Galerie'],
      () => file.click(), '', { 'data-write': true });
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
  const change = (symbol, label, changes) => btn([icon(symbol), label], () => save(changes), '', { 'data-write': true });
  const list = box('more-list',
    scheduled && !preview && whatsapp(ctx, job, 'confirmation', 'Termin per WhatsApp bestätigen'),
    scheduled && !preview && c.phone && email(ctx, job, 'confirmation', 'Termin per E-Mail bestätigen'),
    !fresh && booking,
    photoInput(true), photoInput(false),
    btn([icon('edit'), 'Auftrag bearbeiten'], () => ctx.run(async () => {
      await saveNotes();
      ctx.form(job, c);
    })),
    fresh && change('done', 'Erledigt', { status: 'erledigt' }),
    job.status !== 'warten_auf_teil' && change('part', 'Wartet auf Teil', { status: 'warten_auf_teil' }),
    !fresh && change('inbox', 'Zurück zu Anfragen', { status: 'neu', appointment_date: null, slot_start: null, slot_end: null }),
    job.status !== 'abgesagt' && change('close', 'Absagen', { status: 'abgesagt' }));
  more.append(list);
  booking.ontoggle = showActions;
  el.append(more, actions);
  showActions();
  return el;
}
