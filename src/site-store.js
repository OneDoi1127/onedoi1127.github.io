/* ==========================================================================
 *  HAOQI site store — 站长可编辑的页面内容（首屏 / 入口车票 / Manifesto /
 *  作品卡片 / 页脚 / 项目页），存进 Supabase 的 site_profile.now 里的
 *  __haoqi 元数据项（与日长共用同一行、同一套站长登录），所有访客实时同步。
 *  没配置云端时退回 localStorage，只影响本机。
 * ========================================================================== */

const LS_COPY = 'onedoi:haoqi:copy:v1';
const AUTH_KEY = 'richang:auth:v1';
const CLOUD_FALLBACK = { url: 'https://gdgsgehqiwqkbcswnuvo.supabase.co', anonKey: 'sb_publishable_G-g79qahCprWve_hCVBgDA_L2cYZ8eG' };

export function cloudCfg() {
  // 主站页面不加载 cloud-config.js：window.SOLARLOG_CLOUD 为 undefined 时用内置的
  // 同一个 Supabase 项目（与日长共用）；如果页面显式给了配置（哪怕是空对象），就按它来。
  const hasExplicit = typeof window !== 'undefined' && window.SOLARLOG_CLOUD && typeof window.SOLARLOG_CLOUD === 'object';
  const raw = hasExplicit ? window.SOLARLOG_CLOUD : CLOUD_FALLBACK;
  const url = String(raw.url || '').trim().replace(/\/+$/, '');
  const anonKey = String(raw.anonKey || '').trim();
  return { url, anonKey, enabled: Boolean(url && anonKey) };
}

export const DEFAULT_SITE = {
  heroDesign: 'TBD',
  heroSystems: 'TBD',
  introEn: "Hello, hello, I'm OneDoi. Welcome to my small website. Hahahaha, this is something I've wanted to do for two years. Today, it was finally deployed by me. Although there are many social platforms now, it is also very convenient. But I always feel that there must be a way of daily recording that belongs to \"me and us\".",
  introZh: '哈喽哈喽，我是大胃王。非常欢迎来到我的小网站。哈哈哈哈，这是我从两年前就想做的一件事情。今天它终于被我部署了。虽然现在的社交平台很多也很方便。但是我总觉得得有一个属于“我和我们”的日常记录方式。',
  heroTitle: 'TBD',
  portalKicker: "ONEDOI'S VIVID CIRCLE · ENTER",
  portalTitle1: "OneDoi's",
  portalTitle2: 'Vivid Circle',
  portalCaption: '日长 · 把日子过成一种天气 · 点我进去',
  manPrimary: 'TBD',
  manSecondary: 'TBD',
  manEnd: 'TBD',
  note1: 'TBD', note2: 'TBD', note3: 'TBD', note4: 'TBD',
  logoText: "OneDoi's Vivid Circle",
  navWork: 'Work', navJournal: 'Journal', navContact: 'Contact',
  introLead: 'TBD', introSub: 'TBD',
  pkKicker: 'FROM THE JOURNAL · 日长一角',
  pkTitle: '最近在过的日子',
  pkSub: '碎碎念和最近相册会在日长里实时更新，这里只挑最新的几张贴出来。点任意一张，直接翻进日长对应的那一页。',
  pkOpen: '翻开日长', pkStamp: 'LIVE · 实时同步',
  pkNotesLabel: '碎碎念', pkGalleryLabel: '最近相册', pkMore: '全部',
  footLet: 'TBD', footCreate: 'TBD', footSomething: 'TBD', footExtra: 'TBD',
  footCopyright: 'ONEDOI (C) 2026',
  projTitle: 'TBD', projDate: 'TBD', projYear: 'TBD', projKind: 'TBD',
  projLead: 'TBD — 待补充', projBody: '', projNote: '',
};

/* 作品卡片默认值（与 index.html 保持一致） */
export const CARD_DEFAULTS = Array.from({ length: 10 }, (_, i) => ({
  title: 'TBD', meta: 'TBD', tag: 'TBD', href: '',
}));

