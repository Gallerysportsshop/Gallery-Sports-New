/* Gallery Sports Admin — Safe App-Shell-Only Service Worker
 * NEVER caches /api/* requests, authenticated requests, orders, customer data,
 * or non-GET mutations. Only static shell assets and /offline.html are cached.
 */

const CACHE_NAME = 'gs-admin-shell-v1';
const OFFLINE_URL = '/offline.html';

const PRECACHE_URLS = [
  OFFLINE_URL,
  '/admin-manifest.webmanifest',
  '/icons/gs-admin-192.png',
  '/icons/gs-admin-512.png',
  '/icons/gs-admin-maskable-192.png',
  '/icons/gs-admin-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

const STATIC_SHELL_EXTENSIONS =
  /\.(?:js|css|woff|woff2|png|jpg|jpeg|svg|ico|webp|webmanifest)$/i;

function isForbiddenPath(pathname) {
  return (
    pathname.startsWith('/api/') ||
    pathname === '/api' ||
    pathname.startsWith('/@vite') ||
    pathname.startsWith('/@react-refresh') ||
    pathname.startsWith('/node_modules/') ||
    pathname.startsWith('/src/') ||
    pathname === '/sw.js'
  );
}

function isStaticShellAsset(pathname) {
  if (pathname === OFFLINE_URL || pathname === '/admin-manifest.webmanifest') {
    return true;
  }
  if (
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/fonts/') ||
    pathname.startsWith('/assets/')
  ) {
    return STATIC_SHELL_EXTENSIONS.test(pathname);
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept mutations or requests carrying credentials/auth headers
  if (request.method !== 'GET') return;
  if (request.headers.has('Authorization') || request.headers.has('authorization')) {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Same-origin only
  if (url.origin !== self.location.origin) return;

  // Strictly bypass API routes (admin, orders, customers, auth, couriers) & dev internals
  if (isForbiddenPath(url.pathname)) return;

  // Navigations: always network-first; fall back to offline shell (never cache live admin HTML)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const fallback = await cache.match(OFFLINE_URL);
        return (
          fallback ||
          new Response('Offline. Please reconnect to use Gallery Sports Admin.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        );
      })
    );
    return;
  }

  // Static app-shell assets only: cache-first, safely rejecting JSON/non-basic responses
  if (!isStaticShellAsset(url.pathname)) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          const contentType = (response.headers.get('content-type') || '').toLowerCase();
          if (
            response.ok &&
            response.type === 'basic' &&
            !contentType.includes('application/json') &&
            !contentType.includes('text/event-stream')
          ) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(OFFLINE_URL));
    })
  );
});
