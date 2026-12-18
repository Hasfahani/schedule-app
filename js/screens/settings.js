import { icon } from '../icons.js';
import { h, box, btn } from '../ui.js';
import { version } from '../config.js';
import { today } from '../lib/dates.js';
import { csv, download } from '../lib/export.js';

export function settings(ctx) {
  function exportFile(table) {
    return ctx.run(async () => {
      const data = await ctx.data.exportAll();
      const filename = ctx.businessId + '-' + today() + '-';
      if (table) download(filename + table + '.csv', csv(data[table]));
      else download(filename + 'backup.json', JSON.stringify(data, null, 2));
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
  return box('stack narrow settings', h('h1', {}, 'Einstellungen'),
    box('card profile', h('h3', {}, ctx.business.name), h('p', { class: 'muted' }, 'Demo · Version ' + version),
      h('p', {}, 'Die Beispieldaten bleiben in diesem Browser. Bewertungslinks und markierte Kontaktdaten sind Platzhalter.')),
    h('h2', {}, 'Daten exportieren'),
    box('card list', item('Kunden als CSV', () => exportFile('customers')),
      item('Aufträge als CSV', () => exportFile('jobs')), item('Alle Daten als JSON', () => exportFile())),
    h('h2', {}, 'Auf dem Handy installieren'),
    box('card list',
      h('details', {}, h('summary', {}, 'iPhone'), h('p', {}, 'In Safari auf „Teilen“ tippen, „Zum Home-Bildschirm“ wählen und mit „Hinzufügen“ bestätigen.')),
      h('details', {}, h('summary', {}, 'Android'), h('p', {}, 'In Chrome das Menü ⋮ öffnen, „Zum Startbildschirm hinzufügen“ wählen und „Installieren“ bestätigen.'))),
    btn('Beispieldaten zurücksetzen', reset, 'plain'));
}
