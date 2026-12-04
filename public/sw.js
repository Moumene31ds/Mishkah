/* Mishkah Offline-First Service Worker v6.4.2 (High-Speed Boot, Natural Islamic Misbaha Acoustics, Controlled Live Update Engine, 6-Language Global i18n, Astronomical Precision, iOS 16.4-26 Safari Web Push, Samsung/Android Actions) */
const VERSION = 'mishkah-v6.4.2';
const PRECACHE_NAME = `precache-${VERSION}`;
const RUNTIME_STATIC = `static-${VERSION}`;
const RUNTIME_QURAN = `quran-api-${VERSION}`;
const RUNTIME_MEDIA = `media-${VERSION}`;
const OFFLINE_QURAN_AUDIO_CACHE = 'mishkah-offline-quran-audio-v1';

const MAX_STATIC_CACHE_ENTRIES = 120;
const MAX_QURAN_CACHE_ENTRIES = 160;
const MAX_MEDIA_CACHE_ENTRIES = 140;

const CRITICAL_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/apple-touch-icon.png',
  '/icons/mishkah-icon.svg',
  '/icons/apple-touch-icon.png',
  '/icons/mishkah-icon-192.png',
  '/icons/mishkah-icon-512.png',
  '/icons/mishkah-icon-maskable-512.png',
  '/data/quran-uthmani.json',
  '/data/tafsir-muyassar.json',
  '/audio/adhan/makkah-ali-mulla.mp3',
  '/audio/adhan/fajr-adhann.mp3',
  '/audio/adhan/takbir-short.mp3',
  '/audio/tones/tone_crystal_makkah.wav',
  '/audio/tones/tone_noor_bell.wav',
  '/audio/tones/tone_soft_dew.wav',
];

const OPTIONAL_ADHAN_ASSETS = [
  '/audio/adhan/madinah-nabawi.mp3',
  '/audio/adhan/abdulmajeed-alsuraihi.mp3',
  '/audio/adhan/hamad-deghreri.mp3',
  '/audio/adhan/mansoor-zahrani.mp3',
  '/audio/adhan/suhaib-khatba.mp3',
  '/audio/adhan/ahmad-nuyne.mp3',
  '/audio/adhan/mishary-alafasy.mp3',
  '/audio/adhan/nasser-alqatami.mp3',
  '/audio/adhan/al-aqsa.mp3',
  '/audio/adhan/abdulbasit.mp3',
  '/audio/adhan/minshawi.mp3',
  '/audio/adhan/mohammad-refaat.mp3',
];

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const overflow = keys.length - maxEntries;
      await Promise.all(keys.slice(0, overflow).map((k) => cache.delete(k)));
    }
  } catch {
    // Ignore storage quota cleanup errors
  }
}

