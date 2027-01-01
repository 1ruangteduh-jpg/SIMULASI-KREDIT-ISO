// Nama cache - ubah versinya (misal v2, v3) setiap kali kamu mengupdate index.html
const CACHE_NAME = 'simulasi-kredit-v9';

// Daftar file inti lokal yang wajib disimpan di HP/PC untuk mode offline
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png'
];

// Event INSTALL: simpan file inti satu per satu agar 1 file hilang tidak menggagalkan seluruh SW
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('Gagal cache aset:', url, err);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// Event ACTIVATE: bersihkan cache versi lama jika ada pembaruan
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Event FETCH: utamakan cache agar cepat & tetap jalan saat offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // Abaikan request non-http/https (misal chrome-extension://)
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Ambil versi terbaru di belakang layar saat ada internet
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, networkResponse.clone());
            });
          }
        }).catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      }).catch(async () => {
        // Jika offline total dan membuka halaman navigasi, kembalikan index.html dari cache
        if (event.request.mode === 'navigate') {
          const fallback = await caches.match('./index.html');
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
