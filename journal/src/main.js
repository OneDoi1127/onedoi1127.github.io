import {
  MOODS, MOOD_ORDER, DEFAULT_PROFILE, DEFAULT_COPY, SAMPLE_POSTS, SAMPLE_NOTES, WEATHER_LABEL,
  REACTIONS, moodCopyFallback,
} from './data.js';
import { WeatherScene } from './weather.js';
import { Ambience } from './audio.js';
import {
  cloudEnabled, fetchAll, getSession, signIn, signOut, checkOwner,
  uploadPhoto, uploadAvatar, createPost, removePost, addComment, removeComment,
  addNote, removeNote, addReaction, removeReaction, saveProfile, subscribe,
  mapPost, mapComment, mapNote, mapReaction,
  addLetter, fetchMyLetters, fetchOwnerLetters, replyLetter, deleteLetter,
} from './cloud.js';

/* ==========================================================================
 *  日长 · SOLARLOG — 主逻辑
 *  所有数据保存在 localStorage：动态、资料、今日心情、留言、主题。
 * ========================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad2 = (n) => String(n).padStart(2, '0');
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

const LS = {
  posts: 'richang:posts:v1',
  profile: 'richang:profile:v1',
  mood: 'richang:mood:v1',
  mode: 'richang:mode:v1',
  notes: 'richang:notes:v1',
  hidden: 'richang:hidden:v1',
  comments: 'richang:comments:v1',
  reactions: 'richang:reactions:v1',
  visitor: 'richang:visitor:v1',
  guest: 'richang:guest:v1',
  cache: 'richang:cloud-cache:v1',
  letterToken: 'richang:letter-token:v1',
  letters: 'richang:letters-local:v1',
  inboxSeen: 'richang:letter-inbox-seen:v1',
};
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const save = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); };

/* ------------------------------- state ------------------------------- */
let userPosts = load(LS.posts, []);
let hiddenIds = load(LS.hidden, []);
let profile = { ...DEFAULT_PROFILE, ...load(LS.profile, {}) };
let todayMood = load(LS.mood, null);
if (!MOODS[todayMood]) todayMood = 'sunny';
let notes = load(LS.notes, null);
if (!Array.isArray(notes)) notes = SAMPLE_NOTES.map((n) => ({ ...n }));
let filterMood = 'all';
let visibleLimit = 8;
let lastNewId = null;
let almanacOffset = 0;
let mode = load(LS.mode, 'day') === 'night' ? 'night' : 'day';

/* ------------------------------- cloud state ------------------------------- */
let cloudPosts = [];
let cloudComments = [];
let cloudNotes = [];
let cloudReactions = [];
let isAdmin = false;
let realtimeReady = false;
let cloudLoading = cloudEnabled; // 云端首次拉取中：此时点卡片先记下，加载完自动打开
let pendingDetailId = null;
let lastOwnCommentId = null;
let lastOwnNoteId = null;
let localComments = load(LS.comments, []);
if (!Array.isArray(localComments)) localComments = [];
let localReactions = load(LS.reactions, []);
if (!Array.isArray(localReactions)) localReactions = [];
/* ------------------------------- visitor identity -------------------------------
 * 免登录也能「认出」同一位访客：本机随机 ID 存 localStorage，并写一份到 cookie 兜底
 * （仅清掉 localStorage 时还能认出来；两个都清掉就视为新访客）。
 * 这个 ID 会随评论 / 便签 / 回应 / 私密留言一起记录，用于识别与去重。 */
function readCookie(name) {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return m ? decodeURIComponent(m[1]) : '';
  } catch (e) { return ''; }
}
function writeCookie(name, value) {
  try { document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${60 * 60 * 24 * 730}; path=/; SameSite=Lax`; } catch (e) { /* ignore */ }
}
function newVisitorId() {
  const buf = new Uint8Array(8);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
  else for (let i = 0; i < 8; i++) buf[i] = Math.floor(Math.random() * 256);
  return `v-${[...buf].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}
let myVisitor = load(LS.visitor, null) || readCookie('sl_vid') || '';
if (!/^v-[a-z0-9-]{6,60}$/.test(String(myVisitor))) myVisitor = newVisitorId();
try { save(LS.visitor, myVisitor); } catch (e) { /* ignore */ }
writeCookie('sl_vid', myVisitor);
let guestName = load(LS.guest, '');
if (typeof guestName !== 'string' || !guestName) guestName = readCookie('sl_vname') || '';
if (typeof guestName !== 'string') guestName = '';
let identitySwitching = false; // 评论框里点了「换个身份」，正在等新名字
let identityConfirmed = false;

/* ------------------------------- letters (私密留言) -------------------------------
 * 访客身份用本机随机生成的一串 token（24–40 位）当凭据：
 * 只有带这串 token 的浏览器能取回自己写过的信与回信；站长登录后能看全部。 */
let letterToken = '';
try { letterToken = localStorage.getItem(LS.letterToken) || ''; } catch (e) { letterToken = ''; }
if (!/^[a-z0-9-]{16,80}$/.test(letterToken)) {
  const buf = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
  else for (let i = 0; i < 16; i++) buf[i] = Math.floor(Math.random() * 256);
  letterToken = 'l-' + [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(LS.letterToken, letterToken); } catch (e) { /* ignore */ }
}
let myLetters = load(LS.letters, []);
if (!Array.isArray(myLetters)) myLetters = [];
let ownerLetters = [];
let letterInboxSeen = load(LS.inboxSeen, []);
if (!Array.isArray(letterInboxSeen)) letterInboxSeen = [];
let letterView = 'choices'; // choices | private
let letterInboxLoaded = false;
let letterInboxLoading = false;
let letterSending = false;
if (cloudEnabled) {
  const cache = load(LS.cache, null);
  if (cache) {
    cloudPosts = Array.isArray(cache.posts) ? cache.posts : [];
    cloudComments = Array.isArray(cache.comments) ? cache.comments : [];
    cloudNotes = Array.isArray(cache.notes) ? cache.notes : [];
    cloudReactions = Array.isArray(cache.reactions) ? cache.reactions : [];
    if (cache.profile) profile = { ...DEFAULT_PROFILE, ...cache.profile };
  }
}

const weather = new WeatherScene($('#weatherCanvas'), MOODS[todayMood]);
const ambience = new Ambience();

/* ------------------------------- date helpers ------------------------------- */
const WEEKDAY_EN = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function bjNow() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mm: d.getUTCMinutes(), ss: d.getUTCSeconds(), wd: d.getUTCDay() };
}
function dayInfo(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  const start = Date.UTC(y, 0, 1);
  const dayOfYear = Math.floor((dt - start) / 86400000) + 1;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return { dayOfYear, daysInYear: leap ? 366 : 365, wd: dt.getUTCDay() };
}
function postDateInfo(iso) {
  const d = new Date(iso);
  const parts = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).forEach((p) => { parts[p.type] = p.value; });
  const wdParts = {};
  new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', weekday: 'short' }).formatToParts(d).forEach((p) => { wdParts[p.type] = p.value; });
  const di = dayInfo(+parts.year, +parts.month, +parts.day);
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return {
    y: +parts.year, m: +parts.month, d: +parts.day, hh: hour, mm: parts.minute, hm: `${hour}:${parts.minute}`, wd: di.wd,
    md: `${parts.month}.${parts.day}`, key: `${parts.year}-${parts.month}-${parts.day}`,
  };
}
function nowInputValue() { const b = bjNow(); return `${b.y}-${pad2(b.m)}-${pad2(b.d)}T${pad2(b.hh)}:${pad2(b.mm)}`; }
function inputToISO(v) { return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) ? `${v.slice(0, 16)}:00+08:00` : new Date().toISOString(); }
function shortNow() { const b = bjNow(); return `${pad2(b.m)}.${pad2(b.d)} · ${pad2(b.hh)}:${pad2(b.mm)}`; }

/* ------------------------------- posts merge ------------------------------- */
function allPosts() {
  const hideSamples = samplesHiddenGlobally();
  const samples = hideSamples ? [] : SAMPLE_POSTS.filter((p) => !hiddenIds.includes(p.id));
  const mine = cloudEnabled ? cloudPosts : userPosts;
  return [...mine, ...samples].sort((a, b) => (new Date(b.date) - new Date(a.date)) || String(b.id).localeCompare(String(a.id)));
}
function allComments() { return cloudEnabled ? cloudComments : localComments; }
function commentsFor(postId) {
  return allComments().filter((c) => c.postId === postId).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}
function allReactions() { return cloudEnabled ? cloudReactions : localReactions; }

/* ---- 互动反应 ----
 * reactions 表结构不变：类型编码在 visitor 里（v-xxx~warm），旧数据没有 ~ 后缀，一律算「喜欢」。
 * 同一张表还复用给评论点赞（post_id = cmt:<id>）与便签喜欢（post_id = note:<id>）。 */
function parseReaction(r) {
  const v = String((r && r.visitor) || '');
  const i = v.lastIndexOf('~');
  if (i > 0) {
    const type = v.slice(i + 1);
    if (REACTIONS.some((x) => x.key === type)) return { type, base: v.slice(0, i) };
  }
  return { type: 'like', base: v };
}
function reactionsFor(key) { return allReactions().filter((r) => r.postId === key); }
function reactionCounts(key) {
  const counts = {};
  REACTIONS.forEach((x) => { counts[x.key] = 0; });
  reactionsFor(key).forEach((r) => { const p = parseReaction(r); counts[p.type] = (counts[p.type] || 0) + 1; });
  return counts;
}
function reactionTotal(key) { return reactionsFor(key).length; }
function myReactionTypes(key) {
  const set = new Set();
  reactionsFor(key).forEach((r) => { const p = parseReaction(r); if (p.base === myVisitor) set.add(p.type); });
  return set;
}
function likesFor(postId) { return reactionTotal(postId); }
function likedByMe(postId) { return myReactionTypes(postId).has('like'); }
function commentKey(id) { return `cmt:${id}`; }
function noteKey(id) { return `note:${id}`; }
function currentNotes() {
  if (!cloudEnabled) return notes;
  return cloudNotes.map((n) => ({ ...n, date: postDateInfo(n.createdAt).md }));
}
function moodOf(p) { return MOODS[p.mood] || MOODS.sunny; }

/* ------------------------------- toast ------------------------------- */
let toastTimer = 0;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ------------------------------- mode ------------------------------- */
function applyMode(next, silent = false) {
  mode = next === 'night' ? 'night' : 'day';
  document.documentElement.dataset.mode = mode;
  $('meta[name="theme-color"]')?.setAttribute('content', mode === 'night' ? '#11130f' : '#f2ede3');
  save(LS.mode, mode);
  if (!silent) toast(mode === 'night' ? '夜读模式 · 把灯调暗了一点' : '白昼模式 · 天亮了');
}

/* ------------------------------- hero & weather ------------------------------- */
const ALMANAC_TIPS = {
  sunny: '把窗户全部打开，把被子晒得鼓鼓的。',
  mist: '看不清也没关系，今天可以走慢一点。',
  rain: '记得带伞，也记得给自己留一盏灯。',
  wind: '把窗户留一条缝，让风进来坐一会儿。',
  dusk: '抬头看十分钟晚霞，不拍照也可以。',
  night: '把手机放远一点，早点关灯。',
};

function buildMoodPicker(container, active, onPick) {
  if (!container) return;
  container.innerHTML = MOOD_ORDER.map((key) => {
    const m = MOODS[key];
    return `<button type="button" class="mood-chip${key === active ? ' is-active' : ''}" data-mood="${key}" style="--mood-color:${m.accent}" aria-pressed="${key === active}" title="${m.name} · ${WEATHER_LABEL[key]}"><i></i>${m.name}</button>`;
  }).join('');
  container.onclick = (e) => {
    const btn = e.target.closest('[data-mood]');
    if (!btn) return;
    onPick(btn.dataset.mood);
  };
}

function renderAlmanac(animate = false) {
  const m = MOODS[todayMood];
  const b = bjNow();
  const seed = b.y * 372 + b.m * 31 + b.d;
  const idx = (seed + almanacOffset) % m.yi.length;
  const jiIdx = (seed * 3 + 1 + almanacOffset) % m.ji.length;
  const yiEl = $('#almanacYi'), jiEl = $('#almanacJi'), noteEl = $('#heroNote');
  if (yiEl) yiEl.textContent = m.yi[idx];
  if (jiEl) jiEl.textContent = m.ji[jiIdx];
  if (noteEl) noteEl.textContent = `今日签：宜 ${m.yi[idx]}，忌 ${m.ji[jiIdx]}。`;
  if (animate) {
    [yiEl, jiEl].forEach((el) => {
      if (!el) return;
      el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
    });
  }
}

function updateHeroMoodUI() {
  const m = MOODS[todayMood];
  const set = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  set('#weatherName', m.name); set('#weatherEn', m.en); set('#weatherDesc', m.desc);
  const b = bjNow(); set('#weatherDate', `${pad2(b.m)} / ${pad2(b.d)}`);
  buildMoodPicker($('#heroMoodPicker'), todayMood, (key) => applyMood(key));
  renderMoodStats();
}

function applyMood(key, opts = {}) {
  if (!MOODS[key]) return;
  todayMood = key;
  const m = MOODS[key];
  const root = document.documentElement;
  root.style.setProperty('--accent', m.accent);
  root.style.setProperty('--accent-soft', m.soft);
  weather.setMood(m);
  updateHeroMoodUI();
  renderAlmanac(true);
  renderTicker();
  if (ambience.on) ambience.setMood(key);
  if (opts.save !== false) save(LS.mood, key);
  if (opts.toast) toast(`今天的心情：${m.name} · ${WEATHER_LABEL[key]}`);
}