export const SITE_GROUPS = (() => {
  const cardFields = [];
  CARD_DEFAULTS.forEach((_, i) => {
    cardFields.push(
      { key: `card${i + 1}Title`, label: `卡片 ${i + 1} · 标题`, type: 'text' },
      { key: `card${i + 1}Meta`, label: `卡片 ${i + 1} · 小标（日期/类型）`, type: 'text' },
      { key: `card${i + 1}Tag`, label: `卡片 ${i + 1} · 角标`, type: 'text' },
      { key: `card${i + 1}Href`, label: `卡片 ${i + 1} · 链接（可空 / project.html?p=tbd / https://…）`, type: 'text' },
    );
  });
  return [
    { key: 'hero', label: '首屏 Hello', fields: [
      { key: 'heroDesign', label: '左列小标（Design / Engineering）', type: 'text' },
      { key: 'heroSystems', label: '中列文字（Systems / AI）', type: 'text' },
      { key: 'heroTitle', label: '大标题（一行一行，最多 3 行）', type: 'textarea', hint: '换行就分成多行大字；留空恢复默认 TBD' },
      { key: 'introEn', label: '英文自我介绍', type: 'textarea' },
      { key: 'introZh', label: '中文自我介绍', type: 'textarea' },
    ] },
    { key: 'portal', label: '入口车票', fields: [
      { key: 'portalKicker', label: '顶部小字', type: 'text' },
      { key: 'portalTitle1', label: '大标题 · 第一行', type: 'text' },
      { key: 'portalTitle2', label: '大标题 · 第二行（荧光色）', type: 'text' },
      { key: 'portalCaption', label: '说明小字', type: 'text' },
    ] },
    { key: 'manifesto', label: 'Manifesto 区', fields: [
      { key: 'manPrimary', label: '第一段主标题（一行一行）', type: 'textarea' },
      { key: 'manSecondary', label: '第二段主标题（一行一行）', type: 'textarea' },
      { key: 'manEnd', label: '结尾大字（一行一行）', type: 'textarea' },
      { key: 'note1', label: '漂浮小字 1', type: 'text' },
      { key: 'note2', label: '漂浮小字 2', type: 'text' },
      { key: 'note3', label: '漂浮小字 3', type: 'text' },
      { key: 'note4', label: '漂浮小字 4', type: 'text' },
    ] },
    { key: 'work', label: '作品卡片', fields: cardFields },
    { key: 'nav', label: '导航与页眉', fields: [
      { key: 'navWork', label: '导航 · Work', type: 'text' },
      { key: 'navJournal', label: '导航 · Journal', type: 'text' },
      { key: 'navContact', label: '导航 · Contact', type: 'text' },
      { key: 'logoText', label: '站名 / Logo 文案', type: 'text', hint: '默认保留 OneDoi\'s Vivid Circle 原文大小写；留空则隐藏 Logo 文字' },
    ] },
    { key: 'about', label: 'About 区', fields: [
      { key: 'introLead', label: '大字引言', type: 'textarea' },
      { key: 'introSub', label: '小字补充', type: 'textarea' },
    ] },
    { key: 'journalpeek', label: '日长一角', fields: [
      { key: 'pkKicker', label: '小标', type: 'text' },
      { key: 'pkTitle', label: '标题', type: 'text' },
      { key: 'pkSub', label: '说明', type: 'textarea' },
      { key: 'pkOpen', label: '按钮文字', type: 'text' },
      { key: 'pkStamp', label: '右侧印章', type: 'text' },
      { key: 'pkNotesLabel', label: '左栏标题（碎碎念）', type: 'text' },
      { key: 'pkGalleryLabel', label: '右栏标题（最近相册）', type: 'text' },
      { key: 'pkMore', label: '「全部」按钮文字', type: 'text' },
    ] },
    { key: 'footer', label: '页脚 / Contact', fields: [
      { key: 'footLet', label: '第 1 行 · 左（LET\'S）', type: 'text' },
      { key: 'footCreate', label: '第 1 行 · 右（CREATE）', type: 'text' },
      { key: 'footSomething', label: '第 2 行（SOMETHING）', type: 'text' },
      { key: 'footExtra', label: '第 3 行（EXTRA）', type: 'text' },
      { key: 'footCopyright', label: '底部版权一行', type: 'text' },
    ] },
    { key: 'project', label: '项目详情页', fields: [
      { key: 'projTitle', label: '项目标题', type: 'text' },
      { key: 'projDate', label: '日期', type: 'text' },
      { key: 'projYear', label: '年份', type: 'text' },
      { key: 'projKind', label: '类型 / 角色', type: 'text' },
      { key: 'projLead', label: '第一段导语', type: 'textarea' },
      { key: 'projBody', label: '正文段落（一行一段）', type: 'textarea', hint: '每行会成为一个正文段落' },
      { key: 'projNote', label: '底部小注（可空）', type: 'text', hint: '留空就不显示这行小注' },
    ] },
  ];
})();

