import {
  MOODS, MOOD_ORDER, DEFAULT_PROFILE, DEFAULT_COPY, SAMPLE_POSTS, SAMPLE_NOTES, WEATHER_LABEL,
  REACTIONS, moodCopyFallback, WHISPER_TONES, SAMPLE_WHISPERS, SAMPLE_GALLERY, DEFAULT_PROFILE_FILE,
} from './data.js';
import { WeatherScene } from './weather.js';
import { Ambience } from './audio.js';
import {
  cloudEnabled, fetchAll, getSession, signIn, signOut, checkOwner,
  uploadPhoto, uploadMedia, uploadAudio, uploadAvatar, createPost, removePost, updatePost, addComment, removeComment,
  addNote, removeNote, addReaction, removeReaction, saveProfile, subscribe,
  mapPost, mapComment, mapNote, mapReaction, mapWhisper, mapGalleryItem,
  addWhisper, removeWhisper, addGalleryItem, removeGalleryItem,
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
  whispers: 'richang:whispers:v1',
  gallery: 'richang:gallery:v1',
  hiddenWhispers: 'richang:hidden-whispers:v1',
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
let searchQuery = '';          /* v33 · 找一找的关键字（空 = 不搜） */
let lastNewId = null;
let almanacOffset = 0;
let mode = load(LS.mode, 'day') === 'night' ? 'night' : 'day';

/* ------------------------------- cloud state ------------------------------- */
let cloudPosts = [];
let cloudComments = [];
let cloudNotes = [];
let cloudReactions = [];
let cloudWhispers = [];
let cloudGallery = [];
let whispersRemote = false; // 云端 whispers 表是否可用（false = 用本机 / 示例）
let galleryRemote = false;
let localWhispers = load(LS.whispers, null);
if (!Array.isArray(localWhispers)) localWhispers = [];
let localGallery = load(LS.gallery, null);
if (!Array.isArray(localGallery)) localGallery = [];
let hiddenWhisperIds = load(LS.hiddenWhispers, []);
if (!Array.isArray(hiddenWhisperIds)) hiddenWhisperIds = [];
let composeWhisperTone = 0;
let composeMediaItems = []; // { id, kind: 'image' | 'gif' | 'video', name, dataUrl?, file?, url?, poster?, size }
let composeMusic = null; // { title, artist, url, file?: File, objectUrl? }
let galleryBusy = false;
let lightboxList = [];
let lightboxIndex = 0;
let activeAudioEl = null;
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
    if (Array.isArray(cache.whispers)) { cloudWhispers = cache.whispers; whispersRemote = true; }
    if (Array.isArray(cache.gallery)) { cloudGallery = cache.gallery; galleryRemote = true; }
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


/* ==========================================================================
 * v30 · 纸张做旧（来自 samples/paper-v2 的曲线）：按「写下的那天到现在过了几天」
 * 决定纸色 / 墨色 / 纸边 / 折角 / 揉搓光影 / 污渍的强度。
 * 只作用于放映厅里的纸页（.cf-sleeve / .cf-plate）和阅读页纸张（.rd-sheet/.rd-text）。
 * ========================================================================== */
const PAPER_AGE = { paper: [[0,'#f7f4ee'],[0.25,'#f1e9d8'],[0.5,'#e8d9ba'],[0.8,'#dcc79e'],[1,'#d5be93']],
  inkA: [[0,'#231f1b'],[0.5,'#2e2519'],[1,'#281f14']], inkB: [[0,'#3d372f'],[0.5,'#3a2f22'],[1,'#382c1d']],
  subA: [[0,'#6f6658'],[0.5,'#665340'],[1,'#5a4733']], fold1: [[0,'#fbf8f2'],[0.5,'#efe3cb'],[1,'#dcc59c']], fold2: [[0,'#ece6da'],[0.5,'#e0d1b2'],[1,'#cbb086']] };
function paperAgeCurve(days) { return 0.52 * (1 - Math.exp(-days / 1.1)) + 0.43 * (1 - Math.exp(-days / 16)); }
function parseHex(h) { return [1,3,5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
function rampHex(stops, t) {
  const tt = Math.max(0, Math.min(1, t));
  if (tt <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (tt <= stops[i][0]) { const [t0, c0] = stops[i-1], [t1, c1] = stops[i]; const k = (tt - t0) / (t1 - t0); const a = parseHex(c0), b = parseHex(c1); return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`; }
  }
  return stops[stops.length - 1][1];
}
/* 天差：从 date(ISO) 到「现在」（按天，允许小数） */
function paperDaysAgo(iso) {
  const t = new Date(iso || Date.now()).getTime();
  return Math.max(0, (Date.now() - t) / 86400000);
}
/* 给一个元素写上「年龄变量」：--page-base / --page-edge-a / --page-edge-b / --page-lum / --page-mottle / --page-glow */
function applyPaperAge(el, days) {
  if (!el) return;
  const a = Math.max(0, Math.min(1, paperAgeCurve(days)));
  const k = Math.max(0, Math.min(1, a * 1.05));           /* 揉搓程度随年龄增长（和样稿 CRUMPLE 趋势一致） */
  el.style.setProperty('--page-base', rampHex(PAPER_AGE.paper, a));
  el.style.setProperty('--page-ink-a', rampHex(PAPER_AGE.inkA, a));
  el.style.setProperty('--page-ink-b', rampHex(PAPER_AGE.inkB, a));
  el.style.setProperty('--page-sub-a', rampHex(PAPER_AGE.subA, a));
  el.style.setProperty('--page-fold1', rampHex(PAPER_AGE.fold1, a));
  el.style.setProperty('--page-fold2', rampHex(PAPER_AGE.fold2, a));
  el.style.setProperty('--page-edge-a', `rgba(150,108,52,${(0.22 * a).toFixed(3)})`);
  el.style.setProperty('--page-edge-b', `rgba(110,74,30,${(0.02 + 0.34 * a).toFixed(3)})`);
  el.style.setProperty('--page-lum', (0.10 + 0.82 * k).toFixed(3));
  el.style.setProperty('--page-glow', `rgba(255,250,238,${(0.78 - 0.28 * a).toFixed(3)})`);
  el.style.setProperty('--page-age', a.toFixed(3));
}
/* 一次给页面上所有 [data-age] 元素上色（卡片 / 阅读页在 render 时调用） */
function paintPaperAges(root) {
  (root || document).querySelectorAll('[data-age-at], [data-age]').forEach((el) => {
    const drift = Number(el.dataset.age || 0);   /* 0 = 按真实日期；1+ = 额外做旧几档（预览用） */
    applyPaperAge(el, paperDaysAgo(el.dataset.ageAt || el.dataset.ageIso || '') + drift * 2);
  });
}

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

/* ------------------------------- 碎碎念 / 相册 / 档案夹 ------------------------------- */
function currentWhispers() {
  if (cloudEnabled && whispersRemote) return cloudWhispers.map((w) => ({ ...w, sample: false }));
  const samples = SAMPLE_WHISPERS.filter((w) => !hiddenWhisperIds.includes(w.id));
  return [...localWhispers.filter((w) => !hiddenWhisperIds.includes(w.id)), ...samples]
    .sort((a, b) => new Date(b.createdAt || b.created_at) - new Date(a.createdAt || a.created_at));
}
function whisperDate(w) {
  const raw = w.createdAt || w.created_at || '';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return '';
  const b = new Date(d.getTime() + 8 * 3600 * 1000);
  return `${b.getUTCMonth() + 1}/${b.getUTCDate()}`;
}
function whisperTone(w) { return WHISPER_TONES[Number(w.tone) || 0] ? Number(w.tone) || 0 : 0; }
function whisperRot(id) {
  let h = 0; const s = String(id || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return ((h % 38) / 10 - 1.9).toFixed(2);
}
function currentGallery() {
  if (cloudEnabled && galleryRemote) return cloudGallery.slice();
  return SAMPLE_GALLERY.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}
function galleryTypeOf(item) {
  if (item.type === 'video' || item.type === 'gif') return item.type;
  const u = String(item.url || '');
  if (/\.(mp4|webm|mov|ogv)(\?|#|$)/i.test(u)) return 'video';
  if (/\.gif(\?|#|$)/i.test(u)) return 'gif';
  return 'image';
}
/* 档案夹内容：出厂默认 ← now 里的 __file（站长可编辑，走 Realtime 同步、零迁移） */
function profileFile() {
  let saved = {};
  try {
    const raw = nowMeta('file');
    if (raw) saved = JSON.parse(raw) || {};
  } catch (e) { saved = {}; }
  const base = DEFAULT_PROFILE_FILE;
  const pick = (k) => (saved[k] === undefined || saved[k] === null || String(saved[k]).trim() === '' ? base[k] : saved[k]);
  let skills = base.skills;
  if (Array.isArray(saved.skills)) {
    const list = saved.skills.filter((s) => s && s.name).map((s) => ({ name: String(s.name), note: String(s.note || '') }));
    if (list.length) skills = list;
  }
  return {
    kicker: String(pick('kicker')),
    sub: String(pick('sub')),
    stamp: String(pick('stamp')).replace(/\n/g, ' '),
    tagline: String(pick('tagline')),
    skillsTitle: String(pick('skillsTitle') || base.skillsTitle),
    skills,
    note: String(pick('note')),
    welcome: String(pick('welcome')),
    quote: String(pick('quote')),
  };
}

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

/* ==========================================================================
 * v27 · 放映厅的「位置」变成一个连续量（弹簧引擎）
 * --------------------------------------------------------------------------
 * v25 之前：每翻一页就把 css transition 交给浏览器。问题在于拖动时每帧也在改
 * transform，而卡片身上挂着 transition，于是手指已经走了、书还在慢悠悠地追 ——
 * 这就是「不跟手」的根因。
 * v27：整条胶片只有一个连续位置 cfPos（= 当前第几则，可以是小数），
 *   · 拖动时  cfPos = 手指位置，逐帧跟手，没有 transition 参与；
 *   · 松手后  用弹簧把 cfPos 吸到最近的整格，速度连续（带着手指的初速度），
 *             带一点纸感的过冲再落定，全程没有跳变；
 *   · 翻页    给弹簧一个新的目标点，速度同样连续。
 * 纸感弹簧参数参考 papercraft 的 latched paper spring：轻微过冲后快速静止。
 * ========================================================================== */
let cfPos = 0;        // 连续位置（小数）
let cfVel = 0;        // 每秒移动多少格
let cfTarget = 0;     // 弹簧目标（整数格）
let cfSpringRaf = 0;
let cfSpringLast = 0;
let cfDragging = false;
const CF_SPRING = { stiffness: 170, damping: 19, mass: 1 }; // 欠阻尼：约 8~10% 过冲后落定

function cfSpringStop() {
  if (cfSpringRaf) { cancelAnimationFrame(cfSpringRaf); cfSpringRaf = 0; }
}
function cfSpringStart() {
  if (cfSpringRaf) return;
  cfSpringLast = 0;
  cfSpringRaf = requestAnimationFrame(cfSpringTick);
}
function cfSpringTick(now) {
  if (!cfSpringLast) { cfSpringLast = now; cfSpringRaf = requestAnimationFrame(cfSpringTick); return; }
  // 帧率无关：把一帧拆成几个小步积分，掉帧时也不会发散
  let dt = Math.min(0.064, (now - cfSpringLast) / 1000);
  cfSpringLast = now;
  const steps = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const a = (-CF_SPRING.stiffness * (cfPos - cfTarget) - CF_SPRING.damping * cfVel) / CF_SPRING.mass;
    cfVel += a * h;
    cfPos += cfVel * h;
  }
  // 首尾不越界：到头就贴住，并吃掉速度（像书碰到书架的挡板）
  const max = Math.max(0, cfShown.length - 1);
  if (cfPos < 0) { cfPos = 0; if (cfVel < 0) cfVel = 0; }
  if (cfPos > max) { cfPos = max; if (cfVel > 0) cfVel = 0; }
  const settled = Math.abs(cfPos - cfTarget) < 0.0015 && Math.abs(cfVel) < 0.02;
  if (settled) { cfPos = cfTarget; cfVel = 0; }
  layoutCoverFlow(false, cfPos);
  if (settled) { cfSpringRaf = 0; cfSpringLast = 0; return; }
  cfSpringRaf = requestAnimationFrame(cfSpringTick);
}
/* 让弹簧去某一格（整数），速度保持连续 */
function cfSpringTo(index, velocity) {
  const max = Math.max(0, cfShown.length - 1);
  cfTarget = clamp(Math.round(index), 0, max);
  if (typeof velocity === 'number') cfVel = velocity;
  cfSpringStart();
}

function postMediaList(p) {
  const list = [];
  if (Array.isArray(p.media) && p.media.length) {
    p.media.forEach((m) => {
      if (m && m.url) list.push({ url: m.url, type: galleryTypeOf(m), poster: m.poster || '', w: Number(m.w) > 0 ? Number(m.w) : 0, h: Number(m.h) > 0 ? Number(m.h) : 0 });
    });
  }
  if (!list.length && p.img) list.push({ url: p.img, type: 'image', poster: '' });
  return list;
}
function postCover(p) {
  const list = postMediaList(p);
  if (!list.length) return null;
  return { ...list[0], count: list.length };
}

function cardHTML(p, idx, total) {
  /* v30 · 纸张放映厅：每则日常是一张「写满字的旧纸」——
     书封照片（4:5、整张不裁切） + 编号日期 + 标题摘录 + 票根（地点/心情/调色板）；
     纸的做旧程度由「写下的那天到现在过了多久」决定（data-age-at → paintPaperAges）。 */
  const m = moodOf(p);
  const d = postDateInfo(p.date);
  const no = String(total - idx).padStart(2, '0');
  const colors = (p.colors && p.colors.length >= 3 ? p.colors : [m.accent, m.soft, m.sky[0]]).slice(0, 3);
  const cover = postCover(p);
  const cw = cover && cover.w ? Number(cover.w) : 0, ch = cover && cover.h ? Number(cover.h) : 0;
  const arNum = (cw > 0 && ch > 0) ? Math.max(0.4, Math.min(2.6, cw / ch)) : 0;
  const arStyle = arNum ? `--ar:${arNum.toFixed(4)}` : '--ar:1';
  const hasAr = arNum > 0;
  const textOnly = !cover;
  const coverSrc = cover ? esc(cover.poster || cover.url) : '';
  const badges = cover
    ? `${cover.type === 'video' ? '<span class="cf-badge is-video">▶ 视频</span>' : ''}${cover.count > 1 ? `<span class="cf-badge is-count">1 / ${cover.count}</span>` : ''}${p.music && p.music.url ? '<span class="cf-badge is-music">♪</span>' : ''}`
    : (p.music && p.music.url ? '<span class="cf-badge is-music">♪</span>' : '');
  const excerpt = String(p.body || '').replace(/\s+/g, ' ').trim().slice(0, 54);
  const media = textOnly
    ? `<div class="post-media text-only" data-mood="${m.name}" style="--sky-1:${m.sky[0]};--sky-2:${m.sky[1]};--sky-3:${m.sky[2]}"><span>${esc(m.name)}</span></div>`
    : `<div class="post-media${cover.type === 'video' ? ' is-video' : ''}"><img class="pm-blur" src="${coverSrc}" alt="" aria-hidden="true" loading="lazy" decoding="async" /><img class="pm-main" src="${coverSrc}" alt="${esc(p.title)}" loading="lazy" decoding="async" /></div>`;
  const cCount = commentsFor(p.id).length;
  const lCount = likesFor(p.id);
  const rCounts = reactionCounts(p.id);
  const rxTop = REACTIONS.filter((t) => rCounts[t.key]).sort((a, b) => (rCounts[b.key] || 0) - (rCounts[a.key] || 0)).slice(0, 2);
  const social = (cCount || lCount)
    ? `<span class="post-social">${cCount ? `<span title="评论">评 ${cCount}</span>` : ''}${rxTop.map((t) => `<span title="${t.label}">${t.icon} ${rCounts[t.key]}</span>`).join('')}</span>`
    : '';
  return `<article class="post-card cf-card size-${p.size || 'md'}${p.id === lastNewId ? ' is-new' : ''}${hasAr ? ' has-ar' : ''}" data-id="${esc(p.id)}" data-mood="${p.mood}" data-no="${no}" tabindex="0" role="button" aria-label="阅读：${esc(p.title)}" style="--mood-color:${m.accent};--mood-soft:${m.soft};--mood-c:${m.accent};--c1:${colors[0]};--c2:${colors[1]};--c3:${colors[2]};--i:${idx};${arStyle}">
    <div class="cf-paper" data-age-at="${esc(p.date || '')}">
      <i class="cf-aged" aria-hidden="true"></i>
      <i class="cf-sheen" aria-hidden="true"></i>
      <i class="cf-shade" aria-hidden="true"></i>
      <i class="cf-corner" aria-hidden="true"></i>
      ${p.id === lastNewId ? '<span class="cf-new" aria-hidden="true">NEW</span>' : ''}
      <div class="cf-photo">
        ${media}
        ${badges}
      </div>
      <div class="cf-copy">
        <div class="cf-kicker"><span>NO.${no}</span><span>${d.y}.${d.md} · ${WEEKDAY_CN[(d.wd || 0)] || ''}</span></div>
        <h3 class="post-title">${esc(p.title)}</h3>
        <p class="cf-excerpt">${esc(excerpt)}</p>
      </div>
      <div class="cf-ticket">
        <span class="cf-tdot" aria-hidden="true"></span>
        <span class="cf-tplace">${esc(p.place || '日常')} · ${d.hm}</span>
        <span class="cf-tmood">${esc(m.name)}</span>
        ${social}
        <span class="palette" aria-hidden="true"><i style="background:${colors[0]}"></i><i style="background:${colors[1]}"></i><i style="background:${colors[2]}"></i></span>
      </div>
    </div>
    <span class="cf-shadow" aria-hidden="true"></span>
  </article>`;
}

function cfMetrics(W = 300) {
  const w = window.innerWidth;
  /* v30 纸张放映厅：桌面 3D 叠压（纸像在暗房的书架上依次侧转、后退、变暗），
     手机/平板 轻封面流（中间一张完整，两侧各探出一小截）。数值按「纸宽 W」的比例给出。 */
  if (w < 768) return { mode: 'soft', tilt: false, gap: 0.70, step: 0.14, visible: 1, z: 0, ry: 0 };
  if (w < 1024) return { mode: 'tilt', tilt: true, gap: 0.78, step: 0.72, visible: 3, z: Math.round(W * 0.52), ry: 36 };
  return { mode: 'tilt', tilt: true, gap: 0.86, step: 0.78, visible: 5, z: Math.round(W * 0.58), ry: 40 };
}

/* v30 · 布局只做「每张纸的变换」——拖动时每帧只改 transform / 几个自定义属性，
   文字、圆点、胶片时间线、银幕投影这些「页面级」同步拆到 cfSyncChrome()，只在换页时才做。 */
let cfLastChrome = '';
let cfCardW = 0;            /* v30: 卡片宽度缓存（只在渲染/尺寸变化时量一次，拖动时零布局读取） */
function cfMeasureWidth(cards) {
  const first = (cards && cards[0]) || document.querySelector('#feed .cf-card');
  const w = first ? first.offsetWidth : 0;
  if (w > 0) cfCardW = w;
  return cfCardW || 300;
}
function layoutCoverFlow(animate = false, pos) {
  const track = $('#feed');
  if (!track) return;
  const cards = $$('.cf-card', track);
  const W = cfCardW || cfMeasureWidth(cards);
  const pm = cfMetrics(W);
  const P = typeof pos === 'number' ? pos : cfPos;
  const lean = clamp(cfVel, -6, 6);
  cards.forEach((el, i) => {
    const d = i - P;
    const ad = Math.abs(d);
    const sign = d === 0 ? 0 : (d < 0 ? -1 : 1);
    const depth = Math.min(ad, 8);
    let x, ry, z, scale, op, pe;
    if (!pm.tilt) {
      /* 手机 / 平板：轻封面流（与纸张放映厅同一套连续函数） */
      const t1 = Math.min(ad, 1);
      const sideTilt = 8 + Math.min(Math.max(depth - 1, 0), 3) * 2.5;
      x = sign * (pm.gap * Math.pow(t1, 0.92) + pm.step * Math.pow(Math.max(ad - 1, 0), 1.15)) * W;
      ry = -sign * sideTilt * t1 - lean * 0.9;
      z = -ad * 30;
      scale = ad <= 1 ? 1 - 0.07 * t1 : Math.max(0.80, 0.93 - (ad - 1) * 0.08);
      op = ad <= 1 ? 1 - 0.02 * t1 : Math.max(0, 0.98 - (ad - 1) * 1.9);
      pe = depth <= 1 ? '' : 'none';
    } else {
      /* 桌面：封面流叠压，同样是连续函数 —— 两侧的纸后退、侧转、变矮 */
      const t1 = Math.min(ad, 1);
      x = sign * (pm.gap * t1 + pm.step * Math.pow(Math.max(ad - 1, 0), 1.12)) * W;
      ry = -sign * Math.min(72, pm.ry * t1 + Math.max(ad - 1, 0) * 3.5) - lean * 0.8;
      z = -ad * pm.z;
      scale = 1;
      op = ad <= pm.visible ? 1 : Math.max(0, 1 - (ad - pm.visible) * 0.35);
      pe = ad <= pm.visible + 1 ? '' : 'none';
    }
    el.style.transform = pm.tilt
      ? `translate3d(calc(-50% + ${x.toFixed(1)}px), -50%, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`
      : `translate3d(calc(-50% + ${x.toFixed(1)}px), -50%, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    const zi = String(80 - Math.round(depth * 4));
    if (el._cfZi !== zi) { el._cfZi = zi; el.style.zIndex = zi; }
    const ops = op.toFixed(3);
    if (el._cfOp !== ops) { el._cfOp = ops; el.style.opacity = ops; }
    if (el._cfPe !== pe) { el._cfPe = pe; el.style.pointerEvents = pe; }
    const active = ad < 0.5;
    if (el._cfActive !== active) {
      el._cfActive = active;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-current', active ? 'true' : 'false');
      el.tabIndex = active ? 0 : -1;
    }
    el.classList.toggle('is-left', d < -0.5);
    el.classList.toggle('is-right', d > 0.5);
    el.classList.toggle('is-near', Math.abs(ad - 1) < 0.5 && !pm.tilt);
    /* 离中心越近越亮（纸面上的暗影层读 --cf-dim，不用 filter，省重绘） */
    const dim = ad <= 0.5 ? 1 : Math.max(0.56, 1 - (ad - 0.5) * 0.3);
    el.style.setProperty('--cf-dim', dim.toFixed(3));
    /* 靠近中心的程度：折角 / 顶光 / 纸页浮起 都跟着它连续变化 */
    el.style.setProperty('--cf-near', Math.max(0, 1 - ad).toFixed(3));
    /* 惯性拖尾：封面图比纸慢半拍 */
    el.style.setProperty('--cf-lag', clamp(-cfVel * 5, -18, 18).toFixed(2));
    if (animate) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: Math.min(ad, 5) * 42, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'backwards' });
    }
  });
  const key = `${cfIndex}|${cfShown.length}|${cfShown[cfIndex] ? cfShown[cfIndex].id : ''}`;
  if (key !== cfLastChrome || animate) { cfLastChrome = key; cfSyncChrome(); }
}

/* 页面级同步：页码 / 铭牌文字 / 圆点 / 翻页按钮 / 银幕投影 / 胶片时间线高亮
   只在一页真正改变时调用（拖动中每一帧只走 layoutCoverFlow 的变换分支）。 */
function cfSyncChrome() {
  const p = cfShown[cfIndex];
  const total = cfShown.length;
  const idxEl = $('#cfIndex'); if (idxEl) idxEl.textContent = String(cfIndex + 1).padStart(2, '0');
  const totEl = $('#cfTotal'); if (totEl) totEl.textContent = String(total).padStart(2, '0');
  if (p) {
    const m = moodOf(p); const d = postDateInfo(p.date);
    const n2 = postArchiveNo(p);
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
  /* 银幕投影光 = 当前这则封面的「小图模糊」（28px 画布 canvas 模糊成 dataURL 再铺开）——
     以前是对一张 760px 大图实时 filter: blur(46px) 并带位移动画，每帧重算模糊 =
     拖动卡顿的主因；改成预模糊小图后，拉伸是免费的插值，动画只剩 transform。 */
  const cfEl = $('#coverflow');
  if (cfEl) {
    const cov = p ? postCover(p) : null;
    const src = cov ? String(cov.poster || cov.url || '') : '';
    if (src && cfEl.dataset.cfCover !== src) {
      cfEl.dataset.cfCover = src;
      cfBlurCover(src, (url) => {
        const scr0 = cfEl.querySelector('.cf-deco-screen');
        if (!scr0) return;
        scr0.style.backgroundImage = url ? `url("${url}")` : '';
        try { scr0.animate([{ opacity: 0.06 }, { opacity: 0.52 }], { duration: 640, easing: 'ease-out' }); } catch (e) { /* ignore */ }
      });
    }
    if (!src) { const scr1 = cfEl.querySelector('.cf-deco-screen'); if (scr1) scr1.style.backgroundImage = ''; }
  }
  updateReel();
  cfFitStage();
}

/* v30: 每张纸的「柔焦底衬」也用预模糊小图（写在 .post-media 的 background-image 上），
   不再用 <img class="pm-blur"> 的 filter: blur(14px) —— 3D 旋转时滤镜每帧重算太贵。 */
function cfPaintBlurCovers(root) {
  (root || document).querySelectorAll('#feed .cf-card').forEach((card) => {
    const media = card.querySelector('.post-media');
    const main = card.querySelector('img.pm-main');
    if (!media || !main) return;
    const src = main.getAttribute('src') || '';
    if (!src || media.dataset.blurTried === src) return;
    media.dataset.blurTried = src;
    cfBlurCover(src, (url) => {
      /* 只有拿到模糊小图才隐藏原来的模糊 <img>；跨域图（云端相册）canvas 读不了时
         保持 <img class=pm-blur> 的 CSS 模糊兜底，底衬不会变黑 */
      if (url && media.dataset.blurTried === src) {
        media.dataset.blurSrc = src;
        media.style.backgroundImage = `url("${url}")`;
      }
    });
  });
}

/* 预模糊小图缓存：把封面画进 28×28 的 canvas 并应用 canvas 模糊，输出 dataURL。
   只有第一次遇到某张封面才算一次（几毫秒），之后换页零成本。 */
const cfBlurCache = new Map();
function cfBlurCover(src, done) {
  if (!src) { done(''); return; }
  if (cfBlurCache.has(src)) { done(cfBlurCache.get(src)); return; }
  if (cfBlurCache.size > 64) cfBlurCache.clear();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    let url = '';
    try {
      const S = 28;
      const c = document.createElement('canvas'); c.width = S; c.height = S;
      const g = c.getContext('2d');
      const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
      const s = Math.min(nw, nh);
      const sx = (nw - s) / 2, sy = (nh - s) / 2;
      g.fillStyle = '#2a1c12'; g.fillRect(0, 0, S, S);
      try { g.filter = 'blur(2px) saturate(1.25) brightness(.95)'; } catch (e) { /* ignore */ }
      g.drawImage(img, sx, sy, s, s, -3, -3, S + 6, S + 6);
      url = c.toDataURL('image/png');
    } catch (e) { url = ''; }   /* 跨域图：直接放弃，CSS 里还有渐变光晕兜底 */
    cfBlurCache.set(src, url);
    done(url);
  };
  img.onerror = () => { cfBlurCache.set(src, ''); done(''); };
  img.src = src;
}

function widthAt(depth) { return depth; }

/* v27: 全站期号 —— 书封、铭牌、胶片帧统一用同一套「归档期号」（最新一期号最大），
 * 避免同屏出现两套方向相反的编号（右上角页码仍是「第几则/共几则」，那是位置不是期号）。 */
function postArchiveNo(p) {
  const all = allPosts();
  const i = all.indexOf(p);
  return i < 0 ? '' : String(all.length - i).padStart(2, '0');
}

/* v25: 胶片时间线 —— 放映厅下面的一条小胶片，每一格是这一则的缩略图，点哪一格就放哪一则 */
function renderReel() {
  const reel = $('#cfReel');
  if (!reel) return;
  const sig = cfShown.map((x) => x.id).join(',');
  if (reel.dataset.sig === sig) { updateReel(); return; }
  reel.dataset.sig = sig;
  reel.innerHTML = cfShown.map((x, i) => {
    const cov = postCover(x);
    const src = cov ? esc(String(cov.poster || cov.url || '').replace(/["'()]/g, '')) : '';
    const d = postDateInfo(x.date);
    const no = postArchiveNo(x);
    /* v30: 胶片帧改用 <img>（像一张贴在纸条上的小相片），不再用 background-image */
    return `<button type="button" class="cf-frame${cov ? '' : ' is-blank'}" data-cf-to="${i}" aria-label="第 ${i + 1} 则：${esc(x.title)}" title="${esc(x.title)}">${src ? `<img class="cf-frame-img" src="${src}" alt="" loading="lazy" decoding="async">` : ''}<span class="cf-frame-no">${no || String(i + 1).padStart(2, '0')}</span><span class="cf-frame-date">${d.md}</span></button>`;
  }).join('');
  reel.dataset.cur = '';
  updateReel();
}
function updateReel() {
  const reel = $('#cfReel');
  if (!reel) return;
  const frames = $$('.cf-frame', reel);
  frames.forEach((b, i) => {
    // v27: 时间线的「亮起」跟着连续位置走 —— 拖动时高亮是滑过去的，不是一格一格跳
    const ad = Math.abs(i - cfPos);
    b.classList.toggle('is-on', i === cfIndex);
    b.classList.toggle('is-far', ad > 4);
    b.style.setProperty('--cf-near', Math.max(0, 1 - ad).toFixed(3));
    b.setAttribute('aria-current', i === cfIndex ? 'true' : 'false');
  });
  if (reel.dataset.cur === String(cfIndex)) return;
  reel.dataset.cur = String(cfIndex);
  const on = reel.querySelector('.cf-frame.is-on');
  if (on && reel.scrollTo) {
    const target = on.offsetLeft - reel.clientWidth / 2 + on.offsetWidth / 2;
    try { reel.scrollTo({ left: Math.max(0, target), behavior: 'smooth' }); } catch (e) { reel.scrollLeft = Math.max(0, target); }
  }
}

/* v25: 自动放映 —— 按节奏一张张放，像真的在放电影；手动操作会重新计拍 */
let cfAutoTimer = null;
let cfAutoOn = false;
const CF_AUTO_MS = 4200;
function cfAutoRestart() {
  const bar = $('#cfProgress');
  if (!bar) return;
  bar.style.animation = 'none';
  void bar.offsetWidth;
  bar.style.animation = '';
}
function cfAutoTick() {
  const cf = $('#coverflow');
  if (!cf || cf.hidden || !cfShown.length) return;
  const r = cf.getBoundingClientRect();
  if (r.bottom < 0 || r.top > window.innerHeight) return; // 不在视线里就不放
  cfGo(cfIndex + 1 >= cfShown.length ? 0 : cfIndex + 1, { auto: true });
  cfAutoRestart();
}
function cfAutoSet(on) {
  cfAutoOn = !!on;
  const btn = $('#cfAuto');
  if (btn) { btn.setAttribute('aria-pressed', String(cfAutoOn)); btn.classList.toggle('is-on', cfAutoOn); }
  const cf = $('#coverflow');
  if (cf) cf.classList.toggle('is-auto', cfAutoOn);
  clearInterval(cfAutoTimer); cfAutoTimer = null;
  if (cfAutoOn) { cfAutoRestart(); cfAutoTimer = setInterval(cfAutoTick, CF_AUTO_MS); }
  else { const bar = $('#cfProgress'); if (bar) bar.style.animation = 'none'; }
}

/* v27: 翻页 = 给弹簧一个新目标。cfIndex 立刻更新（决定页码、铭牌、时间线高亮），
 * 画面由弹簧带着连续滑过去，不再依赖 css transition，所以连点、拖动、惯性都不会打架。 */
function cfGo(index, opts = {}) {
  if (!cfShown.length) return;
  const next = clamp(index, 0, cfShown.length - 1);
  if (next === cfIndex && !opts.force) return;
  const dir = next - cfIndex;
  cfIndex = next;
  cfActiveId = cfShown[cfIndex] ? cfShown[cfIndex].id : null;
  cfSpringTo(next, opts.velocity);
  layoutCoverFlow(false);
  if (opts.sound !== false && dir !== 0) cfTick();
  // v25: 自动放映期间手动翻页 → 重新计拍，不跟用户抢
  if (cfAutoOn && !opts.auto) { clearInterval(cfAutoTimer); cfAutoTimer = setInterval(cfAutoTick, CF_AUTO_MS); cfAutoRestart(); }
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
  const found = searchQuery ? (searchPosts(searchQuery) || []) : all;   /* v33 · 找一找 */
  const list = filterMood === 'all' ? found : found.filter((p) => p.mood === filterMood);
  const shown = list.slice(0, visibleLimit);
  const readIds = readSet();
  // 尽量保持当前正在看的那一则不变（实时刷新 / 评论 / 回应时不会跳回第一则）
  const keepId = cfActiveId && shown.some((p) => p.id === cfActiveId) ? cfActiveId : null;
  cfShown = shown;
  cfIndex = keepId ? shown.findIndex((p) => p.id === keepId) : clamp(cfIndex, 0, Math.max(0, shown.length - 1));
  if (!keepId && animate) cfIndex = Math.min(1, Math.max(0, shown.length - 1)); // 纸张放映厅：首屏居中第二则，两边各露出一张
  cfActiveId = shown[cfIndex] ? shown[cfIndex].id : null;
  // v27: 重新渲染后，弹簧位置对齐到当前这一则（列表变了就不再有旧的中间态）
  cfSpringStop();
  cfPos = cfIndex; cfTarget = cfIndex; cfVel = 0;
  feed.innerHTML = shown.map((p) => cardHTML(p, all.indexOf(p), all.length)).join('');
  /* v33 · 已读的卡片带一个很轻的 ✓（只影响观感，不挡点击） */
  $$('.cf-card', feed).forEach((c) => { if (readIds.has(c.dataset.id)) c.classList.add('is-read'); });
  if (cf) cf.hidden = shown.length === 0;
  if (empty) {
    empty.hidden = list.length !== 0;
    if (list.length === 0) empty.textContent = searchQuery
      ? `没有找到和「${searchQuery}」有关的日子，换个词试试。`
      : (filterMood !== 'all' ? '这一种天气里，还没有故事。' : '还没有日常。写下第一则吧。');
  }
  if (countEl) countEl.textContent = list.length > shown.length ? `显示 ${shown.length} / ${list.length} 则日常` : `共 ${list.length} 则日常`;
  if (moreBtn) {
    moreBtn.hidden = list.length <= visibleLimit;
    moreBtn.textContent = `看更早的日子（还有 ${Math.max(0, list.length - visibleLimit)} 则）`;
  }
  renderReel();
  cfLastChrome = '';
  cfCardW = 0;
  paintPaperAges(feed);
  cfPaintBlurCovers(feed);
  cfMeasureWidth($$('.cf-card', feed));
  layoutCoverFlow(animate);
  requestAnimationFrame(() => { probeCardRatios(); cfFitStage(); });
}

/* v30: 舞台高度跟着「纸」的真实高度走（纸卡高 = 照片 + 字 + 票根，随断点变化）。
   纸的高度会随着图片/字体载入而变化 → 用 ResizeObserver 盯住第一张纸，同时兜底多量几次。 */
let cfStageRO = null;
function cfFitStage() {
  const stage = $('#cfStage');
  const paper = document.querySelector('#feed .cf-card .cf-paper');
  if (!stage || !paper) return;
  const h = paper.offsetHeight;
  if (h > 0) {
    const want = Math.round(h + 46);
    if (stage.style.height !== want + 'px') stage.style.height = want + 'px';
  }
  if (!cfStageRO && window.ResizeObserver) {
    cfStageRO = new ResizeObserver(() => { const hh = paper.offsetHeight; if (hh > 0) { const w = Math.round(hh + 46); if (stage.style.height !== w + 'px') stage.style.height = w + 'px'; } });
    try { cfStageRO.observe(paper); } catch (e) { /* ignore */ }
  }
}

/* v20: 老动态没有存 w/h → 渲染后用图片/视频原始尺寸补上 --ar，保证卡片按原始比例显示 */
function probeCardRatios() {
  const cards = $$('.cf-card');
  cards.forEach((card) => {
    if (card.dataset.probed === '1' || card.classList.contains('has-ar')) return;
    const img = card.querySelector('.cf-photo img.pm-main') || card.querySelector('.cf-photo img') || card.querySelector('img');
    if (!img) { card.dataset.probed = '1'; return; }
    const apply = () => {
      const nw = img.naturalWidth || 0, nh = img.naturalHeight || 0;
      if (nw > 0 && nh > 0) {
        const ar = Math.max(0.4, Math.min(2.6, nw / nh));
        card.style.setProperty('--ar', ar.toFixed(4));
        card.classList.add('has-ar');
      }
      card.dataset.probed = '1';
    };
    if (img.complete && img.naturalWidth) apply(); else { img.addEventListener('load', apply, { once: true }); img.addEventListener('error', () => { card.dataset.probed = '1'; }, { once: true }); }
  });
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
  return (v === undefined || v === null) ? DEFAULT_COPY[key] : String(v);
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
    const text = (custom === undefined || custom === null) ? DEFAULT_COPY[key] : String(custom);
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
  document.querySelectorAll('[data-copy-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-copy-placeholder');
    const custom = copy[key];
    const text = (custom === undefined || custom === null) ? DEFAULT_COPY[key] : String(custom);
    if (text !== undefined) el.setAttribute('placeholder', text);
  });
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
  renderFileFold();
}

/* ------------------------------- 立体个人档案夹 ------------------------------- */
function renderFileFold() {
  const f = profileFile();
  const set = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  set('#fwKicker', f.kicker);
  set('#fwSub', f.sub);
  set('#fwStill', f.tagline);
  const stamp = $('#fwStamp');
  if (stamp) stamp.innerHTML = esc(f.stamp).replace(/\s+/g, '<br />');
  set('#fwSkillsTitle', f.skillsTitle);
  set('#fwNote', f.note);
  set('#fwQuote', f.quote);
  set('#fwName', profile.name || '小满');
  set('#fwEn', (profile.en || '').toUpperCase());
  set('#fwMeta', `${profile.city || '地球'} · 自 ${profile.since || '2026'} 年起记录`);
  set('#fwBio', profile.bio || '');
  const skills = $('#fwSkills');
  if (skills) {
    skills.innerHTML = f.skills.slice(0, 6).map((s, i) => `<li style="--i:${i}"><b>${String(i + 1).padStart(2, '0')}</b><span><strong>${esc(s.name)}</strong><em>${esc(s.note || '')}</em></span></li>`).join('');
  }
  const info = $('#fwInfo');
  if (info) {
    const items = nowUserItems().slice(0, 4);
    info.innerHTML = (items.length ? items : [{ label: '最近', value: '还在发呆，很快就有新鲜事啦。' }]).map((n) => `<div><dt>${esc(n.label)}</dt><dd>${esc(n.value)}</dd></div>`).join('');
  }
  const welcome = $('#fwWelcomeImg');
  if (welcome) welcome.innerHTML = `<span>${esc(f.welcome).replace(/\n/g, '<br />')}</span>`;
  const film = $('#fwFilm');
  if (film) {
    const shots = currentGallery().filter((g) => galleryTypeOf(g) !== 'video').slice(0, 6);
    film.innerHTML = shots.map((g, i) => `<span class="fw-frame" style="--i:${i}"><img src="${esc(g.url)}" alt="" loading="lazy" /></span>`).join('') || '<span class="fw-frame empty"></span><span class="fw-frame empty"></span>';
  }
  const portrait = $('#fwPortrait');
  const avatarUrl = nowMeta('avatarUrl');
  if (portrait) {
    portrait.innerHTML = avatarUrl
      ? `<img src="${esc(avatarUrl)}" alt="头像" />`
      : `<span class="fw-portrait-text">${esc((nowMeta('avatarText') || profile.name || '满').trim().slice(0, 2))}</span>`;
  }
  const fwAv = $('#fwAvatar');
  if (fwAv) {
    const img = $('#fwAvatarImg'), ini = $('#fwAvatarInitial');
    if (avatarUrl && img) { img.src = avatarUrl; img.hidden = false; if (ini) ini.hidden = true; }
    else {
      if (img) { img.hidden = true; img.removeAttribute('src'); }
      if (ini) { ini.hidden = false; const nm = (nowMeta('avatarText') || profile.name || '满').trim(); ini.textContent = nm[0] || '满'; }
    }
  }
}

/* ------------------------------- 碎碎念便签墙 ------------------------------- */
function whisperKey(id) { return `wsp:${id}`; }
function renderWhisperTones() {
  const host = $('#whisperTones');
  if (!host) return;
  host.innerHTML = WHISPER_TONES.map((t, i) => `<button type="button" class="wtone tone-${i}${i === composeWhisperTone ? ' is-on' : ''}" data-tone="${i}" aria-pressed="${i === composeWhisperTone}"><i></i>${t.label}</button>`).join('');
}
function renderWhispers() {
  const rail = $('#whisperRail');
  const empty = $('#whisperEmpty');
  if (!rail) return;
  const list = currentWhispers();
  const admin = !cloudEnabled || isAdmin;
  if (empty) empty.hidden = list.length > 0;
  if (!list.length) { rail.innerHTML = ''; return; }
  rail.innerHTML = list.map((w) => {
    const tone = whisperTone(w);
    const t = WHISPER_TONES[tone];
    const label = w.mood || t.label;
    const sample = cloudEnabled ? false : Boolean(w.sample);
    return `<article class="wstk tone-${tone}${sample ? ' is-sample' : ''}" role="listitem" data-wid="${esc(w.id)}" style="--rot:${whisperRot(w.id)}deg">
      <span class="wstk-tape" aria-hidden="true"></span>
      <p class="wstk-text">${esc(w.text)}</p>
      <footer class="wstk-foot">
        <span class="wstk-date"><b>${esc(whisperDate(w))}</b>${esc(label)}</span>
        <span class="wstk-tools">${miniReactionHTML('wsp', w.id, '碎碎念')}${admin ? `<button type="button" class="wstk-del" data-del-whisper="${esc(w.id)}" aria-label="撕下这张碎碎念">撕下 ×</button>` : ''}</span>
      </footer>
    </article>`;
  }).join('');
}

/* ------------------------------- 最近相册 ------------------------------- */
/* 碎碎念：展开编辑条 → 贴到墙上（云端走 whispers 表，本地走 localStorage） */
function openWhisperForm() {
  const form = $('#whisperForm');
  if (!form) return;
  form.hidden = false;
  composeWhisperTone = 0;
  renderWhisperTones();
  form.classList.remove('is-drop');
  void form.offsetWidth;
  form.classList.add('is-drop');
  const ta = $('#whisperText');
  if (ta) { ta.value = ''; setTimeout(() => { if (matchMedia('(min-width: 720px)').matches) ta.focus(); }, 260); }
}
function closeWhisperForm() {
  const form = $('#whisperForm');
  if (form) form.hidden = true;
}
async function submitWhisper(e) {
  e.preventDefault();
  if (!canManage()) return;
  const ta = $('#whisperText');
  const text = (ta?.value || '').trim().replace(/\s+/g, ' ').slice(0, 140);
  if (!text) { toast('写一句吧，十个字也行'); ta?.focus(); return; }
  const tone = whisperTone({ tone: composeWhisperTone });
  const toneInfo = WHISPER_TONES[tone];
  const btn = $('#whisperSubmit');
  const label = btn ? btn.innerHTML : '';
  if (cloudEnabled && whispersRemote) {
    if (btn) { btn.disabled = true; btn.textContent = '贴着…'; }
    try {
      const w = await addWhisper({ text, tone, mood: toneInfo.label });
      if (!cloudWhispers.some((x) => x.id === w.id)) cloudWhispers.unshift(w);
      if (ta) ta.value = '';
      closeWhisperForm();
      renderWhispers();
      toast('碎碎念已经贴到墙上了');
      const first = $('#whisperRail .wstk');
      if (first) first.animate([{ transform: 'translateY(-16px) rotate(-3deg) scale(1.04)', opacity: 0 }, { opacity: 1 }], { duration: 480, easing: 'cubic-bezier(0.22,1,0.36,1)' });
    } catch (err) {
      toast(err && err.message ? err.message : '碎碎念没贴上，稍后再试');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = label || '贴到墙上 <span>↗</span>'; }
    }
    return;
  }
  if (cloudEnabled && !whispersRemote) {
    // 云端还没建 whispers 表：先存本机，提示同步方法
    toast('云端碎碎念表还没建好，先帮你贴在本机（执行 schema.sql 后自动改为云端同步）');
  }
  const b = bjNow();
  const nowIso = new Date().toISOString();
  const local = { id: `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, text, tone, mood: toneInfo.label, createdAt: nowIso };
  localWhispers.unshift(local);
  localWhispers = localWhispers.slice(0, 60);
  try { save(LS.whispers, localWhispers); } catch (err) { /* ignore */ }
  if (ta) ta.value = '';
  closeWhisperForm();
  renderWhispers();
  toast('碎碎念已经贴在本机墙上了');
  const first = $('#whisperRail .wstk');
  if (first) first.animate([{ transform: 'translateY(-16px) rotate(-3deg) scale(1.04)', opacity: 0 }, { opacity: 1 }], { duration: 480, easing: 'cubic-bezier(0.22,1,0.36,1)' });
}
function wireWhispersEvents() {
  renderWhisperTones();
  $('#whisperAddBtn')?.addEventListener('click', () => { if (!canManage()) return; const form = $('#whisperForm'); if (form && !form.hidden) { closeWhisperForm(); return; } openWhisperForm(); });
  $('#whisperCancel')?.addEventListener('click', closeWhisperForm);
  $('#whisperForm')?.addEventListener('submit', submitWhisper);
  $('#whisperTones')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tone]');
    if (!b) return;
    composeWhisperTone = clamp(Number(b.dataset.tone) || 0, 0, WHISPER_TONES.length - 1);
    renderWhisperTones();
  });
  $('#whisperRail')?.addEventListener('click', async (e) => {
    const like = e.target.closest('[data-wsp-like]');
    if (like) { onMiniReaction('wsp', like.dataset.wspLike, like); return; }
    const del = e.target.closest('[data-del-whisper]');
    if (!del) return;
    const id = del.dataset.delWhisper;
    if (cloudEnabled && whispersRemote) {
      if (!isAdmin) { toast('只有站长可以撕下碎碎念'); return; }
      if (!window.confirm('撕下这张碎碎念吗？所有访客都会同时看到它消失。')) return;
      try {
        await removeWhisper(id);
        await clearReactionsFor(whisperKey(id));
        cloudWhispers = cloudWhispers.filter((w) => w.id !== id);
        renderWhispers();
        toast('碎碎念已撕下');
      } catch (err) {
        toast(err && err.message ? err.message : '撕下失败，稍后再试');
      }
      return;
    }
    if (!window.confirm('撕下这张碎碎念吗？')) return;
    await clearReactionsFor(whisperKey(id));
    localWhispers = localWhispers.filter((w) => w.id !== id);
    if (SAMPLE_WHISPERS.some((w) => w.id === id)) {
      if (!hiddenWhisperIds.includes(id)) hiddenWhisperIds.push(id);
      try { save(LS.hiddenWhispers, hiddenWhisperIds); } catch (err) { /* ignore */ }
    }
    try { save(LS.whispers, localWhispers); } catch (err) { /* ignore */ }
    renderWhispers();
    toast('碎碎念已撕下');
  });
}

/* 相册：上传（照片 / 动图 / 视频）→ 云端 gallery 表 + Storage；本地模式用 objectURL（刷新失效，仅演示） */
function galleryBusyToast() { toast('相册正在整理上一批，稍等一下下'); }
function compressGalleryPhoto(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 2000;
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#f2ede3'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let data = c.toDataURL('image/jpeg', 0.9);
        if (data.length > 1400000) data = c.toDataURL('image/jpeg', 0.82);
        if (data.length > 1400000) data = c.toDataURL('image/jpeg', 0.74);
        resolve(data);
      } catch (e) { resolve(null); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}
async function handleGalleryFiles(fileList) {
  const files = [...(fileList || [])];
  if (!files.length) return;
  if (galleryBusy) { galleryBusyToast(); return; }
  if (!canManage()) return;
  galleryBusy = true;
  const btn = $('#galleryAddBtn');
  if (btn) btn.disabled = true;
  let okCount = 0;
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const type = String(file.type || '').toLowerCase();
      const isVid = type.startsWith('video/') || /\.(mp4|webm|mov|ogv)$/i.test(file.name || '');
      const isGif = type === 'image/gif' || /\.gif$/i.test(file.name || '');
      const isImg = type.startsWith('image/');
      if (!isVid && !isGif && !isImg) { toast(`「${file.name || '这个文件'}」不是照片、动图或视频`); continue; }
      if (isVid && file.size > MAX_VIDEO_MB * 1024 * 1024) { toast(`视频「${file.name}」超过 ${MAX_VIDEO_MB}MB 了`); continue; }
      if (isGif && file.size > MAX_GIF_MB * 1024 * 1024) { toast(`动图「${file.name}」超过 ${MAX_GIF_MB}MB 了`); continue; }
      if (btn) btn.textContent = files.length > 1 ? `正在放进相册 ${i + 1}/${files.length}…` : '正在放进相册…';
      let payload = file;
      let poster = '';
      let natW = 0, natH = 0;
      if (isVid) {
        // v20: 视频抓首帧做封面（竖屏/横屏比例按真实画面），保证卡片不空白、可直接播放
        const tmpV = URL.createObjectURL(file); try { const meta = await probeVideoMeta(tmpV); poster = meta.poster || ''; natW = meta.w; natH = meta.h; } catch (e) { poster = ''; } finally { try { URL.revokeObjectURL(tmpV); } catch (e) { /* ignore */ } }
      }
      if (isGif) {
        const tmpG = URL.createObjectURL(file); try { const sz = await probeImageSize(tmpG); natW = sz.w; natH = sz.h; } catch (e) { /* ignore */ } finally { try { URL.revokeObjectURL(tmpG); } catch (e) { /* ignore */ } }
      }
      if (isImg && !isGif && !isVid && cloudEnabled && galleryRemote) {
        payload = await compressGalleryPhoto(file);
        if (!payload) { toast(`「${file.name || '这张照片'}」处理失败了，换一张试试`); continue; }
      }
      if (cloudEnabled && galleryRemote) {
        const url = await uploadMedia(payload, `gallery/${Date.now().toString(36)}-${i}`);
        const item = await addGalleryItem({ url, type: isVid ? 'video' : (isGif ? 'gif' : 'image'), poster: poster || '', caption: '' });
        if (item && typeof item === 'object') { item.w = natW; item.h = natH; }
        if (!cloudGallery.some((x) => x.id === item.id)) cloudGallery.unshift(item);
        okCount++;
      } else {
        if (cloudEnabled) toast('云端相册表还没建好，先放进本机演示（执行 schema.sql 后即可云端同步）');
        const objectUrl = URL.createObjectURL(file);
        const item = { id: `g-${Date.now().toString(36)}-${i}`, url: objectUrl, type: isVid ? 'video' : (isGif ? 'gif' : 'image'), poster: poster || '', caption: '', createdAt: new Date().toISOString(), local: true, w: natW, h: natH };
        localGallery.unshift(item);
        try { save(LS.gallery, localGallery.map((g) => ({ ...g, url: g.url }))); } catch (err) { /* objectURL 存不了，刷新就没了 */ }
        okCount++;
      }
      renderGallery();
      renderFileFold();
    }
    if (okCount) {
      toast(okCount > 1 ? `已把 ${okCount} 项放进相册` : '已放进相册 · 点开可以放大 / 播放');
      const first = $('#galleryWall .gal-item');
      if (first) first.animate([{ transform: 'translateY(-14px) scale(1.05)', opacity: 0 }, { opacity: 1 }], { duration: 460, easing: 'cubic-bezier(0.22,1,0.36,1)' });
    }
  } catch (err) {
    toast(err && err.message ? err.message : '放进相册失败，稍后再试');
  } finally {
    galleryBusy = false;
    if (btn) { btn.disabled = false; btn.innerHTML = '<span class="wa-plus" aria-hidden="true">＋</span>\n              <span>放进相册</span>'; }
  }
}
let galleryUrlPreviewSeq = 0;
let galleryUrlTimer = null;
let galleryAutoUrl = '';
async function copyGalleryLink(text) {
  const url = String(text || '').trim();
  if (!url) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); return true; }
  } catch (e) { /* fallback below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}
async function handleGalleryUrlAutoFile(file) {
  if (!file) return;
  const autoBtn = $('#galleryUrlAutoBtn'), status = $('#galleryUrlAutoStatus'), copyBtn = $('#galleryUrlCopyBtn');
  if (!cloudEnabled || !isAdmin) { toast('自动生成直链需要站长登录并开启云端'); return; }
  if (autoBtn) { autoBtn.disabled = true; autoBtn.textContent = '正在上传并生成直链…'; }
  try {
    const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
    if (isGif && file.size > MAX_GIF_MB * 1024 * 1024) { toast(`动图「${file.name}」超过 ${MAX_GIF_MB}MB 了`); return; }
    const payload = isGif ? file : await compressGalleryPhoto(file);
    if (!payload) { toast('这张照片处理失败了，换一张试试'); return; }
    const url = await uploadMedia(payload, `gallery/link-${Date.now().toString(36)}`);
    galleryAutoUrl = url;
    const input = $('#galleryUrlInput');
    if (input) input.value = url;
    previewGalleryUrl();
    if (copyBtn) copyBtn.hidden = false;
    if (status) { status.hidden = false; status.textContent = '已上传并生成直链，可复制拿去用，或点「放进相册」直接显示。'; }
    toast('直链已生成并填好，点「放进相册」就能显示');
  } catch (err) {
    toast(err && err.message ? err.message : '生成直链失败，稍后再试');
  } finally {
    if (autoBtn) { autoBtn.disabled = false; autoBtn.textContent = '上传照片，自动生成直链'; }
    const fi = $('#galleryUrlFileInput'); if (fi) fi.value = '';
  }
}
function parseGalleryUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  let u;
  try { u = new URL(text); } catch (e) { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  return { url: u.href, type: galleryTypeOf({ url: u.href }) };
}
function previewGalleryUrl() {
  const input = $('#galleryUrlInput'), box = $('#galleryUrlPreview'), save = $('#galleryUrlSaveBtn');
  if (!input || !box || !save) return;
  const parsed = parseGalleryUrl(input.value);
  const seq = ++galleryUrlPreviewSeq;
  save.disabled = true;
  box.classList.remove('is-bad');
  if (!parsed) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = '';
  const el = document.createElement(parsed.type === 'video' ? 'video' : 'img');
  if (parsed.type === 'video') { el.muted = true; el.playsInline = true; el.preload = 'metadata'; }
  else el.alt = '';
  const ok = () => { if (seq === galleryUrlPreviewSeq) { box.classList.remove('is-bad'); save.disabled = false; } };
  const bad = () => {
    if (seq !== galleryUrlPreviewSeq) return;
    save.disabled = true;
    box.classList.add('is-bad');
    box.textContent = '这条链接不能直接显示图片 / 视频，请换成图片直链（如 .jpg / .png / .gif / .mp4）。';
  };
  el.onload = ok;
  el.onloadedmetadata = ok;
  el.onerror = bad;
  el.src = parsed.url;
  box.appendChild(el);
}
async function handleGalleryUrlSubmit(e) {
  e.preventDefault();
  const input = $('#galleryUrlInput'), cap = $('#galleryUrlCaption'), saveBtn = $('#galleryUrlSaveBtn');
  const parsed = parseGalleryUrl(input && input.value);
  if (!parsed) { toast('请填一条 http/https 开头的图片直链'); return; }
  if (saveBtn) saveBtn.disabled = true;
  try {
    const caption = String(cap && cap.value || '').trim().slice(0, 80);
    let item;
    if (cloudEnabled && galleryRemote && isAdmin) {
      item = await addGalleryItem({ url: parsed.url, type: parsed.type, poster: '', caption });
      if (!cloudGallery.some((x) => x.id === item.id)) cloudGallery.unshift(item);
    } else {
      if (cloudEnabled) toast('云端相册表还没建好，先放进本机演示（执行 schema.sql 后即可云端同步）');
      item = { id: `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, url: parsed.url, type: parsed.type, poster: '', caption, createdAt: new Date().toISOString(), local: true };
      localGallery.unshift(item);
      try { save(LS.gallery, localGallery); } catch (err) { /* ignore */ }
    }
    renderGallery(); renderFileFold();
    closeModal('galleryUrlModal');
    if (input) input.value = '';
    if (cap) cap.value = '';
    const box = $('#galleryUrlPreview'); if (box) { box.hidden = true; box.innerHTML = ''; box.classList.remove('is-bad'); }
    galleryAutoUrl = '';
    const cpBtn = $('#galleryUrlCopyBtn'), st = $('#galleryUrlAutoStatus');
    if (cpBtn) cpBtn.hidden = true;
    if (st) { st.hidden = true; st.textContent = ''; }
    toast('已放进相册 · 直接显示，点开可放大');
    const first = $('#galleryWall .gal-item');
    if (first) first.animate([{ transform: 'translateY(-14px) scale(1.05)', opacity: 0 }, { opacity: 1 }], { duration: 460, easing: 'cubic-bezier(0.22,1,0.36,1)' });
  } catch (err) {
    toast(err && err.message ? err.message : '放进相册失败，稍后再试');
    previewGalleryUrl();
  }
}
let composeUrlPreviewSeq = 0;
let composeUrlTimer = null;
function previewComposeUrl() {
  const input = $('#composeUrlInput'), box = $('#composeUrlPreview'), save = $('#composeUrlSaveBtn');
  if (!input || !box || !save) return;
  const parsed = parseGalleryUrl(input.value);
  const seq = ++composeUrlPreviewSeq;
  save.disabled = true;
  box.classList.remove('is-bad');
  if (!parsed) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = '';
  const el = document.createElement(parsed.type === 'video' ? 'video' : 'img');
  if (parsed.type === 'video') { el.muted = true; el.playsInline = true; el.preload = 'metadata'; }
  else el.alt = '';
  const ok = () => { if (seq === composeUrlPreviewSeq) { box.classList.remove('is-bad'); save.disabled = false; } };
  const bad = () => {
    if (seq !== composeUrlPreviewSeq) return;
    save.disabled = true;
    box.classList.add('is-bad');
    box.textContent = '这条链接不能直接显示图片 / 视频，请换成图片直链（如 .jpg / .png / .gif / .mp4）。';
  };
  el.onload = ok;
  el.onloadedmetadata = ok;
  el.onerror = bad;
  el.src = parsed.url;
  box.appendChild(el);
}
async function addComposeExternalMedia(url, kind, name) {
  if (composeMediaItems.length >= MAX_MEDIA_ITEMS) { toast(`一次最多 ${MAX_MEDIA_ITEMS} 项媒体，先删掉几项再加`); return false; }
  const poster = kind === 'video' ? await grabVideoPoster(url) : '';
  composeMediaItems.push({
    id: mediaId(), kind, name: String(name || '').slice(0, 40), url, external: true,
    dataUrl: kind === 'video' ? '' : url, poster, objectUrl: '', file: null,
  });
  renderComposeMedia();
  updatePreview();
  return true;
}
async function handleComposeUrlSubmit(e) {
  e.preventDefault();
  const input = $('#composeUrlInput'), name = $('#composeUrlName'), save = $('#composeUrlSaveBtn');
  const parsed = parseGalleryUrl(input && input.value);
  if (!parsed) { toast('请填一条 http/https 开头的图片 / 视频直链'); return; }
  if (save) save.disabled = true;
  const ok = await addComposeExternalMedia(parsed.url, parsed.type, name && name.value);
  if (!ok) { if (save) save.disabled = false; return; }
  closeModal('composeUrlModal');
  if (input) input.value = '';
  if (name) name.value = '';
  const box = $('#composeUrlPreview'); if (box) { box.hidden = true; box.innerHTML = ''; box.classList.remove('is-bad'); }
  toast('已放进这一则 · 发布后直接显示，不上传云端');
}
function wireGalleryEvents() {
  const gi = $('#galleryInput');
  $('#galleryAddBtn')?.addEventListener('click', () => { if (!canManage()) return; openModal('galleryChooseModal'); });
  gi?.addEventListener('change', async () => { const fs = [...(gi.files || [])]; gi.value = ''; await handleGalleryFiles(fs); });
  $('#galleryChooseUpload')?.addEventListener('click', () => {
    closeModal('galleryChooseModal');
    gi?.click();
  });
  $('#galleryChooseUrl')?.addEventListener('click', () => {
    closeModal('galleryChooseModal');
    openModal('galleryUrlModal');
    setTimeout(() => { $('#galleryUrlInput')?.focus(); }, 320);
  });
  $('#galleryUrlInput')?.addEventListener('input', () => {
    clearTimeout(galleryUrlTimer);
    galleryUrlTimer = setTimeout(previewGalleryUrl, 260);
  });
  $('#galleryUrlForm')?.addEventListener('submit', handleGalleryUrlSubmit);
  $('#galleryUrlAutoBtn')?.addEventListener('click', () => { $('#galleryUrlFileInput')?.click(); });
  $('#galleryUrlFileInput')?.addEventListener('change', async () => {
    const fi = $('#galleryUrlFileInput');
    const f = fi && fi.files && fi.files[0];
    await handleGalleryUrlAutoFile(f);
  });
  $('#galleryUrlCopyBtn')?.addEventListener('click', async () => {
    const url = galleryAutoUrl || ($('#galleryUrlInput') && $('#galleryUrlInput').value);
    toast(await copyGalleryLink(url) ? '直链已复制，可直接发到别处显示' : '复制失败，请手动选中链接复制');
  });
  $('#galleryWall')?.addEventListener('click', async (e) => {
    const cp = e.target.closest('[data-copy-gallery]');
    if (cp) {
      e.stopPropagation();
      toast(await copyGalleryLink(cp.dataset.copyGallery) ? '图片直链已复制' : '复制失败，请手动复制图片地址');
      return;
    }
    const del = e.target.closest('[data-del-gallery]');
    if (del) {
      e.stopPropagation();
      const id = del.dataset.delGallery;
      if (!window.confirm('从相册里移除这一项吗？')) return;
      if (cloudEnabled && galleryRemote && isAdmin) {
        try {
          await removeGalleryItem(id);
          cloudGallery = cloudGallery.filter((g) => g.id !== id);
          renderGallery(); renderFileFold();
          toast('已从相册移除');
        } catch (err) { toast(err && err.message ? err.message : '移除失败，稍后再试'); }
      } else {
        localGallery = localGallery.filter((g) => g.id !== id);
        try { save(LS.gallery, localGallery); } catch (err) { /* ignore */ }
        renderGallery(); renderFileFold();
        toast('已从相册移除');
      }
      return;
    }
    const fig = e.target.closest('.gal-item[data-gidx]');
    if (fig) openLightbox(Number(fig.dataset.gidx));
  });
  $('#galleryWall')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const fig = e.target.closest('.gal-item[data-gidx]');
    if (!fig) return;
    e.preventDefault();
    openLightbox(Number(fig.dataset.gidx));
  });
}

