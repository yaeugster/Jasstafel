// Hält alle Dateien der App auf dem Gerät bereit, damit sie ohne Internet startet.
// FASSUNG und DATEIEN schreibt werkzeug/fassung.ps1. Vor jedem Hochladen ausführen, diese Datei zuletzt hochladen.
const FASSUNG = '2026-12-24-79a5f1f4';
const DATEIEN = [
  './',
  'css/app.css',
  'js/ansicht-neu.js',
  'js/ansicht-start.js',
  'js/ansicht-tafel.js',
  'js/app.js',
  'js/blatt-punkte.js',
  'js/blatt-verlauf.js',
  'js/blatt-weis.js',
  'js/offline.js',
  'js/regeln/schieber.js',
  'js/regeln/striche.js',
  'js/seite.js',
  'js/speicher.js',
  'js/strichbild.js',
  'js/symbole.js',
  'js/tafel.js',
  'js/trumpf-tasten.js',
  'js/ui.js',
  'manifest.webmanifest',
  'symbol/symbol-180.png',
  'symbol/symbol-192.png',
  'symbol/symbol-512.png',
];

const NAME = `jasstafel-${FASSUNG}`;

self.addEventListener('install', (e) => {
  // Alles oder nichts: Fehlt eine Datei, bleibt die bisherige Fassung in Betrieb.
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((namen) =>
    Promise.all(namen.filter((n) => n.startsWith('jasstafel-') && n !== NAME).map((n) => caches.delete(n)))));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const gesucht = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(NAME)
    .then((c) => c.match(gesucht, { ignoreSearch: true }))
    .then((treffer) => treffer ?? fetch(e.request)));
});

// Die neue Fassung übernimmt erst, wenn es in der App verlangt wird oder die App ganz neu startet.
self.addEventListener('message', (e) => { if (e.data === 'uebernehmen') self.skipWaiting(); });
