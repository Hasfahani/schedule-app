import { icon } from '../icons.js';
import { h, box, btn } from '../ui.js';
import { version } from '../config.js';
import { today } from '../lib/dates.js';
import { csv, download } from '../lib/export.js';

export function settings(ctx) {
  function exportFile(table) {
    return ctx.run(async () => {
      const filename = ctx.businessId + '-' + today() + '-';
      if (table) {
        const rows = table === 'jobs' ? await ctx.data.listJobs() : await ctx.data.listCustomers();
        download(filename + table + '.csv', csv(rows));
      } else {
        download(filename + 'backup.json', JSON.stringify(await ctx.data.exportAll(), null, 2));
      }
    });
  }
  async function reset() {
    if (!await ctx.ask('Alle lokalen Aufträge, Fotos und Kunden von ' + ctx.business.shortName +
      ' durch die Beispieldaten ersetzen?', 'Zurücksetzen')) return;
    ctx.run(async () => {
      await ctx.data.resetDemo();
      ctx.query = '';
      await ctx.refresh('today');
      ctx.notify('Beispieldaten wiederhergestellt.');
    });
  }

  const item = (title, action) => btn([title, icon('download')], action, 'plain');
  const topic = ([title, text]) => h('details', {}, h('summary', {}, title), h('p', {}, text));
  const help = [
    ['Neue Anfrage aufnehmen', 'Unten auf „+“ tippen. Pflicht sind nur der Name und eine Telefonnummer oder E-Mail ' +
      '(unter „Mehr Details“). Ist die Nummer schon bekannt, ' +
      'schlägt die App den Kunden vor und übernimmt seine Daten. Gerät, Marke und Gebiet antippen. ' +
      'Die Anfahrtsgebühr wird aus dem Gebiet eingetragen und lässt sich ändern.'],
    ['Termin geben', 'Unter „Anfragen“ bei der Anfrage „Termin geben“ tippen, dann Tag und Zeitfenster wählen. ' +
      'Passt kein Zeitfenster, „Eigene Uhrzeit eingeben“ tippen und Von und Bis wählen, z. B. 15:00 bis 18:00. ' +
      'Pro Stunde passt ein Auftrag: In 15:00 bis 18:00 passen also 3 Aufträge. Weitere Aufträge einfach mit ' +
      'derselben Zeit eintragen. Ist eine Zeit schon voll, erscheint ein Hinweis. Buchen geht trotzdem.'],
    ['Termin bestätigen', 'Nach dem Speichern „Termin per WhatsApp bestätigen“ tippen. WhatsApp öffnet sich mit ' +
      'fertigem Text, nur noch senden. Ohne Telefonnummer öffnet sich stattdessen eine E-Mail. ' +
      'Die Sprache stellen Sie beim Kunden unter „Nachrichtensprache“ ein.'],
    ['Der Arbeitstag', '„Heute“ zeigt alle Termine nach Uhrzeit. Mit „Anrufen“, „Route“ und „Bin unterwegs“ ' +
      'erreichen Sie den Kunden schnell. Unter „Erinnerungen für morgen“ mit „Erinnern“ die Kunden von morgen benachrichtigen.'],
    ['Auftrag abschließen', '„Erledigt“ tippen. Danach mit „Bewertung anfragen“ den Bewertungslink per WhatsApp senden. ' +
      'Unter „Status ändern“ gibt es auch „Wartet auf Teil“ und „Absagen“. Arbeitsnotizen stehen direkt im Auftrag.'],
    ['Kunden finden', 'Unter „Kunden“ nach Name, Telefon oder Straße suchen. Dort steht der ganze Verlauf. ' +
      '„Neuer Auftrag für diesen Kunden“ legt sofort einen neuen Auftrag an.'],
    ctx.business.flags.partnerJobs && ['Aufträge für Partner', 'Im Auftrag über „Auftrag bearbeiten“ bei „Ausgeführt von“ ' +
      '„Partner“ wählen und den Namen eintragen. Das bleibt intern und steht nie in Nachrichten an Kunden.'],
    ['Daten sichern', 'Einmal im Monat unten „Alle Daten als JSON“ exportieren und die Datei sicher aufbewahren.']
  ].filter(Boolean);
  return box('stack narrow settings', h('h1', {}, 'Einstellungen'),
    box('card profile', h('h3', {}, ctx.business.name), h('p', { class: 'muted' }, (ctx.demo ? 'Demo' : 'Live') + ' · Version ' + version),
      ctx.demo && h('p', {}, 'Die Beispieldaten bleiben in diesem Browser. Bewertungslinks und markierte Kontaktdaten sind Platzhalter.')),
    h('h2', {}, 'So funktioniert’s'),
    box('card list', ...help.map(topic)),
    h('h2', {}, 'Daten exportieren'),
    box('card list', item('Kunden als CSV', () => exportFile('customers')),
      item('Aufträge als CSV', () => exportFile('jobs')), item('Alle Daten als JSON', () => exportFile())),
    h('h2', {}, 'Auf dem Handy installieren'),
    box('card list',
      h('details', {}, h('summary', {}, 'iPhone'), h('p', {}, 'In Safari auf „Teilen“ tippen, „Zum Home-Bildschirm“ wählen und mit „Hinzufügen“ bestätigen.')),
      h('details', {}, h('summary', {}, 'Android'), h('p', {}, 'In Chrome das Menü ⋮ öffnen, „Zum Startbildschirm hinzufügen“ wählen und „Installieren“ bestätigen.'))),
    ctx.demo ? btn('Beispieldaten zurücksetzen', reset, 'plain')
      : btn('Abmelden', () => ctx.run(ctx.logout), 'plain'));
}