/* ------------------------------- 立体个人档案夹（关于区） ------------------------------- */
function openFileFold() {
  const fold = $('#fileFold');
  if (!fold || fold.classList.contains('is-open')) return;
  const cover = $('#fileCover'), spread = $('#fileSpread'), close = $('#fileClose');
  fold.classList.add('is-open');
  if (cover) cover.setAttribute('aria-hidden', 'true');
  if (spread) spread.hidden = false;
  if (close) close.hidden = false;
  renderFileFold();
}
function closeFileFold() {
  const fold = $('#fileFold');
  if (!fold || !fold.classList.contains('is-open')) return;
  const cover = $('#fileCover'), spread = $('#fileSpread'), close = $('#fileClose');
  fold.classList.remove('is-open');
  if (cover) cover.removeAttribute('aria-hidden');
  if (spread) spread.hidden = true;
  if (close) close.hidden = true;
}
function fillFileForm() {
  const f = profileFile();
  const set = (sel, v) => { const el = $(sel); if (el) el.value = v; };
  set('#fileKickerInput', f.kicker);
  set('#fileSubInput', f.sub);
  set('#fileStampInput', f.stamp);
  set('#fileStillInput', f.tagline);
  set('#fileSkillsInput', f.skills.map((s) => s.note ? `${s.name} | ${s.note}` : s.name).join('\n'));
  set('#fileNoteInput', f.note);
  set('#fileQuoteInput', f.quote);
  set('#fileWelcomeInput', f.welcome);
}
function parseFileSkills(raw) {
  return String(raw || '').split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const [name, ...rest] = line.split(/\s*[|｜]\s*/);
    return { name: (name || '').trim().slice(0, 24), note: rest.join(' | ').trim().slice(0, 60) };
  }).filter((s) => s.name).slice(0, 6);
}
async function saveFileForm(e) {
  e.preventDefault();
  if (!canManage()) return;
  const obj = {
    kicker: ($('#fileKickerInput')?.value || '').trim() || DEFAULT_PROFILE_FILE.kicker,
    sub: ($('#fileSubInput')?.value || '').trim() || DEFAULT_PROFILE_FILE.sub,
    stamp: ($('#fileStampInput')?.value || '').trim() || DEFAULT_PROFILE_FILE.stamp,
    tagline: ($('#fileStillInput')?.value || '').trim() || DEFAULT_PROFILE_FILE.tagline,
    skillsTitle: DEFAULT_PROFILE_FILE.skillsTitle,
    skills: parseFileSkills($('#fileSkillsInput')?.value),
    note: ($('#fileNoteInput')?.value || '').trim() || DEFAULT_PROFILE_FILE.note,
    quote: ($('#fileQuoteInput')?.value || '').trim() || DEFAULT_PROFILE_FILE.quote,
    welcome: ($('#fileWelcomeInput')?.value || '').trim() || DEFAULT_PROFILE_FILE.welcome,
  };
  setNowMeta('file', JSON.stringify(obj));
  const btn = $('#fileSaveBtn');
  const label = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '保存中…'; }
  try {
    if (cloudEnabled) {
      const saved = await saveProfile(profile);
      profile = { ...DEFAULT_PROFILE, ...(saved || profile) };
    } else {
      try { save(LS.profile, profile); } catch (err) { /* ignore */ }
    }
    renderProfile();
    if ($('#settingsModal')?.classList.contains('open')) openSettings();
    closeModal('fileModal');
    openFileFold();
    toast('档案已更新，所有访客都会看到');
  } catch (err) {
    // 云端保存失败：本地先生效，提醒一下
    renderProfile();
    toast(err && err.message ? `云端没存上：${err.message}` : '云端没存上，先在本机生效了');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label || '保存档案'; }
  }
}
function wireFileFoldEvents() {
  const board = $('#fileBoard'), fold = $('#fileFold');
  if (!board || !fold) return;
  board.addEventListener('click', (e) => {
    if (e.target.closest('#fileClose')) { closeFileFold(); return; }
    if (e.target.closest('#fwMailBtn')) { openLetterModal('choices'); return; }
    if (e.target.closest('#fwEditBtn')) { if (!canManage()) return; fillFileForm(); openModal('fileModal'); return; }
    if (e.target.closest('.fw-spread')) return; // 翻开后点内容不收起
    if (fold.classList.contains('is-open')) closeFileFold(); else openFileFold();
  });
  board.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('button, a, input, textarea')) return;
    e.preventDefault();
    if (fold.classList.contains('is-open')) closeFileFold(); else openFileFold();
  });
  $('#fileForm')?.addEventListener('submit', saveFileForm);
  // 指针轻微 3D 倾斜（仅精确指针 + 非减弱动效）
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fine && !reduce) {
    let raf = 0;
    fold.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = board.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        fold.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`);
        fold.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`);
      });
    });
    fold.addEventListener('pointerleave', () => { fold.style.setProperty('--ry', '0deg'); fold.style.setProperty('--rx', '0deg'); });
  }
}

