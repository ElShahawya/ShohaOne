// DevMeDoAnDrOiD
// SHAHA ONE | شها ون — Progressive Web App Service Worker (v10 Instant-Launch)
// Includes: Instant App-Shell SWR + Immutable Hashed Asset Cache-First + Font Cache + Background Push

const CACHE_NAME = 'shaha-one-v10';
const ASSETS_CACHE = 'shaha-one-assets-v1';
const FONT_CACHE = 'shaha-one-fonts-v1';
const IMAGE_CACHE = 'shaha-one-images-v2';
const PUBLIC_API_CACHE = 'shaha-one-public-api-v2';
const SW_DB_NAME = 'shaha_sw_bg_v1';
const SW_STORE_NAME = 'kv';
const MAX_CACHED_IMAGES = 120;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './brand-icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

const PUBLIC_CACHEABLE_API_PATHS = [
  '/api/site-texts',
  '/api/community-pages',
  '/api/firebase-config'
];

// ==================== TINY INDEXEDDB KV FOR BACKGROUND STATE ====================
function openSwDb() {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(SW_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SW_STORE_NAME)) {
          db.createObjectStore(SW_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

async function swKvGet(key) {
  try {
    const db = await openSwDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(SW_STORE_NAME, 'readonly');
      const req = tx.objectStore(SW_STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function swKvSet(key, value) {
  try {
    const db = await openSwDb();
    await new Promise((resolve) => {
      const tx = db.transaction(SW_STORE_NAME, 'readwrite');
      tx.objectStore(SW_STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

async function trimCache(cacheName, maxItems) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxItems) {
      const toDelete = keys.slice(0, keys.length - maxItems);
      await Promise.all(toDelete.map((k) => cache.delete(k)));
    }
  } catch {}
}

// ==================== LIFECYCLE ====================
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([CACHE_NAME, ASSETS_CACHE, FONT_CACHE, IMAGE_CACHE, PUBLIC_API_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (!validCaches.has(key)) return caches.delete(key);
          })
        )
      )
      .then(() => self.clients.claim())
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

// ==================== FETCH STRATEGY (INSTANT PWA LAUNCH) ====================
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Google Fonts — Cache-First so Arabic typography loads in 0ms offline & repeat visits
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((res) => {
              if (res && (res.status === 200 || res.type === 'opaque')) {
                cache.put(request, res.clone());
              }
              return res;
            })
            .catch(() => cached || new Response('', { status: 504 }));
        })
      )
    );
    return;
  }

  // 2. Public cacheable API endpoints — Stale-While-Revalidate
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

  // 3. Bypass dynamic APIs & Firebase real-time endpoints
  if (
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('identitytoolkit') ||
    url.hostname.includes('googleapis.com')
  ) {
    return;
  }

  // 4. HTML Navigation — Instant Stale-While-Revalidate (0ms PWA open + silent background refresh)
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match('./index.html').then((cachedHtml) => {
          const networkRefresh = fetchWithFastFallback(new Request('./index.html', { cache: 'no-store' }), 2500)
            .then((res) => {
              if (res && res.status === 200) {
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (ct.includes('text/html')) {
                  cache.put('./index.html', res.clone());
                }
              }
              return res;
            })
            .catch(() => cachedHtml);

          // Return cached shell immediately if available; update cache silently in background
          if (cachedHtml) {
            event.waitUntil(networkRefresh);
            return cachedHtml;
          }
          return networkRefresh;
        })
      )
    );
    return;
  }

  // 5. Vite Content-Hashed Bundles (/assets/*.js, /assets/*.css) — Immutable Cache-First (0ms disk serve)
  if (url.pathname.includes('/assets/') && (request.destination === 'script' || request.destination === 'style' || request.destination === 'font')) {
    event.respondWith(
      caches.open(ASSETS_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((res) => {
              if (res && res.status === 200) {
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (!ct.includes('text/html')) {
                  cache.put(request, res.clone());
                }
              }
              return res;
            })
            .catch(() => cached);
        })
      )
    );
    return;
  }

  // 6. Images — Cache-First with bounded storage eviction
  if (request.destination === 'image') {
    event.respondWith(
      caches.open(IMAGE_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(request, res.clone());
              event.waitUntil(trimCache(IMAGE_CACHE, MAX_CACHED_IMAGES));
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // 7. Default — Stale-While-Revalidate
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

// ==================== QUIET HOURS & OS NOTIFICATION DISPLAY ====================
function isWithinQuietHours(prefs) {
  if (!prefs || !prefs.quietHoursEnabled) return false;
  const start = prefs.quietHoursStart || '23:00';
  const end = prefs.quietHoursEnd || '07:00';
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const sMin = (sh || 0) * 60 + (sm || 0);
  const eMin = (eh || 0) * 60 + (em || 0);
  if (sMin <= eMin) return cur >= sMin && cur <= eMin;
  return cur >= sMin || cur <= eMin;
}

// ==================== DEDUP RING BUFFER + RICH OS NOTIFICATION ====================
async function hasSeenNotificationId(id) {
  if (!id) return false;
  const seen = (await swKvGet('seenNotificationIds')) || [];
  return Array.isArray(seen) && seen.includes(id);
}

async function rememberNotificationId(id) {
  if (!id) return;
  const seen = (await swKvGet('seenNotificationIds')) || [];
  const list = Array.isArray(seen) ? seen.filter((x) => x !== id) : [];
  list.push(id);
  const trimmed = list.slice(-100);
  await swKvSet('seenNotificationIds', trimmed);
}

async function displayRichNotification(payload, opts = {}) {
  const notifId = payload.id || payload.tag || '';
  if (notifId && !opts.skipDedup && (await hasSeenNotificationId(notifId))) {
    return false;
  }

  const prefs = await swKvGet('prefs');
  const isUrgent = Boolean(payload.urgent || payload.category === 'urgent' || payload.category === 'emergency');
  if (!isUrgent && isWithinQuietHours(prefs)) {
    return false;
  }

  if (notifId) {
    await rememberNotificationId(notifId);
  }

  const targetUrl = payload.url || (payload.targetPage ? `./?page=${encodeURIComponent(payload.targetPage)}` : './');
  const options = {
    body: payload.body || 'لديك إشعار جديد من منصة شها ون',
    icon: './brand-icon.svg',
    badge: './brand-icon.svg',
    dir: 'rtl',
    lang: 'ar',
    tag: payload.tag || (notifId ? `shaha-${notifId}` : `shaha-${Date.now()}`),
    renotify: Boolean(isUrgent),
    requireInteraction: isUrgent,
    vibrate: isUrgent ? [220, 80, 220, 80, 220] : [120, 60, 120],
    data: {
      id: notifId,
      url: targetUrl,
      targetPage: payload.targetPage || '',
      category: payload.category || 'general'
    },
    actions: [
      { action: 'open', title: 'فتح في شها ون' },
      { action: 'dismiss', title: 'إغلاق' }
    ]
  };

  await self.registration.showNotification(payload.title || 'شها ون | SHAHA ONE', options);

  try {
    if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
      await self.navigator.setAppBadge(1);
    }
  } catch {}
  return true;
}

// ==================== BACKGROUND FIRESTORE BROADCAST + REMINDER CHECK ====================
async function checkDueRemindersInBg() {
  const reminders = (await swKvGet('reminders')) || [];
  if (!Array.isArray(reminders) || reminders.length === 0) return;
  const now = Date.now();
  let changed = false;
  const next = [];
  for (const rem of reminders) {
    if (!rem.fired && rem.fireAtIso && new Date(rem.fireAtIso).getTime() <= now) {
      changed = true;
      await displayRichNotification({
        id: `rem-${rem.id}`,
        title: `تذكير شها ون: ${rem.title}`,
        body: rem.body || 'حان موعد تذكيرك الشخصي في منصة شها ون',
        tag: `rem-${rem.id}`,
        url: './?page=account&tab=notifications',
        targetPage: 'account'
      });
      next.push({ ...rem, fired: true });
    } else {
      next.push(rem);
    }
  }
  if (changed) {
    await swKvSet('reminders', next);
  }
}

async function checkLatestBroadcastsInBg() {
  const cfg = await swKvGet('firebaseConfig');
  const projectId = (cfg && cfg.projectId) || 'shoha-one';
  const databaseId = (cfg && cfg.databaseId) || '(default)';
  const lastSeenId = await swKvGet('lastSeenBroadcastId');

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/notifications?pageSize=10`;
    const res = await fetch(endpoint, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const docs = Array.isArray(data.documents) ? data.documents : [];
    if (docs.length === 0) return;

    const parsed = docs
      .map((d) => {
        const f = d.fields || {};
        const nameParts = (d.name || '').split('/');
        const id = (f.id && f.id.stringValue) || nameParts[nameParts.length - 1] || '';
        return {
          id,
          title: (f.title && f.title.stringValue) || 'إشعار جديد من شها ون',
          body: (f.body && f.body.stringValue) || '',
          category: (f.category && f.category.stringValue) || 'general',
          targetPage: (f.targetPage && f.targetPage.stringValue) || '',
          createdAt: (f.createdAt && f.createdAt.stringValue) || ''
        };
      })
      .filter((x) => x.id && x.title)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    if (parsed.length === 0) return;
    const newest = parsed[0];
    if (newest.id === lastSeenId) return;

    // Only notify if created in the last 48 hours (avoids re-firing ancient notices on fresh install)
    const createdMs = newest.createdAt ? new Date(newest.createdAt).getTime() : Date.now();
    const ageMs = Date.now() - createdMs;
    await swKvSet('lastSeenBroadcastId', newest.id);

    if (lastSeenId && ageMs <= 48 * 60 * 60 * 1000) {
      await displayRichNotification({
        id: newest.id,
        title: newest.title,
        body: newest.body,
        category: newest.category,
        urgent: newest.category === 'urgent' || newest.category === 'emergency',
        tag: `shaha-push-${newest.id}`,
        targetPage: newest.targetPage,
        url: newest.targetPage ? `./?page=${encodeURIComponent(newest.targetPage)}` : './'
      });
    }
  } catch {
    // Ignore transient offline errors
  }
}

// 1. Unified Web Push / FCM Event (handles Data-only & Notification payloads; wakes closed PWA/browser)
self.addEventListener('push', (event) => {
  let payload = {
    id: `push-${Date.now()}`,
    title: 'شها ون | SHAHA ONE',
    body: 'لديك إشعار جديد من منصة شها ون',
    url: './',
    targetPage: '',
    tag: 'shaha-one-general',
    category: 'general',
    urgent: false
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      const notif = parsed.notification || {};
      const data = parsed.data || parsed || {};
      const notifId = data.id || parsed.fcmMessageId || `push-${Date.now()}`;
      const targetPage = data.targetPage || '';
      const resolvedUrl =
        data.url ||
        (targetPage ? `./?page=${encodeURIComponent(targetPage)}` : '') ||
        (parsed.fcmOptions && parsed.fcmOptions.link) ||
        notif.click_action ||
        './';

      payload = {
        id: notifId,
        title: data.title || notif.title || payload.title,
        body: data.body || notif.body || payload.body,
        url: resolvedUrl,
        targetPage,
        tag: data.tag || notif.tag || `shaha-push-${notifId}`,
        category: data.category || 'general',
        urgent: Boolean(data.urgent === 'true' || data.urgent === true || data.category === 'urgent' || data.category === 'emergency')
      };
      if (data.id) {
        swKvSet('lastSeenBroadcastId', data.id);
      }
    } catch {
      try {
        payload.body = event.data.text() || payload.body;
      } catch {}
    }
  }

  event.waitUntil(
    (async () => {
      // Check if an active focused app window is currently visible in the foreground
      const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const focusedClient = windowClients.find((c) => c.visibilityState === 'visible' && c.focused);

      if (focusedClient) {
        if (!(await hasSeenNotificationId(payload.id))) {
          await rememberNotificationId(payload.id);
          focusedClient.postMessage({ type: 'FCM_FOREGROUND_PUSH', payload });
        }
      } else {
        await displayRichNotification(payload);
      }
      await checkDueRemindersInBg();
    })()
  );
});

// 2. Periodic Background Sync (runs while browser/PWA is closed on supported Android/Desktop browsers)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'shaha-live-broadcasts') {
    event.waitUntil(
      Promise.all([checkLatestBroadcastsInBg(), checkDueRemindersInBg()])
    );
  }
});

// 3. Background Sync (fires automatically as soon as connectivity returns)
self.addEventListener('sync', (event) => {
  if (event.tag === 'shaha-check-notifications') {
    event.waitUntil(
      Promise.all([checkLatestBroadcastsInBg(), checkDueRemindersInBg()])
    );
  }
});

// 4. App <-> SW Message Bridge
self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (msg.type === 'SYNC_SW_CONFIG' && msg.payload) {
    event.waitUntil(
      Promise.all([
        msg.payload.firebaseConfig ? swKvSet('firebaseConfig', msg.payload.firebaseConfig) : Promise.resolve(),
        msg.payload.lastSeenBroadcastId ? swKvSet('lastSeenBroadcastId', msg.payload.lastSeenBroadcastId) : Promise.resolve(),
        msg.payload.prefs ? swKvSet('prefs', msg.payload.prefs) : Promise.resolve()
      ])
    );
    return;
  }
  if (msg.type === 'SYNC_REMINDERS' && Array.isArray(msg.payload)) {
    event.waitUntil(swKvSet('reminders', msg.payload).then(() => checkDueRemindersInBg()));
    return;
  }
  if (msg.type === 'MARK_BROADCAST_SEEN' && msg.id) {
    event.waitUntil(Promise.all([swKvSet('lastSeenBroadcastId', msg.id), rememberNotificationId(msg.id)]));
    return;
  }
  if (msg.type === 'MARK_NOTIFICATION_SEEN' && msg.id) {
    event.waitUntil(rememberNotificationId(msg.id));
    return;
  }
  if (msg.type === 'CHECK_NOW') {
    event.waitUntil(Promise.all([checkLatestBroadcastsInBg(), checkDueRemindersInBg()]));
    return;
  }
  if (msg.type === 'SHOW_NOTIFICATION' && msg.payload) {
    event.waitUntil(displayRichNotification(msg.payload));
  }
});

// 5. Notification Click Handler — instant SPA deep-link navigation or open closed PWA
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  try {
    if (self.navigator && typeof self.navigator.clearAppBadge === 'function') {
      self.navigator.clearAppBadge().catch(() => {});
    }
  } catch {}

  const notifData = event.notification.data || {};
  const rawUrl = notifData.url || './';
  const targetPage = notifData.targetPage || '';
  const absoluteTargetUrl = new URL(rawUrl, self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'NOTIFICATION_CLICK_NAVIGATE',
            url: rawUrl,
            targetPage
          });
          if ('navigate' in client && rawUrl !== './' && !targetPage) {
            client.navigate(absoluteTargetUrl).catch(() => {});
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(absoluteTargetUrl);
      }
    })
  );
});

// Copyright (c) 2026 MeDoAnDrOiD. All Rights Reserved.
