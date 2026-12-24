/* ==========================================================================
 *  OneDoi's Vivid Circle — 离线/加速 Service Worker（v29）
 *  目的：访问一次之后，静态资源（?v= 版本化 URL）直接从本机 Cache Storage
 *        秒开；HTML 导航走「网络优先（强制回源校验）+ 缓存兜底」，
 *        保证能拿到最新页面，弱网/断网时也能打开上次的缓存。
 *
 *  v29 修复「明明网还在，却显示『离线中，且本机还没有这份页面的缓存。』」：
 *    1) 旧版只预热了 `index.html?v=28` 这种带查询串的地址，而用户实际打开的是 `/`
 *       或 `/journal/` —— `cache.match` 精确匹配查询串 → 永远 miss；
 *       叠加 v28 升级时 activate 把旧缓存桶删了 → 只要此刻网络抖一下（连接被重置），
 *       就已经没有任何可兜底的缓存，于是直接吐出那句 503 纯文本。
 *    2) 现在预热同时覆盖「真实入口」：`./`、`index.html`、`project.html`、`journal/index.html?v=`，
 *       并且导航缓存匹配允许忽略查询串（同一路径就能兜底）。
 *    3) 升级时不再删除旧缓存桶内容（改名保留），新缓存没预热成功也不会把旧的删光。
 *    4) 网络请求加「总超时」；彻底连不上且无缓存时，返回一个会自动重试的友好页面
 *       （不再是那句吓人的纯文本）。
 *  约定：缓存名 onedoi-pages-v<版本>；不触碰任何站点源文件。
 * ========================================================================== */
const V = '33';
const CACHE = 'onedoi-pages-v' + V;
const CACHE_PREFIX = 'onedoi-pages-v';

// 首屏关键资源：安装时顺手预取（失败不阻塞安装）。
// `./` 与 `index.html` 是用户真正会打开的入口（不带 ?v=），必须预热，否则导航离线时没有兜底。
const WARM = [
  './',
  'index.html',
  'project.html',
  'index.html?v=' + V,
  'css/style.css?v=' + V,
  'css/effects.css?v=' + V,
  'js/bundle.min.js?v=' + V,
  'js/scene.chunk.js?v=' + V,
  'journal/',
  'journal/index.html?v=' + V,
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
    // 先看新版缓存有没有预热到东西：有，才清理旧版本桶；没有，就保留旧桶当兜底
    let hasNew = false;
    try { const c = await caches.open(CACHE); hasNew = (await c.keys()).length > 0; } catch (e) { /* ignore */ }
    let upgradedFrom = '';
    try {
      const keys = await caches.keys();
      for (const k of keys) {
        if (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE) upgradedFrom = upgradedFrom || k;
      }
      if (hasNew) {
        await Promise.all(keys.map((k) => (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE ? caches.delete(k).catch(() => false) : false)));
      }
    } catch (e) { /* ignore */ }
    await self.clients.claim();
    try {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of list) {
        try { c.postMessage({ type: 'onedoi:sw-activated', version: V, cache: CACHE, upgradedFrom }); } catch (e) { /* ignore */ }
        // 从旧版升级：把还开着旧页面的窗口刷一次（activate 每个版本只跑一次，不会循环）
        if (upgradedFrom && hasNew) {
          try { if (c && typeof c.navigate === 'function') c.navigate(c.url).catch(() => {}); } catch (e) { /* ignore */ }
        }
      }
    } catch (e) { /* ignore */ }
  })());
});

function isAsset(url) {
  return /\.(css|js|mjs|woff2|ttf|otf|glb|gltf|webp|png|jpe?g|gif|svg|ico)(\?|$)/i.test(url.pathname) || url.searchParams.has('v');
}

/* 彻底连不上网、本机也没有缓存时的兜底页：自动重试 + 手动重试。
   （原来返回的是一句纯文本「离线中，且本机还没有这份页面的缓存。」，用户看到会以为站挂了） */