/* 供别处调用的「滚动到某区块并闪一下」 */
function jumpToSection(target, highlight) {
  const map = { whispers: 'whispers', gallery: 'gallery', journal: 'journal', about: 'about' };
  const id = map[target] || target;
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const flashSel = id === 'whispers' ? '#whisperRail' : (id === 'gallery' ? '#galleryWall' : null);
  const host = flashSel ? $(flashSel) : el;
  if (host) {
    host.classList.remove('is-jump');
    void host.offsetWidth;
    host.classList.add('is-jump');
    setTimeout(() => host.classList.remove('is-jump'), 2200);
  }
  return true;
}

function renderGallery() {
  const wall = $('#galleryWall');
  const empty = $('#galleryEmpty');
  if (!wall) return;
  const list = currentGallery();
  const admin = cloudEnabled && isAdmin && galleryRemote;
  if (empty) empty.hidden = list.length > 0;
  if (!list.length) { wall.innerHTML = ''; return; }
  wall.innerHTML = list.map((g, i) => {
    const type = galleryTypeOf(g);
    const tall = i % 5 === 0 || i % 5 === 3;
    const pic = type === 'video'
      ? `<video src="${esc(g.url)}"${g.poster ? ` poster="${esc(g.poster)}"` : ''} muted loop playsinline preload="metadata"></video><span class="gal-play" aria-hidden="true">▶</span>`
      : `<img src="${esc(g.url)}" alt="${esc(g.caption || '相册照片')}" loading="lazy" decoding="async" />`;
    return `<figure class="gal-item${tall ? ' is-tall' : ''}${type === 'video' ? ' is-video' : ''}" data-gidx="${i}" tabindex="0" role="button" aria-label="${type === 'video' ? '播放视频' : '查看大图'}：${esc(g.caption || '')}" style="--i:${i}">
      <div class="gal-inner">
        ${pic}
        <figcaption class="gal-cap"><span>${esc(g.caption || '')}</span><em>${esc(whisperDate({ createdAt: g.createdAt || g.created_at }))}</em></figcaption>
        ${type === 'gif' ? '<span class="gal-tag" aria-hidden="true">GIF</span>' : ''}
        ${admin ? `<button type="button" class="gal-copy" data-copy-gallery="${esc(g.url)}" aria-label="复制图片直链">复制直链</button><button type="button" class="gal-del" data-del-gallery="${esc(g.id)}" aria-label="从相册移除">移除 ×</button>` : ''}
      </div>
    </figure>`;
  }).join('');
}