function updateHeroStats() {
  const posts = allPosts();
  const statPosts = $('#statPosts'); if (statPosts) statPosts.textContent = posts.length;
  const keys = new Set(posts.map((p) => postDateInfo(p.date).key));
  // consecutive days ending today (Beijing)
  const b = bjNow();
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const dt = new Date(Date.UTC(b.y, b.m - 1, b.d) - i * 86400000);
    const key = `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
    if (keys.has(key)) streak++; else if (i === 0) continue; else break;
  }
  const statStreak = $('#statStreak'); if (statStreak) statStreak.textContent = streak;
}

function tickClock() {
  const b = bjNow();
  const time = `${pad2(b.hh)}:${pad2(b.mm)}:${pad2(b.ss)}`;
  const hc = $('#heroClock'); if (hc) hc.textContent = time;
  const ft = $('#footerTime'); if (ft) ft.textContent = `${pad2(b.hh)}:${pad2(b.mm)}`;
  const info = dayInfo(b.y, b.m, b.d);
  const dateEl = $('#todayDate'); if (dateEl) dateEl.textContent = `${b.y}.${pad2(b.m)}.${pad2(b.d)} / ${WEEKDAY_EN[b.wd]}`;
  const dayEl = $('#dayCount'); if (dayEl) dayEl.textContent = `DAY ${info.dayOfYear} OF ${info.daysInYear}`;
}

/* ------------------------------- ticker ------------------------------- */
function renderTicker() {
  const track = $('#tickerTrack');
  if (!track) return;
  const posts = allPosts();
  const m = MOODS[todayMood];
  const items = [
    `<span class="ticker-item"><em>${m.name}</em> ${m.desc}</span>`,
    `<span class="ticker-item">${esc(copyText('tickerTagline'))}</span>`,
    ...posts.slice(0, 4).map((p) => { const d = postDateInfo(p.date); return `<span class="ticker-item">${d.md} · ${esc(p.title)}</span>`; }),
    `<span class="ticker-item">已经收留了 ${posts.length} 则日常</span>`,
    ...nowUserItems().slice(0, 2).map((n) => `<span class="ticker-item">${esc(n.label)}：${esc(n.value)}</span>`),
  ];
  const group = `<div class="ticker-group">${items.join('')}</div>`;
  track.innerHTML = group + group;
}

/* ------------------------------- ribbon + filters ------------------------------- */
function renderRibbon() {
  const wrap = $('#dayRibbon');
  if (!wrap) return;
  const posts = allPosts();
  const map = new Map();
  posts.forEach((p) => { const key = postDateInfo(p.date).key; if (!map.has(key)) map.set(key, []); map.get(key).push(p); });
  const b = bjNow();
  const base = Date.UTC(b.y, b.m - 1, b.d);
  const todayKey = `${b.y}-${pad2(b.m)}-${pad2(b.d)}`;
  let html = '';
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(base - i * 86400000);
    const key = `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
    const list = map.get(key);
    if (list && list.length) {
      const p = list[0]; const m = moodOf(p);
      const c = p.colors && p.colors.length >= 2 ? p.colors : [m.accent, m.soft];
      const bg = list.length > 1 ? `linear-gradient(135deg, ${c[0]} 0 50%, ${m.accent} 50% 100%)` : `linear-gradient(135deg, ${c[0]}, ${c[1]})`;
      html += `<button type="button" role="listitem" class="day-cell has-post${key === todayKey ? ' is-today' : ''}${list.length > 1 ? ' multi' : ''}" data-post="${esc(p.id)}" style="background:${bg}" title="${Number(key.slice(5, 7))}.${Number(key.slice(8, 10))} · ${esc(list.map((x) => x.title).join(' / '))}" aria-label="${Number(key.slice(5, 7))}月${Number(key.slice(8, 10))}日，${list.length} 则日常"></button>`;
    } else {
      html += `<span role="listitem" class="day-cell no-post${key === todayKey ? ' is-today' : ''}" title="${Number(key.slice(5, 7))}.${Number(key.slice(8, 10))} · 留白"></span>`;
    }
  }
  wrap.innerHTML = html;
}

function renderFilters() {
  const wrap = $('#moodFilters');
  if (!wrap) return;
  const posts = allPosts();
  const counts = {};
  MOOD_ORDER.forEach((k) => { counts[k] = posts.filter((p) => p.mood === k).length; });
  const btn = (key, label, count) => `<button type="button" class="filter-btn${filterMood === key ? ' is-active' : ''}" data-filter="${key}" aria-pressed="${filterMood === key}">${label}<span class="filter-count">${count}</span></button>`;
  wrap.innerHTML = [
    btn('all', '全部', posts.length),
    ...MOOD_ORDER.map((k) => btn(k, MOODS[k].name, counts[k])),
    `<span class="filters-spacer"></span>`,
    `<span class="filters-note">按心情筛选 · 点击卡片读全文</span>`,
  ].join('');
}

/* ------------------------------- feed · iPod Cover Flow 放映厅 -------------------------------
 * 动态不再是平面网格：每则日常是一张「纸感唱片封套」，
 * 依次向两侧斜转、后退、叠压，像 iPod 的 Cover Flow 一样翻看。
 * 中间是当前这一则；点两侧的封套把它转到中间，点中间的直接打开阅读。 */
let cfIndex = 0;
let cfShown = [];
let cfActiveId = null;

function cardHTML(p, idx, total) {
  const m = moodOf(p);
  const d = postDateInfo(p.date);
  const no = String(total - idx).padStart(2, '0');
  const colors = (p.colors && p.colors.length >= 3 ? p.colors : [m.accent, m.soft, m.sky[0]]).slice(0, 3);
  const textOnly = !p.img;
  const media = textOnly
    ? `<div class="post-media text-only" data-mood="${m.name}" style="--sky-1:${m.sky[0]};--sky-2:${m.sky[1]};--sky-3:${m.sky[2]}"><span class="post-badge">读一读</span></div>`
    : `<div class="post-media"><img src="${esc(p.img)}" alt="${esc(p.title)}" loading="lazy" decoding="async" style="background:${colors[0]}" /><span class="post-badge">读一读</span></div>`;
  const cCount = commentsFor(p.id).length;
  const lCount = likesFor(p.id);
  const rCounts = reactionCounts(p.id);
  const rxTop = REACTIONS.filter((t) => rCounts[t.key]).sort((a, b) => (rCounts[b.key] || 0) - (rCounts[a.key] || 0)).slice(0, 2);
  const social = (cCount || lCount)
    ? `<span class="post-social">${cCount ? `<span title="评论">评 ${cCount}</span>` : ''}${rxTop.map((t) => `<span title="${t.label}">${t.icon} ${rCounts[t.key]}</span>`).join('')}</span>`
    : '';
  return `<article class="post-card cf-card size-${p.size || 'md'}${p.id === lastNewId ? ' is-new' : ''}" data-id="${esc(p.id)}" data-mood="${p.mood}" data-no="${no}" tabindex="0" role="button" aria-label="阅读：${esc(p.title)}" style="--mood-color:${m.accent};--mood-soft:${m.soft};--c1:${colors[0]};--c2:${colors[1]};--c3:${colors[2]};--i:${idx}">
    <div class="cf-sleeve">
      <span class="cf-sleeve-spine" aria-hidden="true"></span>
      ${media}
      <div class="cf-sleeve-band">
        <span class="post-idx"><b>No.${no}</b></span>
        <span class="mood-tag"><i></i>${m.name}</span>
      </div>
    </div>
    <div class="cf-plate">
      <span class="cf-plate-date">${d.y}.${d.md} · ${WEEKDAY_CN[(d.wd || 0)] || ''}</span>
      <h3 class="post-title">${esc(p.title)}</h3>
      <div class="post-foot">
        <span class="post-place">${esc(p.place || '日常')} · ${d.hm}</span>
        ${social}
        <span class="palette" aria-hidden="true"><i style="background:${colors[0]}"></i><i style="background:${colors[1]}"></i><i style="background:${colors[2]}"></i></span>
      </div>
    </div>
  </article>`;
}

function cfMetrics() {
  const narrow = window.innerWidth < 720;
  const mid = window.innerWidth < 1024;
  return narrow
    ? { ry: 38, gap: 0.5, step: 0.3, visible: 2, z: 46 }
    : mid
      ? { ry: 50, gap: 0.54, step: 0.4, visible: 4, z: 58 }
      : { ry: 58, gap: 0.56, step: 0.3, visible: 6, z: 70 };
}

