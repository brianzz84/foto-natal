importScripts('config.js', 'antrean.js');

const CACHE = 'foto-natal-2';
const BERKAS = ['./', 'index.html', 'gaya.css', 'config.js', 'antrean.js', 'app.js',
  'manifest.webmanifest', 'ikon/malam.jpg', 'ikon/logo.png', 'ikon/ikon-192.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BERKAS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('foto-natal-') && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// Jaringan dulu supaya perbaikan cepat sampai; simpanan dipakai saat sinyal hilang atau lambat.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const lama = await c.match(e.request, { ignoreSearch: true });
    const baru = fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    });
    if (!lama) return baru;
    baru.catch(() => {});
    const tunggu = new Promise((ok) => setTimeout(ok, 3000, lama));
    return Promise.race([baru.catch(() => lama), tunggu]);
  })());
});

// Android: antrean tetap terkirim walau aplikasi ditutup. iPhone tidak mendukung ini.
self.addEventListener('sync', (e) => {
  if (e.tag !== 'kirim-foto') return;
  e.waitUntil(Antrean.kirim().then((sisa) => {
    if (sisa && sisa !== 'sibuk' && sisa !== 'pin') throw new Error(sisa);
  }));
});
