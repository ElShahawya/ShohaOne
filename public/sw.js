// DevMeDoAnDrOiD
// SHAHA ONE | شها ون — Progressive Web App Service Worker (v8)
const CACHE_NAME = 'shaha-one-v8';
const IMAGE_CACHE = 'shaha-one-images-v2';
const PUBLIC_API_CACHE = 'shaha-one-public-api-v2';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './brand-icon.svg'
];

const PUBLIC_CACHEABLE_API_PATHS = [
  '/api/site-texts',
  '/api/community-pages',
  '/api/firebase-config'
];

// Install: Cache essential app shell and immediately activate new worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

// Activate: Clean up all stale caches from previous deployments
self.addEventListener('activate', (event) => {
  const validCaches = new Set([CACHE_NAME, IMAGE_CACHE, PUBLIC_API_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (!validCaches.has(key)) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

function fetchWithFastFallback(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Navigation timeout'));
      }
    }, timeoutMs);

    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve(res);
        }
      })
      .catch((err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      });
  });
}

// Fetch: Network-first for HTML & JS/CSS chunks (prevents stale chunk crashes after deploys)
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Stale-While-Revalidate for public read-only Worker config/content endpoints
  if (PUBLIC_CACHEABLE_API_PATHS.includes(url.pathname)) {
    event.respondWith(
      caches.open(PUBLIC_API_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((res) => {
              if (res && res.status === 200) {
                cache.put(request, res.clone());
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
    return;
  }

  // Authenticated APIs, Firestore, Google APIs and websockets always bypass the cache.
  if (
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('identitytoolkit') ||
    url.hostname.includes('googleapis.com')
  ) {
    return;
  }

  // HTML Navigation: Network first (cache: no-store) with 3.5s fallback to cached index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetchWithFastFallback(new Request(request.url, { cache: 'no-store' }), 3500)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Hashed Vite JS/CSS chunks: Network-first, never cache error/HTML responses
  if (url.pathname.includes('/assets/') && (request.destination === 'script' || request.destination === 'style')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const ct = (res.headers.get('content-type') || '').toLowerCase();
            if (!ct.includes('text/html')) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Images: Cache-first for instant repeat loads
  if (request.destination === 'image') {
    event.respondWith(
      caches.open(IMAGE_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(request, res.clone());
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // Other Static Assets: Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

// ==================== BACKGROUND PUSH, REMINDERS & PERIODIC SYNC ====================

// 1. Web Push Notifications (FCM / Standard Web Push — works even when browser is closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'شها ون | SHAHA ONE',
    body: 'لديك إشعار جديد من منصة شها ون',
    url: './',
    tag: 'shaha-one-general',
    requireInteraction: false
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      const notif = parsed.notification || parsed;
      const data = parsed.data || {};
      payload = {
        title: notif.title || payload.title,
        body: notif.body || payload.body,
        url: data.url || notif.click_action || './',
        tag: data.tag || notif.tag || payload.tag,
        requireInteraction: Boolean(data.urgent === 'true' || data.category === 'urgent')
      };
    } catch {
      try {
        payload.body = event.data.text() || payload.body;
      } catch {}
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: './brand-icon.svg',
      badge: './brand-icon.svg',
      dir: 'rtl',
      lang: 'ar',
      tag: payload.tag,
      renotify: true,
      requireInteraction: payload.requireInteraction,
      vibrate: [120, 60, 120],
      data: { url: payload.url }
    })
  );
});

// 2. Direct Message Bridge from App (for immediate OS notifications & scheduled reminders)
self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (msg.type === 'SHOW_NOTIFICATION' && msg.payload) {
    const p = msg.payload;
    event.waitUntil(
      self.registration.showNotification(p.title || 'شها ون | SHAHA ONE', {
        body: p.body || '',
        icon: './brand-icon.svg',
        badge: './brand-icon.svg',
        dir: 'rtl',
        lang: 'ar',
        tag: p.tag || `shaha-msg-${Date.now()}`,
        renotify: true,
        requireInteraction: Boolean(p.urgent),
        vibrate: p.urgent ? [200, 80, 200] : [100, 50, 100],
        data: { url: p.url || './' }
      })
    );
  }
});

// 3. Periodic Background Sync (checks for new Admin broadcasts even when the app is closed on supported PWA browsers)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'shaha-live-broadcasts') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        if (clients.length > 0) return; // App is open; live listener handles it
        // Notify clients or check cached broadcast endpoint if configured
        return Promise.resolve();
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client && targetUrl !== './') {
            client.navigate(targetUrl).catch(() => {});
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