/* 把每一张封套摆到它该在的位置：越远越斜、越深、越暗 */
function layoutCoverFlow(animate = false) {
  const track = $('#feed');
  if (!track) return;
  const cards = $$('.cf-card', track);
  const pm = cfMetrics();
  const first = cards[0];
  const W = first ? first.offsetWidth : 300;
  cards.forEach((el, i) => {
    const d = i - cfIndex;
    const ad = Math.abs(d);
    const sign = d === 0 ? 0 : (d < 0 ? -1 : 1);
    const depth = Math.min(ad, 8);
    // 离中心越远，横向距离增长越慢（压缩），形成两侧「扇形叠压」
    const x = sign * (depth === 0 ? 0 : (pm.gap * depth + pm.step * Math.pow(Math.max(depth - 1, 0), 1.12))) * W;
    // 中心封套正对观者；两侧向中心转（左窄右宽 / 右窄左宽），越远越斜
    // rotateY(+θ) 让右侧远去 → 左侧封套应取正值、右侧封套取负值，所以是 -sign
    const ry = d === 0 ? 0 : -sign * Math.min(72, pm.ry + (depth - 1) * 3.5);
    const z = -depth * pm.z;
    el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), -50%, ${z}px) rotateY(${ry}deg)`;
    el.style.zIndex = String(80 - depth);
    el.style.opacity = ad <= pm.visible ? '1' : String(Math.max(0, 1 - (ad - pm.visible) * 0.35));
    el.style.pointerEvents = ad <= pm.visible + 1 ? '' : 'none';
    el.classList.toggle('is-active', d === 0);
    el.classList.toggle('is-left', d < 0);
    el.classList.toggle('is-right', d > 0);
    el.setAttribute('aria-current', d === 0 ? 'true' : 'false');
    el.tabIndex = d === 0 ? 0 : -1;
    if (animate) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: Math.min(ad, 5) * 42, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'backwards' });
    }
  });
  // 同步顶部页码、底部信息与圆点
  const p = cfShown[cfIndex];
  const total = cfShown.length;
  const idxEl = $('#cfIndex'); if (idxEl) idxEl.textContent = String(cfIndex + 1).padStart(2, '0');
  const totEl = $('#cfTotal'); if (totEl) totEl.textContent = String(total).padStart(2, '0');
  if (p) {
    const m = moodOf(p); const d = postDateInfo(p.date);
    const all = allPosts();
    const n2 = String(all.length - all.indexOf(p)).padStart(2, '0');
    const meta = $('#cfMeta'); if (meta) meta.textContent = `NO.${n2} · ${d.y}.${d.md} ${d.hm} · ${m.name}`;
    const sub = $('#cfSub'); if (sub) sub.textContent = p.body.replace(/\s+/g, ' ').trim().slice(0, 46);
  }
  const dots = $('#cfDots');
  if (dots) {
    const prev = dots.children.length;
    if (prev !== total) {
      dots.innerHTML = cfShown.map((x, i) => `<button type="button" class="cf-dot" role="tab" data-cf-to="${i}" aria-label="第 ${i + 1} 则" aria-selected="false"></button>`).join('');
    }
    [...dots.children].forEach((b, i) => {
      b.classList.toggle('is-on', i === cfIndex);
      b.setAttribute('aria-selected', String(i === cfIndex));
    });
  }
  const prevBtn = $('#cfPrev'); const nextBtn = $('#cfNext');
  if (prevBtn) prevBtn.disabled = cfIndex <= 0;
  if (nextBtn) nextBtn.disabled = cfIndex >= total - 1;
}
function widthAt(depth) { return depth; }

function cfGo(index, opts = {}) {
  if (!cfShown.length) return;
  const next = clamp(index, 0, cfShown.length - 1);
  if (next === cfIndex && !opts.force) return;
  cfIndex = next;
  cfActiveId = cfShown[cfIndex] ? cfShown[cfIndex].id : null;
  layoutCoverFlow(false);
  if (opts.sound !== false) cfTick();
}
function cfStep(delta) {
  cfGo(cfIndex + delta);
}
/* 翻页时极轻的一声「嗒」（受浏览器自动播放策略限制，静默失败即可） */
let cfAudioCtx = null;
function cfTick() {
  try {
    if (!window.AudioContext && !window.webkitAudioContext) return;
    if (!cfAudioCtx) cfAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (cfAudioCtx.state === 'suspended') return;
    const t = cfAudioCtx.currentTime;
    const o = cfAudioCtx.createOscillator(); const g = cfAudioCtx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.06);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(cfAudioCtx.destination); o.start(t); o.stop(t + 0.1);
  } catch (e) { /* ignore */ }
}

function renderFeed(animate = true) {
  const feed = $('#feed');
  const empty = $('#feedEmpty');
  const countEl = $('#feedCount');
  const moreBtn = $('#loadAllBtn');
  const cf = $('#coverflow');
  if (!feed) return;
  const all = allPosts();
  const list = filterMood === 'all' ? all : all.filter((p) => p.mood === filterMood);
  const shown = list.slice(0, visibleLimit);
  // 尽量保持当前正在看的那一则不变（实时刷新 / 评论 / 回应时不会跳回第一则）
  const keepId = cfActiveId && shown.some((p) => p.id === cfActiveId) ? cfActiveId : null;
  cfShown = shown;
  cfIndex = keepId ? shown.findIndex((p) => p.id === keepId) : clamp(cfIndex, 0, Math.max(0, shown.length - 1));
  if (!keepId && animate) cfIndex = 0;
  cfActiveId = shown[cfIndex] ? shown[cfIndex].id : null;
  feed.innerHTML = shown.map((p) => cardHTML(p, all.indexOf(p), all.length)).join('');
  if (cf) cf.hidden = shown.length === 0;
  if (empty) empty.hidden = list.length !== 0;
  if (countEl) countEl.textContent = list.length > shown.length ? `显示 ${shown.length} / ${list.length} 则日常` : `共 ${list.length} 则日常`;
  if (moreBtn) {
    moreBtn.hidden = list.length <= visibleLimit;
    moreBtn.textContent = `看更早的日子（还有 ${Math.max(0, list.length - visibleLimit)} 则）`;
  }
  layoutCoverFlow(animate);
}

/* ------------------------------- spectrum ------------------------------- */
const MONTH_COLOR = {
  sunny: { name: '柿子橙', text: '这个月的日子，像一颗被霜打过的柿子：外面冷，里面甜。' },
  mist: { name: '雾灰绿', text: '这个月常常起雾，看不清远方，但脚下的路还在。' },
  rain: { name: '雨云蓝', text: '这个月的雨有点多，幸好房间里的灯一直亮着。' },
  wind: { name: '草叶绿', text: '这个月风很多，把草吹得一边倒，也把心里的褶皱吹平了一点。' },
  dusk: { name: '晚霞粉', text: '这个月收集了很多次黄昏，每一次都值得被原谅。' },
  night: { name: '夜航靛', text: '这个月的夜晚很长，适合写几行只给自己看的字。' },
};

function renderSpectrum() {
  const bars = $('#spectrumBars');
  if (!bars) return;
  const posts = allPosts().slice().sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!posts.length) {
    bars.innerHTML = `<p style="font-family:var(--font-cn);color:var(--ink-2)">还没有颜色。写一则日常，这里就会长出第一块色卡。</p>`;
  } else {
    bars.innerHTML = posts.map((p, i) => {
      const m = moodOf(p); const c = (p.colors && p.colors.length >= 3 ? p.colors : [m.accent, m.soft, m.sky[0]]).slice(0, 3);
      const d = postDateInfo(p.date);
      return `<button type="button" role="listitem" class="spectrum-day" data-id="${esc(p.id)}" title="${esc(p.title)}" aria-label="${d.md} ${esc(p.title)}" style="background:linear-gradient(105deg, ${c[0]} 0 33.4%, ${c[1]} 33.4% 66.7%, ${c[2]} 66.7% 100%);flex-grow:${1 + Math.min(i, 5) * 0.06}"><strong>${esc(p.title)}</strong><span>${d.md}</span></button>`;
    }).join('');
  }
  // month base color = most frequent mood
  const counts = {};
  posts.forEach((p) => { counts[p.mood] = (counts[p.mood] || 0) + 1; });
  let top = 'sunny', max = -1;
  MOOD_ORDER.forEach((k) => { if ((counts[k] || 0) > max) { max = counts[k] || 0; top = k; } });
  if (posts.length) {
    const tm = MOODS[top]; const info = MONTH_COLOR[top];
    $('#monthSwatch').style.background = tm.accent;
    $('#monthColorName').textContent = info.name;
    $('#monthColorHex').textContent = tm.accent.toUpperCase();
    $('#monthColorText').textContent = info.text;
  }
  renderMoodStats();
}

function renderMoodStats() {
  const wrap = $('#moodStats');
  if (!wrap) return;
  const posts = allPosts();
  const counts = {};
  posts.forEach((p) => { counts[p.mood] = (counts[p.mood] || 0) + 1; });
  const max = Math.max(1, ...Object.values(counts));
  wrap.innerHTML = MOOD_ORDER.map((k) => {
    const m = MOODS[k]; const n = counts[k] || 0;
    return `<div class="mood-stat" style="--mood-color:${m.accent};opacity:${n ? 1 : 0.45}"><span class="name"><i></i>${m.name} <span class="mono-label" style="font-size:9px">${m.en}</span></span><span class="bar"><i style="width:${Math.round((n / max) * 100)}%"></i></span><span class="num">${n}</span></div>`;
  }).join('');
}

/* ------------------------------- profile, now, notes ------------------------------- */
// 头像与「隐藏示例」开关存进 now 数组里的特殊项（__ 前缀），无需改数据库结构。
// 这些项不会显示在「最近在做的事」里。
function nowMeta(key) {
  const item = (profile.now || []).find((n) => n && n.label === `__${key}`);
  return item ? item.value : '';
}
function setNowMeta(key, value) {
  const list = (profile.now || []).filter((n) => !(n && n.label === `__${key}`));
  if (value !== '' && value != null) list.push({ label: `__${key}`, value: String(value) });
  profile.now = list;
}
function nowUserItems() {
  return (profile.now || []).filter((n) => !(n && n.label && n.label.startsWith('__')));
}
function samplesHiddenGlobally() { return nowMeta('hideSamples') === '1'; }

// ---- 页面文案（存进 now 里的 __copy，JSON 对象；走 Realtime 实时同步） ----
function copyText(key) {
  if (!(key in DEFAULT_COPY)) return '';
  const v = getCopy()[key];
  return (v === undefined || v === '') ? DEFAULT_COPY[key] : v;
}
function getCopy() {
  try {
    const raw = nowMeta('copy');
    return raw ? (JSON.parse(raw) || {}) : {};
  } catch (e) { return {}; }
}
// 把 *强调* 转 <em>，换行转 <br>，其余转义，避免破坏页面结构
function copyToHtml(text) {
  const escaped = String(text == null ? '' : text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return escaped
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br />');
}
function applyCopy() {
  const copy = getCopy();
  document.querySelectorAll('[data-copy]').forEach((el) => {
    const key = el.getAttribute('data-copy');
    const custom = copy[key];
    const text = (custom === undefined || custom === '') ? DEFAULT_COPY[key] : custom;
    if (text === undefined) return;
    if (key === 'aboutStory') {
      // 默认删除：没填内容就整块隐藏；填了才显示
      if (custom && String(custom).trim()) {
        el.innerHTML = copyToHtml(custom);
        el.hidden = false;
        el.querySelectorAll('.about-chips').forEach((c) => c.remove());
      } else {
        el.innerHTML = '';
        el.hidden = true;
      }
    } else if (key === 'colophon') {
      el.innerHTML = '<strong>COLOPHON</strong> ' + copyToHtml(text);
    } else if (key === 'heroWrite' || key === 'heroLook') {
      // 带箭头的按钮/链接：只替换文字，保留箭头
      const arrow = key === 'heroLook' ? ' <span>↓</span>' : '';
      el.innerHTML = copyToHtml(text) + arrow;
    } else {
      el.innerHTML = copyToHtml(text);
    }
  });
  applyMoodCopy(copy);
  refreshMoodCopyUI();
}

function refreshMoodCopyUI() {
  const m = MOODS[todayMood];
  const desc = $('#weatherDesc');
  if (desc && m) desc.textContent = m.desc;
  renderAlmanac(false);
}

// 六种天气的文案覆写：直接写回 MOODS（desc / yi / ji），全站渲染自然跟着变
function applyMoodCopy(copy = getCopy()) {
  MOOD_ORDER.forEach((key) => {
    const m = MOODS[key];
    const fb = moodCopyFallback(key);
    const pick = (k, def) => { const v = copy[k]; return (v === undefined || String(v).trim() === '') ? def : String(v).trim(); };
    m.desc = pick(`moodDesc_${key}`, fb.desc);
    m.yi = pick(`moodYi_${key}`, fb.yi).split(/\n+/).map((s) => s.trim()).filter(Boolean);
    m.ji = pick(`moodJi_${key}`, fb.ji).split(/\n+/).map((s) => s.trim()).filter(Boolean);
    if (!m.yi.length) m.yi = fb.yi.split('\n');
    if (!m.ji.length) m.ji = fb.ji.split('\n');
  });
}

// ---- avatar staging (pending until 保存资料) ----
let avatarPendingFile = null;
let avatarPendingUrl = '';
function fileToAvatarDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片无法解析'));
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function renderAvatarPreview() {
  const box = $('#avatarPreview');
  if (!box) return;
  const url = avatarPendingUrl || nowMeta('avatarUrl');
  const text = ($('#setAvatarText')?.value || '').trim() || nowMeta('avatarText') || (profile.name || '满').slice(0, 1);
  box.innerHTML = url
    ? `<img src="${esc(url)}" alt="头像预览" />`
    : `<span>${esc(text)}</span>`;
}

function renderProfile() {
  const set = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  set('#profileName', profile.name || '小满');
  set('#profileEn', (profile.en || '').toUpperCase());
  set('#profileCity', profile.city || '地球');
  set('#profileSince', profile.since || '2026');
  set('#profileBio', profile.bio || '');
  set('#footerName', profile.name || '小满');
  set('#footerCity', profile.city || '地球');
  const initialEl = $('#avatarInitial');
  const avatarImg = $('#avatarImg');
  const avatarUrl = nowMeta('avatarUrl');
  const avatarText = nowMeta('avatarText');
  if (avatarUrl && avatarImg) {
    avatarImg.src = avatarUrl;
    avatarImg.hidden = false;
    if (initialEl) initialEl.hidden = true;
  } else {
    if (avatarImg) { avatarImg.hidden = true; avatarImg.removeAttribute('src'); }
    if (initialEl) {
      initialEl.hidden = false;
      const nm = (avatarText || profile.name || '满').trim();
      const isLatin = /^[A-Za-z]/.test(nm);
      initialEl.textContent = isLatin ? nm[0].toUpperCase() : (avatarText || nm[0]);
      initialEl.classList.toggle('initial-en', isLatin);
    }
  }
  const mail = $('#profileMail');
  if (mail) {
    // 「给我写信」不再直接 mailto：点开后有「私密留言」和「写 Email」两种选择
    if (mail.tagName === 'A') { mail.removeAttribute('href'); mail.setAttribute('role', 'button'); mail.tabIndex = 0; }
    mail.title = '私密留言（只有你和 OneDoi 能看到），或写 Email';
  }
  syncLetterEmailUI();
  const now = $('#nowList');
  if (now) now.innerHTML = nowUserItems().map((n) => `<div><dt>${esc(n.label)}</dt><dd>${esc(n.value)}</dd></div>`).join('');
  // 如果没有可显示的「最近在做的事」，给一句温柔的占位
  if (now && !nowUserItems().length) now.innerHTML = '<div><dt>最近</dt><dd>还在发呆，很快就有新鲜事啦。</dd></div>';
  document.title = `${profile.name || '小满'} · OneDoi的日长 SOLARLOG — ${profile.tagline || '把平凡的日子，过成一种天气'}`;
  applyCopy();
  renderTicker();
}

function noteRot(id) {
  let h = 0; const s = String(id);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return ((h % 44) / 10 - 2.2).toFixed(2) + 'deg';
}

function renderNotes() {
  const wall = $('#notesWall');
  const cnt = $('#notesCount');
  const list = currentNotes();
  const canDelete = !cloudEnabled || isAdmin;
  if (cnt) cnt.textContent = `${list.length} 张便签`;
  if (!wall) return;
  if (!list.length) {
    wall.innerHTML = `<p style="font-family:var(--font-cn);color:var(--ink-2);grid-column:1/-1">${esc(copyText('notesEmpty'))}</p>`;
    return;
  }
  wall.innerHTML = list.map((n) => `<div class="note" style="--rot:${n.rot || noteRot(n.id)}" data-note="${esc(n.id)}">
    <p class="note-text">${esc(n.text)}</p>
    <div class="note-foot"><b>${esc(n.name || '匿名')}</b><span>${esc(n.date || '')} ${miniReactionHTML('note', n.id, '便签')}${canDelete ? `<button type="button" class="note-del" data-del-note="${esc(n.id)}" aria-label="撕下这张便签">撕下 ×</button>` : ''}</span></div>
  </div>`).join('');
}

/* ------------------------------- render all ------------------------------- */
function renderPostsUI(animate = true) {
  renderRibbon();
  renderFilters();
  renderFeed(animate);
  renderSpectrum();
  updateHeroStats();
  renderTicker();
}

/* ------------------------------- modals ------------------------------- */
function resetCursorSpotlight() {
  const cur = $('#cursor');
  if (!cur) return;
  cur.classList.remove('is-link', 'is-down');
  const label = $('#cursorLabel');
  if (label) label.textContent = '';
  cursorState.show = false;
}
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  resetCursorSpotlight();
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
}
function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  if (id === 'letterModal') {
    if (letterView === 'inbox') markInboxSeen();
    letterView = 'choices';
  }
  if (!$$('.modal.open').length) document.body.classList.remove('no-scroll');
}
function closeAllModals() {
  $$('.modal.open').forEach((m) => { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); });
  document.body.classList.remove('no-scroll');
}

/* ------------------------------- detail reader ------------------------------- */
let currentDetailId = null;

function relatedPost(p) {
  const others = allPosts().filter((x) => x.id !== p.id);
  if (!others.length) return null;
  const sameMood = others.filter((x) => x.mood === p.mood);
  return (sameMood.length ? sameMood : others)[0];
}

function commentTime(iso) {
  const d = postDateInfo(iso);
  return `${d.md} ${d.hm}`;
}

function commentsHTML(postId) {
  const list = commentsFor(postId);
  if (!list.length) return `<p class="comments-empty">${esc(copyText('commentEmpty'))}</p>`;
  return list.map((c) => `<article class="comment${c.id === lastOwnCommentId ? ' is-new' : ''}" data-comment="${esc(c.id)}">
    <div class="comment-head"><b>${esc(c.name)}</b><span>${esc(commentTime(c.createdAt))}</span>${(cloudEnabled && isAdmin) ? `<button type="button" class="comment-del" data-del-comment="${esc(c.id)}">删除</button>` : ''}</div>
    <p>${esc(c.body).replace(/\n/g, '<br />')}</p>
    <div class="comment-foot-row">${miniReactionHTML('cmt', c.id, '评论')}</div>
  </article>`).join('');
}

function refreshCommentsUI() {
  const list = $('#commentList');
  const cnt = $('#commentCount');
  if (!list || !currentDetailId) return;
  list.innerHTML = commentsHTML(currentDetailId);
  if (cnt) cnt.textContent = String(commentsFor(currentDetailId).length);
}

function refreshLikeUI() {
  const row = $('#rxRow');
  if (row && currentDetailId) row.innerHTML = reactionsHTML(currentDetailId);
  refreshCommentsUI();
  renderNotes();
  renderFeed(false);
}

/* 阅读器里的互动反应条：喜欢 / 被治愈 / 心动 / 抱抱（可各送一次） */
function reactionsHTML(postId) {
  const counts = reactionCounts(postId);
  const mine = myReactionTypes(postId);
  const tip = (ct) => (ct ? `已经送出「${ct.label}」了` : `送出「${ct.label}」`);
  return REACTIONS.map((t) => {
    const on = mine.has(t.key);
    const n = counts[t.key] || 0;
    return `<button type="button" class="rx-btn rx-${t.key}${on ? ' is-on' : ''}" data-rx="${t.key}"${t.key === 'like' ? ' id="likeBtn"' : ''} aria-pressed="${on}" title="${tip(t)}" data-cursor="送">${t.icon} <span>${t.label}</span> <b>${n}</b></button>`;
  }).join('');
}

function pushComment(c) {
  if (cloudEnabled) {
    if (!cloudComments.some((x) => x.id === c.id)) cloudComments.push(c);
  } else if (!localComments.some((x) => x.id === c.id)) {
    localComments.push(c);
    try { save(LS.comments, localComments); } catch (e) { /* ignore */ }
  }
  refreshCommentsUI();
  renderFeed(false);
}

function pushReaction(r) {
  if (!r) return;
  if (cloudEnabled) {
    if (!cloudReactions.some((x) => x.id === r.id)) cloudReactions.push(r);
  } else if (!localReactions.some((x) => x.id === r.id)) {
    localReactions.push(r);
    try { save(LS.reactions, localReactions); } catch (e) { /* ignore */ }
  }
  refreshLikeUI();
  renderFeed(false);
}

/* 评论 / 便签上的小爱心：同一条只算一次，点过的人会亮起来。
 * 存在 reactions 表里：post_id = cmt:<评论id> 或 note:<便签id>，visitor 与阅读器反应同一套（默认类型 like）。 */
function miniReactionHTML(key, id, label) {
  const k = `${key}:${id}`;
  const on = myReactionTypes(k).has('like');
  const n = reactionCounts(k).like || 0;
  const attr = key === 'cmt' ? `data-cmt-like="${esc(id)}"` : `data-note-like="${esc(id)}"`;
  return `<button type="button" class="mini-rx${on ? ' is-on' : ''}" ${attr} aria-pressed="${on}" title="${on ? '已经比过心了' : `给这条${label}点个心`}">♡ <span>${n}</span></button>`;
}

/* 把互动反应同步到云端 / 本地：key 是帖子 id，或 cmt:<评论id> / note:<便签id> */
async function addReactionTo(key, type) {
  if (myReactionTypes(key).has(type)) return;
  const rc = REACTIONS.find((x) => x.key === type) || REACTIONS[0];
  const visitor = type === 'like' ? myVisitor : `${myVisitor}~${type}`;
  if (cloudEnabled) {
    const r = await addReaction({ postId: key, visitor });
    if (r) pushReaction(r);
  } else {
    pushReaction({ id: `r-${Date.now().toString(36)}`, postId: key, visitor });
  }
  return rc;
}

async function onMiniReaction(key, id, hostEl) {
  const k = `${key}:${id}`;
  if (myReactionTypes(k).has('like')) { toast('已经比过心啦'); return; }
  try {
    await addReactionTo(k, 'like');
    if (hostEl) hostEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
  } catch (err) {
    toast(err && err.message ? err.message : '操作没成功，稍后再试');
  }
}

/* 访客身份卡：认出「上次来过的你」，评论 / 便签前问一句「以 XX 继续，还是换个身份」 */
function identityHTML() {
  if (!guestName) return '';
  return `<div class="identity-bar" id="commentIdentity">
    <span class="identity-ava">${esc(guestName.slice(0, 1))}</span>
    <span class="identity-text">又见面了，<b>${esc(guestName)}</b> · 这次还以这个身份留言吗？</span>
    <button type="button" class="identity-btn identity-keep" data-identity="keep">以 ${esc(guestName)} 继续</button>
    <button type="button" class="identity-btn identity-switch" data-identity="switch">换个身份</button>
  </div>`;
}
function syncIdentityBar() {
  const host = $('#commentIdentityHost');
  if (!host) return;
  host.innerHTML = identityHTML();
  const nameEl = $('#commentName');
  if (nameEl) nameEl.classList.toggle('is-switching', identitySwitching);
  const label = nameEl?.closest('.comment-form')?.querySelector('.comment-name-label');
  if (label) label.textContent = identitySwitching ? '换个新名字吧' : '你的名字（会记住，下次不用再填）';
}
function onIdentityClick(e) {
  const btn = e.target.closest('[data-identity]');
  if (!btn) return;
  const mode = btn.dataset.identity;
  const nameEl = $('#commentName');
  if (mode === 'keep') {
    identitySwitching = false; identityConfirmed = true;
    if (nameEl) nameEl.value = guestName;
    syncIdentityBar();
    $('#commentBody')?.focus();
    toast(`好的，继续以「${guestName}」留言`);
    return;
  }
  identitySwitching = true; identityConfirmed = false;
  if (nameEl) { nameEl.value = ''; nameEl.focus(); }
  syncIdentityBar();
  toast('换个新名字吧 · 写好名字后发一条评论就会记住');
}
/* 评论 / 便签 / 问卷共用：判定这次要用哪个名字 */
function resolveIdentity(nameInput, hostBar) {
  const name = String((nameInput && nameInput.value) || '').trim().slice(0, 24);
  if (guestName) {
    if (identitySwitching || !name) {
      if (!name) { toast('先写一个想用的名字吧'); nameInput && nameInput.focus(); return null; }
      guestName = name; try { save(LS.guest, guestName); } catch (e) { /* ignore */ } writeCookie('sl_vname', guestName);
      identitySwitching = false; identityConfirmed = true;
    } else if (name !== guestName) {
      // 输入框里的名字和记住的不同：问一句，不直接覆盖
      const useNew = window.confirm(`这次用「${name}」留言吗？\n点「确定」= 换个新身份；点「取消」= 继续用「${guestName}」。`);
      if (!useNew) { if (nameInput) nameInput.value = guestName; return guestName; }
      guestName = name; try { save(LS.guest, guestName); } catch (e) { /* ignore */ } writeCookie('sl_vname', guestName);
    }
  } else if (name) {
    guestName = name; try { save(LS.guest, guestName); } catch (e) { /* ignore */ } writeCookie('sl_vname', guestName);
  }
  return guestName || '匿名';
}

async function submitComment(e) {
  e.preventDefault();
  const nameEl = $('#commentName');
  const bodyEl = $('#commentBody');
  if (!nameEl || !bodyEl) return;
  const rawName = nameEl.value.trim();
  if (guestName && !identityConfirmed && rawName === guestName) {
    // 还没点「继续 / 换个身份」：先提醒一句，不拦着
    identityConfirmed = true;
  }
  const body = bodyEl.value.trim();
  if (!body) { toast('还没写内容呢'); bodyEl.focus(); return; }
  const name = resolveIdentity(nameEl, $('#commentIdentityHost'));
  if (!name) return;
  const postId = currentDetailId;
  const btn = $('#commentSubmit');
  const label = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '发送中…'; }
  try {
    if (cloudEnabled) {
      const c = await addComment({ postId, name, body, visitor: myVisitor });
      lastOwnCommentId = c.id;
      pushComment(c);
      toast('评论已发表，所有人都能看到');
    } else {
      const c = { id: `c-${Date.now().toString(36)}`, postId, name, body, visitor: myVisitor, createdAt: new Date().toISOString() };
      lastOwnCommentId = c.id;
      pushComment(c);
      toast('评论已保存在本机');
    }
    bodyEl.value = '';
    syncIdentityBar();
  } catch (err) {
    toast(err && err.message ? err.message : '评论没发出去，稍后再试');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label || '发表评论'; }
  }
}

function flyReaction(icon, el) {
  if (!el) return;
  try {
    const r = el.getBoundingClientRect();
    const span = document.createElement('span');
    span.className = 'rx-fly';
    span.textContent = icon;
    span.style.left = `${r.left + r.width / 2}px`;
    span.style.top = `${r.top}px`;
    document.body.appendChild(span);
    setTimeout(() => span.remove(), 950);
  } catch (e) { /* ignore */ }
}

async function onLikeClick(type = 'like', btn = null) {
  const id = currentDetailId;
  if (!id) return;
  const t = REACTIONS.find((x) => x.key === type) || REACTIONS[0];
  if (myReactionTypes(id).has(t.key)) { toast(`已经送出「${t.label}」了`); return; }
  try {
    await addReactionTo(id, t.key);
    toast(`已${t.say}`);
    flyReaction(t.icon, btn);
    if (btn) {
      btn.classList.add('is-burst');
      setTimeout(() => btn.classList.remove('is-burst'), 520);
    }
  } catch (err) {
    toast(err && err.message ? err.message : '操作没成功，稍后再试');
  }
}

/* 评论 / 便签删除时，顺手清掉挂在它们上面的小爱心 */
async function clearReactionsFor(key) {
  const ids = allReactions().filter((r) => r.postId === key).map((r) => r.id);
  if (!ids.length) return;
  if (cloudEnabled) {
    await Promise.all(ids.map((rid) => removeReaction(rid).catch(() => {})));
    cloudReactions = cloudReactions.filter((r) => r.postId !== key);
  } else {
    localReactions = localReactions.filter((r) => r.postId !== key);
    try { save(LS.reactions, localReactions); } catch (e) { /* ignore */ }
  }
}

async function onDeleteComment(id) {
  if (!id) return;
  if (cloudEnabled) {
    if (!isAdmin) { toast('只有站长可以删除评论'); return; }
    if (!window.confirm('删除这条评论吗？所有访客都会同时看到它消失。')) return;
    try {
      await removeComment(id);
      await clearReactionsFor(commentKey(id));
      cloudComments = cloudComments.filter((c) => c.id !== id);
      refreshCommentsUI();
      renderFeed(false);
      toast('评论已删除');
    } catch (err) {
      toast(err && err.message ? err.message : '删除评论失败');
    }
    return;
  }
  await clearReactionsFor(commentKey(id));
  localComments = localComments.filter((c) => c.id !== id);
  try { save(LS.comments, localComments); } catch (e) { /* ignore */ }
  refreshCommentsUI();
  renderFeed(false);
  toast('评论已删除');
}

function openDetail(id) {
  const posts = allPosts();
  const idx = posts.findIndex((p) => p.id === id);
  if (idx < 0) {
    // 云端还在加载：记下来，等数据到了自动打开（修复「要点几次才打开」）
    if (cloudLoading && cloudEnabled) {
      pendingDetailId = id;
      toast('这篇日子正在从云里取出来，稍等一下…');
    }
    return;
  }
  const p = posts[idx];
  const m = moodOf(p);
  const d = postDateInfo(p.date);
  const colors = (p.colors && p.colors.length >= 3 ? p.colors : [m.accent, m.soft, m.sky[0]]).slice(0, 3);
  const no = String(posts.length - idx).padStart(2, '0');
  const readMin = Math.max(1, Math.round(p.body.length / 280));
  const newer = posts[idx - 1];
  const older = posts[idx + 1];
  const rel = relatedPost(p);
  const cCount = commentsFor(id).length;
  const canDelete = !cloudEnabled || isAdmin;
  const media = p.img
    ? `<div class="reader-media"><img src="${esc(p.img)}" alt="${esc(p.title)}" style="background:${colors[0]}" /></div>`
    : `<div class="reader-media text-only" style="--sky-1:${m.sky[0]};--sky-2:${m.sky[1]};--sky-3:${m.sky[2]}"><span>${m.name}</span></div>`;
  /* Paper 风格阅读页：一本摊开的精装小书 —— 左页是封面/照片，右页是手记；
     书页有厚度、书脊有凹槽、整体随光标轻轻倾斜（3D）。 */
  const html = `<div class="book-scene" id="bookScene">
    <div class="book" id="book" style="--mood-color:${m.accent};--mood-soft:${m.soft};--c1:${colors[0]};--c2:${colors[1]};--c3:${colors[2]};--sky-1:${m.sky[0]};--sky-2:${m.sky[1]};--sky-3:${m.sky[2]}">
      <div class="book-cover-edge" aria-hidden="true"></div>
      <section class="book-page book-page-left" aria-label="封面">
        <div class="book-left-inner">
          ${media}
          <div class="book-cover-foot">
            <span class="book-cover-no">No.${no}</span>
            <span class="book-cover-mood"><i></i>${m.name} · ${m.en}</span>
          </div>
          <div class="book-cover-palette" aria-hidden="true"><i style="background:${colors[0]}"></i><i style="background:${colors[1]}"></i><i style="background:${colors[2]}"></i></div>
        </div>
      </section>
      <div class="book-spine" aria-hidden="true"></div>
      <section class="book-page book-page-right" aria-label="正文">
        <div class="reader-text">
          <div class="reader-kicker"><span>No.${no}</span><span>·</span><span>${esc(d.key)} ${WEEKDAY_CN[d.wd]}</span><span class="mood-tag" style="--mood-color:${m.accent}"><i></i>${m.name} · ${m.en}</span></div>
          <h2 class="reader-title">${esc(p.title)}</h2>
          <div class="reader-meta">
            <span>${d.y}.${d.md} ${d.hm}</span>
            <span>${esc(p.place || '日常')}</span>
            <span>约 ${readMin} 分钟读完</span>
            <span>${p.sample ? '示例日常' : '我的日常'}</span>
          </div>
          <div class="reader-body">${esc(p.body)}</div>
          <div class="reader-palette-row">
            <span class="palette" aria-hidden="true"><i style="background:${colors[0]}"></i><i style="background:${colors[1]}"></i><i style="background:${colors[2]}"></i></span>
            <span class="mono-label">这一天留下的三种颜色 · ${colors.map((c) => c.toUpperCase()).join(' / ')}</span>
          </div>
          ${rel ? `<button type="button" class="reader-related" data-open="${esc(rel.id)}"><span>${rel.mood === p.mood ? '拾到同一种天气的另一天' : '再读一则别的日子'}<br /><strong>${esc(rel.title)}</strong></span><span>→</span></button>` : ''}
          <div class="reader-actions">
            <div class="reader-nav">
              ${newer ? `<button type="button" class="text-link" data-open="${esc(newer.id)}">← 更新的一则</button>` : ''}
              ${older ? `<button type="button" class="text-link" data-open="${esc(older.id)}">更早的一则 →</button>` : ''}
            </div>
            <div class="reader-tools">
              ${canDelete ? `<button type="button" class="reader-del" id="detailDelete">${p.sample ? (cloudEnabled && isAdmin ? '移除全部示例（全站）' : '隐藏这则示例') : '删除这则日常'}</button>` : ''}
            </div>
          </div>
          <div class="reader-reactions" id="rxRow" role="group" aria-label="给这一则一点回应">${reactionsHTML(id)}</div>
          <section class="reader-comments" id="readerComments" aria-label="评论">
            <header class="comments-head">
              <h3>评论 <span id="commentCount">${cCount}</span></h3>
              <span class="mono-label">${cloudEnabled ? '无需登录 · 任意昵称 · 实时同步' : '无需登录 · 任意昵称'}</span>
            </header>
            <div class="comment-list" id="commentList">${commentsHTML(id)}</div>
            <form class="comment-form" id="commentForm" autocomplete="off">
              <div class="comment-name-row">
                <input type="text" id="commentName" maxlength="24" placeholder="你的名字（随便写一个）" aria-label="你的名字" value="${esc(guestName)}" />
                <span class="comment-name-label">${guestName ? '会记住这个名字，下次不用再填' : '留个名字吧，会被这台设备记住'}</span>
              </div>
              <div id="commentIdentityHost">${identityHTML()}</div>
              <textarea id="commentBody" rows="3" maxlength="300" placeholder="想对这一天说点什么……" aria-label="评论内容" required></textarea>
              <div class="comment-foot">
                <span class="comment-hint">${cloudEnabled ? '发表后所有人都会实时看到 · 最多 300 字' : '保存在本机浏览器'}</span>
                <button type="submit" class="btn btn-ink btn-sm" id="commentSubmit">发表评论</button>
              </div>
            </form>
          </section>
          <div class="reader-the-end" aria-hidden="true"><i></i><span>THE END · 明天见</span><i></i></div>
        </div>
      </section>
    </div>
  </div>`;
  const content = $('#detailContent');
  content.innerHTML = html;
  currentDetailId = id;
  openModal('detailModal');
  // 底部翻页条
  const bar = $('#bookBar');
  if (bar) {
    bar.hidden = false;
    const pageEl = $('#bookPage');
    if (pageEl) pageEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(posts.length).padStart(2, '0')}`;
    const bp = $('#bookPrev'); const bn = $('#bookNext');
    if (bp) { bp.disabled = !newer; bp.onclick = () => { if (newer) flipTo(newer.id); }; }
    if (bn) { bn.disabled = !older; bn.onclick = () => { if (older) flipTo(older.id); }; }
  }
  const txt = $('.reader-text', content);
  if (txt) txt.scrollTop = 0;
  const prog = $('#readerProgress');
  if (prog) {
    prog.style.width = '0%';
    if (txt) {
      const onScroll = () => {
        const max = txt.scrollHeight - txt.clientHeight;
        prog.style.width = `${max > 0 ? Math.min(100, Math.round((txt.scrollTop / max) * 100)) : 100}%`;
      };
      txt.onscroll = onScroll;
      onScroll();
    }
  }
  // 书页 3D 倾斜（跟随光标，轻微、不抢戏）
  const scene = $('#bookScene'); const book = $('#book');
  if (scene && book && matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const onMove = (e) => {
      const r = scene.getBoundingClientRect();
      const nx = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
      const ny = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
      book.style.setProperty('--ry', `${(nx * 7).toFixed(2)}deg`);
      book.style.setProperty('--rx', `${(-ny * 4.5).toFixed(2)}deg`);
    };
    scene.addEventListener('pointermove', onMove);
    scene.addEventListener('pointerleave', () => { book.style.setProperty('--ry', '0deg'); book.style.setProperty('--rx', '0deg'); });
  }
  $('#detailDelete')?.addEventListener('click', () => deletePost(id));
  $('#commentForm')?.addEventListener('submit', submitComment);
  $('#rxRow')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rx]');
    if (b) onLikeClick(b.dataset.rx, b);
  });
}