export function defaultSiteCopy() {
  const out = { ...DEFAULT_SITE };
  CARD_DEFAULTS.forEach((c, i) => {
    out[`card${i + 1}Title`] = c.title;
    out[`card${i + 1}Meta`] = c.meta;
    out[`card${i + 1}Tag`] = c.tag;
    out[`card${i + 1}Href`] = c.href;
  });
  return out;
}

export function defaultForKey(key) {
  if (key in DEFAULT_SITE) return DEFAULT_SITE[key];
  const m = /^card(\d+)(Title|Meta|Tag|Href)$/.exec(key);
  if (m) {
    const c = CARD_DEFAULTS[Number(m[1]) - 1];
    if (c) return c[m[2].toLowerCase()];
  }
  return '';
}

export function loadLocalCopy() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_COPY) || 'null');
    return v && typeof v === 'object' ? v : {};
  } catch (e) { return {}; }
}
export function saveLocalCopy(obj) {
  try { localStorage.setItem(LS_COPY, JSON.stringify(obj)); return true; } catch (e) { return false; }
}

/* 合并：默认值 ← 本地缓存 ← 云端值；显式空字符串 = 留空（不回退默认） */
export function mergeCopy(raw) {
  const out = defaultSiteCopy();
  if (raw && typeof raw === 'object') {
    Object.keys(raw).forEach((k) => {
      if (k in out && raw[k] !== undefined && raw[k] !== null) out[k] = String(raw[k]);
    });
  }
  return out;
}