async function handleRangeAudioRequest(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) return cachedResponse;

  try {
    const arrayBuffer = await cachedResponse.arrayBuffer();
    const total = arrayBuffer.byteLength;
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
    if (!match) return cachedResponse;

    const start = Number.parseInt(match[1], 10);
    const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
    if (Number.isNaN(start) || start >= total || start > end) {
      return new Response('', {
        status: 416,
        headers: { 'Content-Range': `bytes */${total}` },
      });
    }

    const sliced = arrayBuffer.slice(start, end + 1);
    return new Response(sliced, {
      status: 206,
      statusText: 'Partial Content',
      headers: {
        'Content-Type': cachedResponse.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Length': String(sliced.byteLength),
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
      },
    });
  } catch {
    return cachedResponse;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PRECACHE_NAME)
      .then(async (cache) => {
        await Promise.allSettled(
          CRITICAL_SHELL.map((url) =>
            fetch(url, { cache: 'reload' })
              .then((res) => {
                if (res && res.ok) return cache.put(url, res);
              })
              .catch(() => {})
          )
        );

        try {
          const shellRes = await cache.match('/');
          if (shellRes) {
            const html = await shellRes.clone().text();
            const matches = html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || [];
            const uniqueAssets = Array.from(new Set(matches)).slice(0, 90);
            await Promise.allSettled(
              uniqueAssets.map((assetUrl) =>
                fetch(assetUrl)
                  .then((r) => {
                    if (r && r.ok) return cache.put(assetUrl, r);
                  })
                  .catch(() => {})
              )
            );
          }
        } catch {
          // Non-fatal if shell HTML inspection fails
        }
      })
      .then(() => {
        // First install activates immediately; subsequent updates wait for MISHKAH_SKIP_WAITING so Live Update Center can apply cleanly
        if (!self.registration.active) {
          return self.skipWaiting();
        }
        return undefined;
      })
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'MISHKAH_SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'MISHKAH_GET_SW_VERSION') {
    if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage({ type: 'MISHKAH_SW_VERSION', version: VERSION });
    }
    return;
  }
  if (data.type === 'MISHKAH_PURGE_RUNTIME_CACHES') {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys.map((key) => {
              if (key === OFFLINE_QURAN_AUDIO_CACHE) return Promise.resolve();
              return caches.delete(key);
            })
          )
        )
        .then(() => {
          if (event.source && typeof event.source.postMessage === 'function') {
            event.source.postMessage({ type: 'MISHKAH_CACHES_PURGED', version: VERSION });
          }
        })
    );
  }
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([
    PRECACHE_NAME,
    RUNTIME_STATIC,
    RUNTIME_QURAN,
    RUNTIME_MEDIA,
    OFFLINE_QURAN_AUDIO_CACHE,
  ]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (!validCaches.has(key)) {
              return caches.delete(key);
            }
            return Promise.resolve();
          })
        )
      )
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
          for (const client of clients) {
            client.postMessage({ type: 'MISHKAH_SW_ACTIVATED', version: VERSION });
          }
        })
      )
      .then(() =>
        caches.open(RUNTIME_MEDIA).then((mediaCache) =>
          Promise.allSettled(
            OPTIONAL_ADHAN_ASSETS.map(async (url) => {
              const hit = await mediaCache.match(url);
              if (hit) return;
              const res = await fetch(url).catch(() => null);
              if (res && res.ok) await mediaCache.put(url, res);
            })
          )
        )
      )
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/update-manifest.json' ||
    url.pathname.startsWith('/__/auth/') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('accounts.google.com') ||
    url.hostname.includes('generativelanguage.googleapis.com')
  ) {
    return;
  }

  // Quran.com & AlQuran.cloud API: Cache-First with background refresh + LRU cap
  if (url.hostname.includes('api.quran.com') || url.hostname.includes('api.alquran.cloud')) {
    event.respondWith(
      caches.open(RUNTIME_QURAN).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) {
          event.waitUntil(
            fetch(request)
              .then(async (fresh) => {
                if (fresh && fresh.ok) {
                  await cache.put(request, fresh.clone());
                  await trimCache(RUNTIME_QURAN, MAX_QURAN_CACHE_ENTRIES);
                }
              })
              .catch(() => {})
          );
          return cached;
        }
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            event.waitUntil(
              cache
                .put(request, networkRes.clone())
                .then(() => trimCache(RUNTIME_QURAN, MAX_QURAN_CACHE_ENTRIES))
                .catch(() => {})
            );
          }
          return networkRes;
        } catch {
          return new Response(JSON.stringify({ offline: true, error: 'Network unavailable' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      })
    );
    return;
  }

  // Muezzin Audio, Quran Recitations & Fonts: Cache-First with HTTP 206 Range Support (same-origin + CORS CDNs)
  if (
    url.pathname.endsWith('.mp3') ||
    url.pathname.endsWith('.wav') ||
    url.pathname.endsWith('.woff2') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('download.quranicaudio.com') ||
    url.hostname.includes('cdn.islamic.network')
  ) {
    event.respondWith(
      (async () => {
        const isCorsMedia = url.origin !== self.location.origin;
        const cleanReq = new Request(request.url, {
          method: 'GET',
          mode: isCorsMedia ? 'cors' : 'same-origin',
          credentials: isCorsMedia ? 'omit' : 'same-origin',
        });
        const offlineQuranCache = await caches.open(OFFLINE_QURAN_AUDIO_CACHE);
        const precache = await caches.open(PRECACHE_NAME);
        const mediaCache = await caches.open(RUNTIME_MEDIA);
        const cached =
          (await offlineQuranCache.match(cleanReq)) ||
          (await precache.match(cleanReq)) ||
          (await mediaCache.match(cleanReq));
        if (cached) {
          return request.headers.has('range')
            ? handleRangeAudioRequest(request, cached.clone())
            : cached;
        }
        try {
          // Fetch clean full 200 body when Range is present so Quran & Adhan MP3s cache cleanly for offline 206 playback
          if (request.headers.has('range')) {
            const fullRes = await fetch(cleanReq);
            if (fullRes && fullRes.status === 200) {
              event.waitUntil(
                mediaCache
                  .put(cleanReq, fullRes.clone())
                  .then(() => trimCache(RUNTIME_MEDIA, MAX_MEDIA_CACHE_ENTRIES))
                  .catch(() => {})
              );
              return handleRangeAudioRequest(request, fullRes);
            }
          }
          const res = await fetch(isCorsMedia ? cleanReq : request);
          if (res && res.status === 200) {
            event.waitUntil(
              mediaCache
                .put(cleanReq, res.clone())
                .then(() => trimCache(RUNTIME_MEDIA, MAX_MEDIA_CACHE_ENTRIES))
                .catch(() => {})
            );
          }
          return res;
        } catch {
          return new Response('', { status: 504 });
        }
      })()
    );
    return;
  }

  // Navigation requests: Network-First falling back to cached app shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(PRECACHE_NAME).then((cache) => cache.put(request, copy)));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(PRECACHE_NAME);
          return (await cache.match(request)) || (await cache.match('/')) || Response.error();
        })
    );
    return;
  }

  // Same-origin static bundles, JSON datasets & assets
  if (url.origin === self.location.origin) {
    const isImmutableAsset =
      url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/data/');
    event.respondWith(
      (async () => {
        const precache = await caches.open(PRECACHE_NAME);
        const runtimeCache = await caches.open(RUNTIME_STATIC);
        const cached =
          (await precache.match(request)) || (await runtimeCache.match(request));
        if (cached && isImmutableAsset) {
          return cached;
        }
        const fetchPromise = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              event.waitUntil(
                runtimeCache
                  .put(request, copy)
                  .then(() => trimCache(RUNTIME_STATIC, MAX_STATIC_CACHE_ENTRIES))
                  .catch(() => {})
              );
            }
            return res;
          })
          .catch(() => cached || new Response('', { status: 504 }));
        if (cached) {
          event.waitUntil(fetchPromise);
          return cached;
        }
        return fetchPromise;
      })()
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  const action = event.action || '';
  const data = event.notification.data || {};
  event.notification.close();

  let targetUrl = data.url || '/';
  if (action === 'mark_prayed' && data.prayerKey) {
    targetUrl = `/?action=mark-prayed&prayer=${encodeURIComponent(data.prayerKey)}`;
  } else if (action === 'snooze_5m') {
    targetUrl = `/?action=snooze-prayer&minutes=5&prayer=${encodeURIComponent(data.prayerKey || '')}`;
  } else if (action === 'open_athkar') {
    targetUrl = '/?sheet=khatmah&athkar=afterPrayer';
  } else if (action === 'open_quran') {
    targetUrl = '/?sheet=quran';
  } else if (action === 'arm_fasting') {
    targetUrl = '/?action=arm-fasting';
  } else if (action === 'stop_adhan') {
    targetUrl = '/?action=stop-adhan';
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'MISHKAH_NOTIFICATION_ACTION',
            action: action || 'open',
            data,
            targetUrl,
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});