/* 翻到相邻的一页：右页像纸一样轻轻翻过去再换成新内容 */
let flipTimer = 0;
function flipTo(id) {
  const sheet = $('.book-page-right');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = () => {
    const modal = $('#detailModal');
    if (modal) { modal.classList.remove('is-flipping'); }
    openDetail(id);
  };
  if (!sheet || reduce) { go(); return; }
  const modal = $('#detailModal');
  clearTimeout(flipTimer);
  if (modal) modal.classList.add('is-flipping');
  flipTimer = setTimeout(go, 260);
}

async function deletePost(id) {
  const p = allPosts().find((x) => x.id === id);
  if (!p) return;
  if (cloudEnabled) {
    if (!isAdmin) {
      toast('只有站长可以删除日常');
      openLogin();
      return;
    }
    if (p.sample) {
      const ok = window.confirm('移除全部内置示例日常？移除后，所有访客都只会看到你真实发布的日子（你自己发布的内容不受影响）。');
      if (!ok) return;
      setNowMeta('hideSamples', '1');
      const next = { ...profile, now: profile.now };
      try {
        const saved = await saveProfile(next);
        profile = { ...DEFAULT_PROFILE, ...(saved || next) };
      } catch (e) { /* 本地也立即生效 */ }
      closeModal('detailModal');
      renderPostsUI(false);
      toast('已移除全部示例，全站只显示真实日常');
      return;
    }
    const ok = window.confirm('确定删除这则日常吗？所有访客都会同时看到它消失，且无法恢复。');
    if (!ok) return;
    try {
      const goneComments = cloudComments.filter((c) => c.postId === id).map((c) => c.id);
      await removePost(id);
      await Promise.all(goneComments.map((cid) => clearReactionsFor(commentKey(cid))));
      cloudPosts = cloudPosts.filter((x) => x.id !== id);
      cloudComments = cloudComments.filter((c) => c.postId !== id);
      cloudReactions = cloudReactions.filter((r) => r.postId !== id);
      closeModal('detailModal');
      renderPostsUI(false);
      toast('已删除这则日常');
    } catch (err) {
      toast(err && err.message ? err.message : '删除失败，稍后再试');
    }
    return;
  }
  const ok = window.confirm(p.sample ? '隐藏这则示例日常？（可以导入备份恢复）' : '确定删除这则日常吗？删除后无法恢复。');
  if (!ok) return;
  if (p.sample) {
    hiddenIds.push(id);
    try { save(LS.hidden, hiddenIds); } catch (e) { /* ignore */ }
  } else {
    userPosts = userPosts.filter((x) => x.id !== id);
    try { save(LS.posts, userPosts); } catch (e) { /* ignore */ }
  }
  closeModal('detailModal');
  renderPostsUI();
  toast(p.sample ? '已隐藏这则示例' : '已删除这则日常');
}

