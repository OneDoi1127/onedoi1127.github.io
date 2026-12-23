/* ==========================================================================
 *  OneDoi's Vivid Circle — v18 离线/加速 Service Worker
 *  目的：访问一次之后，静态资源（?v=18 版本化 URL）直接从本机 Cache Storage
 *        秒开，不再每次重新翻越慢速链路；HTML 页面走「网络优先 + 超时回退缓存」，
 *        保证能拿到最新版本，弱网/断网时也能打开上次的页面。
 *  约定：单一缓存名，不清理历史缓存，不触碰任何站点文件。
 * ========================================================================== */
const CACHE = 'onedoi-pages-v20';
const V = '20';
// 首屏关键资源：安装时顺手预取（失败不阻塞安装）
const WARM = [
  'index.html?v=' + V,
  'css/style.css?v=' + V,
  'css/effects.css?v=' + V,
  'js/bundle.min.js?v=' + V,
  'js/scene.chunk.js?v=' + V,
  'assets/fonts/TikTokSans.tiny.woff2',
  'assets/fonts/GeistMono.tiny.woff2',
  'assets/fonts/DepartureMono-Regular.tiny.woff2',
  'assets/models/hello.moq.glb',
  'assets/models/cursor.glb',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await Promise.all(WARM.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => false)));
    } catch (e) { /* 忽略预取失败 */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function isAsset(url) {
  return /\.(css|js|mjs|woff2|ttf|otf|glb|gltf|webp|png|jpe?g|gif|svg|ico)(\?|$)/i.test(url.pathname) || url.searchParams.has('v');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // 仅接管同源静态资源；Supabase / 天气接口保持直连

  // HTML 导航：网络优先（最多等 2.5s），失败或超时回退缓存
  if (req.mode === 'navigate' || /\.html(\?|$)/i.test(url.pathname) || url.pathname.endsWith('/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: false }).catch(() => null);
      const net = fetch(req).then((res) => {
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => null);
      const timeout = new Promise((res) => setTimeout(() => res(null), 2500));
      const first = await Promise.race([net, timeout]);
      if (first) return first;
      if (cached) return cached;
      const late = await net;
      if (late) return late;
      return new Response('离线中，且本机还没有这份页面的缓存。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }

  if (isAsset(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req).catch(() => null);
      if (hit) {
        // 命中缓存立即返回；后台静默更新（stale-while-revalidate）
        event.waitUntil(fetch(req).then((res) => { if (res && res.ok) return cache.put(req, res.clone()); }).catch(() => {}));
        return hit;
      }
      try {
        const res = await fetch(req);
        if (res && res.ok) event.waitUntil(cache.put(req, res.clone()).catch(() => {}));
        return res;
      } catch (e) {
        return new Response('', { status: 504 });
      }
    })());
    return;
  }
  // 其余同源请求走网络
});
