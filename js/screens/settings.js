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
  function reset() {
    if (!confirm('Alle lokalen Aufträge, Fotos und Kunden von ' + ctx.business.shortName +
      ' durch die Beispieldaten ersetzen?')) return;
    ctx.run(async () => {
      await ctx.data.resetDemo();
      ctx.query = '';
      await ctx.refresh('today');
      ctx.notify('Beispieldaten wiederhergestellt.');
    });
  }

  return box('stack narrow', h('h1', {}, 'Einstellungen'),
    box('card stack', h('h2', {}, ctx.business.name), h('p', {}, 'Version ' + version),
      h('p', {}, 'Demo · Daten bleiben nur in diesem Browser. Keine Anmeldung erforderlich.'),
      h('p', {}, 'Bewertungslink und markierte Kontaktdaten sind Platzhalter.'),
      btn('Beispieldaten zurücksetzen', reset)),
    box('card stack', h('h2', {}, 'Daten exportieren'),
      btn('Kunden als CSV', () => exportFile('customers')),
      btn('Aufträge als CSV', () => exportFile('jobs')),
      btn('Alle Daten als JSON', () => exportFile(), 'solid')),
    box('card stack', h('h2', {}, 'Auf dem Handy installieren'),
      h('p', {}, h('strong', {}, 'iPhone · '), 'In Safari öffnen, auf „Teilen“ tippen und „Zum Home-Bildschirm“ wählen. Mit „Hinzufügen“ bestätigen.'),
      h('p', {}, h('strong', {}, 'Android · '), 'In Chrome das Menü ⋮ öffnen, „Zum Startbildschirm hinzufügen“ wählen und „Installieren“ bestätigen.')));
}
