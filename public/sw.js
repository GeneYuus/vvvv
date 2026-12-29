const CACHE_NAME = 'vault-cache-v300-build300';
const ASSETS_TO_CACHE = [
  '/manifest.json',
  '/pwa-192x192.svg',
  '/pwa-512x512.svg',
  '/fonts/Hybrid_b.woff',
  '/fonts/hybrid_o.woff',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Persistent Android Quick-Seal Notification Handler — Instantly wipes Quick PIN lease, seals RAM & forces Master Password
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      try {
        if (self.registration && typeof self.registration.getNotifications === 'function') {
          const notifications = await self.registration.getNotifications();
          for (const n of notifications) {
            if (
              !n.tag ||
              n.tag === 'rh-vault-quick-seal' ||
              n.tag === 'rh-vault-active-lock'
            ) {
              n.close();
            }
          }
        }
      } catch {}

      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc3 = new BroadcastChannel('rh_vault_lock_channel_v3');
          bc3.postMessage({
            type: 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS',
            source: 'quick-seal-notification',
            action: event.action || 'quick-seal',
          });
          bc3.close();
          const bc2 = new BroadcastChannel('rh_vault_lock_channel_v2');
          bc2.postMessage({
            type: 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS',
            source: 'quick-seal-notification',
            action: event.action || 'quick-seal',
          });
          bc2.close();
        }
      } catch {}

      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        client.postMessage({
          type: 'EMERGENCY_SEAL_AND_REVOKE_BIOMETRICS',
          source: 'quick-seal-notification',
          action: event.action || 'quick-seal',
        });
        if ('focus' in client) {
          try {
            await client.focus();
          } catch {}
        }
      }
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin requests (e.g. Cloud Firestore WebChannel / REST, Google Auth, Fonts)
  if (url.origin !== self.location.origin) return;

  // Never intercept Vite source/HMR modules or binary installers (.apk / .exe)
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.endsWith('.apk') ||
    url.pathname.endsWith('.exe')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(async (err) => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          const rootCached = await caches.match('/') || await caches.match('/index.html');
          if (rootCached) return rootCached;
          throw err;
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      })
  );
});