function offlinePage() {
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>正在重新连接…</title>
<style>
  html,body{margin:0;height:100%}
  body{display:grid;place-items:center;background:#fbfaf4;color:#1c1a16;font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
  .box{max-width:26em;padding:32px 26px;text-align:center}
  .dot{width:8px;height:8px;border-radius:50%;background:#ef6a2e;display:inline-block;margin-right:8px;animation:p 1s ease-in-out infinite}
  @keyframes p{0%,100%{opacity:1}50%{opacity:.25}}
  h1{font-size:18px;font-weight:700;letter-spacing:.04em;margin:0 0 10px}
  p{font-size:13px;line-height:1.8;color:#6a6459;margin:0 0 18px}
  button{appearance:none;border:0;border-radius:999px;background:#1c1a16;color:#fbfaf4;font:inherit;font-size:13px;font-weight:600;padding:10px 22px;cursor:pointer}
</style></head><body><div class="box">
<div><span class="dot"></span><span style="font-size:11px;letter-spacing:.2em;color:#6a6459">连接中断</span></div>
<h1 style="margin-top:14px">正在重新连接…</h1>
<p>网络刚刚闪了一下，这一页还没存到本机。<br>页面会自动重试，也可以点下面的按钮。</p>
<button onclick="location.reload()">立即重试</button>
</div><script>
/* 自动重试最多 2 次，之后只保留按钮，避免离线时页面反复闪动 */
try {
  var n = +(sessionStorage.getItem('onedoi:offline:retry') || 0);
  if (n < 2) { sessionStorage.setItem('onedoi:offline:retry', String(n + 1)); setTimeout(function () { location.reload(); }, 3500); }
} catch (e) { /* ignore */ }
</script></body></html>`;
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // 仅接管同源静态资源；Supabase / 天气接口保持直连

  // HTML 导航：网络优先（强制回源校验，绕过 index.html 的 10 分钟 HTTP 缓存），超时 2.5s 先看缓存
  if (req.mode === 'navigate' || /\.html(\?|$)/i.test(url.pathname) || url.pathname.endsWith('/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      // 按「真实可用」的顺序找兜底：同 URL → 同路径（忽略 ?v= 查询串）→ 根入口
      const findCached = async () => {
        try {
          // 候选：原请求 → 目录补 index.html（/journal/ ↔ /journal/index.html）→ 去掉 query 后等价
          const cands = [req];
          const pth = url.pathname;
          if (pth.endsWith('/')) cands.push(new Request(url.origin + pth + 'index.html'));
          else if (/\.html?$/i.test(pth) === false) cands.push(new Request(url.origin + pth + '/'));
          const hit = async (c) => {
            for (const cand of cands) {
              const m = await c.match(cand).catch(() => null);
              if (m) return m;
              const m2 = await c.match(cand, { ignoreSearch: true }).catch(() => null);
              if (m2) return m2;
            }
            return null;
          };
          const direct = await hit(cache);
          if (direct) return direct;
          // 同路径在所有版本桶里再找一次（v29 起旧桶保留）
          const keys = await caches.keys();
          for (const k of keys) {
            if (k.indexOf(CACHE_PREFIX) !== 0 || k === CACHE) continue;
            const c2 = await caches.open(k);
            const m2 = await hit(c2);
            if (m2) return m2;
          }
        } catch (e) { /* ignore */ }
        return null;
      };
      const net = fetch(req, { cache: 'no-cache' }).then((res) => {
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => null);
      const first = await Promise.race([net, new Promise((r) => setTimeout(() => r('__timeout__'), 2500))]);
      if (first && first !== '__timeout__') return first;
      const cached = await findCached();
      if (cached) return cached;
      // 还没有任何缓存：再等一会儿网络（总超时 8s），能等到就正常返回
      const late = await Promise.race([net, new Promise((r) => setTimeout(() => r(null), 6000))]);
      if (late) return late;
      return offlinePage();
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
