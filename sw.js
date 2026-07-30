// ============================================================
// NTA RUNNER — sw.js  (Service Worker v5)
//
// Strategy: Cache-First with Network Fallback
//   → On install : fetch ALL assets fresh from network and
//                  pre-cache them one-by-one (so one failure
//                  doesn't kill the whole install).
//   → On fetch   : serve from cache instantly; fall back to
//                  network if not cached.
//   → On activate: wipe every old cache version.
//
// This gives:
//   ✅ Full offline play after first load
//   ✅ PWA installability (Add to Home Screen)
//   ✅ Instant loads on repeat visits
//   ✅ New deploys picked up automatically (cache version bump)
// ============================================================

const CACHE_NAME = 'nta-runner-v5';

const FILES_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './game.js',
  './webapp.manifest',

  // Player sprites
  './assets/1.png',
  './assets/2.png',
  './assets/3.png',
  './assets/4.png',

  // Game-over cameo
  './assets/5.png',

  // Ground obstacles
  './assets/6.png',
  './assets/7.png',

  // Flying obstacles
  './assets/8.png',
  './assets/10.png',

  // Background
  './assets/bg.png',

  // PWA Icons
  './assets/icon-192.png',
  './assets/icon-512.png',
];

// ============================================================
// INSTALL — Pre-cache everything
// ============================================================
self.addEventListener('install', (event) => {
  console.log('[SW] Installing v5...');

  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // Cache each file individually using cache:'reload' so we
      // always fetch fresh from the network (bypasses HTTP cache).
      // Promise.allSettled means ONE failure won't block the rest.
      const results = await Promise.allSettled(
        FILES_TO_CACHE.map(async (url) => {
          try {
            // cache:'reload' = bypass HTTP cache, force network fetch
            const req = new Request(url, { cache: 'reload' });
            const res = await fetch(req);
            if (res.ok) {
              await cache.put(url, res);
              console.log('[SW] Cached:', url);
            } else {
              console.warn(`[SW] Skipping (HTTP ${res.status}):`, url);
            }
          } catch (err) {
            console.warn('[SW] Failed to cache:', url, err.message);
          }
        })
      );

      const ok     = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      console.log(`[SW] Install complete — ${ok} ok, ${failed} failed`);

      // Activate immediately without waiting for old clients to close
      await self.skipWaiting();
    })()
  );
});

// ============================================================
// ACTIVATE — Wipe old caches
// ============================================================
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating v5...');

  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => {
            console.log('[SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
      // Take control of all open pages immediately
      await self.clients.claim();
      console.log('[SW] Active and in control.');
    })()
  );
});

// ============================================================
// FETCH — Cache-First Strategy
// ============================================================
self.addEventListener('fetch', (event) => {
  // Only handle GET requests from the same origin
  if (event.request.method !== 'GET') return;

  // Don't intercept chrome-extension or non-http requests
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    (async () => {
      // 1. Try cache first (instant response)
      const cached = await caches.match(event.request);
      if (cached) {
        return cached;
      }

      // 2. Cache miss — fetch from network
      try {
        const networkRes = await fetch(event.request);

        // Cache valid same-origin responses for next time
        if (
          networkRes.ok &&
          networkRes.type === 'basic'
        ) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(event.request, networkRes.clone());
        }

        return networkRes;
      } catch (err) {
        console.warn('[SW] Network failed and no cache for:', event.request.url);
        // If we have NOTHING — return a minimal offline fallback
        return new Response(
          '<h1 style="font-family:monospace;text-align:center;margin-top:20%">📵 You are offline. Please reconnect to play NTA Runner!</h1>',
          { headers: { 'Content-Type': 'text/html' } }
        );
      }
    })()
  );
});