/* ------------------------------ DOM 应用 ------------------------------ */
export function charSpans(text, lineIndex, base = 0) {
  return [...String(text)].map((ch, i) => `<span class="m-char" style="--i:${base + i};--l:${lineIndex}">${ch === ' ' ? '&nbsp;' : ch.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join('');
}
export function linesHTML(lines) {
  return lines.map((line, li) => `<span class="m-line">${charSpans(line, li)}</span>`).join('');
}

function setLines(el, text, multilineTag) {
  const lines = String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return;
  const tag = multilineTag || 'span';
  el.innerHTML = lines.map((l) => `<${tag}>${escapeText(l)}</${tag}>`).join('');
}
function escapeText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 把文案套到页面上。
 * - 普通 [data-site="key"]：替换文字（key 支持 a|b 两个键同时写；textarea 类型按行处理）
 * - heroTitle 是多行结构，单独构建 .line > span
 * - 回调 hooks[kind] 用于动态区域（Manifesto / 便签 / 项目页）
 */
export function applySiteCopy(rawCopy, hooks = {}) {
  const copy = mergeCopy(rawCopy);
  // 普通节点
  document.querySelectorAll('[data-site]').forEach((el) => {
    const key = el.getAttribute('data-site');
    if (key === 'heroTitle' || key === 'logoText') return;
    if (key.startsWith('card')) return; // 卡片由回调处理
    if (!(key in copy)) return;
    el.textContent = copy[key];
  });
  // Logo：默认保留两色结构，改过则按原文显示（含大小写），留空则清空
  const logo = document.querySelector('[data-site="logoText"]');
  if (logo) {
    const val = copy.logoText;
    if (val === DEFAULT_SITE.logoText) logo.innerHTML = "<span>OneDoi's</span> <span class=\"logo-accent\">Vivid Circle</span>";
    else logo.textContent = val || '';
  }
  // 首屏大标题（多行 .line > span，保留入场动画结构；允许留空）
  const ht = document.querySelector('[data-site="heroTitle"]');
  if (ht) {
    const lines = String(copy.heroTitle || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 3);
    const prev = [...ht.querySelectorAll('.line > span')].map((s) => s.textContent);
    if (prev.join('\n') !== lines.join('\n')) {
      ht.innerHTML = lines.map((l) => `<span class="line"><span>${escapeText(l)}</span></span>`).join('');
    }
  }
  // 作品卡片
  document.querySelectorAll('.work-card').forEach((card, i) => {
    const n = i + 1;
    const title = copy[`card${n}Title`];
    const meta = copy[`card${n}Meta`];
    const tag = copy[`card${n}Tag`];
    const href = copy[`card${n}Href`];
    const titleEl = card.querySelector('.card-title');
    if (titleEl && title !== undefined) titleEl.textContent = title;
    const metaEl = card.querySelector('.card-meta > span:first-child');
    if (metaEl && meta !== undefined) metaEl.textContent = meta;
    const tagEl = card.querySelector('.card-tag');
    if (tagEl && tag !== undefined) tagEl.textContent = tag;
    if (href !== undefined) {
      const link = card.querySelector('.card-link');
      if (link) {
        if (href && href.trim()) {
          link.setAttribute('data-href', href.trim());
          link.setAttribute('role', 'link');
          link.setAttribute('tabindex', '0');
          link.classList.add('is-linked');
        } else {
          link.removeAttribute('data-href');
          link.removeAttribute('role');
          link.removeAttribute('tabindex');
          link.classList.remove('is-linked');
        }
      }
    }
  });
  // Manifesto 字体内容 & 便签
  if (hooks.manifesto) hooks.manifesto(copy);
  if (hooks.reveal) hooks.reveal(copy);
  if (hooks.cards) hooks.cards(copy);
}

export function splitLines(text) {
  return String(text == null ? '' : text).split('\n').map((s) => s.trim()).filter(Boolean);
}

/* ------------------------------ 云端：会话 & 站长 ------------------------------ */
export function readSession() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.access_token) return null;
    return s;
  } catch (e) { return null; }
}
function writeSession(s) {
  try {
    if (s) localStorage.setItem(AUTH_KEY, JSON.stringify(s)); else localStorage.removeItem(AUTH_KEY);
  } catch (e) { /* ignore */ }
}
function apiHeaders(token, extra = {}) {
  const { url, anonKey } = cloudCfg();
  const h = { apikey: anonKey, 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}
export async function ensureFreshSession() {
  const s = readSession();
  if (!s) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (s.expires_at && s.expires_at - 60 > nowSec) return s;
  if (!s.refresh_token) return null;
  const { url, anonKey } = cloudCfg();
  try {
    const r = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!r.ok) { writeSession(null); return null; }
    const j = await r.json();
    const next = { ...s, ...j, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600) };
    writeSession(next);
    return next;
  } catch (e) { return null; }
}
export async function ownerSignIn(email, password) {
  const { url, anonKey } = cloudCfg();
  const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error((j && (j.error_description || j.msg || j.error)) || '登录失败，请检查邮箱和密码');
  const session = {
    access_token: j.access_token, token_type: j.token_type || 'bearer', expires_in: j.expires_in,
    expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
    refresh_token: j.refresh_token, user: j.user,
  };
  writeSession(session);
  const ok = await checkOwner(session.access_token);
  if (!ok) { writeSession(null); throw new Error('这个账号不在站长名单里'); }
  return session;
}
export async function ownerSignOut() {
  const s = readSession();
  writeSession(null);
  const { url, anonKey } = cloudCfg();
  if (s && s.access_token) {
    try {
      await fetch(`${url}/auth/v1/logout`, { method: 'POST', headers: apiHeaders(s.access_token) });
    } catch (e) { /* ignore */ }
  }
}
export async function checkOwner(token) {
  const { url } = cloudCfg();
  if (!token) return false;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/is_owner`, {
      method: 'POST', headers: apiHeaders(token), body: '{}',
    });
    if (!r.ok) return false;
    const j = await r.json();
    return j === true;
  } catch (e) { return false; }
}

/* ------------------------------ 云端：读写文案 ------------------------------ */
/* 保存世代守卫：本机保存期间/之前发出的只读轮询结果一律丢弃，
 * 避免「刚点保存，8 秒轮询拿到的旧数据把页面改回原状」。 */
let saveEpoch = 0;
let lastSavedAt = '';
export function syncState() { return { epoch: saveEpoch, lastSavedAt }; }

