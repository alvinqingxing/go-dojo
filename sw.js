'use strict';

const CACHE_NAME = 'go-dojo-cache-v1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.ico',
  './css/tokens.css',
  './css/layout.css',
  './css/board.css',
  './js/namespace.js',
  './js/audio.js',
  './js/engine/board.js',
  './js/engine/heuristics.js',
  './js/engine/scoring.js',
  './js/engine/ai.js',
  './js/engine/coach.js',
  './js/lessons/lessons.js',
  './js/ui/board-view.js',
  './js/ui/lesson-view.js',
  './js/ui/game-view.js',
  './js/ui/coach-view.js',
  './js/ui/app.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './assets/og-preview.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // Cache each asset individually so a single optional file never aborts install
      return Promise.all(
        PRECACHE_ASSETS.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) { return k !== CACHE_NAME; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with cache fallback: always serves fresh deploys when online,
  // and works 100% seamlessly offline from the precache.
  event.respondWith(
    fetch(req)
      .then(function (networkRes) {
        if (networkRes && networkRes.ok && networkRes.type === 'basic') {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return networkRes;
      })
      .catch(function () {
        return caches.match(req).then(function (cached) {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
      })
  );
});