/* ------------------------------- compose ------------------------------- */
const AUTO_TITLES = {
  sunny: ['一个被太阳晒暖的下午', '今天的光很好', '把被子晒得鼓鼓的'],
  mist: ['看不清也没关系的早晨', '雾里散步', '世界调低了对比度'],
  rain: ['听雨落下来的声音', '下雨天适合待在房间', '雨把城市擦得很干净'],
  wind: ['风把草吹得一边倒', '起风了', '去河边走一走'],
  dusk: ['黄昏的十分钟', '傍晚的天空是橘子汽水', '太阳落下去的时候'],
  night: ['夜深以后', '凌晨的便利店', '一些只写给自己的字'],
};
let composeMood = 'sunny';
let composeImage = null;
let composeColors = null;
let composeSize = null;

function renderComposeMoods() {
  buildMoodPicker($('#composeMoods'), composeMood, (key) => {
    composeMood = key;
    renderComposeMoods();
    updatePreview();
  });
}

function updatePreview() {
  const m = MOODS[composeMood];
  const title = $('#postTitle')?.value.trim();
  const body = $('#postBody')?.value.trim();
  const place = $('#postPlace')?.value.trim();
  const dateVal = $('#postDate')?.value;
  $('#previewTitle').textContent = title || '还没有标题';
  $('#previewText').textContent = body || '右边的文字会随着你的输入，慢慢长成一张卡片。';
  $('#previewMoodLabel').textContent = `${m.name}${place ? ' · ' + place : ''}`;
  $('#previewDate').textContent = dateVal ? dateVal.slice(5, 10).replace('-', '.') + ' · ' + dateVal.slice(11, 16) : shortNow();
  const sky = $('#previewSky');
  if (sky) {
    sky.style.setProperty('--sky-1', m.sky[0]);
    sky.style.setProperty('--sky-2', m.sky[1]);
    sky.style.setProperty('--sky-3', m.sky[2]);
  }
  $('#previewMoodCn').textContent = m.name;
  $('#previewMoodEn').textContent = m.en;
  const pImg = $('#previewImg'), pSky = $('#previewSky');
  if (composeImage) { pImg.src = composeImage; pImg.hidden = false; pSky.style.display = 'none'; }
  else { pImg.hidden = true; pSky.style.display = 'flex'; pImg.removeAttribute('src'); }
}

function resetCompose() {
  composeMood = todayMood; composeImage = null; composeColors = null; composeSize = null;
  $('#postTitle').value = ''; $('#postBody').value = ''; $('#postPlace').value = '';
  $('#postDate').value = nowInputValue();
  $('#photoInput').value = '';
  $('#uploadEmpty').hidden = false; $('#uploadPreview').hidden = true; $('#uploadImg').removeAttribute('src');
  renderComposeMoods();
  updatePreview();
}

function openCompose() {
  resetCompose();
  openModal('composeModal');
  setTimeout(() => { if (matchMedia('(min-width: 1024px)').matches) $('#postBody')?.focus(); }, 350);
}

/* image compression + palette extraction in browser */
function extractPalette(canvas) {
  const N = 72;
  const c = document.createElement('canvas'); c.width = N; c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, N, N);
  const d = ctx.getImageData(0, 0, N, N).data;
  const pts = [];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const l = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
    if (l < 0.14 || l > 0.93) continue;
    pts.push([r, g, b]);
  }
  const k = 8;
  const cent = [];
  for (let i = 0; i < k; i++) cent.push((pts[Math.floor((i + 0.5) * pts.length / k)] || [150, 120, 90]).slice());
  for (let it = 0; it < 10; it++) {
    const sums = cent.map(() => [0, 0, 0, 0]);
    for (const p of pts) {
      let bi = 0, bd = 1e9;
      for (let j = 0; j < k; j++) { const dx = p[0] - cent[j][0], dy = p[1] - cent[j][1], dz = p[2] - cent[j][2]; const dd = dx * dx + dy * dy + dz * dz; if (dd < bd) { bd = dd; bi = j; } }
      sums[bi][0] += p[0]; sums[bi][1] += p[1]; sums[bi][2] += p[2]; sums[bi][3]++;
    }
    for (let j = 0; j < k; j++) if (sums[j][3]) cent[j] = [sums[j][0] / sums[j][3], sums[j][1] / sums[j][3], sums[j][2] / sums[j][3]];
  }
  const counts = cent.map(() => 0);
  for (const p of pts) {
    let bi = 0, bd = 1e9;
    for (let j = 0; j < k; j++) { const dx = p[0] - cent[j][0], dy = p[1] - cent[j][1], dz = p[2] - cent[j][2]; const dd = dx * dx + dy * dy + dz * dz; if (dd < bd) { bd = dd; bi = j; } }
    counts[bi]++;
  }
  const hex = (rgb) => '#' + rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const hue = (c) => { const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn; if (!dd) return 0; let h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h *= 60; return h < 0 ? h + 360 : h; };
  const scored = cent.map((c, i) => {
    const mx = Math.max(...c), mn = Math.min(...c);
    const sat = (mx - mn) / (mx || 1);
    const lum = (mx + mn) / 510;
    return { c, hex: hex(c), sat, lum, score: counts[i] * (0.3 + 1.7 * sat) * (1 - Math.max(0, Math.abs(lum - 0.52) - 0.2)) };
  }).filter((x) => x.lum > 0.15 && x.lum < 0.9 && x.sat > 0.1).sort((a, b) => b.score - a.score);
  const picked = [];
  for (const x of scored) {
    if (picked.length >= 3) break;
    if (picked.every((p) => { const dh = Math.abs(hue(p.c) - hue(x.c)); return Math.min(dh, 360 - dh) > 20 || Math.abs(p.lum - x.lum) > 0.28; })) picked.push(x);
  }
  for (const x of scored) { if (picked.length >= 3) break; if (!picked.includes(x)) picked.push(x); }
  if (!picked.length) return [MOODS[composeMood].accent, MOODS[composeMood].soft, MOODS[composeMood].sky[0]];
  const out = picked.map((p) => p.hex);
  while (out.length < 3) out.push(MOODS[composeMood].sky[out.length]);
  return out;
}

function handlePhoto(file) {
  if (!file || !/^image\//.test(file.type)) { toast('请选择一张图片（JPG / PNG / WebP）'); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    try {
      const max = 1400;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#f2ede3'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      let data = c.toDataURL('image/jpeg', 0.82);
      if (data.length > 900000) data = c.toDataURL('image/jpeg', 0.68);
      composeImage = data;
      composeColors = extractPalette(c);
      $('#uploadImg').src = data;
      $('#uploadImg').onload = () => { const z = $('#dropzone').getBoundingClientRect(); void z; };
      $('#uploadEmpty').hidden = true;
      $('#uploadPreview').hidden = false;
      updatePreview();
    } catch (e) {
      toast('这张图片处理失败了，换一张试试');
    } finally { URL.revokeObjectURL(url); }
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('这张图片打不开，换一张试试'); };
  img.src = url;
}

async function publishPost(e) {
  e.preventDefault();
  if (!canManage()) return;
  const body = $('#postBody').value.trim();
  if (!body) { toast('还没写正文呢，哪怕一句也好'); $('#postBody').focus(); return; }
  const m = MOODS[composeMood];
  const title = $('#postTitle').value.trim() || AUTO_TITLES[composeMood][allPosts().length % AUTO_TITLES[composeMood].length];
  const place = $('#postPlace').value.trim() || '日常';
  const date = inputToISO($('#postDate').value || nowInputValue());
  const sizes = ['md', 'sm', 'lg', 'sm', 'md', 'lg', 'sm'];
  const colors = composeColors && composeColors.length === 3 ? composeColors : [m.accent, m.soft, m.sky[0]];
  const post = { id: `u-${Date.now().toString(36)}`, title, body, mood: composeMood, place, date, img: composeImage || '', colors, size: sizes[allPosts().length % sizes.length], sample: false };

  if (cloudEnabled) {
    const btn = $('#publishBtn');
    const label = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = '正在发布…'; }
    try {
      let imgUrl = '';
      if (composeImage) imgUrl = await uploadPhoto(composeImage, post.id);
      const saved = await createPost({ ...post, img: imgUrl });
      lastNewId = saved.id;
      if (!cloudPosts.some((x) => x.id === saved.id)) cloudPosts.unshift(saved);
      filterMood = 'all'; visibleLimit = Math.max(visibleLimit, 8);
      closeModal('composeModal');
      renderPostsUI();
      toast('已发布 · 所有访客都会实时看到这一则');
      setTimeout(() => {
        const card = $(`.post-card[data-id="${saved.id}"]`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => card.classList.remove('is-new'), 5200);
        }
      }, 420);
    } catch (err) {
      toast(err && err.message ? err.message : '发布失败，稍后再试');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = label || '收进日子'; }
    }
    return;
  }

  // local mode
  const next = [...userPosts, post];
  try {
    save(LS.posts, next);
  } catch (err) {
    toast('浏览器存储空间不够了：请先导出备份，再删除几条旧动态');
    return;
  }
  userPosts = next;
  lastNewId = post.id;
  filterMood = 'all'; visibleLimit = Math.max(visibleLimit, 8);
  closeModal('composeModal');
  renderPostsUI();
  if (ambience.on) ambience.setMood(todayMood);
  toast(`已收进日子 · ${postDateInfo(date).md}，第 ${allPosts().length} 则`);
  setTimeout(() => {
    const card = $(`.post-card[data-id="${post.id}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => card.classList.remove('is-new'), 5200);
    }
  }, 420);
}

/* ------------------------------- settings & backup ------------------------------- */
/* 「最近在做的事」可编辑列表：标签 + 内容，可增删 */
function renderNowEditor(items) {
  const box = $('#setNowList');
  if (!box) return;
  box.innerHTML = (items || []).map((n, i) => `
    <div class="now-edit-row" data-row="${i}">
      <input class="now-label" type="text" maxlength="18" placeholder="标签，如 正在读" value="${esc(n.label || '')}" aria-label="第 ${i + 1} 条的标签" />
      <input class="now-value" type="text" maxlength="90" placeholder="内容" value="${esc(n.value || '')}" aria-label="第 ${i + 1} 条的内容" />
      <button class="now-del" type="button" aria-label="删除第 ${i + 1} 条">×</button>
    </div>`).join('');
}

function collectNowEditor() {
  const box = $('#setNowList');
  if (!box) return [];
  return [...box.querySelectorAll('.now-edit-row')].map((row) => ({
    label: row.querySelector('.now-label')?.value.trim() || '',
    value: row.querySelector('.now-value')?.value.trim() || '',
  })).filter((n) => n.label || n.value);
}

// 合并「最近在做的事」：编辑器里的用户条目 + profile.now 里的 __ 元数据项（头像/开关/文案）
function withUserNow(userItems) {
  const meta = (profile.now || []).filter((n) => n && typeof n.label === 'string' && n.label.startsWith('__'));
  return [...(userItems || []), ...meta];
}

// 取某个文案字段的默认值（去强调标记），供设置面板回填与「是否改过」比较
function copyFallback(key) {
  if (key.startsWith('moodDesc_')) return moodCopyFallback(key.slice(9)).desc;
  if (key.startsWith('moodYi_')) return moodCopyFallback(key.slice(7)).yi;
  if (key.startsWith('moodJi_')) return moodCopyFallback(key.slice(7)).ji;
  return String(DEFAULT_COPY[key] ?? '').replace(/\*([^*\n]+)\*/g, '$1');
}

function openSettings() {
  $('#setName').value = profile.name || '';
  $('#setEn').value = profile.en || '';
  $('#setCity').value = profile.city || '';
  $('#setEmail').value = profile.email || '';
  $('#setBio').value = profile.bio || '';
  $('#setTagline').value = profile.tagline || '';
  renderNowEditor(nowUserItems());
  // 头像 / 隐藏示例开关的回填
  const avTxt = $('#setAvatarText'); if (avTxt) avTxt.value = nowMeta('avatarText') || '';
  const hide = $('#setHideSamples'); if (hide) hide.checked = samplesHiddenGlobally();
  // 页面文案回填：自定义值优先，未设置则用默认文案（不带强调标记的状态）
  const copy = getCopy();
  document.querySelectorAll('[data-copy-input]').forEach((el) => {
    const key = el.getAttribute('data-copy-input');
    el.value = (copy[key] !== undefined ? copy[key] : copyFallback(key));
  });
  renderAvatarPreview();
  openModal('settingsModal');
}

function exportData() {
  const data = {
    app: 'richang-solarlog', version: 2, exportedAt: new Date().toISOString(), profile,
    userPosts: cloudEnabled ? cloudPosts : userPosts,
    notes: cloudEnabled ? cloudNotes : notes,
    comments: cloudEnabled ? cloudComments : localComments,
    reactions: cloudEnabled ? cloudReactions : localReactions,
    hiddenIds, todayMood, mode,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const b = bjNow();
  a.href = url; a.download = `richang-backup-${b.y}${pad2(b.m)}${pad2(b.d)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('备份已导出，收好它');
}

function importData(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || data.app !== 'richang-solarlog') { toast('这不是「OneDoi的日长」的备份文件'); return; }
      if (cloudEnabled) { toast('云端模式下内容已经自动保存在云端，不需要导入备份'); return; }
      if (data.profile) { profile = { ...DEFAULT_PROFILE, ...data.profile }; try { save(LS.profile, data.profile); } catch (e) { /* ignore */ } }
      if (Array.isArray(data.userPosts)) { userPosts = data.userPosts; try { save(LS.posts, userPosts); } catch (e) { toast('动态图片太大，部分内容可能无法保存'); } }
      if (Array.isArray(data.notes)) { notes = data.notes; try { save(LS.notes, notes); } catch (e) { /* ignore */ } }
      if (Array.isArray(data.hiddenIds)) { hiddenIds = data.hiddenIds; try { save(LS.hidden, hiddenIds); } catch (e) { /* ignore */ } }
      if (data.mode) save(LS.mode, data.mode);
      if (data.todayMood && MOODS[data.todayMood]) save(LS.mood, data.todayMood);
      toast('备份已导入，正在重新翻开日子…');
      setTimeout(() => location.reload(), 700);
    } catch (e) { toast('备份文件读不出来，可能损坏了'); }
  };
  reader.readAsText(file);
}

/* ------------------------------- cursor + pointer ------------------------------- */
const cursorState = { x: -100, y: -100, tx: -100, ty: -100, show: false };
const sunState = { x: 0, y: 0, tx: 0, ty: 0 };