export async function fetchRemoteCopy() {
  const { url, anonKey, enabled } = cloudCfg();
  if (!enabled) return null;
  const epoch = saveEpoch;
  try {
    const r = await fetch(`${url}/rest/v1/site_profile?id=eq.1&select=now,updated_at`, {
      headers: { apikey: anonKey, Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!r.ok) return null;
    const rows = await r.json();
    if (epoch !== saveEpoch) return null; // 保存已发生，这份是旧快照
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row || !Array.isArray(row.now)) return null;
    const updatedAt = row.updated_at || null;
    if (updatedAt && lastSavedAt && updatedAt <= lastSavedAt) return null;
    const item = row.now.find((n) => n && n.label === '__haoqi');
    if (!item || !item.value) return { copy: null, updatedAt };
    let copy = null;
    try { copy = JSON.parse(item.value); } catch (e) { copy = null; }
    return { copy: copy && typeof copy === 'object' ? copy : null, updatedAt };
  } catch (e) { return null; }
}

export async function saveRemoteCopy(copyObj) {
  const { url } = cloudCfg();
  const epoch = ++saveEpoch;
  const s = await ensureFreshSession();
  if (!s) throw new Error('请先登录站长账号');
  // 先取最新一行，替换 __haoqi 项后再写回，避免覆盖别人刚改的 now 条目
  const r1 = await fetch(`${url}/rest/v1/site_profile?id=eq.1&select=now,updated_at`, { headers: apiHeaders(s.access_token), cache: 'no-store' });
  if (!r1.ok) throw new Error('读取云端资料失败');
  const rows = await r1.json();
  const now = Array.isArray(rows) && rows[0] && Array.isArray(rows[0].now) ? rows[0].now.slice() : [];
  const rest = now.filter((n) => !(n && n.label === '__haoqi'));
  rest.push({ label: '__haoqi', value: JSON.stringify(copyObj) });
  const updatedAt = new Date().toISOString();
  const r2 = await fetch(`${url}/rest/v1/site_profile?id=eq.1`, {
    method: 'PATCH',
    headers: { ...apiHeaders(s.access_token), Prefer: 'return=representation' },
    body: JSON.stringify({ now: rest, updated_at: updatedAt }),
  });
  lastSavedAt = updatedAt;
  saveEpoch = Math.max(saveEpoch, epoch + 1); // 丢弃保存期间发出的旧读取
  if (!r2.ok) {
    const t = await r2.text().catch(() => '');
    throw new Error(`保存失败（${r2.status}）${t.slice(0, 80)}`);
  }
  return await r2.json().catch(() => null);
}

/* -------------------- 云端：日长「碎碎念 / 最近相册」只读预览 -------------------- */
/* 主站不加载日长的 bundle，但两者共用同一个 Supabase 项目：用 anon key 直接读
 * 公开可读的 whispers / gallery 两表，把最新几条做成首页预览卡。表还没建时返回 null，
 * 前端退回内置示例（和日长本地模式一致），不会报错。 */
export async function fetchRemoteWhispers(limit = 5) {
  const { url, anonKey, enabled } = cloudCfg();
  if (!enabled) return null;
  const n = Math.max(1, Math.min(12, Number(limit) || 5));
  try {
    const r = await fetch(`${url}/rest/v1/whispers?select=id,text,tone,mood,created_at&order=created_at.desc&limit=${n}`, {
      headers: { apikey: anonKey, Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return Array.isArray(rows) && rows.length ? rows : null;
  } catch (e) { return null; }
}
export async function fetchRemoteGallery(limit = 6) {
  const { url, anonKey, enabled } = cloudCfg();
  if (!enabled) return null;
  const n = Math.max(1, Math.min(18, Number(limit) || 6));
  try {
    const r = await fetch(`${url}/rest/v1/gallery?select=id,url,type,poster,caption,created_at&order=created_at.desc&limit=${n}`, {
      headers: { apikey: anonKey, Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return Array.isArray(rows) && rows.length ? rows : null;
  } catch (e) { return null; }
}

/* ------------------------------ 实时同步（轮询） ------------------------------ */
export function watchRemoteCopy(onChange, intervalMs = 8000) {
  const { enabled } = cloudCfg();
  if (!enabled) return () => {};
  let last = '';
  let stop = false;
  let timer = 0;
  const tick = async () => {
    if (stop) return;
    if (typeof document !== 'undefined' && document.hidden) { timer = setTimeout(tick, intervalMs); return; }
    const res = await fetchRemoteCopy();
    if (res && res.copy) {
      const sig = `${res.updatedAt || ''}|${JSON.stringify(res.copy)}`;
      if (sig !== last) { last = sig; onChange(res.copy, res.updatedAt); }
    }
    if (!stop) timer = setTimeout(tick, intervalMs);
  };
  timer = setTimeout(tick, 1500);
  const onVis = () => { if (!document.hidden && !stop) { clearTimeout(timer); tick(); } };
  try { document.addEventListener('visibilitychange', onVis); } catch (e) { /* ignore */ }
  return () => {
    stop = true;
    clearTimeout(timer);
    try { document.removeEventListener('visibilitychange', onVis); } catch (e) { /* ignore */ }
  };
}
