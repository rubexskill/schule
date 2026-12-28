// Service Worker: App startet offline. Version immer zusammen mit js/version.js hochzählen.
const VERSION = 15;
const CACHE = `schule-v${VERSION}`;
const DATEIEN = [
  './', 'index.html', 'manifest.json', 'css/app.css', 'css/tafel.css', 'fonts/inter.woff2', 'fonts/patrick-hand.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['akt', 'app', 'aufnahme', 'auftrag', 'auswerten', 'bilder', 'blatt', 'blick', 'brett', 'dateien', 'einstellungen', 'erlaubnis', 'fach', 'faecher', 'farben', 'formulare', 'gemini', 'geste', 'github', 'graph', 'hilfe', 'hinzufuegen', 'hoehe', 'lehrer', 'lernen', 'lesen', 'live', 'mikro', 'mischen', 'ordner', 'pdftext', 'protokoll', 'quelle', 'rand', 'satz', 'schrift', 'speicher', 'sprache', 'start', 'strich', 'stunde', 'sync', 'tafel', 'tafeln', 'takt', 'weiter', 'themenlauf', 'erklaerungen', 'erklaeren', 'probe', 'proben', 'probelauf', 'probeseiten', 'texte', 'themen-ki', 'themenblatt', 'themenliste', 'ton', 'ton-werk', 'version', 'runden', 'verlauf', 'vokabeln', 'vokabelplan', 'vorbereiten', 'vorbereitung', 'weg', 'zaehler', 'zahlen', 'zeit'].map(n => `js/${n}.js`),
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Nur eigene alte Caches: Unter derselben Adresse liegen auch die anderen Apps.
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('schule-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Nur die eigenen Dateien. GitHub und Gemini gehen immer direkt ins Netz und werden hier nie gespeichert.
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const schluessel = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), da = await c.match(schluessel, { ignoreSearch: true });
    if (da) return da;
    const a = await fetch(e.request);
    if (a.ok) c.put(schluessel, a.clone()).catch(() => {});
    return a;
  })());
});