function initCursor() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!fine) return;
  document.body.classList.add('has-cursor');
  const cur = $('#cursor');
  const label = $('#cursorLabel');
  if (!cur) return;
  const setLabel = (el) => {
    const card = el.closest('[data-cursor]');
    let text = card ? card.dataset.cursor : '';
    if (!text) {
      const post = el.closest('.post-card, .spectrum-day, .day-cell.has-post, .reader-related');
      if (post) text = '读';
      else if (el.closest('#writeBtn, #writeBtnMobile, #heroWriteBtn, #shuffleBtn')) text = el.closest('#shuffleBtn') ? '拾' : '写';
      else if (el.closest('.mood-chip, .almanac-draw')) text = '换';
    }
    label.textContent = text || '';
    cur.classList.toggle('is-link', !!text);
    cur.classList.toggle('on-dark', !!el.closest('.chroma, .site-footer'));
  };
  window.addEventListener('pointermove', (e) => {
    cursorState.tx = e.clientX; cursorState.ty = e.clientY;
    if (!cursorState.show) { cursorState.show = true; cur.classList.add('on'); }
    cursorState.x = cursorState.x < -50 ? e.clientX : cursorState.x;
    cursorState.y = cursorState.y < -50 ? e.clientY : cursorState.y;
    const el = e.target instanceof Element ? e.target : null;
    const interactive = el && el.closest('a, button, [role="button"], .post-card, .spectrum-day, .day-cell.has-post, .note, .upload-zone, label');
    if (interactive) setLabel(interactive);
    else { label.textContent = ''; cur.classList.remove('is-link'); cur.classList.toggle('on-dark', !!(el && el.closest('.chroma, .site-footer'))); }
    // hero sun soft follow
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    sunState.tx = nx; sunState.ty = ny;
  }, { passive: true });
  window.addEventListener('pointerdown', () => cur.classList.add('is-down'), { passive: true });
  window.addEventListener('pointerup', () => cur.classList.remove('is-down'), { passive: true });
  document.addEventListener('pointerleave', () => { cursorState.show = false; cur.classList.remove('on'); });
  window.addEventListener('blur', () => { cursorState.show = false; cur.classList.remove('on'); });
}

function startPointerLoop() {
  const cur = $('#cursor');
  const sun = $('#heroSun');
  const loop = () => {
    if (cursorState.show && cur) {
      cursorState.x += (cursorState.tx - cursorState.x) * 0.22;
      cursorState.y += (cursorState.ty - cursorState.y) * 0.22;
      cur.style.transform = `translate3d(${cursorState.x.toFixed(1)}px, ${cursorState.y.toFixed(1)}px, 0)`;
    }
    if (sun) {
      sunState.x += (sunState.tx - sunState.x) * 0.06;
      sunState.y += (sunState.ty - sunState.y) * 0.06;
      sun.style.transform = `translate3d(${(-sunState.x * 26).toFixed(1)}px, ${(-sunState.y * 18).toFixed(1)}px, 0)`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* ------------------------------- letters (写信 · 私密留言 / Email) ------------------------------- */
const LETTER_FALLBACK_EMAIL = '2633257829@qq.com';
function letterEmail() {
  const e = String(profile.email || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : LETTER_FALLBACK_EMAIL;
}
function letterTime(iso) {
  if (!iso) return '';
  try { const d = postDateInfo(iso); return `${d.y}.${d.md} ${d.hm}`; } catch (e) { return ''; }
}
async function copyToClipboard(text) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; }
  catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      ok = document.execCommand('copy'); ta.remove();
    } catch (err) { ok = false; }
  }
  return ok;
}
function syncLetterEmailUI() {
  const addr = letterEmail();
  const text = $('#letterMailText'); if (text) text.textContent = addr;
  const addrEl = $('.letter-mail-addr'); if (addrEl) addrEl.textContent = addr;
  const link = $('#letterMailChoice'); if (link) link.href = `mailto:${addr}`;
  const open = $('#letterMailOpen'); if (open) open.href = `mailto:${addr}?subject=${encodeURIComponent('来自日长的一封信')}`;
}
function letterUnseenCount() {
  return ownerLetters.filter((l) => !l.reply && !letterInboxSeen.includes(l.id)).length;
}
function saveMyLettersLocal() {
  try { save(LS.letters, myLetters); } catch (e) { /* ignore */ }
}
function renderMyLetters() {
  const list = $('#letterMineList');
  if (!list) return;
  const mineWrap = $('#letterMine');
  if (mineWrap) mineWrap.hidden = !myLetters.length;
  if (!myLetters.length) { list.innerHTML = ''; return; }
  list.innerHTML = myLetters.map((l) => `<article class="letter-card" data-letter="${esc(l.id)}">
    <header class="letter-card-head"><b>${esc(l.name || '匿名')}</b><span>${esc(letterTime(l.createdAt))}</span></header>
    <p class="letter-body">${esc(l.body).replace(/\n/g, '<br />')}</p>
    ${l.contact ? `<p class="letter-contact">联系方式：${esc(l.contact)}</p>` : ''}
    ${l.reply
      ? `<div class="letter-reply"><span class="mono-label">ONEDOI 的回信 · ${esc(letterTime(l.repliedAt) || '')}</span><p>${esc(l.reply).replace(/\n/g, '<br />')}</p></div>`
      : `<p class="letter-waiting"><i></i>信已经悄悄递到了，等 OneDoi 回信…</p>`}
  </article>`).join('');
}
function renderOwnerInbox() {
  const list = $('#letterInboxList');
  const count = $('#letterInboxCount');
  const badge = $('#letterInboxBadge');
  if (!list) return;
  const unseen = letterUnseenCount();
  if (badge) { badge.textContent = String(unseen); badge.hidden = unseen === 0; }
  if (count) count.textContent = `${ownerLetters.length} 封`;
  if (letterInboxLoading && !ownerLetters.length) {
    list.innerHTML = `<p class="letter-inbox-empty">正在取信…</p>`;
    return;
  }
  if (!ownerLetters.length) {
    list.innerHTML = `<p class="letter-inbox-empty">收件箱是空的。把「给我写信」的链接发给朋友，他们写下的私密留言会出现在这里。</p>`;
    return;
  }
  list.innerHTML = ownerLetters.map((l) => `<article class="letter-card owner-card${!l.reply && !letterInboxSeen.includes(l.id) ? ' is-unread' : ''}" data-letter="${esc(l.id)}">
    <header class="letter-card-head">
      <b>${esc(l.name || '匿名')}${!l.reply && !letterInboxSeen.includes(l.id) ? '<span class="letter-new">NEW</span>' : ''}</b>
      <span>${esc(letterTime(l.createdAt))}</span>
    </header>
    <p class="letter-body">${esc(l.body).replace(/\n/g, '<br />')}</p>
    ${l.contact ? `<p class="letter-contact">联系方式：${esc(l.contact)}</p>` : ''}
    ${l.reply ? `<div class="letter-reply"><span class="mono-label">已回信 · ${esc(letterTime(l.repliedAt) || '')}</span><p>${esc(l.reply).replace(/\n/g, '<br />')}</p></div>` : ''}
    <div class="letter-reply-form">
      <textarea rows="2" maxlength="1000" placeholder="写一句回信，只有对方能看到…" aria-label="回信内容">${esc(l.reply || '')}</textarea>
      <div class="letter-reply-actions">
        <button type="button" class="btn btn-primary btn-sm" data-letter-reply>${l.reply ? '更新回信' : '回信'}</button>
        <button type="button" class="text-link letter-del" data-letter-del>删除</button>
      </div>
    </div>
  </article>`).join('');
}
function renderLetterUI() {
  const modal = $('#letterModal');
  if (!modal) return;
  syncLetterEmailUI();
  const admin = cloudEnabled && isAdmin;
  const tabs = $('#letterTabs');
  if (tabs) tabs.hidden = !admin;
  const tab = admin ? letterView : (letterView === 'inbox' ? 'write' : letterView);
  // 访客视角永远看不到收件箱 tab 的内容
  const writeTab = $('[data-letter-tab="write"]', modal);
  const inboxTab = $('[data-letter-tab="inbox"]', modal);
  if (writeTab) writeTab.classList.toggle('is-active', tab !== 'inbox');
  if (inboxTab) { inboxTab.classList.toggle('is-active', admin && tab === 'inbox'); inboxTab.hidden = !admin; }
  const showInbox = admin && tab === 'inbox';
  $('#letterWrite').hidden = showInbox;
  $('#letterInbox').hidden = !showInbox;
  if (!showInbox) {
    const priv = letterView === 'private';
    $('#letterChoices').hidden = priv;
    $('#letterPrivatePane').hidden = !priv;
  } else {
    renderOwnerInbox();
  }
  renderMyLetters();
  const body = $('#letterBody');
  const cnt = $('#letterCount');
  if (body && cnt) cnt.textContent = String(body.value.length);
}
function markInboxSeen() {
  if (!(cloudEnabled && isAdmin) || !ownerLetters.length) return;
  const ids = ownerLetters.filter((l) => !l.reply).map((l) => l.id);
  if (!ids.length) return;
  const before = letterInboxSeen.length;
  letterInboxSeen = [...new Set([...letterInboxSeen, ...ids])];
  if (letterInboxSeen.length !== before) {
    try { save(LS.inboxSeen, letterInboxSeen); } catch (e) { /* ignore */ }
  }
}
function openLetterModal(mode = 'choices') {
  if (mode === 'inbox' && !(cloudEnabled && isAdmin)) mode = 'choices';
  const prev = letterView;
  letterView = mode === 'inbox' ? 'inbox' : (mode === 'private' ? 'private' : 'choices');
  // 离开收件箱（或关掉弹层）才算这些信已读，这样 NEW 标记在本次打开期间仍然可见
  if (prev === 'inbox' && letterView !== 'inbox') markInboxSeen();
  renderLetterUI();
  openModal('letterModal');
  if (letterView === 'inbox') loadOwnerLetters();
  else if (cloudEnabled) loadMyLetters(true);
  if (letterView === 'private') setTimeout(() => { if (matchMedia('(min-width: 720px)').matches) $('#letterName')?.focus(); }, 320);
}
async function loadMyLetters(force = false) {
  if (!cloudEnabled) return;
  if (!force && myLetters.length) { renderMyLetters(); return; }
  try {
    myLetters = await fetchMyLetters(letterToken);
    saveMyLettersLocal();
    renderMyLetters();
  } catch (err) { /* 离线时先展示本地缓存 */ }
}
async function loadOwnerLetters(force = false) {
  if (!(cloudEnabled && isAdmin)) return;
  if (letterInboxLoaded && !force) { renderOwnerInbox(); return; }
  letterInboxLoading = true;
  renderOwnerInbox();
  try {
    ownerLetters = await fetchOwnerLetters();
    letterInboxLoaded = true;
    // 不在这里标记已读：NEW 徽标在本次查看期间保留，离开收件箱或关掉弹层时再清（markInboxSeen）
  } catch (err) {
    toast(err && err.message ? err.message : '收件箱没取到，稍后再试');
  } finally {
    letterInboxLoading = false;
    renderOwnerInbox();
  }
}
async function sendLetter(e) {
  e.preventDefault();
  if (letterSending) return;
  const errEl = $('#letterError');
  const showErr = (msg) => { if (errEl) { errEl.textContent = msg; errEl.hidden = !msg; } };
  showErr('');
  const bodyEl = $('#letterBody');
  const body = (bodyEl?.value || '').trim();
  if (!body) { showErr('还没写内容呢，哪怕一句话也好'); bodyEl?.focus(); return; }
  const name = ($('#letterName')?.value || '').trim().slice(0, 40) || '匿名';
  const contact = ($('#letterContact')?.value || '').trim().slice(0, 120);
  const btn = $('#letterSend');
  const label = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.textContent = '正在悄悄递过去…'; }
  letterSending = true;
  try {
    let saved;
    if (cloudEnabled) {
      saved = await addLetter({ name, body, contact, token: letterToken });
    } else {
      saved = { id: `l-${Date.now().toString(36)}`, name, body, contact, reply: '', createdAt: new Date().toISOString() };
    }
    myLetters = [saved, ...myLetters];
    saveMyLettersLocal();
    if (bodyEl) bodyEl.value = '';
    const sent = $('#letterSent');
    if (sent) { sent.textContent = `已悄悄递给 OneDoi · ${new Date().toLocaleString('zh-CN', { hour12: false })}`; sent.hidden = false; setTimeout(() => { sent.hidden = true; }, 4200); }
    const priv = $('#letterPrivatePane');
    if (priv) { priv.classList.remove('bump'); void priv.offsetWidth; priv.classList.add('bump'); }
    renderMyLetters();
    const cnt = $('#letterCount'); if (cnt) cnt.textContent = '0';
    toast('私密留言已送达 · 只有你和 OneDoi 能看到');
  } catch (err) {
    showErr(err && err.message ? err.message : '私密留言没送出去，稍后再试');
  } finally {
    letterSending = false;
    if (btn) { btn.disabled = false; btn.innerHTML = label || '悄悄递给他'; }
  }
}
async function onInboxAction(e) {
  const card = e.target.closest('.owner-card');
  if (!card) return;
  const id = card.dataset.letter;
  const item = ownerLetters.find((l) => l.id === id);
  if (!item) return;
  const replyBtn = e.target.closest('[data-letter-reply]');
  if (replyBtn) {
    const ta = $('textarea', card);
    const reply = (ta?.value || '').trim();
    if (!reply) { toast('回信内容还是空的，写一句再发吧'); ta?.focus(); return; }
    const label = replyBtn.textContent;
    replyBtn.disabled = true; replyBtn.textContent = '正在回信…';
    try {
      if (cloudEnabled) {
        const res = await replyLetter(id, reply);
        item.reply = res.reply || reply;
        item.repliedAt = res.repliedAt || new Date().toISOString();
      } else {
        item.reply = reply; item.repliedAt = new Date().toISOString();
      }
      renderOwnerInbox();
      toast(`回信已送出 · ${item.name} 下次打开就能看到`);
    } catch (err) {
      toast(err && err.message ? err.message : '回信没发出去，稍后再试');
      replyBtn.disabled = false; replyBtn.textContent = label;
    }
    return;
  }
  const delBtn = e.target.closest('[data-letter-del]');
  if (delBtn) {
    if (!window.confirm(`删除「${item.name}」的这封私密留言吗？删除后对方也看不到了，且无法恢复。`)) return;
    delBtn.disabled = true;
    try {
      if (cloudEnabled) await deleteLetter(id);
      ownerLetters = ownerLetters.filter((l) => l.id !== id);
      renderOwnerInbox();
      toast('这封私密留言已删除');
    } catch (err) {
      toast(err && err.message ? err.message : '删除失败，稍后再试');
      delBtn.disabled = false;
    }
  }
}

