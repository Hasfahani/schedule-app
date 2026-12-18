export async function install({ business, businessId, demo }) {
  if ('serviceWorker' in navigator) await navigator.serviceWorker.register('sw.js');
  const manifest = await (await fetch('manifest.json')).json();
  // Resolve against the app folder, so it works at a domain root or in a subfolder.
  const absolute = path => new URL(path, new URL('./', location.href)).href;
  manifest.start_url = absolute(demo ? './?demo=1&business=' + businessId : './');
  manifest.id = manifest.start_url;
  manifest.scope = absolute('./');
  manifest.name = business.name + ' · Terminplaner';
  manifest.short_name = business.shortName;
  manifest.theme_color = business.theme;
  manifest.icons.forEach(icon => { icon.src = absolute(icon.src); });
  const link = document.createElement('link');
  link.rel = 'manifest';
  link.href = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(manifest));
  document.head.append(link);
}
