/* ==========================================================================
 *  OneDoi's Vivid Circle — v21 离线/加速 Service Worker
 *  目的：访问一次之后，静态资源（?v= 版本化 URL）直接从本机 Cache Storage
 *        秒开；HTML 导航走「网络优先（强制回源校验）+ 超时回退缓存」，
 *        保证能拿到最新页面，弱网/断网时也能打开上次的缓存。
 *
 *  v21 修复「改了代码但老访客看不到新功能」：
 *    1) 版本号写在 SW 里（V），发布时与页面 ?v= 一起升，不再从页面探测（旧页面会带偏）；
 *    2) 首访/升级都不再重复预热模型（hello.moq.glb / cursor.glb 由页面首屏请求顺带缓存），
 *       首访少下约 240KB；
 *    3) activate 时只清理本 SW 名下的旧版本缓存桶（onedoi-pages-v* 旧桶），不动别的；
 *    4) 若检测到这是「从旧版本升级」（存在旧桶），同步把仍开着的旧页面 reload 一次
 *       （WindowClient.navigate），让用户当次打开就能用上新功能；全新访客不触发；
 *    5) HTML 导航 fetch 用 cache: 'no-cache' 强制回源校验，绕开浏览器对 index.html
 *       的 10 分钟 HTTP 缓存（GitHub Pages 的 max-age=600）。
 *  约定：缓存名 onedoi-pages-v<版本>；不触碰任何站点源文件。
 * ========================================================================== */
const V = '25';
const CACHE = 'onedoi-pages-v' + V;
const CACHE_PREFIX = 'onedoi-pages-v';

// 首屏关键资源：安装时顺手预取（失败不阻塞安装）。
// 模型（hello.moq.glb / cursor.glb）故意不预热：页面首屏本身会请求它们，
// fetch 处理器会顺带写入缓存；这里再拉一遍只会让首访重复下载约 240KB。
const WARM = [
  'index.html?v=' + V,
  'css/style.css?v=' + V,
  'css/effects.css?v=' + V,
  'js/bundle.min.js?v=' + V,
  'js/scene.chunk.js?v=' + V,
  'assets/fonts/TikTokSans.tiny.woff2',
  'assets/fonts/GeistMono.tiny.woff2',
  'assets/fonts/DepartureMono-Regular.tiny.woff2',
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
  event.waitUntil((async () => {
    // 升级判定：activate 之前已存在本 SW 名下的旧版本缓存桶 → 说明是从旧版升级而来
    let upgradedFrom = '';
    try {
      const keys = await caches.keys();
      for (const k of keys) {
        if (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE) upgradedFrom = upgradedFrom || k;
      }
      // 只清理本 SW 名下的旧版本桶（onedoi-pages-v*），其它缓存一概不动
      await Promise.all(keys.map((k) => (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE ? caches.delete(k).catch(() => false) : false)));
    } catch (e) { /* ignore */ }
    await self.clients.claim();
    // 通知已打开的页面（新页面会忽略；没有监听器的旧页面由下面的 navigate 兜底）
    try {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of list) {
        try { c.postMessage({ type: 'onedoi:sw-activated', version: V, cache: CACHE, upgradedFrom }); } catch (e) { /* ignore */ }
        // 从旧版升级：把还开着旧页面的窗口刷一次（activate 每个版本只跑一次，不会循环）
        if (upgradedFrom) {
          try { if (c && typeof c.navigate === 'function') c.navigate(c.url).catch(() => {}); } catch (e) { /* ignore */ }
        }
      }
    } catch (e) { /* ignore */ }
  })());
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

  // HTML 导航：网络优先（强制回源校验，绕过 index.html 的 10 分钟 HTTP 缓存），超时 2.5s 回退缓存
  if (req.mode === 'navigate' || /\.html(\?|$)/i.test(url.pathname) || url.pathname.endsWith('/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: false }).catch(() => null);
      const net = fetch(req, { cache: 'no-cache' }).then((res) => {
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
