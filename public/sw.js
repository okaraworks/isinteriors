/*
 * ISOE Interiors service worker.
 * - Pages: network first, so visitors always get the latest site; offline they get
 *   the last saved copy of the public site, or /offline.html.
 * - Built JS/CSS/fonts (/assets, hashed and immutable): cache first.
 * - Images and video posters: served from cache, refreshed in the background.
 * - Never touched: other websites (Firestore, Google sign-in, Cal.com, analytics),
 *   videos (.mp4 range requests), and anything that isn't a GET. The studio admin
 *   is never served from cache, so staff always see live data.
 */
const VERSION = 'v1'
const SHELL = `isoe-shell-${VERSION}`
const ASSETS = `isoe-assets-${VERSION}`
const MEDIA = `isoe-media-${VERSION}`
const KEEP = [SHELL, ASSETS, MEDIA]
const PRECACHE = ['/offline.html', '/offline.js', '/favicon.svg', '/icons/icon-192.png', '/manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((n) => n.startsWith('isoe-') && !KEEP.includes(n)).map((n) => caches.delete(n)))
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
      await self.clients.claim()
    })(),
  )
})

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i])
}

const isStudio = (url) => url.pathname === '/studio' || url.pathname.startsWith('/studio/')

async function handleNavigation(event, url) {
  try {
    const preload = await event.preloadResponse
    const res = preload || (await fetch(event.request))
    // Keep one copy of the public site's page shell for offline visits.
    if (res.ok && !isStudio(url)) {
      const copy = res.clone()
      event.waitUntil(caches.open(SHELL).then((c) => c.put('/', copy)))
    }
    return res
  } catch {
    const cache = await caches.open(SHELL)
    if (!isStudio(url)) {
      const shell = await cache.match('/')
      if (shell) return shell
    }
    return (await cache.match('/offline.html')) || Response.error()
  }
}

async function cacheFirst(event, cacheName, max) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(event.request)
  if (hit) return hit
  const res = await fetch(event.request)
  if (res.ok && res.type === 'basic') {
    event.waitUntil(cache.put(event.request, res.clone()).then(() => trim(cacheName, max)))
  }
  return res
}

async function staleWhileRevalidate(event, cacheName, max) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(event.request)
  const refresh = fetch(event.request)
    .then((res) => {
      if (res.ok && res.type === 'basic') return cache.put(event.request, res.clone()).then(() => trim(cacheName, max)).then(() => res)
      return res
    })
    .catch(() => hit)
  if (hit) {
    event.waitUntil(refresh)
    return hit
  }
  return refresh.then((res) => res || Response.error())
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(handleNavigation(event, url))
    return
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(event, ASSETS, 120))
    return
  }
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, MEDIA, 80))
  }
})