/* ------------------------------- navigation & chrome ------------------------------- */
function initChrome() {
  const header = $('#siteHeader');
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      header.classList.toggle('scrolled', y > 24);
      const zc = document.getElementById('chroma');
      const za = document.getElementById('about');
      const zf = document.querySelector('.site-footer');
      if (zc && za && zf) {
        const probe = y + 30;
        const dark = (probe >= zc.offsetTop && probe < za.offsetTop) || probe >= zf.offsetTop;
        header.classList.toggle('on-dark', dark);
      }
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // active section
  const links = $$('.nav a');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = en.target.id;
        links.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === id));
      });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    ['today', 'journal', 'chroma', 'about'].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  // mobile menu
  const menuBtn = $('#menuToggle');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    document.body.classList.toggle('no-scroll', open);
    menuBtn?.setAttribute('aria-expanded', String(open));
    $('#mobileMenu')?.setAttribute('aria-hidden', String(!open));
  };
  menuBtn?.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('#mobileMenu a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

  // reveal
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    $$('.reveal').forEach((el) => io.observe(el));
  } else {
    $$('.reveal').forEach((el) => el.classList.add('in'));
  }

  // write buttons
  ['#writeBtn', '#writeBtnMobile', '#heroWriteBtn'].forEach((s) => $(s)?.addEventListener('click', () => { setMenu(false); if (canManage()) openCompose(); }));
  $('#soundBtn')?.addEventListener('click', async () => {
    const on = await ambience.toggle(todayMood);
    $('#soundBtn').classList.toggle('is-on', on);
    $('#soundBtn').setAttribute('aria-pressed', String(on));
    $('#soundBtn').setAttribute('aria-label', on ? '关闭环境声' : '打开环境声');
    toast(on ? `环境声已打开 · ${WEATHER_LABEL[todayMood]}` : '环境声已关闭');
  });
  $('#modeBtn')?.addEventListener('click', () => applyMode(mode === 'night' ? 'day' : 'night'));
  $('#adminBtn')?.addEventListener('click', () => {
    if (!cloudEnabled) { toast('本地演示模式：无需登录，内容只保存在这台设备'); return; }
    if (isAdmin) handleLogout(); else openLogin();
  });
  $('#loginForm')?.addEventListener('submit', handleLogin);
  $('#drawAlmanac')?.addEventListener('click', () => { almanacOffset++; renderAlmanac(true); toast('换了一支签'); });
  $('#copyAlmanac')?.addEventListener('click', async () => {
    const yi = $('#almanacYi')?.textContent || '';
    const ji = $('#almanacJi')?.textContent || '';
    const b = bjNow();
    const text = `${b.y}.${pad2(b.m)}.${pad2(b.d)} 今日签：宜 ${yi}，忌 ${ji}。 —— OneDoi 的日长`;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; }
    catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        ok = document.execCommand('copy'); ta.remove();
      } catch (err) { ok = false; }
    }
    toast(ok ? '今日签已抄进剪贴板，去分享吧' : '复制没成功，手动长按抄一下吧');
  });

  // modal closing
  $$('[data-close]').forEach((el) => el.addEventListener('click', () => closeModal(el.dataset.close)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const open = $$('.modal.open');
      if (open.length) closeModal(open[open.length - 1].id);
      else if (document.body.classList.contains('menu-open')) setMenu(false);
    }
    if ($('#detailModal')?.classList.contains('open') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const posts = allPosts(); const i = posts.findIndex((p) => p.id === currentDetailId);
      const nx = posts[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (nx) openDetail(nx.id);
    }
  });
}

/* ------------------------------- event wiring ------------------------------- */
function initEvents() {
  // journal cards · Cover Flow
  let cfDragged = false;
  const cfTrack = $('#feed');
  const cfStage = $('#cfStage');
  cfTrack?.addEventListener('click', (e) => {
    const card = e.target.closest('.post-card');
    if (!card) return;
    if (cfDragged) { cfDragged = false; return; }
    const i = cfShown.findIndex((p) => p.id === card.dataset.id);
    if (i < 0) return;
    if (i === cfIndex) openDetail(card.dataset.id);
    else cfGo(i);
  });
  cfTrack?.addEventListener('keydown', (e) => {
    const card = e.target.closest('.post-card');
    if (e.key === 'Enter' || e.key === ' ') {
      if (card) { e.preventDefault(); const i = cfShown.findIndex((p) => p.id === card.dataset.id); if (i === cfIndex) openDetail(card.dataset.id); else cfGo(i); }
    } else if (e.key === 'ArrowLeft') { e.preventDefault(); cfStep(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); cfStep(1); }
  });
  $('#cfPrev')?.addEventListener('click', () => cfStep(-1));
  $('#cfNext')?.addEventListener('click', () => cfStep(1));
  $('#cfOpen')?.addEventListener('click', () => { if (cfActiveId) openDetail(cfActiveId); });
  $('#cfDots')?.addEventListener('click', (e) => { const d = e.target.closest('[data-cf-to]'); if (d) cfGo(Number(d.dataset.cfTo)); });

  // 键盘左右翻页（焦点不在输入框/弹窗里时）
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if ($$('.modal.open').length) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const cfEl = $('#coverflow');
    if (!cfEl || cfEl.hidden) return;
    const r = cfEl.getBoundingClientRect();
    if (r.top > window.innerHeight * 0.85 || r.bottom < window.innerHeight * 0.15) return;
    e.preventDefault(); cfStep(e.key === 'ArrowRight' ? 1 : -1);
  });

  // 滚轮横向翻页（在放映厅上滚动鼠标滚轮）
  if (cfStage) {
    let wheelLock = 0;
    cfStage.addEventListener('wheel', (e) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 6) return;
      // 只在横向手势或明确想要翻页时接管；普通纵向滚动仍交给页面
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelLock < 260) return;
      wheelLock = now;
      cfStep(d > 0 ? 1 : -1);
    }, { passive: false });
  }

  // 拖拽翻页（鼠标 / 触屏通用 pointer 事件）
  let cfDrag = null;
  if (cfStage) {
    cfStage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cfDrag = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, moved: false };
      cfDragged = false;
    });
    cfStage.addEventListener('pointermove', (e) => {
      if (!cfDrag || e.pointerId !== cfDrag.id) return;
      const dx = e.clientX - cfDrag.x, dy = e.clientY - cfDrag.y;
      if (!cfDrag.moved && Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        cfDrag.moved = true;
        try { cfStage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        cfStage.classList.add('is-dragging');
      }
      if (cfDrag.moved) {
        // 拖动时让封套跟着轻轻偏一点，松手再回到卡位
        const track = $('#feed');
        if (track) track.style.setProperty('--cf-drag', `${clamp(dx * 0.35, -120, 120).toFixed(1)}px`);
        e.preventDefault();
      }
    });
    const endDrag = (e) => {
      if (!cfDrag || (e && e.pointerId !== cfDrag.id)) return;
      const dx = e ? e.clientX - cfDrag.x : 0;
      const moved = cfDrag.moved;
      cfDrag = null;
      cfStage.classList.remove('is-dragging');
      const track = $('#feed'); if (track) track.style.removeProperty('--cf-drag');
      if (!moved) return;
      cfDragged = true;
      setTimeout(() => { cfDragged = false; }, 320);
      if (Math.abs(dx) > 46) cfStep(dx < 0 ? 1 : -1);
    };
    cfStage.addEventListener('pointerup', endDrag);
    cfStage.addEventListener('pointercancel', endDrag);
  }
  window.addEventListener('resize', () => { clearTimeout(window.__cfResize); window.__cfResize = setTimeout(() => layoutCoverFlow(false), 140); });
  $('#moodFilters')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    filterMood = b.dataset.filter; visibleLimit = 8;
    renderFilters(); renderFeed();
  });
  $('#loadAllBtn')?.addEventListener('click', () => { visibleLimit += 6; renderFeed(); });
  $('#dayRibbon')?.addEventListener('click', (e) => {
    const cell = e.target.closest('.day-cell.has-post');
    if (cell) openDetail(cell.dataset.post);
  });
  $('#shuffleBtn')?.addEventListener('click', () => {
    const posts = allPosts().filter((p) => p.id !== currentDetailId);
    if (posts.length < 1) { toast('日子还不够多，先多记几则吧'); return; }
    const p = posts[Math.floor(Math.random() * posts.length)];
    const d = postDateInfo(p.date);
    toast(`拾到 ${d.m} 月 ${d.d} 日的一页`);
    setTimeout(() => openDetail(p.id), 280);
  });
  $('#spectrumBars')?.addEventListener('click', (e) => {
    const b = e.target.closest('.spectrum-day');
    if (b) openDetail(b.dataset.id);
  });
  // detail content (delegated)
  $('#detailContent')?.addEventListener('click', (e) => {
    const open = e.target.closest('[data-open]');
    if (open) { openDetail(open.dataset.open); return; }
    const del = e.target.closest('[data-del-comment]');
    if (del) onDeleteComment(del.dataset.delComment);
    const cl = e.target.closest('[data-cmt-like]');
    if (cl) onMiniReaction('cmt', cl.dataset.cmtLike, cl);
  });

  // notes (cloud: shared + realtime; local: browser only)
  $('#noteForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const textEl = $('#noteText');
    const nameEl = $('#noteName');
    const text = textEl.value.trim();
    if (!text) return;
    // 便签也复用访客身份：记住上次的名字，默认沿用；填写了不同的名字会问一句
    const typed = (nameEl.value.trim() || '').slice(0, 24);
    if (guestName && typed && typed !== guestName) {
      const useNew = window.confirm(`这次用「${typed}」吗？\n确定 = 换个新身份；取消 = 继续用「${guestName}」。`);
      if (!useNew) { nameEl.value = guestName; }
      else { guestName = typed; try { save(LS.guest, guestName); } catch (err) {} writeCookie('sl_vname', guestName); }
    } else if (!guestName && typed) {
      guestName = typed; try { save(LS.guest, guestName); } catch (err) {} writeCookie('sl_vname', guestName);
    }
    const name = (nameEl.value.trim() || guestName || '匿名').slice(0, 24);
    if (cloudEnabled) {
      const btn = e.target.querySelector('button[type="submit"]');
      const label = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '贴着…'; }
      try {
        const n = await addNote({ name, text, visitor: myVisitor });
        lastOwnNoteId = n.id;
        if (!cloudNotes.some((x) => x.id === n.id)) cloudNotes.unshift({ ...n, date: postDateInfo(n.createdAt).md });
        textEl.value = '';
        renderNotes();
        toast('便签已经贴到墙上了，所有人都能看到');
        const first = $('#notesWall .note');
        if (first) first.animate([{ transform: 'translateY(-14px) rotate(-4deg) scale(1.04)', opacity: 0 }, { opacity: 1 }], { duration: 520, easing: 'cubic-bezier(0.22,1,0.36,1)' });
      } catch (err) {
        toast(err && err.message ? err.message : '便签没贴上，稍后再试');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = label || '贴上去'; }
      }
      return;
    }
    const b = bjNow();
    notes.unshift({ id: `n-${Date.now().toString(36)}`, name, text, visitor: myVisitor, date: `${pad2(b.m)}.${pad2(b.d)}` });
    notes = notes.slice(0, 30);
    try { save(LS.notes, notes); } catch (err) { /* ignore */ }
    textEl.value = '';
    renderNotes();
    toast('便签已经贴到墙上了');
    const first = $('#notesWall .note');
    if (first) first.animate([{ transform: 'translateY(-14px) rotate(-4deg) scale(1.04)', opacity: 0 }, { opacity: 1 }], { duration: 520, easing: 'cubic-bezier(0.22,1,0.36,1)' });
  });
  $('#notesWall')?.addEventListener('click', async (e) => {
    const heart = e.target.closest('[data-note-like]');
    if (heart) { onMiniReaction('note', heart.dataset.noteLike, heart); return; }
    const del = e.target.closest('[data-del-note]');
    if (!del) return;
    const id = del.dataset.delNote;
    if (cloudEnabled) {
      if (!isAdmin) { toast('只有站长可以撕下便签'); return; }
      if (!window.confirm('撕下这张便签吗？所有访客都会同时看到它消失。')) return;
      try {
        await removeNote(id);
        await clearReactionsFor(noteKey(id));
        cloudNotes = cloudNotes.filter((n) => n.id !== id);
        renderNotes();
        toast('便签已撕下');
      } catch (err) {
        toast(err && err.message ? err.message : '撕下失败，稍后再试');
      }
      return;
    }
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    if (!window.confirm('撕下这张便签吗？')) return;
    await clearReactionsFor(noteKey(id));
    notes = notes.filter((n) => n.id !== id);
    try { save(LS.notes, notes); } catch (err) { /* ignore */ }
    renderNotes();
    toast('便签已撕下');
  });

  // profile settings
  $('#editProfileBtn')?.addEventListener('click', () => { if (canManage()) openSettings(); });
  $('#avatarInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      avatarPendingFile = file;
      avatarPendingUrl = await fileToAvatarDataUrl(file);
      renderAvatarPreview();
      toast('头像已选好，点「保存资料」生效');
    } catch (err) { toast(err && err.message ? err.message : '这张图片读不了，换一张试试'); }
  });
  $('#avatarClear')?.addEventListener('click', () => {
    avatarPendingFile = null; avatarPendingUrl = '';
    setNowMeta('avatarUrl', '');
    const inp = $('#avatarInput'); if (inp) inp.value = '';
    renderAvatarPreview();
    toast('已清除头像图片，记得点保存资料');
  });
  $('#setAvatarText')?.addEventListener('input', renderAvatarPreview);
  $('#setNowAdd')?.addEventListener('click', () => {
    const items = collectNowEditor();
    items.push({ label: '', value: '' });
    renderNowEditor(items);
    const rows = $('#setNowList')?.querySelectorAll('.now-edit-row');
    rows?.[rows.length - 1]?.querySelector('.now-label')?.focus();
  });
  $('#setNowList')?.addEventListener('click', (e) => {
    if (!e.target.closest('.now-del')) return;
    const items = collectNowEditor();
    const row = e.target.closest('.now-edit-row');
    items.splice(Number(row?.dataset.row || 0), 1);
    renderNowEditor(items);
  });
  $('#settingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!canManage()) return;
    const next = {
      ...profile,
      name: $('#setName').value.trim() || '小满',
      en: $('#setEn').value.trim() || 'XIAOMAN',
      city: $('#setCity').value.trim() || '地球',
      email: $('#setEmail').value.trim() || '2633257829@qq.com',
      bio: $('#setBio').value.trim() || DEFAULT_PROFILE.bio,
      tagline: $('#setTagline').value.trim() || DEFAULT_PROFILE.tagline,
      now: collectNowEditor(),
    };
    // 头像：新上传的图片优先，其次文字/emoji
    if (avatarPendingUrl) setNowMeta('avatarUrl', avatarPendingUrl);
    setNowMeta('avatarText', ($('#setAvatarText')?.value || '').trim().slice(0, 8));
    setNowMeta('hideSamples', $('#setHideSamples')?.checked ? '1' : '');
    // 页面文案：只保存与默认值不同（用户真正改过）的字段，空值表示恢复默认
    const copy = {};
    document.querySelectorAll('[data-copy-input]').forEach((el) => {
      const key = el.getAttribute('data-copy-input');
      const val = el.value.trim();
      const fallback = copyFallback(key).trim();
      if (val && val !== fallback) copy[key] = el.value; // 保留原始换行；空值=恢复默认
    });
    setNowMeta('copy', JSON.stringify(copy));
    // 用户新增/修改的条目 + 元数据项（头像、开关、文案）合并保存，避免被覆盖丢失
    next.now = withUserNow(collectNowEditor());
    if (cloudEnabled && avatarPendingFile) {
      const btn = e.target.querySelector('button[type="submit"]');
      const label = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '正在上传头像…'; }
      try {
        avatarPendingUrl = await uploadAvatar(await fileToAvatarDataUrl(avatarPendingFile));
        setNowMeta('avatarUrl', avatarPendingUrl);
        next.now = withUserNow(collectNowEditor());
      } catch (err) {
        toast(err && err.message ? err.message : '头像上传失败，资料仍会保存');
      }
      if (btn) { btn.disabled = false; btn.textContent = label || '保存资料'; }
    }
    if (cloudEnabled) {
      const btn = e.target.querySelector('button[type="submit"]');
      const label = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '保存中…'; }
      try {
        const saved = await saveProfile(next);
        profile = { ...DEFAULT_PROFILE, ...(saved || next) };
        avatarPendingUrl = ''; avatarPendingFile = null;
        renderProfile(); renderPostsUI(false);
        closeModal('settingsModal');
        toast('资料已更新，所有访客都会看到');
      } catch (err) {
        toast(err && err.message ? err.message : '资料保存失败，稍后再试');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = label || '保存资料'; }
      }
      return;
    }
    if (avatarPendingFile) {
      try { avatarPendingUrl = await fileToAvatarDataUrl(avatarPendingFile); setNowMeta('avatarUrl', avatarPendingUrl); next.now = withUserNow(collectNowEditor()); } catch (e) { /* ignore */ }
    }
    profile = next;
    avatarPendingUrl = ''; avatarPendingFile = null;
    try { save(LS.profile, next); } catch (err) { /* ignore */ }
    renderProfile();
    updateHeroMoodUI();
    renderAlmanac(false);
    closeModal('settingsModal');
    toast('资料已更新，这里更像你了');
  });

  // backup
  $('#exportBtn')?.addEventListener('click', exportData);
  $('#importInput')?.addEventListener('change', (e) => { importData(e.target.files[0]); e.target.value = ''; });

  // compose
  $('#composeForm')?.addEventListener('submit', publishPost);
  ['#postTitle', '#postBody', '#postPlace', '#postDate'].forEach((s) => $(s)?.addEventListener('input', updatePreview));
  const dz = $('#dropzone'), fileInput = $('#photoInput');
  dz?.addEventListener('click', (e) => { if (e.target.closest('#uploadRemove')) return; fileInput.click(); });
  dz?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput?.addEventListener('change', () => { if (fileInput.files[0]) handlePhoto(fileInput.files[0]); });
  ['dragenter', 'dragover'].forEach((ev) => dz?.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach((ev) => dz?.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
  dz?.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) handlePhoto(f); });
  $('#uploadRemove')?.addEventListener('click', (e) => {
    e.stopPropagation();
    composeImage = null; composeColors = null; fileInput.value = '';
    $('#uploadEmpty').hidden = false; $('#uploadPreview').hidden = true; updatePreview();
  });
  // paste image anywhere while compose is open
  document.addEventListener('paste', (e) => {
    if (!$('#composeModal')?.classList.contains('open')) return;
    const item = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/'));
    if (item) { const f = item.getAsFile(); if (f) { handlePhoto(f); toast('已从剪贴板接住这张图'); } }
  });

  // ---------- 写信（私密留言 / Email） ----------
  $('#profileMail')?.addEventListener('click', () => openLetterModal('choices'));
  $('#letterModal')?.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-letter-mode]');
    if (modeBtn) {
      letterView = modeBtn.dataset.letterMode === 'private' ? 'private' : 'choices';
      renderLetterUI();
      if (letterView === 'private') {
        loadMyLetters();
        setTimeout(() => { if (matchMedia('(min-width: 720px)').matches) $('#letterName')?.focus(); }, 360);
      }
      return;
    }
    if (e.target.closest('[data-letter-back]')) { letterView = 'choices'; renderLetterUI(); return; }
    const tab = e.target.closest('[data-letter-tab]');
    if (tab) {
      letterView = tab.dataset.letterTab === 'inbox' ? 'inbox' : 'choices';
      renderLetterUI();
      if (letterView === 'inbox') loadOwnerLetters();
      return;
    }
    if (e.target.closest('#letterInboxRefresh')) { loadOwnerLetters(true); return; }
    if (e.target.closest('#letterMailCopy')) {
      const addr = letterEmail();
      copyToClipboard(addr).then((ok) => toast(ok ? `邮箱已复制：${addr}` : `复制没成功，手动抄一下吧：${addr}`));
      return;
    }
    if (e.target.closest('.owner-card')) onInboxAction(e);
  });
  $('#letterForm')?.addEventListener('submit', sendLetter);
  $('#letterBody')?.addEventListener('input', (e) => { const c = $('#letterCount'); if (c) c.textContent = String(e.target.value.length); const err = $('#letterError'); if (err) err.hidden = true; });

  // ---------- 访客身份（评论时认出「又见面了」） ----------
  const detailContent = $('#detailContent');
  detailContent?.addEventListener('click', (e) => {
    if (e.target.closest('[data-identity]')) onIdentityClick(e);
  });
  detailContent?.addEventListener('input', (e) => {
    if (e.target.id === 'commentName' && identitySwitching) {
      identitySwitching = false;
      syncIdentityBar();
    }
  });
}

