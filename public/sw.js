// SlipStream service worker — app-shell caching for installability.
// API responses are never cached here; the app refetches live data itself.
//
// v2 (29 Dec 2026): v1 was cache-first for EVERYTHING, including
// index.html, so returning visitors kept the old app shell (and its old
// hashed bundle) forever and never saw deployments. Navigations are now
// network-first with a cache fallback for offline use; other same-origin
// GETs are stale-while-revalidate. Bumping CACHE also drops the v1 cache
// on activate.
const CACHE = 'slipstream-v2'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  // Live data: always go to the network.
  if (url.pathname.startsWith('/api/') || url.hostname.includes('openf1.org') || url.hostname.includes('jolpi.ca') || url.hostname.includes('wikipedia.org')) {
    return
  }
  if (event.request.method !== 'GET') return

  // Page loads: network-first so a new deployment shows up immediately;
  // fall back to the cached shell when offline.
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy))
          return res
        })
        .catch(() => caches.match('/index.html'))
    )
    return
  }

  // Everything else (hashed JS/CSS, icons, manifest): serve cache fast,
  // refresh it in the background.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((cache) => cache.put(event.request, copy))
          return res
        })
        .catch(() => cached)
      return cached || network
    })
  )
})
