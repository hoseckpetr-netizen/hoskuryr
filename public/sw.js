// Jednoduchý service worker: aplikace se otevře i bez připojení.
// Stránky a soubory aplikace: nejdřív síť, při výpadku poslední uložená kopie.
const CACHE = 'hoskuryr-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))).then(() => self.clients.claim()),
    ),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  // Jen vlastní soubory; pozdější volání Supabase se tu necachují.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(req, copy))
        return res
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match(self.registration.scope))),
  )
})

// Upozornění (Web Push). Text posílá funkce notify; kód k vyzvednutí v nich nikdy není.
self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = {}
  }
  e.waitUntil(
    self.registration.showNotification(String(d.title || 'Hoškurýr'), {
      body: String(d.body || ''),
      tag: d.tag ? String(d.tag) : undefined,
      icon: 'icon-192.png',
      badge: 'favicon-48.png',
      data: { url: typeof d.url === 'string' && d.url.startsWith('#/') ? d.url : '#/' },
    }),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const target = self.registration.scope + ((e.notification.data && e.notification.data.url) || '#/')
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const mine = list.find((c) => c.url.startsWith(self.registration.scope))
      if (mine) return mine.focus().then(() => ('navigate' in mine ? mine.navigate(target) : undefined))
      return self.clients.openWindow(target)
    }),
  )
})
