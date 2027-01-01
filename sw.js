// שומר את קבצי המערכת בטלפון, כדי שהיא תיפתח מהר גם עם קליטה חלשה.
// הנתונים עצמם תמיד מגיעים מהענן.
const CACHE = 'vi-orders-v119';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'blueprint.js', 'config.js', 'custom.js', 'pin-lock.js', 'quote-pdf.js', 'customer-picker.js', 'signature.js', 'push.js', 'fadi-name.js', 'fadi-pad.js', 'marcel-pad.js', 'marcel-page.png', 'install-red.js', 'onway.js', 'route.js', 'nav.js', 'rails.js', 'part-pics.js', 'parts.js', 'install-schedule.js', 'visits-parse.js', 'visits.js', 'ready.js', 'transfers.js', 'agent-rules.js', 'agent.js', 'mail-sync.js', 'sheet-sync.js', 'sheet-script.txt', 'trash.js', 'voice-parse.js', 'voice.js', 'assets/logo.png', 'import-data.js', 'import-loader.js', 'icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // קודם הרשת, ואם אין קליטה, מהזיכרון
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request)));
});

// התראה על הזמנה חדשה (נשלחת מהענן)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'וי וילונות', {
    body: d.body || '',
    icon: 'assets/icon-512.png',
    badge: 'assets/icon-180.png',
    tag: d.tag || undefined,
    dir: 'rtl',
    lang: 'he',
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => 'focus' in c);
    if (w) { if ('navigate' in w) w.navigate(url).catch(() => {}); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