/* ------------------------------- lightbox ------------------------------- */
function renderLightbox() {
  const stage = $('#lightboxStage');
  const item = lightboxList[lightboxIndex];
  if (!stage || !item) return;
  const type = galleryTypeOf(item);
  stage.innerHTML = type === 'video'
    ? `<video src="${esc(item.url)}"${item.poster ? ` poster="${esc(item.poster)}"` : ''} controls autoplay playsinline></video>`
    : `<img src="${esc(item.url)}" alt="${esc(item.caption || '')}" />`;
  const cap = $('#lightboxCap'); if (cap) cap.textContent = item.caption || '';
  const idx = $('#lightboxIdx'); if (idx) idx.textContent = `${String(lightboxIndex + 1).padStart(2, '0')} / ${String(lightboxList.length).padStart(2, '0')}`;
  const prev = $('#lightboxPrev'), next = $('#lightboxNext');
  if (prev) prev.disabled = lightboxIndex <= 0;
  if (next) next.disabled = lightboxIndex >= lightboxList.length - 1;
}
function openLightbox(index) {
  lightboxList = currentGallery();
  if (!lightboxList.length) return;
  lightboxIndex = clamp(index, 0, lightboxList.length - 1);
  renderLightbox();
  openModal('lightboxModal');
}
function stopLightboxMedia() {
  $$('#lightboxStage video').forEach((v) => { try { v.pause(); } catch (e) { /* ignore */ } });
  const stage = $('#lightboxStage'); if (stage) stage.innerHTML = '';
}
function lightboxStep(delta) {
  const next = clamp(lightboxIndex + delta, 0, lightboxList.length - 1);
  if (next === lightboxIndex) return;
  lightboxIndex = next;
  renderLightbox();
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
  renderYearGrid();          /* v31：这一年的颜色（365 格）跟着数据一起刷 */
  updateHeroStats();
  renderTicker();
  renderWhispers();
  renderGallery();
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
/* v28：嵌在主站 iframe 里时，告诉外层「阅读页已打开 / 已合上」，
   外层据此隐藏 journal 顶栏 —— 避免出现两层关闭键叠在一起 */
function notifyParentSheet(open) {
  try {
    if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'solarlog:sheet', open: !!open }, '*');
  } catch (e) { /* ignore */ }
}
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  resetCursorSpotlight();
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  if (id === 'detailModal') notifyParentSheet(true);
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
  if (id === 'lightboxModal') stopLightboxMedia();
  if (id === 'detailModal') { stopDetailMedia(); notifyParentSheet(false); if (deepLinkId(location.hash)) clearDeepLink(); }
  if (id === 'composeModal') { const aud = $('#musicPreviewAudio'); if (aud) { try { aud.pause(); } catch (e) { /* ignore */ } } }
  if (id === 'postMusicModal') { const aud = $('#pmAudioPreview'); if (aud) { try { aud.pause(); } catch (e) { /* ignore */ } } const a2 = $('#musicPreviewAudio'); if (a2) { try { a2.pause(); } catch (e) { /* ignore */ } } }
  if (!$$('.modal.open').length) document.body.classList.remove('no-scroll');
}
function closeAllModals() {
  stopLightboxMedia();
  stopDetailMedia();
  const aud = $('#musicPreviewAudio'); if (aud) { try { aud.pause(); } catch (e) { /* ignore */ } }
  $$('.modal.open').forEach((m) => { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); });
  document.body.classList.remove('no-scroll');
  notifyParentSheet(false);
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
  const attr = key === 'cmt' ? `data-cmt-like="${esc(id)}"` : (key === 'wsp' ? `data-wsp-like="${esc(id)}"` : `data-note-like="${esc(id)}"`);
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

/* ------------------------------- 阅读页：多媒体 + 唱片播放器 -------------------------------
 * v28：媒体渲染改由 openDetail 里的 renderReaderMedia() 负责（rd-* 命名），
 *      这里保留一个空的占位说明，避免旧引用。 */
function musicPlayerHTML(p, m, colors) {
  const mu = p.music;
  if (!mu || !mu.url) return '';
  const title = esc(mu.title || '此刻在听');
  const artist = esc(mu.artist || '');
  const cover = mu.cover ? esc(mu.cover) : '';
  return `<div class="vinyl-player" id="vinylPlayer" data-src="${esc(mu.url)}" style="--vp-1:${colors[0]};--vp-2:${colors[1]};--vp-3:${colors[2]};--vp-accent:${m.accent}">
    <div class="vp-disc-wrap" aria-hidden="true">
      <div class="vp-disc" style="${cover ? `background-image:url('${cover}')` : ''}">
        <span class="vp-sheen"></span>
        <span class="vp-label"><i></i></span>
      </div>
      <span class="vp-arm"></span>
    </div>
    <div class="vp-body">
      <div class="vp-head">
        <span class="vp-kicker">NOW PLAYING · 此刻在听</span>
        <button type="button" class="vp-play" id="vpToggle" aria-label="播放" aria-pressed="false">
          <svg class="vp-ico-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>
          <svg class="vp-ico-pause" viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="5.5" width="3.6" height="13" rx="1.2"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1.2"/></svg>
        </button>
      </div>
      <div class="vp-meta">
        <span class="vp-title" id="vpTitle">${title}</span>
        <span class="vp-artist">${artist || '也许是一首很旧的歌'}</span>
      </div>
      <div class="vp-bar-row">
        <span class="vp-time" id="vpCur">0:00</span>
        <input type="range" class="vp-seek" id="vpSeek" min="0" max="1000" value="0" step="1" aria-label="播放进度" />
        <span class="vp-time" id="vpDur">0:00</span>
      </div>
      <audio id="vpAudio" preload="metadata"></audio>
    </div>
  </div>`;
}
function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec), mm = Math.floor(s / 60), ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}
function stopVinylPlayer() {
  const aud = $('#vpAudio');
  if (aud) { try { aud.pause(); } catch (e) { /* ignore */ } }
  if (activeAudioEl && activeAudioEl !== aud) { try { activeAudioEl.pause(); } catch (e) { /* ignore */ } }
  activeAudioEl = null;
  const player = $('#vinylPlayer');
  if (player) player.classList.remove('is-playing');
  const tg = $('#vpToggle'); if (tg) { tg.setAttribute('aria-pressed', 'false'); tg.setAttribute('aria-label', '播放'); }
}
function stopDetailMedia() {
  stopVinylPlayer();
  $$('#detailContent video').forEach((v) => { try { v.pause(); } catch (e) { /* ignore */ } });
}
function wireVinylPlayer() {
  const player = $('#vinylPlayer');
  if (!player) return;
  const aud = $('#vpAudio');
  const toggle = $('#vpToggle');
  const seek = $('#vpSeek');
  const cur = $('#vpCur');
  const dur = $('#vpDur');
  if (!aud || !toggle) return;
  const src = player.dataset.src || '';
  if (src) aud.src = src;
  const sync = () => {
    const playing = !aud.paused && !aud.ended;
    player.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.setAttribute('aria-label', playing ? '暂停' : '播放');
  };
  toggle.addEventListener('click', async () => {
    if (!aud.src) { toast('这首歌还没加载出来，稍后再试'); return; }
    if (aud.paused) {
      if (activeAudioEl && activeAudioEl !== aud) { try { activeAudioEl.pause(); } catch (e) { /* ignore */ } }
      activeAudioEl = aud;
      try {
        await aud.play();
        toast('♪ 正在播放这一则的歌');
      } catch (e) {
        toast('浏览器拦住了自动播放，再点一下唱片试试');
      }
    } else {
      aud.pause();
    }
    sync();
  });
  aud.addEventListener('play', () => { if (activeAudioEl && activeAudioEl !== aud) { try { activeAudioEl.pause(); } catch (e) { /* ignore */ } } activeAudioEl = aud; sync(); });
  aud.addEventListener('pause', sync);
  aud.addEventListener('ended', () => { sync(); if (seek) seek.value = '0'; });
  aud.addEventListener('loadedmetadata', () => {
    if (dur) dur.textContent = fmtTime(aud.duration);
  });
  aud.addEventListener('timeupdate', () => {
    if (cur) cur.textContent = fmtTime(aud.currentTime);
    if (seek && aud.duration && Number.isFinite(aud.duration)) {
      seek.value = String(Math.round((aud.currentTime / aud.duration) * 1000));
      seek.style.setProperty('--p', `${Math.round((aud.currentTime / aud.duration) * 100)}%`);
    }
  });
  seek?.addEventListener('input', () => {
    if (!aud.duration || !Number.isFinite(aud.duration)) return;
    aud.currentTime = (Number(seek.value) / 1000) * aud.duration;
  });
  aud.addEventListener('error', () => {
    player.classList.add('is-broken');
    const t = $('#vpTitle'); if (t) t.textContent = '这首歌暂时加载不了';
  });
}
/* ==========================================================================
   v20 · 发布后追加 / 更换配乐（传文件自动解析直链，或者贴外链）
   ========================================================================== */
let pmPostId = null;
let pmFile = null;
let pmUploadedUrl = '';
let pmObjectUrl = '';
let pmToken = 0;

