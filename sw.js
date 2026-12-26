const prefix = 'schedule-shell-';
const cacheName = prefix + 'v21';
// The app folder: / at a domain root, /schedule-app/ on GitHub Pages.
const base = new URL('./', self.location).pathname;
const shell = [
  '', 'css/styles.css', 'manifest.json',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/visit.svg',
  'js/app.js', 'js/ui.js', 'js/icons.js', 'js/install.js', 'js/config.js',
  'js/examples.js', 'js/areas-berlin.js', 'js/businesses.js', 'js/data.js', 'js/data-local.js', 'js/data-supabase.js', 'js/auth.js', 'js/network.js',
  ...['dates', 'slots', 'phone', 'photos', 'templates', 'export', 'job-form', 'whatsapp'].map(name => 'js/lib/' + name + '.js'),
  ...['today', 'enquiries', 'customers', 'settings', 'job-detail', 'new-job', 'picker']
    .map(name => 'js/screens/' + name + '.js')
].map(path => base + path);

self.addEventListener('install', event => {
  // GitHub Pages lets browsers cache files for 10 minutes. Reload them so an
  // update never mixes old and new files.
  const fresh = shell.map(path => new Request(path, { cache: 'reload' }));
  // Take over as soon as the new files are stored. Open pages keep the modules
  // they already loaded, and the app reloads when it is next opened.
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !shell.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (url.pathname === base + 'js/config.js') {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) await cache.put(url.pathname, response.clone());
        return response;
      } catch { return cache.match(url.pathname); }
    }
    return await cache.match(url.pathname) || fetch(request);
  })());
});