/* ------------------------------- cloud: auth & realtime ------------------------------- */
function updateAdminUI() {
  const btn = $('#adminBtn');
  document.body.classList.toggle('is-admin', isAdmin);
  if (!btn) return;
  btn.classList.toggle('is-on', isAdmin);
  btn.setAttribute('aria-pressed', String(isAdmin));
  btn.setAttribute('aria-label', isAdmin ? '站长已登录，点击退出' : '站长登录');
  btn.title = isAdmin ? '站长已登录 · 点击退出' : '站长登录';
}

function showLoginError(msg) {
  const el = $('#loginError');
  if (!el) return;
  el.textContent = msg || '';
  el.hidden = !msg;
}

function openLogin() {
  showLoginError('');
  openModal('loginModal');
  setTimeout(() => { if (matchMedia('(min-width: 1024px)').matches) $('#loginEmail')?.focus(); }, 320);
}

function canManage() {
  if (!cloudEnabled || isAdmin) return true;
  toast('写一则、改资料需要站长登录；读日子、评论、贴便签不用登录');
  openLogin();
  return false;
}

async function handleLogin(e) {
  e.preventDefault();
  if (!cloudEnabled) { closeModal('loginModal'); return; }
  const email = $('#loginEmail')?.value.trim();
  const pass = $('#loginPassword')?.value || '';
  if (!email || !pass) { showLoginError('请填写站长邮箱和密码'); return; }
  const btn = $('#loginSubmit');
  const label = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '正在登录…'; }
  showLoginError('');
  try {
    await signIn(email, pass);
    const owner = await checkOwner();
    if (!owner) {
      await signOut();
      showLoginError('这个账号不在站长名单里。请在 Supabase 的 admins 表里加入你的账号后再试。');
      return;
    }
    isAdmin = true;
    updateAdminUI();
    closeModal('loginModal');
    const pw = $('#loginPassword'); if (pw) pw.value = '';
    toast('欢迎回来，现在可以写一则、管理评论和便签了');
    if (currentDetailId) openDetail(currentDetailId);
    renderNotes();
    renderFeed(false);
    // 站长登录后：拉取私密留言收件箱
    letterInboxLoaded = false;
    loadOwnerLetters();
  } catch (err) {
    showLoginError((err && err.message) || '登录失败，请检查邮箱和密码');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label || '登录'; }
  }
}

async function handleLogout() {
  if (!window.confirm('退出站长登录吗？退出后访客仍然可以评论、贴便签和点喜欢。')) return;
  await signOut();
  isAdmin = false;
  ownerLetters = []; letterInboxLoaded = false;
  if (letterView === 'inbox') letterView = 'choices';
  renderLetterUI();
  updateAdminUI();
  toast('已退出站长登录，现在是访客视角');
  if (currentDetailId) openDetail(currentDetailId);
  renderNotes();
  renderFeed(false);
}

function updateCopyForCloud() {
  const hint = $('#notesHint');
  if (hint) hint.textContent = '（所有人可见 · 实时更新）';
  // colophon 文案已由 applyCopy 统一控制（含站长自定义），这里不再覆盖
  const tip = $('#composeTip');
  if (tip) tip.textContent = '发布后会立刻出现在所有人的「日子」里，也会被算进本月的光谱。';
}

function setupRealtime() {
  subscribe({
    posts: (payload) => {
      const t = payload.eventType;
      if (t === 'INSERT') {
        const p = mapPost(payload.new);
        if (cloudPosts.some((x) => x.id === p.id)) return;
        cloudPosts.unshift(p);
        if (p.id !== lastNewId) {
          toast(`新的一则日常：${p.title}`);
          renderPostsUI();
        } else {
          renderPostsUI(false);
        }
      } else if (t === 'UPDATE') {
        const p = mapPost(payload.new);
        const i = cloudPosts.findIndex((x) => x.id === p.id);
        if (i >= 0) cloudPosts[i] = p; else cloudPosts.push(p);
        renderPostsUI(false);
        if (currentDetailId === p.id) openDetail(p.id);
      } else if (t === 'DELETE') {
        const id = payload.old && payload.old.id;
        if (!id) return;
        cloudPosts = cloudPosts.filter((x) => x.id !== id);
        cloudComments = cloudComments.filter((c) => c.postId !== id);
        cloudReactions = cloudReactions.filter((r) => r.postId !== id);
        if (currentDetailId === id) { currentDetailId = null; closeModal('detailModal'); }
        renderPostsUI(false);
      }
    },
    comments: (payload) => {
      const t = payload.eventType;
      if (t === 'INSERT') {
        const c = mapComment(payload.new);
        if (cloudComments.some((x) => x.id === c.id)) return;
        cloudComments.push(c);
        if (c.id !== lastOwnCommentId) {
          const post = allPosts().find((p) => p.id === c.postId);
          toast(`${c.name} 评论了${post ? `《${post.title}》` : '一则日常'}`);
        }
        refreshCommentsUI();
        renderFeed(false);
      } else if (t === 'DELETE') {
        const id = payload.old && payload.old.id;
        if (!id) return;
        cloudComments = cloudComments.filter((c) => c.id !== id);
        refreshCommentsUI();
        renderFeed(false);
      }
    },
    notes: (payload) => {
      const t = payload.eventType;
      if (t === 'INSERT') {
        const n = mapNote(payload.new);
        if (cloudNotes.some((x) => x.id === n.id)) return;
        cloudNotes.unshift(n);
        renderNotes();
        if (n.id !== lastOwnNoteId) toast(`${n.name} 在留言墙贴了一张便签`);
      } else if (t === 'DELETE') {
        const id = payload.old && payload.old.id;
        if (!id) return;
        cloudNotes = cloudNotes.filter((n) => n.id !== id);
        renderNotes();
      }
    },
    reactions: (payload) => {
      const t = payload.eventType;
      if (t === 'INSERT') {
        const r = mapReaction(payload.new);
        if (cloudReactions.some((x) => x.id === r.id)) return;
        cloudReactions.push(r);
        refreshLikeUI();
        renderFeed(false);
      } else if (t === 'DELETE') {
        const id = payload.old && payload.old.id;
        if (!id) return;
        cloudReactions = cloudReactions.filter((r) => r.id !== id);
        refreshLikeUI();
        renderFeed(false);
      }
    },
    profile: (payload) => {
      if ((payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') && payload.new) {
        profile = { ...DEFAULT_PROFILE, ...payload.new };
        renderProfile();
      }
    },
    status: (status) => {
      if (status === 'SUBSCRIBED' && !realtimeReady) {
        realtimeReady = true;
        toast('已连接 · 新日常与评论会实时出现');
      }
    },
  });
}

async function initCloud() {
  if (!cloudEnabled) return;
  updateCopyForCloud();
  let online = false;
  try {
    const data = await fetchAll();
    cloudPosts = data.posts;
    cloudComments = data.comments;
    cloudNotes = data.notes;
    cloudReactions = data.reactions;
    if (data.profile) profile = { ...DEFAULT_PROFILE, ...data.profile };
    try { save(LS.cache, { posts: cloudPosts, comments: cloudComments, notes: cloudNotes, reactions: cloudReactions, profile }); } catch (e) { /* ignore */ }
    online = true;
  } catch (err) {
    console.warn('[solarlog] cloud load failed:', err);
    toast('云端暂时连不上，先显示上次同步的内容');
  }
  try {
    const session = await getSession();
    if (session && session.user) {
      isAdmin = await checkOwner();
      if (!isAdmin) await signOut();
    }
  } catch (err) { isAdmin = false; }
  cloudLoading = false;
  updateAdminUI();
  renderProfile();
  renderPostsUI(false);
  renderNotes();
  if (currentDetailId && $('#detailModal')?.classList.contains('open')) openDetail(currentDetailId);
  if (pendingDetailId) {
    const id = pendingDetailId;
    pendingDetailId = null;
    setTimeout(() => openDetail(id), 60);
  }
  if (online) setupRealtime();
  // 访客：取回自己在这台设备上写过的信（含站长回信）；站长：拉收件箱未读数
  if (online) {
    if (isAdmin) loadOwnerLetters();
    else loadMyLetters(true);
  }
  renderLetterUI();
}

/* ------------------------------- boot ------------------------------- */
function releaseBootCurtain() {
  const quip = $('#bootQuip');
  if (window.__bootQuipTimer) { clearInterval(window.__bootQuipTimer); window.__bootQuipTimer = 0; }
  if (window.__bootWaitTimer) { clearTimeout(window.__bootWaitTimer); window.__bootWaitTimer = 0; }
  if (quip) quip.style.opacity = '1';
  document.body.classList.remove('booting');
}

function startBootCurtain() {
  const quip = $('#bootQuip');
  const QUIPS = [
    '正在给天气充电…',
    '正在把日子晒太阳，别急 ☀️',
    '贴纸们在排队入场…',
    '正在翻两年前的草稿箱，马上就好',
    '好日子值得等两秒',
  ];
  let i = 0;
  if (quip) {
    window.__bootQuipTimer = setInterval(() => {
      quip.style.opacity = '0';
      setTimeout(() => { i = (i + 1) % QUIPS.length; quip.textContent = QUIPS[i]; quip.style.opacity = '1'; }, 180);
    }, 620);
  }
  // 5 秒还没放行 → 换成耐心提示（极端卡顿时才看得到）
  window.__bootWaitTimer = setTimeout(() => {
    if (quip && document.body.classList.contains('booting')) {
      if (window.__bootQuipTimer) { clearInterval(window.__bootQuipTimer); window.__bootQuipTimer = 0; }
      quip.textContent = '啊久等了，似乎网速有点慢，让我们再等等吧，千万别离开！！！';
      quip.style.opacity = '1';
    }
  }, 5000);
  // 首屏立即呈现，不等云端；云端是后台异步加载，绝不阻塞
  setTimeout(releaseBootCurtain, 520);
  // 极端情况兜底：2 秒后无论如何放行
  setTimeout(releaseBootCurtain, 2000);
}

function boot() {
  startBootCurtain();
  document.documentElement.dataset.mode = mode;
  $('meta[name="theme-color"]')?.setAttribute('content', mode === 'night' ? '#11130f' : '#f2ede3');
  // accent for current mood
  const m = MOODS[todayMood];
  document.documentElement.style.setProperty('--accent', m.accent);
  document.documentElement.style.setProperty('--accent-soft', m.soft);
  weather.setMood(m);

  renderProfile();
  updateHeroMoodUI();
  renderAlmanac(false);
  tickClock();
  setInterval(tickClock, 1000);
  renderPostsUI();
  renderNotes();

  initChrome();
  initEvents();
  initCursor();
  startPointerLoop();
  initCloud();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));

  // weather click toast (first time)
  let weatherTipShown = false;
  $('#weatherCanvas')?.addEventListener('pointerdown', () => {
    if (!weatherTipShown) { weatherTipShown = true; setTimeout(() => toast('再点点看，天气会下起小星星'), 420); }
  });

  // export small debug hook
  window.__richang = {
    get posts() { return allPosts(); },
    openDetail, openCompose, openLogin, openLetter: openLetterModal, cfGo, cfStep,
    get letters() { return { token: letterToken, mine: myLetters, owner: ownerLetters, admin: cloudEnabled && isAdmin }; },
    get identity() { return { visitor: myVisitor, name: guestName }; },
    get cf() { return { index: cfIndex, total: cfShown.length, active: cfActiveId }; },
    get state() { return { todayMood, mode, filterMood }; },
    get cloud() {
      return { enabled: cloudEnabled, admin: isAdmin, realtimeReady, posts: cloudPosts.length, comments: cloudComments.length, notes: cloudNotes.length, reactions: cloudReactions.length };
    },
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