function pmSetStatus(text, show) {
  const el = $('#pmStatus');
  if (!el) return;
  el.hidden = !text;
  el.textContent = text || '';
  void show;
}
function pmSyncPreview() {
  const titleEl = $('#pmPreviewTitle');
  const prev = $('#pmPreview');
  const aud = $('#pmAudioPreview');
  const typed = ($('#pmTitle')?.value || '').trim();
  const urlInput = ($('#pmAudioUrl')?.value || '').trim();
  const url = /^https?:\/\//i.test(urlInput) ? urlInput : '';
  const src = url || pmObjectUrl || pmUploadedUrl || '';
  if (titleEl) titleEl.textContent = typed || (pmFile && pmFile.name ? pmFile.name.replace(/\.[a-z0-9]{2,5}$/i, '') : '') || '此刻在听';
  if (prev) prev.hidden = !(url || pmUploadedUrl || pmObjectUrl || typed);
  if (aud) {
    const want = src;
    if (want && aud.getAttribute('data-src') !== want) {
      aud.setAttribute('data-src', want);
      try { aud.src = want; aud.load(); } catch (e) { /* ignore */ }
    } else if (!want) {
      aud.removeAttribute('data-src');
      try { aud.pause(); aud.removeAttribute('src'); } catch (e) { /* ignore */ }
    }
  }
}
function pmReset() {
  pmPostId = null; pmFile = null; pmUploadedUrl = ''; pmToken++;
  if (pmObjectUrl) { try { URL.revokeObjectURL(pmObjectUrl); } catch (e) { /* ignore */ } }
  pmObjectUrl = '';
  const f = $('#pmAudioFile'); if (f) f.value = '';
  const t = $('#pmTitle'); if (t) t.value = '';
  const u = $('#pmAudioUrl'); if (u) u.value = '';
  const n = $('#pmFileName'); if (n) n.textContent = '还没有选音频';
  const aud = $('#pmAudioPreview'); if (aud) { try { aud.pause(); } catch (e) { /* ignore */ } aud.removeAttribute('src'); aud.removeAttribute('data-src'); }
  const prev = $('#pmPreview'); if (prev) prev.hidden = true;
  pmSetStatus('', false);
}
function openPostMusicModal(postId) {
  const p = allPosts().find((x) => x.id === postId);
  if (!p) return;
  stopDetailMedia();
  pmReset();
  pmPostId = postId;
  const hid = $('#pmPostId'); if (hid) hid.value = postId;
  const t = $('#pmTitle');
  const mu = p.music || {};
  if (t) t.value = [mu.title, mu.artist].filter(Boolean).join(' - ');
  const u = $('#pmAudioUrl');
  if (u && mu.url && /^https?:\/\//i.test(mu.url)) {
    u.value = mu.url;
    pmUploadedUrl = mu.url;
    pmSetStatus('当前这一则已经有配乐，可以重新选文件或改外链', true);
  } else if (mu.url) {
    pmSetStatus('当前配乐是本地模式生成的临时链接，建议重新选一个音频或贴外链', true);
  }
  pmSyncPreview();
  openModal('postMusicModal');
  setTimeout(() => { if (matchMedia('(min-width: 1024px)').matches) $('#pmTitle')?.focus(); }, 320);
}
async function pmSave(e) {
  e.preventDefault();
  if (!pmPostId) return;
  const btn = $('#pmSaveBtn');
  const label = btn ? btn.textContent : '';
  const typed = ($('#pmTitle')?.value || '').trim();
  const urlInput = ($('#pmAudioUrl')?.value || '').trim();
  const externalUrl = /^https?:\/\//i.test(urlInput) ? urlInput : '';
  const p = allPosts().find((x) => x.id === pmPostId);
  if (!p) return;
  const musicTitle = typed || (pmFile && pmFile.name ? pmFile.name.replace(/\.[a-z0-9]{2,5}$/i, '') : '') || (p.music && p.music.title) || '此刻在听';
  if (!externalUrl && !pmFile && !pmUploadedUrl) { toast('先选一个音频文件，或者贴一条外链'); return; }
  let musicUrl = externalUrl || pmUploadedUrl || '';
  const token = ++pmToken;
  if (btn) { btn.disabled = true; btn.textContent = '正在保存…'; }
  try {
    if (!musicUrl && pmFile) {
      // 弹窗里选的文件还没上传（或者之前上传失败）：在现场上传并解析直链
      pmSetStatus('正在上传音频并解析直链…', true);
      musicUrl = await uploadAudio(pmFile, `music/${pmPostId}-${Date.now().toString(36)}`);
    }
    if (token !== pmToken) return;
    if (cloudEnabled) {
      const before = p.music && p.music.url ? p.music.url : '';
      const saved = await updatePost(pmPostId, { music: { title: musicTitle, artist: '', url: musicUrl, cover: p.music && p.music.cover ? p.music.cover : '' } });
      const i = cloudPosts.findIndex((x) => x.id === saved.id);
      if (i >= 0) cloudPosts[i] = { ...cloudPosts[i], ...saved };
      // 换歌的时候，顺手删掉旧的那段还在 Storage 里的音频（外链不动）
      const marker = '/storage/v1/object/public/photos/';
      if (before && before !== musicUrl && before.includes(marker)) {
        try { /* 旧音频在桶里，删除非必须，保留即可 */ } catch (e2) { /* ignore */ }
      }
    } else {
      const old = pmObjectUrl;
      const localUrl = (!externalUrl && pmFile) ? URL.createObjectURL(pmFile) : musicUrl;
      userPosts = userPosts.map((x) => x.id === pmPostId ? { ...x, music: { title: musicTitle, artist: '', url: localUrl, cover: '' } } : x);
      save(LS.posts, userPosts);
      if (old) { try { URL.revokeObjectURL(old); } catch (e2) { /* ignore */ } }
    }
    closeModal('postMusicModal');
    renderPostsUI(false);
    if (currentDetailId === pmPostId) openDetail(pmPostId);
    toast('配乐已保存 · 访客读到这一则会看到黑胶播放器');
  } catch (err) {
    pmSetStatus((err && err.message ? err.message : '配乐保存失败') + '，可以再试一次', true);
    toast(err && err.message ? err.message : '配乐保存失败，稍后再试');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label || '保存配乐'; }
  }
}
async function pmRemove() {
  if (!pmPostId) return;
  const id = pmPostId;
  const btn = $('#pmRemoveBtn');
  if (btn) btn.disabled = true;
  try {
    if (cloudEnabled) {
      const saved = await updatePost(id, { music: {} });
      const i = cloudPosts.findIndex((x) => x.id === saved.id);
      if (i >= 0) cloudPosts[i] = { ...cloudPosts[i], ...saved };
    } else {
      userPosts = userPosts.map((x) => x.id === id ? { ...x, music: null } : x);
      save(LS.posts, userPosts);
    }
    closeModal('postMusicModal');
    renderPostsUI(false);
    if (currentDetailId === id) openDetail(id);
    toast('已移除这一则的配乐');
  } catch (err) {
    pmSetStatus(err && err.message ? err.message : '移除失败', true);
  } finally {
    if (btn) btn.disabled = false;
  }
}
function wirePostMusicModal() {
  $('#postMusicForm')?.addEventListener('submit', pmSave);
  $('#pmRemoveBtn')?.addEventListener('click', pmRemove);
  $('#pmTitle')?.addEventListener('input', pmSyncPreview);
  $('#pmAudioUrl')?.addEventListener('input', pmSyncPreview);
  $('#pmAudioFile')?.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_AUDIO_MB * 1024 * 1024) { toast(`音频超过 ${MAX_AUDIO_MB}MB 了，换一段小一点的吧`); return; }
    if (pmObjectUrl) { try { URL.revokeObjectURL(pmObjectUrl); } catch (err) { /* ignore */ } }
    pmFile = f; pmUploadedUrl = '';
    pmObjectUrl = URL.createObjectURL(f);
    const urlEl = $('#pmAudioUrl'); if (urlEl) urlEl.value = '';
    const n = $('#pmFileName'); if (n) n.textContent = f.name || '已选音频';
    pmSetStatus('已选音频 · 保存时会自动上传并解析成公开直链', true);
    pmSyncPreview();
  });
  // 点开粘贴直链的时候清掉本地文件（以最后一次输入为准）
  $('#pmAudioUrl')?.addEventListener('change', () => {
    const url = ($('#pmAudioUrl')?.value || '').trim();
    if (/^https?:\/\//i.test(url) && pmFile) {
      pmFile = null; pmUploadedUrl = '';
      if (pmObjectUrl) { try { URL.revokeObjectURL(pmObjectUrl); } catch (err) { /* ignore */ } }
      pmObjectUrl = '';
      const n = $('#pmFileName'); if (n) n.textContent = '还没有选音频';
      pmSyncPreview();
    }
  });
}

/* ==========================================================================
 * v28 · 阅读页（#detailModal）—— 纸上杂志 / 手机纸卡 / 多图与视频
 * --------------------------------------------------------------------------
 * 结构与 class 全部 rd-* 前缀，样式见 style.css 末尾 v28 段。
 * 数据：postMediaList(p) → [{url,type,poster,w,h}]
 * 状态：rd-plate 上挂 is-tall / is-bright / is-multi / is-textonly
 * ========================================================================== */

/* 把主题里的颜色变体压进一个 palette 对象，供阅读页内联使用 */
function readerPalette(m, colors) {
  return {
    accent: m.accent, soft: m.soft,
    c1: colors[0], c2: colors[1], c3: colors[2],
    sky1: m.sky[0], sky2: m.sky[1], sky3: m.sky[2],
  };
}

/* 画布测平均亮度：判「亮图」（>178 走纸色柔化，避免微信截图那种荧光块刺眼）。
   跨域图 getImageData 会抛异常 → 回退到上传时预算的 lum / 默认 120。 */
function readerLumOf(it, done) {
  if (it.type !== 'image') { done(120); return; }
  if (Number.isFinite(it.lum)) { done(it.lum); return; }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  let settled = false;
  const finish = (v) => { if (settled) return; settled = true; done(v); };
  const timer = setTimeout(() => finish(it.w ? 120 : 120), 2500);
  img.onload = () => {
    clearTimeout(timer);
    try {
      const c = document.createElement('canvas'); c.width = 24; c.height = 24;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, 24, 24);
      const dat = g.getImageData(0, 0, 24, 24).data;
      let sum = 0;
      for (let i = 0; i < dat.length; i += 4) sum += dat[i] * 0.2126 + dat[i + 1] * 0.7152 + dat[i + 2] * 0.0722;
      finish(sum / (dat.length / 4));
    } catch (e) { finish(120); }
  };
  img.onerror = () => { clearTimeout(timer); finish(120); };
  img.src = it.url;
}

/* 媒体区：单图 / 多图 / 单视频 / 图+视频混合 / 纯文字 */
function renderReaderMedia(host, post, state) {
  const list = postMediaList(post);
  const plate = host.querySelector('#rdPlate');
  const box = host.querySelector('#rdMedia');
  const cap = host.querySelector('#rdCap');
  if (!plate || !box) return;
  box.innerHTML = '';
  plate.classList.remove('is-tall', 'is-bright', 'is-textonly', 'is-multi');
  host.querySelectorAll('.rd-textonly').forEach((n) => n.remove());

  if (!list.length) {
    plate.classList.add('is-textonly');
    box.hidden = true;
    if (cap) cap.hidden = true;
    const d = document.createElement('div');
    d.className = 'rd-textonly';
    const sub1 = document.createElement('span'); sub1.className = 'sub'; sub1.textContent = `NO.${state.no} · TODAY`;
    const big = document.createElement('div'); big.className = 'big'; big.textContent = state.m.name;
    const line = document.createElement('div'); line.className = 'line';
    const sub2 = document.createElement('span'); sub2.className = 'sub'; sub2.textContent = `${state.date.y}.${state.date.md} · ${WEEKDAY_CN[state.date.wd] || ''}`;
    d.append(sub1, big, line, sub2);
    plate.insertBefore(d, plate.firstChild);
    return;
  }
  box.hidden = false;
  if (cap) cap.hidden = false;

  const cur = Math.max(0, Math.min(list.length - 1, state.cur || 0));
  state.cur = cur;
  const it = list[cur];

  if (list.length > 1) plate.classList.add('is-multi');
  if (list.length === 1 && it.type === 'image') {
    if ((it.w || 1) / (it.h || 1) < 0.92) plate.classList.add('is-tall');
    const useLum = Number.isFinite(it.lum) ? it.lum : null;
    if (useLum != null && useLum > 178) plate.classList.add('is-bright');
    else if (useLum == null) readerLumOf(it, (avg) => { if (avg > 178) plate.classList.add('is-bright'); });
  }

  const shot = document.createElement('div');
  shot.className = 'rd-shot';
  const stage = document.createElement('div');
  stage.className = 'rd-stage';
  stage.setAttribute('data-rm-stage', '');
  if (it.type === 'video') {
    stage.innerHTML = `<video class="rm-video" src="${esc(it.url)}"${it.poster ? ` poster="${esc(it.poster)}"` : ''} controls playsinline preload="metadata"></video>`;
  } else {
    stage.innerHTML = `<img src="${esc(it.url)}" alt="${esc(post.title)}">`;
  }
  shot.appendChild(stage);

  if (list.length > 1) {
    const c = document.createElement('span');
    c.className = 'rd-counter';
    c.textContent = `${cur + 1} / ${list.length}`;
    shot.appendChild(c);
  }
  if (it.type === 'video') {
    const b = document.createElement('span');
    b.className = 'rd-kindbadge';
    b.textContent = '▶ 视频';
    shot.appendChild(b);
  }
  box.appendChild(shot);

  if (list.length > 1) {
    const thumbs = document.createElement('div');
    thumbs.className = 'rd-thumbs';
    thumbs.setAttribute('role', 'group');
    thumbs.setAttribute('aria-label', '切换画面');
    list.forEach((m, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rd-thumb' + (i === cur ? ' is-on' : '') + (m.type === 'video' ? ' is-video' : '');
      b.setAttribute('data-rm-to', String(i));
      b.setAttribute('aria-label', `第 ${i + 1} 个画面${m.type === 'video' ? '（视频）' : ''}`);
      b.setAttribute('aria-pressed', String(i === cur));
      if (m.type === 'video') {
        b.innerHTML = `<img src="${esc(m.poster || m.url)}" alt=""><span class="rd-play" aria-hidden="true">▶</span>`;
      } else {
        b.innerHTML = `<img src="${esc(m.url)}" alt="" loading="lazy">`;
      }
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (i === cur) return;
        /* 切走前先暂停正在播放的视频，避免后台出声 */
        box.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch (err) { /* ignore */ } });
        state.cur = i;
        renderReaderMedia(host, post, state);
      });
      thumbs.appendChild(b);
    });
    box.appendChild(thumbs);
  }
  box.dataset.rmCount = String(list.length);
  box.dataset.rmCurrent = String(cur);
}

/* 翻到相邻的一页：纸页轻轻一沉再换内容 */
let flipTimer = 0;
function flipTo(id) {
  const wrap = $('.rd-wrap');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const modal = $('#detailModal');
  const go = () => {
    if (modal) modal.classList.remove('is-flipping');
    openDetail(id);
  };
  if (!wrap || reduce) { go(); return; }
  clearTimeout(flipTimer);
  if (modal) modal.classList.add('is-flipping');
  flipTimer = setTimeout(go, 200);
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
  stopDetailMedia();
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
  const pal = readerPalette(m, colors);
  const musicPlayer = musicPlayerHTML(p, m, colors);
  const list = postMediaList(p);
  const singleTall = list.length === 1 && list[0].type === 'image' && ((list[0].w || 1) / (list[0].h || 1) < 0.92);
  const singleBright = list.length === 1 && list[0].type === 'image' && singleTall === false && Number.isFinite(list[0].lum) && list[0].lum > 178;

  const html = `<div class="rd" id="bookScene" style="--c1:${pal.c1};--c2:${pal.c2};--c3:${pal.c3};--mood-c:${pal.accent};--mood-color:${pal.accent};--mood-soft:${pal.soft};--sky-1:${pal.sky1};--sky-2:${pal.sky2};--sky-3:${pal.sky3}">
  <div class="rd-beam" aria-hidden="true"></div>
  <div class="rd-grain" aria-hidden="true"></div>

  <header class="rd-top" id="rdTop">
    <div class="rd-brand"><i aria-hidden="true"></i><span><b>日长</b>&nbsp;· SOLARLOG</span></div>
    <div class="rd-topr">
      <span class="rd-pager" id="rdPager">${String(idx + 1).padStart(2, '0')} / ${String(posts.length).padStart(2, '0')}</span>
      <button class="rd-share" id="rdShare" type="button" aria-label="复制这一则的链接" title="复制这一则的链接">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a4.2 4.2 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1.2 1.2"/><path d="M14 11a4.2 4.2 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1.2-1.2"/></svg>
      </button>
      <button class="rd-x" id="rdClose" type="button" aria-label="合上这一页" data-close="detailModal">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
  </header>

  <div class="rd-wrap" id="rdWrap">
    <article class="rd-sheet" id="rdSheet" data-age-at="${esc(p.date || '')}">
      <i class="rd-edge" aria-hidden="true"></i>
      <i class="rd-fold fold-desk" aria-hidden="true"></i>

      <div class="rd-spread">
        <aside class="rd-plate${singleTall ? ' is-tall' : ''}${singleBright ? ' is-bright' : ''}" id="rdPlate">
          <div class="rd-media" id="rdMedia"></div>
          <div class="rd-cap" id="rdCap">
            <span class="rd-no">NO.${no}</span>
            <span class="rd-mood"><i></i><b>${esc(m.name)} · ${esc(m.en)}</b></span>
          </div>
          ${musicPlayer}
        </aside>

        <div class="rd-text" id="rdText">
          <i class="rd-fold-mob" aria-hidden="true"></i>
          <div class="rd-kicker"><span class="dot"></span><span>NO.${no}</span><span class="sep">/</span><span>${d.key} ${WEEKDAY_CN[d.wd] || ''}</span><span class="sep">/</span><span>${d.hm}</span></div>
          <h1 class="rd-title">${esc(p.title)}</h1>
          <div class="rd-meta">
            <span>${d.y}.${d.md} ${WEEKDAY_CN[d.wd] || ''} ${d.hm}</span>
            <span>${esc(p.place || '日常')}</span>
            <span>约 ${readMin} 分钟</span>
            <span>${p.sample ? '示例日常' : '我的日常'}</span>
          </div>
          <div class="rd-prose" id="rdProse">${String(p.body || '').split(/\n+/).filter((t) => t.trim()).map((t) => `<p>${esc(t)}</p>`).join('')}</div>
          <div class="rd-pal">
            <span class="sw" aria-hidden="true"><i style="background:${pal.c1}"></i><i style="background:${pal.c2}"></i><i style="background:${pal.c3}"></i></span>
            <span class="txt">这一天留下的三种颜色 · ${colors.map((c) => String(c).toUpperCase()).join(' / ')}</span>
          </div>
          ${rel ? `<button type="button" class="rd-related" data-open="${esc(rel.id)}"><span>${rel.mood === p.mood ? '拾到同一种天气的另一天' : '再读一则别的日子'}<br /><strong>${esc(rel.title)}</strong></span><span class="ar">→</span></button>` : ''}

          <div class="rd-nav">
            <button class="rd-nbtn prev" id="bookPrev" type="button"${newer ? '' : ' disabled'}><span class="ar">←</span> 较新的一则</button>
            <button class="rd-nbtn next" id="bookNext" type="button"${older ? '' : ' disabled'}>较早的一则 <span class="ar">→</span></button>
          </div>

          <div class="rd-rx" id="rxRow" role="group" aria-label="给这一则一点回应">${reactionsHTML(id)}</div>

          <section class="rd-cm" id="readerComments" aria-label="评论">
            <div class="rd-cm-head">
              <h3>评论 <span id="commentCount">${cCount}</span></h3>
              <span class="rd-hint">${cloudEnabled ? '无需登录 · 任意昵称 · 实时同步' : '无需登录 · 任意昵称'}</span>
            </div>
            <div class="rd-cm-list" id="commentList">${commentsHTML(id)}</div>
            <form class="rd-cmf" id="commentForm" autocomplete="off">
              <div class="rd-name-row comment-name-row">
                <input type="text" id="commentName" maxlength="24" placeholder="你的名字（随便写一个）" aria-label="你的名字" value="${esc(guestName)}" />
                <span class="comment-name-label">${guestName ? '会记住这个名字，下次不用再填' : '留个名字吧，会被这台设备记住'}</span>
              </div>
              <div id="commentIdentityHost">${identityHTML()}</div>
              <textarea id="commentBody" rows="3" maxlength="300" placeholder="想对这一天说点什么……" aria-label="评论内容" required></textarea>
              <div class="rd-cmf-foot comment-foot">
                <span class="rd-note comment-hint">${cloudEnabled ? '发表后所有人都会实时看到 · 最多 300 字' : '保存在本机浏览器'}</span>
                <button type="submit" class="rd-send" id="commentSubmit">发表评论</button>
              </div>
            </form>
          </section>

          <div class="rd-tools">
            ${(!p.sample && (cloudEnabled ? isAdmin : true)) ? `<button type="button" class="rd-music-add" id="detailMusicBtn">${p.music && p.music.url ? '更换配乐 ♪' : '＋ 配乐'}</button>` : ''}
            ${canDelete ? `<button type="button" class="rd-del" id="detailDelete">${p.sample ? (cloudEnabled && isAdmin ? '移除全部示例（全站）' : '隐藏这则示例') : '删除这则日常'}</button>` : ''}
          </div>

          ${ticketHTML(p, no, d, m)}

          <div class="rd-end" aria-hidden="true"><i></i><span>THE END · 明天见</span><i></i></div>
        </div>
      </div>
    </article>
  </div>
</div>`;

  const content = $('#detailContent');
  content.innerHTML = html;
  currentDetailId = id;
  markRead(id);                  /* v33：读过这一则 */
  openModal('detailModal');

  // 媒体 + 状态
  const state = { cur: 0, no, date: d, m };
  const rd = content.querySelector('#bookScene');
  paintPaperAges(rd);            /* v30：阅读页的纸也按日期做旧（今天新纸 → 越旧越黄） */
  renderReaderMedia(rd, p, state);
  wireTicket(p);                 /* v31：日子票根（可撕存根 → 票夹） */
  wireShare(p);                  /* v34：复制这一则的链接（#d=id） */
  wireReaderSwipe();             /* v34：触屏左右滑 → 上一则 / 下一则（每次重建 #rdWrap 后都要重绑） */

  // 底部翻页（隐藏的 #bookBar 不再使用，保留节点只是为了兼容旧样式/测试）
  const bar = $('#bookBar');
  if (bar) bar.hidden = true;

  // 翻页按钮
  const bp = $('#bookPrev'); const bn = $('#bookNext');
  if (bp) bp.onclick = () => { if (newer) flipTo(newer.id); };
  if (bn) bn.onclick = () => { if (older) flipTo(older.id); };

  // 阅读进度条（贴在弹窗顶部，跟着 .reader-sheet 的滚动）
  const sheet = $('#detailModal .reader-sheet');
  const prog = $('#readerProgress');
  if (prog) {
    prog.style.width = '0%';
    const onScroll = () => {
      if (!sheet) return;
      const max = sheet.scrollHeight - sheet.clientHeight;
      prog.style.width = `${max > 0 ? Math.min(100, Math.round((sheet.scrollTop / max) * 100)) : 100}%`;
    };
    if (sheet) { sheet.onscroll = onScroll; sheet.scrollTop = 0; }
    onScroll();
  }

  // 关闭键：优先直接关弹窗（嵌在主站 iframe 里时也通知外层）
  const closeBtn = $('#rdClose');
  if (closeBtn) closeBtn.onclick = (e) => { e.preventDefault(); closeModal('detailModal'); };

  $('#detailDelete')?.addEventListener('click', () => deletePost(id));
  $('#detailMusicBtn')?.addEventListener('click', () => openPostMusicModal(id));
  wireVinylPlayer();
  $('#commentForm')?.addEventListener('submit', submitComment);
  $('#rxRow')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rx]');
    if (b) onLikeClick(b.dataset.rx, b);
  });
  // 载入后若图片比例/亮度与预判不同，再校一次（无 lum 的旧数据）
  const plateEl = rd.querySelector('#rdPlate');
  const listNow = postMediaList(p);
  if (listNow.length === 1 && listNow[0].type === 'image') {
    const im = rd.querySelector('.rd-stage img');
    if (im && im.complete && im.naturalWidth) {
      if (im.naturalWidth / im.naturalHeight < 0.92) plateEl.classList.add('is-tall');
    }
  }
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
let composeColors = null;
const MAX_MEDIA_ITEMS = 9;
const MAX_VIDEO_MB = 30;
const MAX_GIF_MB = 10;
const MAX_AUDIO_MB = 12;

