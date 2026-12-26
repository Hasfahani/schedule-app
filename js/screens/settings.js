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
    ['WhatsApp-Anfrage aufnehmen', 'In WhatsApp die Nachricht des Kunden lange drücken und „Kopieren“ wählen. ' +
      'In der App unten auf „Neu“ und dann „Aus WhatsApp einfügen“ tippen. Die App trägt Name, Nummer, Adresse, ' +
      'Gerät und Nachricht selbst ein. Bitte kurz prüfen und „Speichern“ tippen.'],
    ['Neue Anfrage aufnehmen', 'Unten auf „Neu“ tippen. Pflicht sind nur Name und Telefonnummer. Ist die Nummer ' +
      'schon bekannt, schlägt die App den Kunden vor und übernimmt seine Daten. Adresse, Gerät und Notizen ' +
      'nach Bedarf ergänzen. Mit Tag und Zeitfenster wird es gleich ein Termin, sonst eine Anfrage.'],
    ['Termin geben', 'Unter „Anfragen“ bei der Anfrage „Termin geben“ tippen, dann Tag und Zeitfenster wählen. ' +
      'In jedes Zeitfenster passen beliebig viele Kunden. Auf dem Knopf steht, wie viele schon drin sind, ' +
      'und darunter, wer. Passt kein Zeitfenster, „Eigene Uhrzeit eingeben“ tippen und Von und Bis wählen. ' +
      'Schon genutzte eigene Zeiten erscheinen als eigene Knöpfe, der nächste Kunde kommt mit einem Tipp dazu.'],
    ['Termin bestätigen', 'Nach dem Speichern „Termin per WhatsApp bestätigen“ tippen. WhatsApp öffnet sich mit ' +
      'fertigem Text, nur noch senden. Hat der Kunde nur eine E-Mail-Adresse geschickt, öffnet sich stattdessen eine fertige E-Mail. Hat er beides, geht auch „Lieber per E-Mail bestätigen“.'],
    ['Der Arbeitstag', '„Heute“ zeigt alle Termine nach Uhrzeit. Mit den Pfeilen oben oder einem Tipp auf das Datum ' +
      'sehen Sie andere Tage. Im Auftrag stehen „Anrufen“, „WhatsApp“ und „Route“ ganz oben. Unter ' +
      '„Erinnerungen für morgen“ mit „Erinnern“ die Kunden von morgen benachrichtigen.'],
    ['Auftrag abschließen', '„Erledigt“ tippen. Unter „Mehr“ gibt es Fotos, „Auftrag bearbeiten“, „Termin verschieben“, ' +
      '„Wartet auf Teil“ und „Absagen“. Notizen zum Problem und zu den Arbeiten stehen direkt im Auftrag.'],
    ['Kunden finden', 'Oben auf die Lupe tippen und nach Name, Telefon oder Straße suchen. Dort steht der ganze ' +
      'Verlauf. „Neuer Auftrag für diesen Kunden“ legt sofort einen neuen Auftrag an.'],
    ['Daten sichern', 'Einmal im Monat unten „Alle Daten als JSON“ exportieren und die Datei sicher aufbewahren.']
  ];
  return box('stack narrow settings', h('h1', {}, 'Einstellungen'),
    box('card profile', h('h3', {}, ctx.business.name), h('p', { class: 'muted' }, (ctx.demo ? 'Demo' : 'Live') + ' · Version ' + version),
      ctx.demo && h('p', {}, 'Die Beispieldaten bleiben in diesem Browser. Markierte Kontaktdaten sind Platzhalter.')),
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
