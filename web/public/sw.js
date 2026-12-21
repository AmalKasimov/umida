// Umida: офлайн-кэш оболочки приложения и данных (страница — сначала сеть, остальное — кэш с фоновым обновлением)
// Версия кэша = номер сборки из адреса sw.js?v=… — после деплоя старый кэш удаляется
const CACHE = 'umida-' + (new URL(self.location.href).searchParams.get('v') || 'v1')
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
))
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)) } return r }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./'))))
    return
  }
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(req)
    const net = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r }).catch(() => hit)
    return hit || net
  }))
})
