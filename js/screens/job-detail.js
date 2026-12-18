import { h, box, btn, span, money, address, serviceLine, contact, gallery, statuses, whatsapp } from '../ui.js';
import { icon } from '../icons.js';
import { formatDay } from '../lib/dates.js';
import { slotLabel } from '../lib/slots.js';
import { message } from '../lib/templates.js';
import { compressPhoto } from '../lib/photos.js';
import { picker } from './picker.js';

export function detail(ctx, job, preview) {
  const c = ctx.customer(job.customer_id);
  const completed = job.status === 'erledigt';
  const scheduled = job.status === 'geplant';
  const el = box('stack');
  const work = h('textarea', { rows: 3, placeholder: 'Material, ausgeführte Arbeiten …' }, job.work_notes);
  const noteState = span('muted');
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

  const when = job.appointment_date && formatDay(job.appointment_date, { dateStyle: 'medium' }) + ' · ' + slotLabel(job) + ' Uhr';
  el.append(box('line', serviceLine(ctx, job), span('tag', statuses[job.status])),
    box('stack info', when && h('strong', {}, when),
      [job.model, job.problem, address(c), c.phone,
        [job.source, job.fee == null ? null : money(job.fee)].filter(Boolean).join(' · '),
        job.done_by === 'partner' && 'Partner (intern) · ' + job.partner_name
      ].filter(Boolean).map(text => h('p', {}, text))),
    contact(ctx, job));

  if (scheduled || completed) {
    const kind = completed ? 'review' : 'confirmation';
    const title = completed ? 'Bewertung anfragen' : 'Termin per WhatsApp bestätigen';
    el.append(h('details', { open: preview }, h('summary', {}, 'Nachrichtenvorschau'),
      h('p', { class: 'message' }, message(ctx.business, kind, c, job))),
    whatsapp(ctx, job, kind, title, 'soft'));
  }
  const assignment = picker(ctx, job);
  function save(changes) {
    return ctx.run(async () => {
      await ctx.data.saveJob({ id: job.id, work_notes: work.value, ...changes() });
      await ctx.refresh();
      ctx.detail(job.id, ctx.jobs.find(j => j.id === job.id).status === 'geplant');
    });
  }
  const booking = h('details', { open: job.status === 'neu' },
    h('summary', {}, scheduled ? 'Termin verschieben' : 'Termin festlegen'),
    box('stack', assignment.el,
      btn('Termin speichern', () => save(() => ({ ...assignment.value(), status: 'geplant' })), 'solid')));
  el.append(booking,
    btn('Auftrag bearbeiten', () => ctx.run(async () => {
      await saveNotes();
      ctx.form(job, c);
    })),
    h('label', {}, 'Arbeitsnotizen ', noteState, work),
    box('chips', Object.entries(statuses).map(([key, text]) => {
      if (key === job.status) return null;
      if (key === 'geplant') return btn(text, () => {
        booking.open = true;
        booking.scrollIntoView({ block: 'center' });
      });
      return btn(key === 'abgesagt' ? 'Absagen' : text, () => {
        if (key === 'abgesagt' && !confirm('Auftrag wirklich absagen?')) return;
        save(() => key === 'neu' ? { status: key, appointment_date: null, slot_start: null, slot_end: null } : { status: key });
      }, key === 'erledigt' ? 'solid' : '');
    })));
  const photos = box('stack', gallery(ctx, job.id));
  function photoInput(camera) {
    const file = h('input', { type: 'file', hidden: true, accept: 'image/*', capture: camera ? 'environment' : null });
    const button = btn([icon('camera'), camera ? 'Kamera' : 'Galerie'], () => file.click());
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
  el.append(h('h3', {}, 'Fotos'), photos, box('pair', photoInput(true), photoInput(false)));
  return el;
}
