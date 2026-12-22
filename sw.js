// Offline play for the published copy. tools/build_web.py fills in VERSION and SHELL.
const VERSION = 'd32f34a32b5a', SHELL = ["./", "index.html", "manifest.webmanifest", "css/mobile.css", "css/polish.css", "css/style.css", "js/ai.js", "js/content.js", "js/engine.js", "js/fx.js", "js/icons.js", "js/overrides.js", "js/themes/fantasy.js", "js/themes/haunted.js", "js/themes/trials.js", "js/ui.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "art/game/fantasy/storm-oil/cover.webp", "art/game/fantasy/war-table/cover.webp", "art/game/haunted/candlelit-oils/cover.webp", "art/game/haunted/knife-moonlight/cover.webp"];
const shell = `hg-shell-${VERSION}`, art = 'hg-art-v1';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(shell).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hg-shell-') && k !== shell).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Pictures: show the saved one at once, and refresh it behind the scenes in case it was repainted.
  if (url.pathname.includes('/art/')) {
    e.respondWith(caches.open(art).then(async c => {
      const saved = await c.match(e.request);
      const fresh = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
      if (!saved) return fresh;
      e.waitUntil(fresh.catch(() => {}));
      return saved;
    }));
    return;
  }
  // The game itself: saved copy first, so it starts offline. A new build installs a new cache.
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