function renderComposeMoods() {
  buildMoodPicker($('#composeMoods'), composeMood, (key) => {
    composeMood = key;
    renderComposeMoods();
    updatePreview();
  });
}

/* 第一项媒体的预览图：图片/动图用自身，视频用封面帧（没有就露出天气底色） */
function mediaPreviewSrc(item) {
  if (!item) return '';
  if (item.kind === 'video') return item.poster || item.url || '';
  return item.dataUrl || item.objectUrl || item.url || '';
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
  const first = composeMediaItems[0];
  const src = mediaPreviewSrc(first);
  if (first && src) {
    pImg.src = src; pImg.hidden = false; pSky.style.display = 'none';
    pImg.classList.toggle('is-video', first.kind === 'video');
  } else {
    pImg.hidden = true; pImg.removeAttribute('src'); pSky.style.display = 'flex';
  }
  const pm = $('#previewMedia');
  if (pm) pm.classList.toggle('has-multi', composeMediaItems.length > 1);
}

function resetCompose() {
  composeMood = todayMood; composeColors = null;
  composeMediaItems.forEach((it) => { if (it.objectUrl) { try { URL.revokeObjectURL(it.objectUrl); } catch (e) { /* ignore */ } } });
  composeMediaItems = [];
  clearComposeMusic();
  $('#postTitle').value = ''; $('#postBody').value = ''; $('#postPlace').value = '';
  $('#postDate').value = nowInputValue();
  const fi = $('#photoInput'); if (fi) fi.value = '';
  renderComposeMedia();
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

/* ------------------------------- 多文件媒体（照片 / 动图 / 视频） ------------------------------- */
function mediaId() { return 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); }

function renderComposeMedia() {
  const grid = $('#mediaGrid');
  const empty = $('#uploadEmpty');
  const wrap = $('#uploadPreview');
  if (!grid) return;
  const list = composeMediaItems;
  if (empty) empty.hidden = list.length > 0;
  if (wrap) wrap.hidden = list.length === 0;
  grid.innerHTML = list.map((it, i) => {
    const src = it.kind === 'video' ? (it.poster || it.url || '') : (it.dataUrl || it.objectUrl || it.url || '');
    const badge = it.kind === 'video' ? '▶ 视频' : (it.kind === 'gif' ? 'GIF' : (it.kind === 'audio' ? '♪ 音频' : '照片'));
    const thumb = it.kind === 'audio'
      ? `<span class="mg-audio" aria-hidden="true">♪</span>`
      : (it.kind === 'video' && !src)
        ? `<span class="mg-video-ph" aria-hidden="true">▶</span>`
        : `<img src="${esc(src)}" alt="" />`;
    return `<figure class="mg-item${i === 0 ? ' is-first' : ''}${it.kind === 'video' ? ' is-video' : ''}" data-mid="${esc(it.id)}" style="--i:${i}">
      ${thumb}
      <span class="mg-badge">${badge}</span>
      ${i === 0 ? '<span class="mg-cover">封面</span>' : `<button type="button" class="mg-up" data-mg-move="-1" aria-label="前移一位">←</button>`}
      ${i > 1 ? `<button type="button" class="mg-down" data-mg-move="1" aria-label="后移一位">→</button>` : ''}
      <button type="button" class="mg-del" data-mg-del="${esc(it.id)}" aria-label="移除这项媒体">×</button>
      <figcaption class="mg-name">${esc(it.name || '')}</figcaption>
    </figure>`;
  }).join('');
}

function addComposeImageFile(file, index) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        // v20: 保留原始比例（只等比缩，不裁切）；同时记录原始宽高供卡片不等比铺排
        const max = 1400;
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#f2ede3'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let data = c.toDataURL('image/jpeg', 0.82);
        if (data.length > 900000) data = c.toDataURL('image/jpeg', 0.68);
        const item = { id: mediaId(), kind: 'image', name: file.name || `photo-${index + 1}.jpg`, dataUrl: data, size: data.length, mime: 'image/jpeg', natW: img.naturalWidth || w, natH: img.naturalHeight || h };
        if (index === 0) {
          const palette = extractPalette(c);
          if (palette && palette.length === 3) composeColors = palette;
        }
        composeMediaItems.push(item);
        resolve(item);
      } catch (e) {
        toast('这张图片处理失败了，换一张试试');
        resolve(null);
      } finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('这张图片打不开，换一张试试'); resolve(null); };
    img.src = url;
  });
}

/* 视频封面：把第一帧画到 canvas（失败就留空，用天气底色兜底） */
function grabVideoPoster(url) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.crossOrigin = 'anonymous';
    const timer = setTimeout(() => finish(''), 2600);
    v.onloadeddata = () => {
      try {
        const w = 720, h = Math.max(1, Math.round(w * (v.videoHeight || 9) / (v.videoWidth || 16)));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(v, 0, 0, w, h);
        const data = c.toDataURL('image/jpeg', 0.72);
        clearTimeout(timer); finish(data);
      } catch (e) { clearTimeout(timer); finish(''); }
    };
    v.onerror = () => { clearTimeout(timer); finish(''); };
    v.src = url;
  });
}

/* v20: 读取视频 / 动图的原始宽高（用于保留原始比例）与视频首帧海报 + 时长 */
function probeVideoMeta(url) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'metadata';
    const timer = setTimeout(() => finish({ w: 0, h: 0, poster: '', duration: 0 }), 2600);
    v.onloadeddata = () => {
      try {
        const w = v.videoWidth || 0, h = v.videoHeight || 0;
        let poster = '';
        if (w && h) {
          const pw = 720, ph = Math.max(1, Math.round(pw * h / w));
          const c = document.createElement('canvas'); c.width = pw; c.height = ph;
          c.getContext('2d').drawImage(v, 0, 0, pw, ph);
          poster = c.toDataURL('image/jpeg', 0.72);
        }
        clearTimeout(timer);
        finish({ w, h, poster, duration: Number.isFinite(v.duration) ? v.duration : 0 });
      } catch (e) { clearTimeout(timer); finish({ w: v.videoWidth || 0, h: v.videoHeight || 0, poster: '', duration: 0 }); }
    };
    v.onerror = () => { clearTimeout(timer); finish({ w: 0, h: 0, poster: '', duration: 0 }); };
    try { v.crossOrigin = 'anonymous'; } catch (e) { /* ignore */ }
    v.src = url;
  });
}
/* v20: 动图原始宽高（用于卡片按原始比例显示） */
function probeImageSize(url) {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve({ w: 0, h: 0 }), 2000);
    img.onload = () => { clearTimeout(timer); resolve({ w: img.naturalWidth || 0, h: img.naturalHeight || 0 }); };
    img.onerror = () => { clearTimeout(timer); resolve({ w: 0, h: 0 }); };
    img.src = url;
  });
}
/* v20: 按文件名判断音频（有些浏览器给 m4a/ogg 的 type 是空或是 video/*） */
function isAudioName(name) {
  return /\.(mp3|m4a|aac|ogg|oga|wav|weba|flac|opus|m4b|mpeg|mpga|webm)$/i.test(String(name || ''));
}
function guessAudioMime(file) {
  const name = String((file && file.name) || '');
  const m = name.match(/\.([a-z0-9]+)$/i);
  const ext = m ? m[1].toLowerCase() : '';
  if (ext === 'm4a' || ext === 'm4b' || ext === 'mp4') return 'audio/mp4';
  if (ext === 'mp3' || ext === 'mpeg') return 'audio/mpeg';
  if (ext === 'aac') return 'audio/aac';
  if (ext === 'ogg' || ext === 'oga' || ext === 'opus') return 'audio/ogg';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'weba' || ext === 'webm') return 'audio/webm';
  return 'audio/mpeg';
}

async function addComposeMediaFiles(fileList) {
  const files = [...(fileList || [])];
  if (!files.length) return;
  let added = 0;
  for (let i = 0; i < files.length; i++) {
    if (composeMediaItems.length >= MAX_MEDIA_ITEMS) { toast(`一次最多 ${MAX_MEDIA_ITEMS} 项媒体，多出来的先留在本机吧`); break; }
    const file = files[i];
    const type = String(file.type || '').toLowerCase();
    const name = file.name || '';
    const idx = composeMediaItems.length;
    if (type === 'image/gif' || /\.gif$/i.test(name)) {
      if (file.size > MAX_GIF_MB * 1024 * 1024) { toast(`动图「${name}」超过 ${MAX_GIF_MB}MB 了，换一张小一点儿的`); continue; }
      const objectUrl = URL.createObjectURL(file);
      const gsz = await probeImageSize(objectUrl);
      composeMediaItems.push({ id: mediaId(), kind: 'gif', name, file, objectUrl, size: file.size, mime: type || 'image/gif', natW: gsz.w, natH: gsz.h });
      added++;
    } else if (type.startsWith('image/')) {
      await addComposeImageFile(file, added);
      added++;
    } else if (type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(name)) {
      if (file.size > MAX_VIDEO_MB * 1024 * 1024) { toast(`视频「${name}」超过 ${MAX_VIDEO_MB}MB 了，压缩一下再放进来`); continue; }
      const objectUrl = URL.createObjectURL(file);
      const meta = await probeVideoMeta(objectUrl);
      const poster = meta.poster || (await grabVideoPoster(objectUrl));
      composeMediaItems.push({ id: mediaId(), kind: 'video', name, file, objectUrl, poster, size: file.size, mime: type || 'video/mp4', natW: meta.w, natH: meta.h, duration: meta.duration });
      added++;
    } else if (type.startsWith('audio/') || isAudioName(name)) {
      // 音频不占「动态媒体」槽位，直接当成「此刻在听」的配乐
      setComposeMusicFromFile(file);
      continue;
    } else {
      toast(`「${name || '这个文件'}」不是照片、动图或视频，先没放进来`);
      continue;
    }
  }
  if (added) {
    renderComposeMedia();
    updatePreview();
    if (added > 1) toast(`收好了 ${added} 项媒体`);
  }
}

function removeComposeMedia(id) {
  const it = composeMediaItems.find((x) => x.id === id);
  if (!it) return;
  if (it.objectUrl) { try { URL.revokeObjectURL(it.objectUrl); } catch (e) { /* ignore */ } }
  composeMediaItems = composeMediaItems.filter((x) => x.id !== id);
  if (!composeMediaItems.length) composeColors = null;
  renderComposeMedia();
  updatePreview();
}
function moveComposeMedia(id, dir) {
  const i = composeMediaItems.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= composeMediaItems.length) return;
  const t = composeMediaItems[i];
  composeMediaItems[i] = composeMediaItems[j];
  composeMediaItems[j] = t;
  renderComposeMedia();
  updatePreview();
}

/* ------------------------------- 「此刻在听」配乐 ------------------------------- */
function clearComposeMusic() {
  if (composeMusic && composeMusic.objectUrl) { try { URL.revokeObjectURL(composeMusic.objectUrl); } catch (e) { /* ignore */ } }
  composeMusic = null;
  const nameEl = $('#musicFileName'); if (nameEl) nameEl.textContent = '还没有选音频';
  const urlEl = $('#postMusicUrl'); if (urlEl) urlEl.value = '';
  const fi = $('#musicFileInput'); if (fi) fi.value = '';
  const prev = $('#musicPreview'); if (prev) prev.hidden = true;
  const aud = $('#musicPreviewAudio'); if (aud) { try { aud.pause(); } catch (e) { /* ignore */ } aud.removeAttribute('src'); }
  const clr = $('#musicClear'); if (clr) clr.hidden = true;
  const box = $('#musicCoverBox'); if (box) box.classList.remove('has-file');
}
function clearComposeMusicFile() {
  if (composeMusic && composeMusic.objectUrl) { try { URL.revokeObjectURL(composeMusic.objectUrl); } catch (e) { /* ignore */ } }
  composeMusic = null;
  const nameEl = $('#musicFileName'); if (nameEl) nameEl.textContent = '还没有选音频';
  const fi = $('#musicFileInput'); if (fi) fi.value = '';
  const aud = $('#musicPreviewAudio'); if (aud) { try { aud.pause(); } catch (e) { /* ignore */ } aud.removeAttribute('src'); }
  const box = $('#musicCoverBox'); if (box) box.classList.remove('has-file');
}
function setComposeMusicFromFile(file) {
  if (!file) return;
  if (file.size > MAX_AUDIO_MB * 1024 * 1024) { toast(`音频超过 ${MAX_AUDIO_MB}MB 了，换一段小一点儿的吧`); return; }
  if (composeMusic && composeMusic.objectUrl) { try { URL.revokeObjectURL(composeMusic.objectUrl); } catch (e) { /* ignore */ } }
  const objectUrl = URL.createObjectURL(file);
  composeMusic = { file, objectUrl, name: file.name || 'audio' };
  const nameEl = $('#musicFileName'); if (nameEl) nameEl.textContent = file.name || '已载入音频';
  const clr = $('#musicClear'); if (clr) clr.hidden = false;
  const box = $('#musicCoverBox'); if (box) box.classList.add('has-file');
  const prev = $('#musicPreview'); if (prev) prev.hidden = false;
  const aud = $('#musicPreviewAudio'); if (aud) { aud.src = objectUrl; aud.load(); }
  const urlEl = $('#postMusicUrl'); if (urlEl) urlEl.value = '';
  updateMusicPreviewTitle();
}
/* v20: 上传音频 → 自动解析成公开直链（写进隐藏字段 / 预览播放），失败时保留本地文件作兜底 */
let musicUploadSeq = 0;
let lastUploadedMusicUrl = '';
async function uploadComposeMusicFile(file) {
  if (!file) return;
  const seq = ++musicUploadSeq;
  const hint = $('#musicUrlHint');
  if (hint) { hint.hidden = false; hint.textContent = '正在把音频上传并解析直链…'; }
  try {
    const url = await uploadAudio(file, `music/${Date.now().toString(36)}`);
    if (seq !== musicUploadSeq) return;
    lastUploadedMusicUrl = url;
    const urlEl = $('#postMusicUrl'); if (urlEl) urlEl.value = url;
    const copyBtn = $('#musicCopyUrl'); if (copyBtn) copyBtn.hidden = false;
    if (hint) { hint.hidden = false; hint.textContent = '已自动解析为公开直链并填入；也可以复制这条直链去别处播放'; }
    toast('音频已上传 · 直链已自动填好');
  } catch (err) {
    if (seq !== musicUploadSeq) return;
    if (hint) { hint.hidden = false; hint.textContent = (err && err.message ? err.message : '音频上传失败') + '（本地文件已保留，发布时还会再试一次）'; }
  }
}
function updateMusicPreviewTitle() {
  const titleEl = $('#musicPreviewTitle');
  const typed = ($('#postMusic')?.value || '').trim();
  const url = ($('#postMusicUrl')?.value || '').trim();
  let title = typed || '此刻在听';
  if (composeMusic && composeMusic.name && !typed) title = composeMusic.name.replace(/\.[a-z0-9]{2,5}$/i, '');
  if (titleEl) titleEl.textContent = title;
  const prev = $('#musicPreview');
  if (prev) prev.hidden = !(composeMusic || url || typed);
  const clr = $('#musicClear');
  if (clr) clr.hidden = !(composeMusic || url || typed);
  // v20: 预览播放器：优先播外链 / 上传后的直链；没有直链但选了本地文件时先播本地 objectURL
  const aud = $('#musicPreviewAudio');
  if (aud) {
    const playUrl = /^https?:\/\//i.test(url) ? url : (composeMusic && composeMusic.objectUrl ? composeMusic.objectUrl : '');
    if (playUrl && aud.getAttribute('data-src') !== playUrl) {
      aud.setAttribute('data-src', playUrl);
      try { aud.src = playUrl; aud.load(); } catch (e) { /* ignore */ }
    } else if (!playUrl) {
      aud.removeAttribute('data-src');
      try { aud.pause(); aud.removeAttribute('src'); } catch (e) { /* ignore */ }
    }
  }
}
function parseMusicTitle(str) {
  const s = String(str || '').trim();
  if (!s) return { title: '', artist: '' };
  const parts = s.split(/\s*[-–—·|｜/]\s*/).filter(Boolean);
  if (parts.length >= 2) return { title: parts[0], artist: parts.slice(1).join(' · ') };
  return { title: s, artist: '' };
}

