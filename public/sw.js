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
