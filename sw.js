const CACHE = 'golden-lines-v3'

self.addEventListener('install', (event) => {
  self.skipWaiting()
  // 预缓存首页，确保服务器挂掉后离线也能打开
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add('./index.html').catch(() => {}))
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  // 页面导航：网络优先；成功后把首页存进缓存，离线时回退
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copy))
          return res
        })
        .catch(() => caches.match('./index.html').then((r) => r || Response.error()))
    )
    return
  }

  // 其余资源：缓存优先，未命中再请求并写入缓存（含首次下载的模型等）
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req)
      if (cached) return cached
      try {
        const res = await fetch(req)
        if (res && res.status === 200 && res.type === 'basic') {
          cache.put(req, res.clone())
        }
        return res
      } catch (err) {
        return cached || Response.error()
      }
    })
  )
})