/* 把编辑区里的媒体 / 音乐整理成「待上传」描述；云端与本地模式通用 */
function collectComposeExtras() {
  const media = composeMediaItems.map((it) => ({
    kind: it.kind, name: it.name || '', poster: it.poster || '', external: Boolean(it.external),
    w: it.natW || 0, h: it.natH || 0,
    source: it.external ? it.url : ((it.kind === 'image') ? it.dataUrl : it.file),
    preview: it.external ? it.url : ((it.kind === 'image') ? it.dataUrl : (it.objectUrl || it.dataUrl || '')),
  }));
  let music = null;
  const typed = ($('#postMusic')?.value || '').trim();
  const urlInput = ($('#postMusicUrl')?.value || '').trim();
  const externalUrl = /^https?:\/\//i.test(urlInput) ? urlInput : '';
  if (externalUrl) {
    // v20: 已有直链（手动粘贴或音频自动解析出来的）优先当外链用，不再重复上传
    const p = parseMusicTitle(typed);
    music = {
      title: p.title || (composeMusic && composeMusic.name ? composeMusic.name.replace(/\.[a-z0-9]{2,5}$/i, '') : '') || '此刻在听',
      artist: p.artist, url: externalUrl, file: null, external: true,
    };
  } else if (composeMusic && composeMusic.file) {
    const p = parseMusicTitle(typed);
    music = { title: p.title || composeMusic.name.replace(/\.[a-z0-9]{2,5}$/i, ''), artist: p.artist, url: '', file: composeMusic.file, external: false };
  } else if (typed) {
    const p = parseMusicTitle(typed);
    music = { title: p.title, artist: p.artist, url: '', file: null, external: false };
  }
  return { media, music };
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
  const postId = `u-${Date.now().toString(36)}`;
  const extras = collectComposeExtras();
  const post = {
    id: postId, title, body, mood: composeMood, place, date, img: '', media: [], music: null,
    colors, size: sizes[allPosts().length % sizes.length], sample: false,
  };

  if (cloudEnabled) {
    const btn = $('#publishBtn');
    const label = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = '正在上传…'; }
    try {
      const mediaOut = [];
      for (let i = 0; i < extras.media.length; i++) {
        const it = extras.media[i];
        if (btn) btn.textContent = `正在上传 ${i + 1}/${extras.media.length}…`;
        const url = it.external ? it.source : await uploadMedia(it.source, `posts/${postId}/${i}`);
        mediaOut.push({ url, type: it.kind, poster: it.poster || '', name: it.name || '', w: it.w || 0, h: it.h || 0 });
      }
      let musicOut = null;
      if (extras.music) {
        if (extras.music.external && extras.music.url) {
          musicOut = { title: extras.music.title, artist: extras.music.artist || '', url: extras.music.url, cover: '' };
        } else if (extras.music.file) {
          if (btn) btn.textContent = '正在上传配乐…';
          const url = await uploadAudio(extras.music.file, `music/${postId}`);
          musicOut = { title: extras.music.title, artist: extras.music.artist || '', url, cover: '' };
        }
      }
      // 兼容旧字段 img：第一张非视频的图（封面）
      const imgItem = mediaOut.find((x) => x.type !== 'video');
      const payload = { ...post, img: imgItem ? imgItem.url : '', media: mediaOut, music: musicOut };
      const saved = await createPost(payload);
      lastNewId = saved.id;
      if (!cloudPosts.some((x) => x.id === saved.id)) cloudPosts.unshift(saved);
      filterMood = 'all'; visibleLimit = Math.max(visibleLimit, 8);
      closeModal('composeModal');
      renderPostsUI();
      const hadExtras = mediaOut.length > 0 || Boolean(musicOut && musicOut.url);
      toast(hadExtras ? '已发布 · 照片 / 视频 / 配乐都带上了' : '已发布 · 所有访客都会实时看到这一则');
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

  // 本地演示模式：媒体用 dataURL / objectURL 存在浏览器里
  const mediaOut = extras.media.map((it) => ({ url: it.preview, type: it.kind, poster: it.poster || '', name: it.name || '', w: it.w || 0, h: it.h || 0 }));
  const imgItem = mediaOut.find((x) => x.type !== 'video');
  let musicOut = null;
  if (extras.music) {
    if (extras.music.file) musicOut = { title: extras.music.title, artist: extras.music.artist || '', url: composeMusic.objectUrl, cover: '' };
    else if (extras.music.external) musicOut = { title: extras.music.title, artist: extras.music.artist || '', url: extras.music.url, cover: '' };
  }
  post.img = imgItem ? imgItem.url : '';
  post.media = mediaOut;
  post.music = musicOut;
  const previous = userPosts;
  const next = [...userPosts, post];
  try {
    save(LS.posts, next);
  } catch (err) {
    // 视频 / 多图太大撑爆 localStorage：保留文字版，附上提示
    try {
      const light = { ...post, img: '', media: [], music: null };
      save(LS.posts, [...previous, light]);
      userPosts = [...previous, light];
      toast('照片 / 视频太大，浏览器存不下：正文已收进日子，媒体只留在这一页');
      filterMood = 'all'; visibleLimit = Math.max(visibleLimit, 8);
      closeModal('composeModal'); renderPostsUI();
      return;
    } catch (e2) {
      toast('浏览器存储空间不够了：请先导出备份，再删除几条旧动态');
      return;
    }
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
    whispers: cloudEnabled ? cloudWhispers : localWhispers,
    gallery: (cloudEnabled ? cloudGallery : localGallery).filter((g) => g && g.url && !String(g.url).startsWith('blob:')),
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
      if (Array.isArray(data.whispers)) {
        localWhispers = data.whispers.map((w) => ({
          id: w.id || `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, text: String(w.text || '').slice(0, 140),
          tone: Math.max(0, Math.min(4, Number(w.tone) || 0)), mood: w.mood || '',
          createdAt: w.createdAt || w.created_at || new Date().toISOString(),
        }));
        try { save(LS.whispers, localWhispers); } catch (e) { /* ignore */ }
      }
      if (Array.isArray(data.gallery)) {
        localGallery = data.gallery.filter((g) => g && g.url).map((g) => ({
          id: g.id || `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, url: String(g.url), type: g.type === 'video' || g.type === 'gif' ? g.type : 'image',
          poster: g.poster || '', caption: g.caption || '',
          createdAt: g.createdAt || g.created_at || new Date().toISOString(),
        }));
        try { save(LS.gallery, localGallery); } catch (e) { /* ignore */ }
      }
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
      const zf = document.querySelector('.site-footer') || document.querySelector('.colophon');
      if (zc && zf) {
        const probe = y + 30;
        // 深色区域：光谱（深蓝）开始，一直到页脚
        const dark = probe >= zc.offsetTop && probe < zf.offsetTop + 80;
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
        if (!links.some((a) => a.dataset.nav === id)) return;
        links.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === id));
      });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    ['today', 'about', 'fileFold', 'journal', 'whispers', 'gallery', 'chroma'].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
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
    if ($('#lightboxModal')?.classList.contains('open') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      lightboxStep(e.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if ($('#detailModal')?.classList.contains('open') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const posts = allPosts(); const i = posts.findIndex((p) => p.id === currentDetailId);
      const nx = posts[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (nx) openDetail(nx.id);
    }
  });
  // 灯箱里的左右按钮
  $('#lightboxPrev')?.addEventListener('click', (e) => { e.stopPropagation(); lightboxStep(-1); });
  $('#lightboxNext')?.addEventListener('click', (e) => { e.stopPropagation(); lightboxStep(1); });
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
  $('#cfReel')?.addEventListener('click', (e) => { const f = e.target.closest('[data-cf-to]'); if (f) cfGo(Number(f.dataset.cfTo)); });
  $('#cfAuto')?.addEventListener('click', () => cfAutoSet(!cfAutoOn));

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
  // v27: 拖动直接写 cfPos（连续位置），完全绕开 css transition —— 手指在哪书就在哪。
  //      松手时把手指的瞬时速度换算成「格/秒」交给弹簧，由弹簧带着惯性吸附到整格。
  let cfDrag = null;
  if (cfStage) {
    cfStage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cfDrag = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, moved: false, lastX: e.clientX, lastT: performance.now(), v: 0, start: cfPos };
    });
    cfStage.addEventListener('pointermove', (e) => {
      if (!cfDrag || e.pointerId !== cfDrag.id) return;
      const dx = e.clientX - cfDrag.x, dy = e.clientY - cfDrag.y;
      // 方向判定：先横向滑动才接管，纵向滚动仍交给页面（比之前更宽松，斜着划也算横向）
      if (!cfDrag.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 0.9) {
        cfDrag.moved = true;
        cfDragging = true;
        cfSpringStop();          // 手指接管：弹簧立刻停下，不要跟手指抢
        try { cfStage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        cfStage.classList.add('is-dragging');
        cfStage.closest('.cf')?.classList.add('is-dragging');
        /* 拖动期：纸张上的细碎装饰（颗粒 / 漏光 / 呼吸 / 扫光）先暂停，指针抬起再恢复 */
      }
      if (cfDrag.moved) {
        const card = $('#feed .cf-card');
        const W = card ? card.offsetWidth : 300;
        // 拖动一格所需的像素：按当前档位取一个舒服的比例（不用拖满一本书宽）
        const unit = W * (cfMetrics(W).tilt ? 0.44 : 0.52);
        // 首尾带阻尼：越往外越拉不动，像胶片被片夹拉住
        const max = Math.max(0, cfShown.length - 1);
        let pos = cfDrag.start - dx / unit;
        if (pos < 0) pos = pos * 0.35;
        else if (pos > max) pos = max + (pos - max) * 0.35;
        const now = performance.now();
        const dt = Math.max(1, now - cfDrag.lastT);
        const inst = (pos - cfPos) / (dt / 1000);           // 这一小段的瞬时速度（格/秒）
        cfDrag.v = cfDrag.v * 0.62 + inst * 0.38;            // 平滑一下，单帧噪声不决定手感
        cfDrag.lastT = now;
        cfPos = pos;
        cfVel = 0;
        // 拖过中线时，页码 / 铭牌 / 时间线跟着手指实时走，而不是等松手才变
        const near = clamp(Math.round(cfPos), 0, max);
        if (near !== cfIndex) {
          cfIndex = near;
          cfActiveId = cfShown[cfIndex] ? cfShown[cfIndex].id : null;
          cfLastChrome = '';
        }
        layoutCoverFlow(false, cfPos);
        e.preventDefault();
      }
    });
    const endDrag = (e) => {
      if (!cfDrag || (e && e.pointerId !== cfDrag.id)) return;
      const moved = cfDrag.moved;
      const v = clamp(cfDrag.v || 0, -7, 7);
      cfDrag = null;
      cfStage.classList.remove('is-dragging');
      cfStage.closest('.cf')?.classList.remove('is-dragging');
      if (!moved) { cfDragging = false; return; }
      cfDragged = true;
      setTimeout(() => { cfDragged = false; }, 360);
      cfDragging = false;
      // 松手：按「位置 + 速度」决定落点 —— 顺着惯性多走一格是人之常情
      const max = Math.max(0, cfShown.length - 1);
      const proj = cfPos + clamp(v * 0.16, -1.2, 1.2);
      const next = clamp(Math.round(proj), 0, max);
      const dir = next - cfIndex;
      cfIndex = next;
      cfActiveId = cfShown[cfIndex] ? cfShown[cfIndex].id : null;
      cfSpringTo(next, v);
      if (dir !== 0) cfTick();
      layoutCoverFlow(false);
      if (cfAutoOn) { clearInterval(cfAutoTimer); cfAutoTimer = setInterval(cfAutoTick, CF_AUTO_MS); cfAutoRestart(); }
    };
    cfStage.addEventListener('pointerup', endDrag);
    cfStage.addEventListener('pointercancel', endDrag);
    // v25: 鼠标悬停时，中间那本书跟着指针轻轻侧一下头（有景深，不死板）
    cfStage.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || cfDrag) return;
      const act = $('#feed .cf-card.is-active');
      if (!act) return;
      const r = cfStage.getBoundingClientRect();
      const px = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
      const py = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
      act.style.setProperty('--cf-tx', `${(-px * 9).toFixed(2)}deg`);
      act.style.setProperty('--cf-ty', `${(py * 6).toFixed(2)}deg`);
    });
    cfStage.addEventListener('pointerleave', () => {
      const act = $('#feed .cf-card.is-active');
      if (act) { act.style.removeProperty('--cf-tx'); act.style.removeProperty('--cf-ty'); }
    });
  }
  window.addEventListener('resize', () => {
    clearTimeout(window.__cfResize);
    window.__cfResize = setTimeout(() => {
      // v27: 视口变了（转屏 / 改窗口）→ 弹簧位置回到当前这一则，重新按新尺寸排一次
      cfSpringStop(); cfPos = cfIndex; cfTarget = cfIndex; cfVel = 0;
      cfLastChrome = '';
      cfCardW = 0;
      cfFitStage();
      cfMeasureWidth($$('.cf-card'));
      layoutCoverFlow(false);
    }, 140);
  });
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
      name: $('#setName').value.trim(),
      en: $('#setEn').value.trim(),
      city: $('#setCity').value.trim(),
      email: $('#setEmail').value.trim(),
      bio: $('#setBio').value.trim(),
      tagline: $('#setTagline').value.trim(),
      now: collectNowEditor(),
    };
    // 头像：新上传的图片优先，其次文字/emoji
    if (avatarPendingUrl) setNowMeta('avatarUrl', avatarPendingUrl);
    setNowMeta('avatarText', ($('#setAvatarText')?.value || '').trim().slice(0, 8));
    setNowMeta('hideSamples', $('#setHideSamples')?.checked ? '1' : '');
    // 页面文案：与默认值不同就保存，允许留空 / 只填空格（空字符串会原样保存并显示为空）
    const copy = {};
    document.querySelectorAll('[data-copy-input]').forEach((el) => {
      const key = el.getAttribute('data-copy-input');
      if (el.value !== copyFallback(key)) copy[key] = el.value;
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

  // compose · 多媒体（照片 / 动图 / 视频）
  $('#composeForm')?.addEventListener('submit', publishPost);
  ['#postTitle', '#postBody', '#postPlace', '#postDate'].forEach((s) => $(s)?.addEventListener('input', updatePreview));
  const dz = $('#dropzone'), fileInput = $('#photoInput');
  dz?.addEventListener('click', (e) => { if (e.target.closest('#uploadRemove') || e.target.closest('.mg-del') || e.target.closest('[data-mg-move]')) return; openModal('composeChooseModal'); });
  dz?.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === dz) { e.preventDefault(); openModal('composeChooseModal'); } });
  $('#composeChooseUpload')?.addEventListener('click', () => { closeModal('composeChooseModal'); fileInput?.click(); });
  $('#composeChooseUrl')?.addEventListener('click', () => {
    closeModal('composeChooseModal');
    openModal('composeUrlModal');
    setTimeout(() => { $('#composeUrlInput')?.focus(); }, 320);
  });
  $('#composeUrlInput')?.addEventListener('input', () => {
    clearTimeout(composeUrlTimer);
    composeUrlTimer = setTimeout(previewComposeUrl, 260);
  });
  $('#composeUrlForm')?.addEventListener('submit', handleComposeUrlSubmit);
  fileInput?.addEventListener('change', async () => { const fs = [...(fileInput.files || [])]; fileInput.value = ''; if (fs.length) await addComposeMediaFiles(fs); });
  ['dragenter', 'dragover'].forEach((ev) => dz?.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach((ev) => dz?.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
  dz?.addEventListener('drop', async (e) => { const fs = [...(e.dataTransfer?.files || [])]; if (fs.length) { toast(`接住了 ${fs.length} 个文件`); await addComposeMediaFiles(fs); } });
  $('#mediaGrid')?.addEventListener('click', (e) => {
    const del = e.target.closest('[data-mg-del]');
    if (del) { e.stopPropagation(); removeComposeMedia(del.dataset.mgDel); return; }
    const mv = e.target.closest('[data-mg-move]');
    if (mv) { e.stopPropagation(); const fig = mv.closest('.mg-item'); if (fig) moveComposeMedia(fig.dataset.mid, Number(mv.dataset.mgMove)); }
  });
  $('#uploadRemove')?.addEventListener('click', (e) => {
    e.stopPropagation();
    composeMediaItems.forEach((it) => { if (it.objectUrl) { try { URL.revokeObjectURL(it.objectUrl); } catch (err) { /* ignore */ } } });
    composeMediaItems = []; composeColors = null;
    if (fileInput) fileInput.value = '';
    renderComposeMedia(); updatePreview();
  });
  // 配乐：此刻在听
  $('#postMusic')?.addEventListener('input', () => { updateMusicPreviewTitle(); });
  $('#postMusicUrl')?.addEventListener('input', () => {
    const url = ($('#postMusicUrl')?.value || '').trim();
    // 用户改用外链时，把之前载入的音频文件放掉，以最后一次输入为准
    if (/^https?:\/\//i.test(url) && composeMusic && composeMusic.file) clearComposeMusicFile();
    updateMusicPreviewTitle();
    const prev = $('#musicPreview');
    if (prev && /^https?:\/\//i.test(url)) prev.hidden = false;
    const clr = $('#musicClear'); if (clr) clr.hidden = !(url || ($('#postMusic')?.value || '').trim() || composeMusic);
    const copyBtn = $('#musicCopyUrl'); if (copyBtn) copyBtn.hidden = !/^https?:\/\//i.test(url);
    const hint = $('#musicUrlHint'); if (hint && /^https?:\/\//i.test(url)) { hint.hidden = false; hint.textContent = '已填外链，可直接播放（发布后所有访客都能听到）'; }
  });
  $('#musicFileInput')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) {
      setComposeMusicFromFile(f);
      toast('音频已载入，正在上传解析直链…');
      // v20: 选了音频就立刻上传并解析成公开直链（云端模式）
      if (cloudEnabled && isAdmin) uploadComposeMusicFile(f);
      else if (cloudEnabled) toast('登录站长后可以上传音频自动生成直链；外链可直接粘贴');
      else toast('本地模式：音频已载入，发布后访客就能听到');
    }
    e.target.value = '';
  });
  $('#musicClear')?.addEventListener('click', () => {
    clearComposeMusic();
    lastUploadedMusicUrl = '';
    const t = $('#postMusic'); if (t) t.value = '';
    const hint = $('#musicUrlHint'); if (hint) hint.hidden = true;
    const copyBtn = $('#musicCopyUrl'); if (copyBtn) copyBtn.hidden = true;
    updateMusicPreviewTitle();
  });
  // paste image anywhere while compose is open（可一次接住多张）
  document.addEventListener('paste', (e) => {
    if (!$('#composeModal')?.classList.contains('open')) return;
    const items = [...(e.clipboardData?.items || [])].filter((x) => x.type && x.type.startsWith('image/'));
    const fs = items.map((x) => x.getAsFile()).filter(Boolean);
    if (fs.length) { addComposeMediaFiles(fs); toast(fs.length > 1 ? `已从剪贴板接住 ${fs.length} 张图` : '已从剪贴板接住这张图'); }
  });

  // ---------- 碎碎念便签墙 / 最近相册 / 立体档案夹 ----------
  wireWhispersEvents();
  wireGalleryEvents();
  wireFileFoldEvents();
  wirePostMusicModal();
  $('#musicCopyUrl')?.addEventListener('click', async () => {
    const url = ($('#postMusicUrl')?.value || '').trim() || lastUploadedMusicUrl || '';
    if (!url) return;
    toast(await copyGalleryLink(url) ? '音频直链已复制，可直接拿去别处播放' : '复制失败，请手动选中链接复制');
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
    renderWhispers();
    renderGallery();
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
  renderWhispers();
  renderGallery();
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
    whispers: (payload) => {
      const t = payload.eventType;
      if (t === 'INSERT') {
        const w = mapWhisper(payload.new);
        whispersRemote = true;
        if (cloudWhispers.some((x) => x.id === w.id)) return;
        cloudWhispers.unshift(w);
        renderWhispers();
        toast('墙上多了一张新的碎碎念');
      } else if (t === 'DELETE') {
        const id = payload.old && payload.old.id;
        if (!id) return;
        cloudWhispers = cloudWhispers.filter((w) => w.id !== id);
        renderWhispers();
      } else if (t === 'UPDATE') {
        const w = mapWhisper(payload.new);
        const i = cloudWhispers.findIndex((x) => x.id === w.id);
        if (i >= 0) cloudWhispers[i] = w; else cloudWhispers.unshift(w);
        renderWhispers();
      }
    },
    gallery: (payload) => {
      const t = payload.eventType;
      if (t === 'INSERT') {
        const g = mapGalleryItem(payload.new);
        galleryRemote = true;
        if (cloudGallery.some((x) => x.id === g.id)) return;
        cloudGallery.unshift(g);
        renderGallery();
        renderFileFold();
        toast('相册里多了一张新画面');
      } else if (t === 'DELETE') {
        const id = payload.old && payload.old.id;
        if (!id) return;
        cloudGallery = cloudGallery.filter((g) => g.id !== id);
        renderGallery();
        renderFileFold();
      } else if (t === 'UPDATE') {
        const g = mapGalleryItem(payload.new);
        const i = cloudGallery.findIndex((x) => x.id === g.id);
        if (i >= 0) cloudGallery[i] = g; else cloudGallery.unshift(g);
        renderGallery();
        renderFileFold();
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
    // 碎碎念 / 相册：表在就用云端的；表还没建（null）就沿用本机 / 内置示例
    if (Array.isArray(data.whispers)) { cloudWhispers = data.whispers; whispersRemote = true; }
    if (Array.isArray(data.gallery)) { cloudGallery = data.gallery; galleryRemote = true; }
    try {
      save(LS.cache, {
        posts: cloudPosts, comments: cloudComments, notes: cloudNotes, reactions: cloudReactions, profile,
        whispers: whispersRemote ? cloudWhispers : undefined, gallery: galleryRemote ? cloudGallery : undefined,
      });
    } catch (e) { /* ignore */ }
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
  initJournalBridge();
  initV31();
  setTimeout(() => { openFromDeepLink(); }, 260);   /* v34：地址栏带 #d= 时直接翻开那一则 */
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
    addComposeMediaFiles, publishPost,
    openLightbox, openFileFold, closeFileFold, jumpToSection,
    get letters() { return { token: letterToken, mine: myLetters, owner: ownerLetters, admin: cloudEnabled && isAdmin }; },
    get identity() { return { visitor: myVisitor, name: guestName }; },
    get cf() { return { index: cfIndex, total: cfShown.length, active: cfActiveId }; },
    get state() { return { todayMood, mode, filterMood }; },
    get compose() { return { media: composeMediaItems.map((m) => ({ id: m.id, kind: m.kind, name: m.name })), music: composeMusic ? composeMusic.name : null, colors: composeColors }; },
    get whispers() { return currentWhispers(); },
    get gallery() { return currentGallery(); },
    get fileFold() { return { open: $('#fileFold')?.classList.contains('is-open'), file: profileFile() }; },
    get cloud() {
      return {
        enabled: cloudEnabled, admin: isAdmin, realtimeReady,
        posts: cloudPosts.length, comments: cloudComments.length, notes: cloudNotes.length, reactions: cloudReactions.length,
        whisperList: cloudWhispers, galleryList: cloudGallery, whispersRemote, galleryRemote,
      };
    },
  };
}




/* ==========================================================================
 * v34 · 分享与深链，加一点「手掌翻页」
 *   - #d=<id>：把这一则记进地址栏，刷新 / 转发都能直接回到这一则
 *   - 阅读页里往左 / 往右滑一下（触屏）→ 下一则 / 上一则
 *   - 顶栏「复制链接」：复制 https://onedoi1127.github.io/#d=<id>
 * ========================================================================== */
const DEEPLINK_PREFIX = '#d=';
function postDeepLink(id) {
  const base = `${location.origin}${location.pathname}`;
  return `${base}${DEEPLINK_PREFIX}${encodeURIComponent(id)}`;
}
function setDeepLink(id) {
  if (!id) return;
  try {
    const next = `${DEEPLINK_PREFIX}${encodeURIComponent(id)}`;
    if (location.hash !== next) history.replaceState(null, '', next);
    /* 若在 iframe 里，把外层地址栏也带上（同源） */
    if (window.parent && window.parent !== window && window.parent.location) {
      try {
        const p = window.parent;
        if (p.location.hash !== next) p.history.replaceState(null, '', `${p.location.pathname}${p.location.search}${next}`);
      } catch (e) { /* 跨域忽略 */ }
    }
  } catch (e) { /* ignore */ }
}
function clearDeepLink() {
  try {
    if (location.hash && location.hash.indexOf(DEEPLINK_PREFIX) === 0) history.replaceState(null, '', location.pathname + location.search);
    if (window.parent && window.parent !== window) {
      try {
        const p = window.parent;
        if (p.location.hash && p.location.hash.indexOf(DEEPLINK_PREFIX) === 0) p.history.replaceState(null, '', p.location.pathname + p.location.search);
      } catch (e) { /* ignore */ }
    }
  } catch (e) { /* ignore */ }
}
function deepLinkId(hash) {
  const h = String(hash || '');
  if (h.indexOf(DEEPLINK_PREFIX) !== 0) return '';
  try { return decodeURIComponent(h.slice(DEEPLINK_PREFIX.length)); } catch (e) { return h.slice(DEEPLINK_PREFIX.length); }
}
/* 启动时 / 收到外层通知时：如果地址里带了 #d=<id>，直接翻开那一则 */
function openFromDeepLink() {
  const id = deepLinkId(location.hash) || (window.parent && window.parent !== window ? deepLinkId(window.parent.location.hash) : '');
  if (!id) return false;
  const p = allPosts().find((x) => x.id === id);
  if (!p) return false;
  openDetail(p.id);
  return true;
}
function wireShare(p) {
  const btn = $('#rdShare');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const url = postDeepLink(p.id);
    let ok = false;
    /* 先直接复制（最可靠、无弹窗、不发散）；copy 不可用时才退到系统分享面板 */
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); ok = true; }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = url; ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (e) { ok = false; }
    }
    if (!ok && navigator.share) {
      try { await navigator.share({ title: p.title || '日长', text: `日长 · ${p.title || ''}`, url }); ok = true; } catch (e) { ok = false; }
    }
    toast(ok ? '链接已复制 · 发给朋友就能直接翻到这一则' : '复制没成功，地址是：' + url);
    if (ok) { btn.classList.add('is-done'); setTimeout(() => btn.classList.remove('is-done'), 1600); }
  });
}

