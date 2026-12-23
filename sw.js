importScripts('config.js', 'antrean.js');

// Naikkan bersama VERSI di app.js setiap kali ada perubahan.
const VERSI = 10;
const CACHE = 'foto-natal-' + VERSI;
const BERKAS = ['./', 'index.html', 'gaya.css', 'config.js', 'antrean.js', 'app.js',
  'manifest.webmanifest', 'ikon/malam.jpg', 'ikon/logo.png', 'ikon/ikon-192.png'];

// Lewati cache browser: GitHub Pages menyuruh browser menyimpan berkas 10 menit,
// sehingga tanpa ini versi lama bisa ikut tersimpan lagi.
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) =>
    c.addAll(BERKAS.map((b) => new Request(b, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const lama = (await caches.keys()).filter((k) => k.startsWith('foto-natal-') && k !== CACHE);
    await Promise.all(lama.map((k) => caches.delete(k)));
    await self.clients.claim();
    // Versi 1 dan 2 belum bisa memuat ulang dirinya sendiri.
    if (lama.some((k) => /-[12]$/.test(k))) {
      for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
    }
  })());
});

// Semua berkas diambil dari satu versi yang utuh. Versi baru datang lewat pembaruan
// service worker, lalu app.js memuat ulang halaman.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request, { ignoreSearch: true }))
    .then((r) => r || fetch(e.request)));
});

// Android: antrean tetap terkirim walau aplikasi ditutup. iPhone tidak mendukung ini.
self.addEventListener('sync', (e) => {
  if (e.tag !== 'kirim-foto') return;
  e.waitUntil(Antrean.kirim().then((sisa) => {
    if (sisa && sisa !== 'sibuk' && sisa !== 'pin') throw new Error(sisa);
  }));
});