/* iOS 16.4+ / iOS 18 / iOS 26 Standalone Safari Web Push Handler (APNs RFC 8291) */
self.addEventListener('push', (event) => {
  let payload = {
    title: 'مِشكاة — حان وقت الذكر والصلاة',
    body: 'افتح مِشكاة لمواقيت الصلاة والأذكار والورد القرآني.',
    tag: 'mishkah-push-alert',
    url: '/',
    category: 'adhan',
    prayerKey: '',
    locale: 'ar',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const rawText = event.data.text();
      if (rawText) payload.body = rawText;
    }
  }

  const loc = payload.locale || 'ar';
  const actions =
    payload.category === 'adhan' || payload.category === 'rescue' || payload.category === 'snooze'
      ? [
          {
            action: 'mark_prayed',
            title: loc === 'fr' ? 'Priée ✓' : loc === 'en' ? 'Prayed ✓' : 'صليتُ ✓',
          },
          {
            action: 'snooze_5m',
            title: loc === 'fr' ? 'Rappel +5m' : loc === 'en' ? 'Snooze 5m' : 'غفوة ٥د',
          },
          {
            action: 'open_athkar',
            title: loc === 'fr' ? 'Athkar' : loc === 'en' ? 'Athkar' : 'الأذكار',
          },
        ]
      : [
          {
            action: 'open_quran',
            title: loc === 'fr' ? 'Coran' : loc === 'en' ? 'Mushaf' : 'فتح المصحف',
          },
        ];

  event.waitUntil(
    (async () => {
      if (
        typeof payload.badgeCount === 'number' &&
        self.navigator &&
        typeof self.navigator.setAppBadge === 'function'
      ) {
        try {
          if (payload.badgeCount > 0) {
            await self.navigator.setAppBadge(payload.badgeCount);
          } else if (typeof self.navigator.clearAppBadge === 'function') {
            await self.navigator.clearAppBadge();
          }
        } catch {
          // Ignore badge errors on browsers without SW badging
        }
      }

      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/icons/mishkah-icon-192.png',
        badge: '/icons/mishkah-icon-192.png',
        tag: payload.tag || 'mishkah-push-alert',
        renotify: true,
        vibrate: [180, 110, 180, 260, 280],
        dir: loc === 'ar' ? 'rtl' : 'ltr',
        lang: loc,
        data: {
          url: payload.url || '/',
          category: payload.category || 'adhan',
          prayerKey: payload.prayerKey || '',
        },
        actions,
      });
    })()
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        client.postMessage({ type: 'MISHKAH_PUSH_SUBSCRIPTION_CHANGED' });
      }
    })
  );
});