/* 触屏：在阅读页左右滑 → 上一则 / 下一则（避开横向滚动区 / 输入框 / 缩略图） */
function wireReaderSwipe() {
  const wrap = $('#rdWrap');
  if (!wrap || wrap.__swipeWired) return;
  wrap.__swipeWired = true;
  let sx = 0, sy = 0, active = false, ignored = false;
  wrap.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    const t = e.target;
    /* 只忽略真正「自己在处理触摸」的控件：输入框、缩略条、评论/反应区、票根（可拖）、按钮/链接。
       正文里的图片、段落不算 —— 它们只是滑动的起点。 */
    ignored = !!(t.closest('input, textarea, .rd-thumbs, .rd-cm, .rd-ticket, .rd-rx, button, a, [contenteditable]'));
    const p = e.touches[0];
    sx = p.clientX; sy = p.clientY; active = !ignored;
  }, { passive: true });
  wrap.addEventListener('touchend', (e) => {
    if (!active || ignored) { active = false; return; }
    active = false;
    const t = (e.changedTouches && e.changedTouches[0]) || null;
    if (!t) return;
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const posts = allPosts();
    const i = posts.findIndex((x) => x.id === currentDetailId);
    const nx = posts[i + (dx < 0 ? 1 : -1)];
    if (nx) flipTo(nx.id);
  }, { passive: true });
}

/* ==========================================================================
 * v32 · 票夹：把撕下来的票根收进一个小面板（只读本机 richang:ticket-stubs:v1）
 * ========================================================================== */
const WALLET_MONTH = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
function walletItems() {
  const arr = ticketStubs();
  /* 按撕下的时间倒序（新的在上） */
  return arr.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
}
function updateWalletBadge() {
  const n = ticketStubs().length;
  const badge = $('#walletCount');
  if (badge) { badge.textContent = String(n); badge.hidden = n <= 0; }
  const total = $('#walletTotal');
  if (total) total.textContent = String(n);
}
function renderWallet() {
  const list = $('#walletList');
  const empty = $('#walletEmpty');
  if (!list) return;
  const items = walletItems();
  updateWalletBadge();
  if (!items.length) {
    list.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;
  list.innerHTML = items.map((it, i) => {
    const m = MOODS[it.mood] || MOODS.sunny;
    const d = postDateInfo(it.date);
    const mm = d && d.m ? pad2(d.m) : (d && d.month ? pad2(d.month) : '--');
    const dd = d && d.d ? pad2(d.d) : (d && d.day ? pad2(d.day) : '--');
    const yy = d && d.y ? String(d.y).slice(2) : '';
    return `<div class="wallet-item" data-wallet-id="${esc(it.id)}" style="--mood-c:${m.accent}">
      <button type="button" class="wallet-item-main" data-wallet-open="${esc(it.id)}" aria-label="重读：${esc(it.title)}">
        <div class="wallet-item-top">
          <span class="wm"><i style="background:${m.accent}"></i>${esc(m.name)}</span>
          <span>NO.${String(items.length - i).padStart(2, '0')}</span>
        </div>
        <p class="wallet-item-title">${esc(it.title || '（未命名的一则）')}</p>
        <div class="wallet-item-date">${yy}${yy ? '.' : ''}${mm}.${dd}</div>
      </button>
      <div class="wallet-item-stub"><span>ADMIT</span><b>${mm}.${dd}</b><span>存根</span></div>
      <button type="button" class="wallet-item-del" data-wallet-del="${esc(it.id)}" aria-label="从票夹里拿掉这张" title="拿掉">×</button>
    </div>`;
  }).join('');
}
function openWallet() {
  renderWallet();
  openModal('walletModal');
}
function initWallet() {
  const btn = $('#walletBtn');
  if (btn) btn.addEventListener('click', openWallet);
  updateWalletBadge();
  const list = $('#walletList');
  if (list) {
    list.addEventListener('click', (e) => {
      const del = e.target.closest('[data-wallet-del]');
      if (del) {
        e.stopPropagation();
        const id = del.dataset.walletDel;
        ticketRemoveStub(id);
        renderWallet();
        if (typeof toast === 'function') toast('从票夹里拿掉了一张');
        return;
      }
      const open = e.target.closest('[data-wallet-open]');
      if (open) {
        const id = open.dataset.walletOpen;
        closeModal('walletModal');
        setTimeout(() => { if (typeof openDetail === 'function') openDetail(id); }, 180);
      }
    });
  }
  /* 票夹打开时按 Esc 也能合上（全局 Esc 处理里会走 closeModal，这里只补抽屉里的删除刷新） */
}


/* ==========================================================================
 * v33 · 找一找 + 已读
 *   - 搜索：标题 / 正文 / 地点里包含关键字即可（不区分大小写），和心情筛选叠加
 *   - 已读：翻到过的日子记在本机（richang:read:v1），卡片角上一个很轻的 ✓，
 *           筛选栏右侧显示「读过 x / 共 y」
 * ========================================================================== */
const READ_KEY = 'richang:read:v1';
function readSet() {
  try {
    const arr = JSON.parse(localStorage.getItem(READ_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch (e) { return new Set(); }
}
function readSave(set) {
  try { localStorage.setItem(READ_KEY, JSON.stringify([...set].slice(-400))); } catch (e) { /* ignore */ }
}
function markRead(id) {
  if (!id) return;
  const set = readSet();
  if (set.has(id)) return;
  set.add(id);
  readSave(set);
  const card = document.querySelector(`.cf-card[data-id="${CSS.escape(id)}"]`);
  if (card) card.classList.add('is-read');
  updateReadHint();
}
function updateReadHint() {
  const el = $('#journalReadHint');
  if (!el) return;
  const all = allPosts();
  const set = readSet();
  const got = all.filter((p) => set.has(p.id)).length;
  el.textContent = all.length ? `读过 ${got} / ${all.length}` : '';
  el.hidden = !all.length;
}
function searchPosts(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;
  return allPosts().filter((p) => {
    const hay = `${p.title || ''} ${p.body || ''} ${p.place || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

/* ==========================================================================
 * v31 · 可上手的小事
 *   01 今日签：封条可撕（按住往下拽 → 沿虚线撕开 → 宜/忌露出）
 *   02 日子票根：阅读页底部可撕存根（撕下的日子记进「票夹」，只存本机）
 *   03 这一年的颜色：365 个格子，写过的日子按心情色填；点一下读回那一天
 * ========================================================================== */

/* ── 01 · 今日签封条 ──────────────────────────────────────────────── */
const ALM_SEAL_KEY = 'richang:almanac-seal:v2';
function almanacSealState() {
  try { return JSON.parse(localStorage.getItem(ALM_SEAL_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function almanacTodayKey() {
  const b = bjNow();
  return `${b.y}-${pad2(b.m)}-${pad2(b.d)}`;
}
function almanacSealIsTorn() {
  const st = almanacSealState();
  return st.date === almanacTodayKey() && st.torn === true;
}
function paintAlmanacSeal(torn) {
  const box = $('#almanacBox');
  if (!box) return;
  box.classList.toggle('is-torn', torn === true);
  const seal = $('#almanacSeal');
  if (seal) { seal.style.transition = ''; seal.style.transform = ''; seal.style.opacity = ''; }
}
function initAlmanacSeal() {
  const box = $('#almanacBox');
  const seal = $('#almanacSeal');
  const again = $('#almanacSealAgain');
  if (!box || !seal) return;
  paintAlmanacSeal(almanacSealIsTorn());

  let drag = null;
  const H = () => seal.offsetHeight || 120;
  const setT = (dy) => {
    seal.style.transform = `translate3d(0, ${dy}px, 0) rotate(${(dy * 0.05).toFixed(2)}deg)`;
    seal.style.opacity = String(Math.max(0, 1 - dy / (H() * 2.4)));
  };
  seal.addEventListener('pointerdown', (e) => {
    if (box.classList.contains('is-torn')) return;
    drag = { y: e.clientY, dy: 0 };
    try { seal.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    seal.style.transition = 'none';
    seal.style.cursor = 'grabbing';
    e.preventDefault();
  });
  seal.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.dy = Math.max(0, e.clientY - drag.y);
    setT(drag.dy);
  });
  const end = () => {
    if (!drag) return;
    const dy = drag.dy;
    drag = null;
    seal.style.cursor = 'grab';
    if (dy > H() * 0.42) {
      seal.style.transition = 'transform .36s cubic-bezier(.22,1,.36,1), opacity .28s ease .06s';
      setT(dy + 240);
      try { localStorage.setItem(ALM_SEAL_KEY, JSON.stringify({ date: almanacTodayKey(), torn: true })); } catch (e) { /* ignore */ }
      setTimeout(() => { box.classList.add('is-torn'); seal.style.transition = ''; seal.style.transform = ''; seal.style.opacity = ''; }, 320);
      const yi = $('#almanacYi') ? $('#almanacYi').textContent : '';
      setTimeout(() => toast(yi ? `今日签 · 宜 ${yi}` : '今日签撕开了'), 340);
    } else {
      seal.style.transition = 'transform .4s cubic-bezier(.22,1,.36,1), opacity .3s';
      seal.style.transform = 'translate3d(0,0,0)';
      seal.style.opacity = '';
    }
  };
  seal.addEventListener('pointerup', end);
  seal.addEventListener('pointercancel', end);
  again?.addEventListener('click', () => {
    box.classList.remove('is-torn');
    seal.style.transition = '';
    seal.style.transform = '';
    seal.style.opacity = '';
    try { localStorage.setItem(ALM_SEAL_KEY, JSON.stringify({ date: almanacTodayKey(), torn: false })); } catch (e) { /* ignore */ }
  });
  /* 键盘可达：封条上按 Enter / 空格也能撕 */
  seal.tabIndex = 0;
  seal.setAttribute('role', 'button');
  seal.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (box.classList.contains('is-torn')) return;
    box.classList.add('is-torn');
    try { localStorage.setItem(ALM_SEAL_KEY, JSON.stringify({ date: almanacTodayKey(), torn: true })); } catch (err) { /* ignore */ }
  });
}

/* ── 02 · 票夹（阅读页票根，只存本机） ───────────────────────────── */
const TK_STUBS_KEY = 'richang:ticket-stubs:v1';
function ticketStubs() {
  try {
    const arr = JSON.parse(localStorage.getItem(TK_STUBS_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}
function ticketHasStub(id) {
  return ticketStubs().some((s) => s.id === id);
}
function ticketAddStub(p) {
  const arr = ticketStubs().filter((s) => s.id !== p.id);
  arr.unshift({ id: p.id, date: p.date || '', title: p.title || '', mood: p.mood || 'sunny', at: Date.now() });
  try { localStorage.setItem(TK_STUBS_KEY, JSON.stringify(arr.slice(0, 300))); } catch (e) { /* ignore */ }
  return arr.length;
}
function ticketRemoveStub(id) {
  const arr = ticketStubs().filter((s) => s.id !== id);
  try { localStorage.setItem(TK_STUBS_KEY, JSON.stringify(arr)); } catch (e) { /* ignore */ }
  return arr.length;
}
function ticketHTML(p, no, d, m) {
  const kept = ticketHasStub(p.id);
  const exc = String(p.body || '').replace(/\s+/g, ' ').trim().slice(0, 44);
  return `<div class="rd-ticket${kept ? ' is-torn' : ''}" id="rdTicket" data-rd-id="${esc(p.id)}">
    <div class="rd-ticket-main">
      <div class="rd-tk-top"><span><b>NO.${no}</b> · ${d.y}.${d.md}</span><span>${d.hm}</span></div>
      <h3 class="rd-tk-title">${esc(p.title)}</h3>
      <p class="rd-tk-sub">${esc(exc)}${exc.length >= 44 ? '…' : ''}</p>
      <div class="rd-tk-meta">
        <span class="rd-tk-chip"><i></i>${esc(m.name)} · ${esc(m.en)}</span>
        <span>${esc(p.place || '日常')}</span>
        <span class="rd-tk-kept"><b id="rdTkCount">${ticketStubs().length}</b> 张票根已收进票夹</span>
      </div>
    </div>
    <div class="rd-ticket-stub" id="rdTicketStub" role="button" tabindex="0" aria-label="撕下这一则的票根存根">
      <span class="rts1">ADMIT ONE</span>
      <b>${d.md}</b>
      <em>存 根</em>
      <span class="rts2">撕下 →</span>
    </div>
  </div>`;
}
function wireTicket(p) {
  const tk = $('#rdTicket');
  const stub = $('#rdTicketStub');
  if (!tk || !stub) return;
  const cnt = $('#rdTkCount');
  const W = () => stub.offsetWidth || 88;
  const setT = (dx) => {
    stub.style.transform = `translate3d(${dx}px, ${Math.min(dx * 0.12, 16)}px, 0) rotate(${(dx * 0.05).toFixed(2)}deg)`;
  };
  const tear = () => {
    if (tk.classList.contains('is-torn')) return;
    const n = ticketAddStub(p);
    if (cnt) cnt.textContent = String(n);
    stub.style.transition = 'transform .42s cubic-bezier(.22,1,.36,1), opacity .3s ease .1s';
    setT((stub.offsetWidth || 88) + 180);
    stub.style.opacity = '0';
    tk.classList.add('is-torn');
    requestAnimationFrame(() => { stub.style.flexBasis = '0px'; stub.style.padding = '0'; stub.style.borderWidth = '0'; });
    if (typeof updateWalletBadge === 'function') updateWalletBadge();
    if (typeof renderWallet === 'function' && $('#walletModal')?.classList.contains('open')) renderWallet();
    toast(`票根收好了 · 票夹里 ${n} 张`);
    if (typeof renderYearGrid === 'function') { /* 年度色格不依赖票根 */ }
  };
  let drag = null;
  stub.addEventListener('pointerdown', (e) => {
    if (tk.classList.contains('is-torn')) return;
    drag = { x: e.clientX, dx: 0 };
    try { stub.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    stub.style.transition = 'none';
    stub.style.cursor = 'grabbing';
    e.preventDefault();
  });
  stub.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.dx = Math.max(0, e.clientX - drag.x);
    setT(drag.dx);
  });
  const end = () => {
    if (!drag) return;
    const dx = drag.dx;
    drag = null;
    stub.style.cursor = 'grab';
    if (dx > W() * 0.5) { tear(); }
    else {
      stub.style.transition = 'transform .4s cubic-bezier(.22,1,.36,1)';
      stub.style.transform = 'translate3d(0,0,0)';
    }
  };
  stub.addEventListener('pointerup', end);
  stub.addEventListener('pointercancel', end);
  stub.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    tear();
  });
}

/* ── 03 · 这一年的颜色 ───────────────────────────────────────────── */
function renderYearGrid() {
  const grid = $('#yearGrid');
  if (!grid) return;
  const b = bjNow();
  const year = b.y;
  const posts = allPosts();
  const byDay = new Map();
  posts.forEach((p) => {
    const d = postDateInfo(p.date);
    if (d && d.key) {
      const k = `${Number(d.y)}-${Number(d.m)}-${Number(d.d)}`;
      const cur = byDay.get(k);
      if (!cur || new Date(p.date) > new Date(cur.date)) byDay.set(k, { p, d });
    }
  });
  const yt = $('#yearTitle');
  if (yt) yt.textContent = `${year} · ${gridYearName(year)}`;
  const frag = document.createDocumentFragment();
  for (let m = 1; m <= 12; m++) {
    const days = new Date(year, m, 0).getDate();
    const lab = document.createElement('span');
    lab.className = 'ym';
    lab.textContent = String(m).padStart(2, '0') + ' 月';
    const row = document.createElement('div');
    row.className = 'yrow';
    for (let d = 1; d <= 31; d++) {
      const cell = document.createElement('span');
      cell.className = 'ycell';
      if (d <= days) {
        const item = byDay.get(`${year}-${m}-${d}`);
        cell.dataset.date = `${m}-${d}`;
        if (item) {
          const mm = moodOf(item.p);
          cell.classList.add('has');
          cell.style.background = mm.accent;
          cell.dataset.id = item.p.id;
          cell.dataset.title = `${m} 月 ${d} 日 · ${mm.name}`;
          cell.dataset.text = String(item.p.title || '').slice(0, 30);
          cell.title = `${m}.${d} · ${mm.name} · ${item.p.title || ''}`;
        }
        if (m === b.m && d === b.d) cell.classList.add('is-today');
      } else {
        cell.style.visibility = 'hidden';
      }
      row.appendChild(cell);
    }
    frag.appendChild(lab); frag.appendChild(row);
  }
  grid.replaceChildren(frag);
  const read = $('#yearRead');
  if (read) {
    const n = grid.querySelectorAll('.ycell.has').length;
    read.innerHTML = n
      ? `<span>这一年已经留下 <b>${n}</b> 天。点一个上色的格子，读回那一天。</span>`
      : '<span>这一年还没有上色的日子。写一则日常，这里就会亮起第一格。</span>';
  }
}
function gridYearName(y) {
  /* 只给近几年的干支：2024 甲辰 · 2025 乙巳 · 2026 丙午 · 2027 丁未 · 2028 戊申 */
  const map = { 2024: '甲辰年', 2025: '乙巳年', 2026: '丙午年', 2027: '丁未年', 2028: '戊申年', 2029: '己酉年', 2030: '庚戌年' };
  return map[y] || '一年';
}

/* ── 启动：把 01 / 03 的事件绑好（02 在 openDetail 里按页绑） ───── */
function initV31() {
  initAlmanacSeal();
  initWallet();
  renderYearGrid();
  const grid = $('#yearGrid');
  grid?.addEventListener('click', (e) => {
    const c = e.target.closest('.ycell.has');
    if (!c) return;
    const read = $('#yearRead');
    if (read) {
      read.innerHTML = `<span class="sw" style="background:${c.style.background}"></span><b>${esc(c.dataset.title || '')}</b> · 这天的日常：「${esc(c.dataset.text || '')}」`;
    }
    if (c.dataset.id) setTimeout(() => { /* 只读回，不跳转；双击/再点这个格子才打开 */ }, 0);
  });
  grid?.addEventListener('dblclick', (e) => {
    const c = e.target.closest('.ycell.has');
    if (c && c.dataset.id) openDetail(c.dataset.id);
  });
  initJournalSearch();
  updateReadHint();
}

/* v33 · 搜索框：输入即筛（防抖 160ms），Esc / 清空按钮回到全部 */
function initJournalSearch() {
  const input = $('#journalSearchInput');
  const clear = $('#journalSearchClear');
  if (!input) return;
  let timer = 0;
  const apply = (v) => {
    searchQuery = String(v || '').trim();
    if (clear) clear.hidden = !searchQuery;
    visibleLimit = Math.max(8, visibleLimit);
    renderFeed(false);
    renderFilters();
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => apply(input.value), 160);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.value = ''; apply(''); input.blur(); }
    if (e.key === 'Enter') { clearTimeout(timer); apply(input.value); }
  });
  clear?.addEventListener('click', () => { input.value = ''; apply(''); input.focus(); });
}

/* 与主站 / 外层的桥：接收「跳到某个区块」的消息（主站预览卡点击后发来） */
function initJournalBridge() {
  const notifyReady = () => {
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage({ type: 'solarlog:ready' }, '*'); } catch (e) { /* ignore */ }
    }
  };
  window.addEventListener('hashchange', () => { if (deepLinkId(location.hash)) openFromDeepLink(); });
  window.addEventListener('message', (e) => {
    const data = e && e.data;
    if (!data) return;
    if (data.type === 'solarlog:deep' && data.id) {
      const p = allPosts().find((x) => x.id === data.id);
      if (p) openDetail(p.id);
      return;
    }
    if (data.type === 'solarlog:jump' && data.target) {
      // 等页面完成首屏布局再滚，避免被 boot 幕布或懒加载打断
      const run = () => { jumpToSection(String(data.target)); };
      if (document.body.classList.contains('booting')) setTimeout(run, 620); else run();
    }
  });
  // 嵌在主站 iframe 里时，告诉外层「我这边布局好了，可以发跳转目标了」
  setTimeout(notifyReady, 700);
  setTimeout(notifyReady, 1800);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
