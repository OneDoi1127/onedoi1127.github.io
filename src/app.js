import { initFx, initCurl, createZoomRays } from './fx.js';
import {
  SITE_GROUPS, DEFAULT_SITE, defaultForKey, mergeCopy, splitLines,
  loadLocalCopy, saveLocalCopy, applySiteCopy, linesHTML,
  fetchRemoteCopy, saveRemoteCopy, watchRemoteCopy,
  fetchRemoteWhispers, fetchRemoteGallery,
  readSession, ensureFreshSession, checkOwner, ownerSignIn, ownerSignOut, cloudCfg,
} from './site-store.js';

/* ==========================================================================
   HAOQI.DESIGN study recreation — page behaviour
   ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad4 = (n) => String(Math.round(n)).padStart(4, '0');
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// 触屏/手机 WebGL 初始化慢：给它更短的等待，避免卡在加载幕布
const isTouch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const bootBudget = prefersReduced ? 150 : (isTouch ? 620 : 1250);

/* ----------------------------- grid overlay ----------------------------- */
function buildGridOverlay() {
  const overlay = $('#gridOverlay');
  if (!overlay) return;
  const ns = 'http://www.w3.org/2000/svg';
  for (let i = 0; i <= 6; i++) {
    const v = document.createElement('span');
    v.className = 'gv';
    v.style.left = `calc(var(--pad) + ${i * 2} * var(--col))`;
    overlay.appendChild(v);
  }
  [1 / 3, 2 / 3].forEach((p) => {
    const h = document.createElement('span');
    h.className = 'gh';
    h.style.top = `${p * 100}%`;
    overlay.appendChild(h);
  });
  for (let i = 0; i <= 6; i++) {
    for (const p of [1 / 3, 2 / 3]) {
      const c = document.createElement('span');
      c.className = 'gc';
      c.style.left = `calc(var(--pad) + ${i * 2} * var(--col))`;
      c.style.top = `${p * 100}%`;
      overlay.appendChild(c);
    }
  }
  void ns;
}

/* --------------------------------- theme -------------------------------- */
const THEME_KEY = 'haoqi-study-theme';
const mqDark = window.matchMedia('(prefers-color-scheme: dark)');
let themeMode = 'system';
try { themeMode = localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { /* file:// */ }
let stage = null;

function resolvedTheme() {
  return themeMode === 'dark' || (themeMode === 'system' && mqDark.matches) ? 'dark' : 'light';
}
function updateThemeUI() {
  const res = resolvedTheme();
  document.documentElement.classList.toggle('dark', res === 'dark');
  document.documentElement.classList.toggle('light', res !== 'dark');
  const tag = themeMode === 'system' ? 'A' : themeMode === 'light' ? 'L' : 'D';
  const label = `THEME[${tag}]`;
  ['#themeLabel', '#themeLabelMobile'].forEach((s) => { const el = $(s); if (el) el.textContent = label; });
  ['#themeBtn', '#themeBtnMobile'].forEach((s) => {
    const el = $(s);
    if (el) {
      el.setAttribute('aria-label', `Theme: ${themeMode}`);
      el.setAttribute('title', `Theme: ${themeMode} (system / light / dark)`);
    }
  });
  if (stage) stage.applyTheme(res);
}
function cycleTheme() {
  themeMode = themeMode === 'system' ? 'light' : themeMode === 'light' ? 'dark' : 'system';
  try { localStorage.setItem(THEME_KEY, themeMode); } catch (e) { /* ignore */ }
  updateThemeUI();
}
mqDark.addEventListener?.('change', () => { if (themeMode === 'system') updateThemeUI(); });

/* --------------------------------- sound -------------------------------- */
let audioCtx = null;
let masterGain = null;
let padNodes = [];
let soundOn = false;
let padTimer = null;

function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  audioCtx = new AC();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 720;
  filter.Q.value = 0.4;
  const delay = audioCtx.createDelay(1.2);
  delay.delayTime.value = 0.42;
  const fb = audioCtx.createGain();
  fb.gain.value = 0.32;
  filter.connect(masterGain);
  filter.connect(delay);
  delay.connect(fb);
  fb.connect(delay);
  delay.connect(masterGain);
  masterGain.connect(audioCtx.destination);

  // A slow, original ambient pad: four drifting voices, no sampled audio.
  const freqs = [110, 164.81, 220, 246.94, 329.63];
  freqs.forEach((f, i) => {
    const osc = audioCtx.createOscillator();
    osc.type = i % 2 ? 'sine' : 'triangle';
    osc.frequency.value = f;
    const g = audioCtx.createGain();
    g.gain.value = 0.055 / (1 + i * 0.35);
    const lfo = audioCtx.createOscillator();
    lfo.frequency.value = 0.045 + i * 0.017;
    const lfoGain = audioCtx.createGain();
    lfoGain.gain.value = 0.028 / (1 + i * 0.4);
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    osc.connect(g);
    g.connect(filter);
    osc.start();
    lfo.start();
    padNodes.push(osc, lfo);
  });
  // occasional soft high chime
  padTimer = setInterval(() => {
    if (!soundOn || !audioCtx) return;
    const notes = [523.25, 659.25, 783.99, 880];
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
    g.gain.setValueAtTime(0, audioCtx.currentTime);
    g.gain.linearRampToValueAtTime(0.035, audioCtx.currentTime + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 4.2);
    osc.connect(g);
    g.connect(filter);
    osc.start();
    osc.stop(audioCtx.currentTime + 4.4);
  }, 5200);
  return true;
}

function setSoundUI() {
  const label = soundOn ? 'SOUND[|]' : 'SOUND[ ]';
  ['#soundLabel', '#soundLabelMobile'].forEach((s) => { const el = $(s); if (el) el.textContent = label; });
  ['#soundBtn', '#soundBtnMobile'].forEach((s) => {
    const el = $(s);
    if (el) {
      el.setAttribute('aria-pressed', String(soundOn));
      el.setAttribute('aria-label', soundOn ? 'Sound playing, click to pause' : 'Sound paused, click to play');
    }
  });
}
async function toggleSound() {
  if (!audioCtx && !initAudio()) return;
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  const now = audioCtx.currentTime;
  soundOn = !soundOn;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(masterGain.gain.value, now);
  masterGain.gain.linearRampToValueAtTime(soundOn ? 0.5 : 0, now + (soundOn ? 1.2 : 0.5));
  setSoundUI();
}

/* --------------------------------- clock -------------------------------- */
function updateClock() {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    const d = $('#timeDesktop');
    const m = $('#timeMobile');
    let temp = '';
    try {
      const w = window.__wx && window.__wx.wx ? window.__wx.wx : (loadWx()?.wx || null);
      if (w && w.temp != null) temp = ` ${fmtTemp(w.temp)}`;
    } catch (e) { /* ignore */ }
    if (d) d.textContent = `GMT+8 CN ${parts}${temp || ' 2°C'}`;
    if (m) m.textContent = parts + temp;
  } catch (e) { /* ignore */ }
}

/* ------------------------------- scrolling ------------------------------- */
let scrollAnim = null;
function scrollToY(targetY, duration = 1050) {
  if (scrollAnim) cancelAnimationFrame(scrollAnim);
  const startY = window.scrollY;
  const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const endY = clamp(targetY, 0, maxY);
  if (prefersReduced) { window.scrollTo(0, endY); return; }
  const t0 = performance.now();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const step = (now) => {
    const p = clamp((now - t0) / duration, 0, 1);
    window.scrollTo(0, startY + (endY - startY) * ease(p));
    if (p < 1) scrollAnim = requestAnimationFrame(step);
    else scrollAnim = null;
  };
  scrollAnim = requestAnimationFrame(step);
}
function scrollToSelector(sel) {
  if (sel === '#top' || !sel) { scrollToY(0); return; }
  const el = $(sel);
  if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY);
}

/* ------------------------------ mobile menu ------------------------------ */
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  document.body.classList.toggle('no-scroll', open);
  const btn = $('#menuToggle');
  const menu = $('#mobileMenu');
  if (btn) btn.setAttribute('aria-expanded', String(open));
  if (menu) menu.setAttribute('aria-hidden', String(!open));
}

/* ------------------------------- manifesto ------------------------------- */
const MANIFEST_STAGES = ['primary', 'primary', 'secondary', 'secondary', 'notes', 'notes', 'end', 'end'];
const LINE_SETS = {
  primary: ['TBD'],
  secondary: ['TBD'],
  end: ['TBD'],
};
const ENERGY = [1.0, 1.05, 1.15, 1.2, 1.25, 1.3, 1.45, 1.52];
const SPEED = [1.0, 1.08, 1.15, 1.22, 1.28, 1.34, 1.5, 1.58];

let currentKind = '';
let currentStage = -1;
let manifestoTimer = null;
let notesTemplate = '';
function captureNotesTemplate() {
  const notes = $('#mNotes');
  if (notes && !notesTemplate) notesTemplate = notes.innerHTML;
}
const NOTE_SLOTS = [2, 4, 6, 10];
function rebuildNotesTemplate(copy) {
  const mNotes = $('#mNotes');
  if (!mNotes) return;
  const rings = [...mNotes.querySelectorAll('.m-ring')].map((el) => el.outerHTML).join('');
  let html = rings;
  for (let i = 0; i < 4; i++) {
    const rawNote = copy[`note${i + 1}`];
    const txt = rawNote === undefined || rawNote === null ? 'TBD' : String(rawNote);
    html += `<div class="m-note n${i + 1}"><span class="m-line">${charSpans(txt, NOTE_SLOTS[i])}</span></div>`;
  }
  mNotes.innerHTML = html;
}
const rayState = { energy: 0.72, speed: 0.72, targetEnergy: 0.72, targetSpeed: 0.72, scrollBoost: 0 };

function charSpans(text, lineIndex, base = 0) {
  return [...text].map((ch, i) => `<span class="m-char" style="--i:${base + i};--l:${lineIndex}">${ch === ' ' ? '&nbsp;' : ch.replace('&', '&amp;').replace('<', '&lt;')}</span>`).join('');
}
function buildLines(lines) {
  return lines.map((line, li) => `<span class="m-line">${charSpans(line, li)}</span>`).join('');
}

function applyManifestoKind(kind) {
  const mlines = $('#mLines');
  const notes = $('#mNotes');
  if (!mlines || !notes) return;
  if (kind === 'notes') {
    mlines.classList.add('leaving');
    manifestoTimer = setTimeout(() => {
      mlines.style.display = 'none';
      mlines.classList.remove('leaving');
      notes.innerHTML = notesTemplate; // restart per-char + ring draw animations
      notes.querySelectorAll('.m-ring ellipse').forEach((el) => {
        const len = Math.ceil(el.getTotalLength());
        el.style.strokeDasharray = `${len}`;
        el.style.strokeDashoffset = `${len}`;
        el.style.setProperty('--len', len);
      });
      notes.classList.add('active');
      notes.setAttribute('aria-hidden', 'false');
    }, prefersReduced ? 0 : 150);
  } else {
    notes.classList.remove('active');
    notes.setAttribute('aria-hidden', 'true');
    mlines.style.display = '';
    mlines.innerHTML = buildLines(LINE_SETS[kind]);
  }
}

function setManifestoStage(stageIdx) {
  if (stageIdx === currentStage) return;
  currentStage = stageIdx;
  const kind = MANIFEST_STAGES[stageIdx];
  rayState.targetEnergy = ENERGY[stageIdx];
  rayState.targetSpeed = SPEED[stageIdx];
  if (kind === currentKind) return;
  const prev = currentKind;
  currentKind = kind;
  if (manifestoTimer) { clearTimeout(manifestoTimer); manifestoTimer = null; }
  if (prev && prev !== 'notes' && !prefersReduced) {
    // fade current lines out, then bring the new block in
    const mlines = $('#mLines');
    if (mlines) mlines.classList.add('leaving');
    manifestoTimer = setTimeout(() => {
      const ml = $('#mLines');
      if (ml) ml.classList.remove('leaving');
      applyManifestoKind(kind);
    }, 230);
  } else {
    applyManifestoKind(kind);
  }
}

/* -------------------------------- rays ---------------------------------- */
let rays = {
  canvas: null, ctx: null, w: 1, h: 1, dpr: 1, lines: [], t: 0, last: 0,
  init() {
    this.canvas = $('#rays');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    const colors = ['#35f0ff', '#2e9dff', '#3f6dff', '#7b4dff', '#4fd8ff', '#8a5cff', '#2f7dff'];
    const rnd = (() => { let s = 20260421; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; })();
    const N = 176;
    this.lines = Array.from({ length: N }, (_, i) => {
      const r = rnd();
      return {
        angle: (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.14,
        phase: rnd(),
        len: 0.08 + rnd() * 0.3,
        width: 1.4 + rnd() * 3.8,
        color: colors[Math.floor(rnd() * colors.length)],
        alpha: 0.36 + rnd() * 0.6,
        speed: 0.55 + rnd() * 1.05,
        blur: rnd() > 0.55 ? 8 + rnd() * 18 : 0,
      };
    });
    this.resize();
  },
  resize() {
    if (!this.canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  },
  draw(now) {
    if (!this.ctx) return;
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.t += dt;
    rayState.energy += (rayState.targetEnergy - rayState.energy) * Math.min(1, dt * 2.4);
    rayState.speed += (rayState.targetSpeed - rayState.speed) * Math.min(1, dt * 2.4);
    rayState.scrollBoost *= Math.pow(0.08, dt);

    const ctx = this.ctx;
    const w = this.w, h = this.h;
    const cx = w * 0.5, cy = h * 0.5;
    const R = Math.hypot(w, h) * 0.56;
    const e = rayState.energy, sp = rayState.speed;
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';

    for (const l of this.lines) {
      let u = (l.phase + this.t * 0.022 * l.speed * sp + rayState.scrollBoost * l.speed) % 1.06;
      if (u < 0) u += 1.06;
      const r0 = 46 + u * R;
      const len = l.len * (0.3 + u * 1.15) * R * 0.92;
      const ca = Math.cos(l.angle), sa = Math.sin(l.angle);
      const x0 = cx + ca * r0, y0 = cy + sa * r0;
      const x1 = cx + ca * (r0 + len), y1 = cy + sa * (r0 + len);
      const fade = clamp((1.06 - u) / 0.12, 0, 1) * clamp(u / 0.06, 0, 1);
      ctx.globalAlpha = clamp(l.alpha * e * (0.35 + u * 0.8) * fade, 0, 1);
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width * (0.55 + u * 1.15) * (0.85 + 0.15 * e);
      if (l.blur) { ctx.shadowColor = l.color; ctx.shadowBlur = l.blur * e; }
      else ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
  },
};

/* ------------------------------ scroll / zones ---------------------------- */
let metrics = { heroH: 1, manifestoTop: 1, manifestoH: 1, footerTop: 1, docH: 1, vh: 1 };
let lastScrollY = 0;

function measure() {
  const vh = window.innerHeight;
  const hero = $('#hero');
  const manifesto = $('#manifesto');
  const contact = $('#contact');
  metrics.vh = vh;
  metrics.heroH = hero ? hero.offsetHeight : vh;
  metrics.manifestoTop = manifesto ? manifesto.offsetTop : vh;
  metrics.manifestoH = manifesto ? manifesto.offsetHeight : vh * 8;
  metrics.footerTop = contact ? contact.offsetTop : metrics.manifestoTop + metrics.manifestoH;
  metrics.docH = document.documentElement.scrollHeight;
}

function onScrollFrame() {
  const y = window.scrollY;
  const vh = metrics.vh;
  const probe = y + vh * 0.42;
  let zone = 'hero';
  if (probe >= metrics.footerTop) zone = 'footer';
  else if (probe >= metrics.manifestoTop) zone = 'manifesto';
  else if (probe >= metrics.heroH) zone = 'paper';
  if (document.body.dataset.zone !== zone) document.body.dataset.zone = zone;

  if (y + vh > metrics.manifestoTop && y < metrics.footerTop + vh) {
    const idx = clamp(Math.floor((y - metrics.manifestoTop) / vh), 0, 7);
    setManifestoStage(idx);
  } else if (y + vh <= metrics.manifestoTop) {
    if (currentStage !== -1) { currentStage = -1; rayState.targetEnergy = 0.72; rayState.targetSpeed = 0.72; }
  }
  const dy = y - lastScrollY;
  lastScrollY = y;
  if (Math.abs(dy) < 220) rayState.scrollBoost += dy * 0.00042;
}

/* --------------------------------- reveal -------------------------------- */
function initReveal() {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) en.target.classList.add('in');
    }
  }, { threshold: 0.06, rootMargin: '0px 0px -5% 0px' });
  $$('.work-card').forEach((el) => io.observe(el));

  const contact = $('#contact');
  if (contact) {
    const cio = new IntersectionObserver((entries) => {
      for (const en of entries) contact.classList.toggle('in-view', en.isIntersecting);
    }, { threshold: 0.22 });
    cio.observe(contact);
  }

  // hand-drawn "hi" squiggle: compute lengths and replay when scrolled into view
  const sign = $('#signSvg');
  if (sign) {
    const paths = $$('.svg-sign__path', sign);
    let delay = 0.5;
    paths.forEach((p) => {
      const len = p.getTotalLength();
      const dur = len / 720;
      p.style.setProperty('--path-len', String(len));
      p.style.setProperty('--path-dur', `${dur}s`);
      p.style.setProperty('--path-delay', `${delay}s`);
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
      delay += dur + 0.03;
    });
    const sio = new IntersectionObserver((entries) => {
      for (const en of entries) sign.classList.toggle('is-drawing', en.isIntersecting);
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    sio.observe(sign);
  }
}

/* --------------------------------- email --------------------------------- */
function initEmailSuffix() {
  const el = $('#emailSuffix');
  if (!el) return;
  const seq = ['×2', '×1', '×2', '↗', '×2', '×3'];
  let i = 0;
  setInterval(() => {
    i = (i + 1) % seq.length;
    el.textContent = seq[i];
  }, 2400);
}

/* ------------------- loader: weather & time-of-day scene ------------------- */
/* 访客所在地的实时天气（v27：国内库 IPv6 自动校正 + 国际库 IPv4 锁定多数票 + 手动兜底）：
   为什么还要再换策略：v22 锁定 IPv4 后，国际 5 库对 IPv4 出口一致给出“呼和浩特”，但这个
   出口是电信的骨干/城域网出口池（NAT），地理上常被标到省会；而访客走的那条 IPv6 前缀是
   按城市分配的——国内库（ipip.net / zxinc.org）对同一条 IPv6 给出的是“通辽市”。
   所以自动校正规则改为：
   1) URL 带 ?geo=纬度,经度[,城市] → 调试覆盖（不写缓存）
   2) 本机手动选过城市（onedoi:city:v1）→ 一直用你选的城市，直到点「恢复自动定位」
   3) 已授权 GPS → 精确坐标
   4) 同时取访客的 IPv4 与 IPv6（只回对应协议族的回显服务）
   5) 国内库定位（自动校正）：zxinc（按 IP 查，支持 v6/v4）、ipip.net（按连接协议）、
      Baidu IP 库（v4，JSONP）。若国内库对 IPv6 给出“城市级”结果 → 直接采用，并用来纠正
      国际库对 IPv4 的“省会误标”（精确到城市名 → Open-Meteo geocoding 取坐标，中文名查不到
      时走拼音别名，再不行用 wttr.in 内置地理编码）
   6) 国内 IPv6 没结果 → 国际 5 库按 IPv4 锁定做 0.9° 聚簇加权多数票（保持 v22 行为）
   7) 国际失败 → 国内 IPv4 城市级结果
   8) 都失败 → 按浏览器时区猜城市，再不行用杭州
   天气取 open-meteo（当前温度/体感/天气码/今日最高最低，past_days=1 用来判断降温）。
   v27：缓存键升到 geo:v4 / wx:v5（丢掉之前误判成北京/郑州/呼和浩特的旧缓存）；新增 geoc:v1 城市坐标缓存。 */
const WX_KEY = 'onedoi:wx:v5';
const WX_TTL = 15 * 60 * 1000;
const GEO_KEY = 'onedoi:geo:v4';
const GEO_TTL = 24 * 3600 * 1000;
const CITY_KEY = 'onedoi:city:v1';
const GEOC_KEY = 'onedoi:geoc:v1';
const WX_PLACES = [
  { tz: 'Asia/Shanghai', city: '杭州', lat: 30.27, lon: 120.15 },
  { tz: 'Asia/Shanghai', city: '北京', lat: 39.90, lon: 116.40 },
  { tz: 'Asia/Tokyo', city: '东京', lat: 35.68, lon: 139.69 },
  { tz: 'Asia/Singapore', city: '新加坡', lat: 1.35, lon: 103.82 },
  { tz: 'Asia/Hong_Kong', city: '香港', lat: 22.32, lon: 114.17 },
  { tz: 'Asia/Taipei', city: '台北', lat: 25.03, lon: 121.56 },
  { tz: 'Europe/London', city: '伦敦', lat: 51.51, lon: -0.13 },
  { tz: 'Europe/Paris', city: '巴黎', lat: 48.86, lon: 2.35 },
  { tz: 'Europe/Berlin', city: '柏林', lat: 52.52, lon: 13.40 },
  { tz: 'America/New_York', city: '纽约', lat: 40.71, lon: -74.01 },
  { tz: 'America/Los_Angeles', city: '洛杉矶', lat: 34.05, lon: -118.24 },
  { tz: 'America/Chicago', city: '芝加哥', lat: 41.88, lon: -87.63 },
  { tz: 'Australia/Sydney', city: '悉尼', lat: -33.87, lon: 151.21 },
];
const WMO_LABEL = {
  0: '晴', 1: '大致晴朗', 2: '多云', 3: '阴', 45: '雾', 48: '雾凇',
  51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 56: '冻毛毛雨', 57: '冻毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '冻雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '米雪',
  80: '阵雨', 81: '阵雨', 82: '强阵雨', 85: '阵雪', 86: '阵雪',
  95: '雷雨', 96: '雷雨冰雹', 99: '雷雨冰雹',
};
const WMO_ICON = (code) => {
  const c = Number(code);
  if (c === 0) return '☀';
  if (c <= 2) return '⛅';
  if (c === 3) return '☁';
  if (c === 45 || c === 48) return '🌫';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) return '☔';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return '❄';
  return '☀';
};
const wmoScene = (code) => {
  const c = Number(code);
  if (code == null || Number.isNaN(c)) return 'clear';
  if (c === 0) return 'clear';
  if (c <= 2) return 'cloudy';
  if (c === 3) return 'overcast';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) return 'rain';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  return 'clear';
};
const fmtTemp = (n) => `${Math.round(Number(n))}°`;
const loadWx = () => { try { const v = JSON.parse(localStorage.getItem(WX_KEY) || 'null'); return v && v.ts ? v : null; } catch (e) { return null; } };
const saveWx = (v) => { try { localStorage.setItem(WX_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ } };
const loadGeo = () => { try { const v = JSON.parse(localStorage.getItem(GEO_KEY) || 'null'); return v && v.ts ? v : null; } catch (e) { return null; } };
const saveGeo = (v) => { try { localStorage.setItem(GEO_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ } };

function guessCity() {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
  const hit = WX_PLACES.find((p) => p.tz === tz);
  if (hit) return { city: hit.city, lat: hit.lat, lon: hit.lon, tz, src: 'tz' };
  return { city: '杭州', lat: 30.27, lon: 120.15, tz: tz || 'Asia/Shanghai', src: 'default' };
}

async function reverseCity(lat, lon) {
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`, { cache: 'no-store' });
    if (!r.ok) return '';
    const j = await r.json();
    return j.city || j.locality || j.principalSubdivision || j.countryName || '';
  } catch (e) { return ''; }
}

/* v22: IPv4 锁定 + 多源共识。为什么锁定 IPv4：
   同一条宽带/校园网通常同时有 IPv4 与 IPv6 出口，浏览器默认优先 IPv6，而 IP 库对 IPv6
   的标注极不稳定（实测同一条 IPv6：ipwho 说北京、geojs 说郑州、ipinfo 说太原；同一条
   IPv4：ipwho/ipinfo/ipapi.is/freeipapi 全都说呼和浩特）。所以先问一个“只回 IPv4”的
   服务拿到访客的 IPv4，再用这个 IPv4 去问 5 个库；每个库都支持 /<ip> 形式，锁定后结果稳定。 */
const isZhCity = (s) => /[\u4e00-\u9fff]/.test(String(s || ''));
const isIPv4 = (s) => /^(\d{1,3}\.){3}\d{1,3}$/.test(String(s || '').trim());

/* 只回 IPv4 的回显服务（对端只监听 IPv4，所以返回的就是访客的 IPv4 出口） */
const IPV4_ECHO = [
  { name: 'icanhazip', url: 'https://ipv4.icanhazip.com/', pick: (t) => t.trim() },
  { name: 'seeip', url: 'https://ipv4.seeip.org/jsonip', pick: (t) => { try { return (JSON.parse(t).ip || '').trim(); } catch (e) { return ''; } } },
  { name: 'identme', url: 'https://v4.ident.me/.json', pick: (t) => { try { return (JSON.parse(t).address || '').trim(); } catch (e) { return ''; } } },
];

/* 5 个 IP 库：base 是直连用的 URL；pin(ip) 是锁定 IPv4 后的 URL */
const IP_GEO_SOURCES = [
  { name: 'ipwho.is', weight: 1.2,
    base: 'https://ipwho.is/?lang=zh-CN', pin: (ip) => `https://ipwho.is/${ip}?lang=zh-CN`,
    parse: (j) => (j && j.success !== false ? { ip: j.ip || '', city: j.city || '', lat: Number(j.latitude), lon: Number(j.longitude), tz: (j.timezone && j.timezone.id) || '' } : null) },
  { name: 'ipinfo.io', weight: 1.0,
    base: 'https://ipinfo.io/json', pin: (ip) => `https://ipinfo.io/${ip}/json`,
    parse: (j) => { const m = /^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$/.exec((j && j.loc) || ''); return m ? { ip: j.ip || '', city: j.city || '', lat: Number(m[1]), lon: Number(m[2]), tz: j.timezone || '' } : null; } },
  { name: 'ipapi.is', weight: 1.0,
    base: 'https://api.ipapi.is/', pin: (ip) => `https://api.ipapi.is/?q=${ip}`,
    parse: (j) => (j && j.lat != null ? { ip: j.ip || '', city: j.city || '', lat: Number(j.lat), lon: Number(j.lon), tz: j.timezone || '' } : null) },
  { name: 'freeipapi.com', weight: 0.8,
    base: 'https://free.freeipapi.com/api/v1/json', pin: (ip) => `https://free.freeipapi.com/api/v1/json/${ip}`,
    parse: (j) => (j && j.latitude != null ? { ip: j.ipAddress || '', city: j.cityName || '', lat: Number(j.latitude), lon: Number(j.longitude), tz: (Array.isArray(j.timeZones) && j.timeZones[0]) || '' } : null) },
  { name: 'get.geojs.io', weight: 0.5,
    base: 'https://get.geojs.io/v1/ip/geo.json', pin: (ip) => `https://get.geojs.io/v1/ip/geo/${ip}.json`,
    parse: (j) => (j && j.latitude != null ? { ip: j.ip || '', city: j.city || '', lat: Number(j.latitude), lon: Number(j.longitude), tz: j.timezone || '' } : null) },
];

function fetchWithTimeout(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal, cache: 'no-store' }).finally(() => clearTimeout(timer));
}

/* 取访客 IPv4：三个只回 IPv4 的回显服务并行，谁先给出合法 IPv4 用谁 */
async function detectIPv4() {
  const tries = IPV4_ECHO.map((src) =>
    fetchWithTimeout(src.url, 3500)
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => { const ip = src.pick(t || ''); return isIPv4(ip) ? { ip, source: src.name } : null; })
      .catch(() => null)
  );
  try {
    return await new Promise((resolve) => {
      let left = tries.length;
      tries.forEach((p) => p.then((hit) => {
        left -= 1;
        if (hit) resolve(hit);
        else if (!left) resolve(null);
      }));
      setTimeout(() => resolve(null), 3800);
    });
  } catch (e) { return null; }
}

/* ---------- v27: 国内 IP 库（IPv6 城市级自动校正） + 城市名地理编码 ---------- */

/* 只回 IPv6 的回显服务（对端只监听 IPv6） */
const IPV6_ECHO = [
  { name: 'icanhazip6', url: 'https://ipv6.icanhazip.com/', pick: (t) => t.trim() },
  { name: 'identme6', url: 'https://v6.ident.me/', pick: (t) => t.trim() },
  { name: 'ipify6', url: 'https://api6.ipify.org/', pick: (t) => t.trim() },
];
const isIPv6 = (s) => /^[0-9a-fA-F:]{6,}$/.test(String(s || '').trim()) && String(s).indexOf(':') !== -1;

async function detectIPv6() {
  const tries = IPV6_ECHO.map((src) =>
    fetchWithTimeout(src.url, 3500)
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => { const ip = src.pick(t || ''); return isIPv6(ip) ? { ip, source: src.name } : null; })
      .catch(() => null)
  );
  try {
    return await new Promise((resolve) => {
      let left = tries.length;
      tries.forEach((p) => p.then((hit) => {
        left -= 1;
        if (hit) resolve(hit);
        else if (!left) resolve(null);
      }));
      setTimeout(() => resolve(null), 3800);
    });
  } catch (e) { return null; }
}

/* 国内库 A：ipip.net 的“我的 IP”接口（同时返回连接所用的 IP 与省市，双栈下浏览器走 IPv6 时给的是 IPv6 的城市） */
async function lookupIpip() {
  try {
    const r = await fetchWithTimeout('https://myip.ipip.net/json', 3800);
    if (!r.ok) return null;
    const j = await r.json();
    const d = j && j.data;
    if (!d) return null;
    const loc = Array.isArray(d.location) ? d.location : [];
    const ip = String(d.ip || '');
    const isCn = String(loc[0] || '').indexOf('中国') !== -1;
    return {
      ip, isV6: ip.indexOf(':') !== -1,
      country: String(loc[0] || ''), province: String(loc[1] || '').trim(), city: String(loc[2] || '').trim(),
      foreign: !isCn,
    };
  } catch (e) { return null; }
}

/* 国内库 B：zxinc.org（支持按指定 IPv4/IPv6 查询，CORS 允许跨域）
   location 形如：'中国–内蒙古–呼和浩特 电信' / '中国\t内蒙古区\t\t通辽市 中国电信\t无线基站网络' / '中国–新疆 移动' / '美国–...' */
const CN_PROVINCES = /^(北京|天津|上海|重庆|河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾|内蒙古|广西|西藏|宁夏|新疆|香港|澳门)$/;
const CN_TELECOM_RE = /^(电信|联通|移动|广电|教育网|铁通|鹏博士|长城宽带|阿里云|腾讯云|华为云|百度云|亚马逊|微软|谷歌|谷歌公司|Cloudflare|IDC|机房|无线基站网络|中国电信|中国联通|中国移动)/i;
function parseZxincLocation(loc) {
  const s = String(loc || '');
  if (s.indexOf('中国') !== 0) return null; // 国内库只认中国境内 IP，国外返回 null 走别的路
  const raw = s.replace(/–/g, '\t').split(/\t+/).map((x) => x.trim()).filter(Boolean);
  if (raw.length < 2) return null;
  const names = raw.slice(1).map((x) => (x.split(/\s+/)[0] || '').trim()).filter((x) => /^[\u4e00-\u9fff]+$/.test(x));
  if (!names.length) return null;
  const bare = (x) => x.replace(/(特别行政区|自治区|自治州|地区|省|市|区|盟|州)$/g, '') || x;
  let province = '', city = '';
  const first = bare(names[0]);
  if (CN_PROVINCES.test(first)) {
    province = first;
    if (names.length >= 2) {
      const second = names[1];
      const sb = bare(second);
      if (CN_TELECOM_RE.test(second) || CN_TELECOM_RE.test(sb)) city = '';
      else city = (CN_PROVINCES.test(sb) && sb === first) ? first : second; // 直辖市（北京–北京）取市名
      // 第三段常是公司/机房说明，不当城市名用
    }
  } else {
    city = names[0];
  }
  if (!city || CN_TELECOM_RE.test(city)) return null;
  return { province, city };
}

async function lookupZxinc(ip) {
  try {
    const url = `https://ip.zxinc.org/api.php?type=json&ip=${encodeURIComponent(ip)}`;
    const r = await fetchWithTimeout(url, 3800);
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || j.code !== 0 || !j.data) return null;
    const p = parseZxincLocation(j.data.location);
    return p ? { ...p, ip } : null;
  } catch (e) { return null; }
}

/* 国内库 C：Baidu IP 库（无 CORS，用 JSONP 脚本方式；仅支持 IPv4）
   location 形如：'内蒙古自治区呼和浩特市 电信' / '北京市北京市 电信' / '美国' */
function parseBaiduLocation(loc) {
  const raw = String(loc || '').split(/\s+/)[0];
  if (!raw || !/[\u4e00-\u9fff]/.test(raw)) return null;
  const m = /^(?:[\u4e00-\u9fff]+?(?:省|自治区|特别行政区))?([\u4e00-\u9fff]{2,12}?(?:市|自治州|地区|盟|州))/ .exec(raw);
  const token = m ? m[1] : raw;
  // 去掉重复的直辖市名（"北京市北京市" → 取第一个"北京市"）
  const first = /^([\u4e00-\u9fff]{2,10}?市)/.exec(token);
  const city = first ? first[1] : (/^[\u4e00-\u9fff]{2,12}$/.test(token) && /(市|州|盟|区)$/.test(token) ? token : '');
  if (!city) return null;
  let province = '';
  const pm = /^([\u4e00-\u9fff]+?(?:省|自治区))/.exec(raw);
  if (pm) province = pm[1].replace(/(省|自治区)$/, '');
  return { province, city };
}

function jsonpGet(url, cbParam, timeoutMs = 3800) {
  return new Promise((resolve) => {
    const cb = '__onedoi_jp_' + Math.random().toString(36).slice(2, 10);
    let done = false;
    const fin = (v) => {
      if (done) return; done = true;
      /* 迟到回包不能再抛错：留一个空函数兜住（置 undefined 会让晚到的 script 直接 TypeError） */
      try { window[cb] = () => {}; } catch (e) { /* ignore */ }
      try { if (s && s.parentNode) s.parentNode.removeChild(s); } catch (e) { /* ignore */ }
      resolve(v);
    };
    window[cb] = (d) => fin(d);
    const s = document.createElement('script');
    s.src = url + (url.indexOf('?') === -1 ? '?' : '&') + cbParam + '=' + cb;
    s.async = true;
    s.onerror = () => fin(null);
    (document.head || document.documentElement).appendChild(s);
    setTimeout(() => fin(null), timeoutMs);
  });
}

async function lookupBaidu(ip) {
  try {
    const j = await jsonpGet(`https://opendata.baidu.com/api.php?query=${encodeURIComponent(ip)}&resource_id=6006&format=json&oe=utf8`, 'cb');
    const item = j && j.data && j.data[0];
    if (!item) return null;
    const p = parseBaiduLocation(item.location);
    return p ? { ...p, ip } : null;
  } catch (e) { return null; }
}

/* 城市名 → 经纬度（中文名优先；Open-Meteo 地理编码缺条目的城市走拼音别名，再不行用 wttr.in 内置地理编码）
   结果缓存 30 天（onedoi:geoc:v1） */
const CN_CITY_ALIAS = {
  '通辽': 'Tongliao', '兴安盟': 'Ulanhot', '乌兰浩特': 'Ulanhot', '锡林郭勒盟': 'Xilinhot', '锡林浩特': 'Xilinhot',
  '阿拉善盟': 'Bayanhot', '阿拉善左旗': 'Bayanhot', '巴彦淖尔': 'Bayan Nur', '巴彦淖尔市': 'Bayan Nur', '巴彦浩特': 'Bayanhot',
  '乌海': 'Wuhai', '抚顺': 'Fushun', '吉林': 'Jilin', '吉林市': 'Jilin', '厦门': 'Xiamen', '延边': 'Yanji', '延吉': 'Yanji',
  '哈密': 'Hami', '博尔塔拉': 'Bole', '博乐': 'Bole', '巴音郭楞': 'Korla', '库尔勒': 'Korla', '吐鲁番': 'Turpan',
  '昌吉': 'Changji', '伊犁': 'Yining', '伊宁': 'Yining', '海南州': 'Gonghe', '海西州': 'Delingha', '大理': 'Dali',
  '大理州': 'Dali', '呼伦贝尔': 'Hulunbuir', '海拉尔': 'Hailar', '满洲里': 'Manzhouli', '二连浩特': 'Erenhot',
  '鄂尔多斯': 'Ordos', '乌兰察布': 'Ulanqab', '集宁': 'Ulanqab', '临河': 'Linhe', '东胜': 'Dongsheng',
};
const loadGeoc = () => { try { const v = JSON.parse(localStorage.getItem(GEOC_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
const saveGeoc = (m) => {
  try {
    const keys = Object.keys(m);
    if (keys.length > 60) { keys.slice(0, keys.length - 60).forEach((k) => { delete m[k]; }); }
    localStorage.setItem(GEOC_KEY, JSON.stringify(m));
  } catch (e) { /* ignore */ }
};
const GEO_BAD_NAME = /机场|Airport|村|电厂|农场|林场|监狱|公司|管理局/i;

async function geocodeCity(rawName, provinceHint) {
  const name = String(rawName || '').trim();
  if (!name) return null;
  const bare = name.replace(/(特别行政区|自治区|自治州|地区|省|市|盟|州)$/g, '') || name;
  const cache = loadGeoc();
  const ck = bare + '|' + String(provinceHint || '');
  if (cache[ck] && cache[ck].ts && Date.now() - cache[ck].ts < 30 * 24 * 3600 * 1000) return cache[ck];
  const omSearch = async (q) => {
    try {
      const r = await fetchWithTimeout(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=zh&format=json`, 4500);
      if (!r.ok) return [];
      const j = await r.json();
      return Array.isArray(j && j.results) ? j.results : [];
    } catch (e) { return []; }
  };
  const pick = (list) => {
    const cn = list.filter((x) => x && x.country_code === 'CN' && Number.isFinite(Number(x.latitude)) && Number.isFinite(Number(x.longitude)));
    if (!cn.length) return null;
    const good = cn.filter((x) => !GEO_BAD_NAME.test(String(x.name || '')));
    const pool = good.length ? good : cn;
    if (provinceHint) {
      const prov = String(provinceHint).replace(/(省|自治区|市)$/, '');
      const hit = pool.find((x) => String(x.admin1 || '').indexOf(prov) !== -1 || String(x.admin2 || '').indexOf(prov) !== -1);
      if (hit) return hit;
      if (String(prov).length >= 2 && pool.every((x) => !String(x.admin1 || '').includes(prov[0]))) return null; // 省份对不上就当没找到
    }
    return pool[0];
  };
  let r = pick(await omSearch(bare));
  if (!r) {
    const al = CN_CITY_ALIAS[bare] || CN_CITY_ALIAS[name];
    if (al) r = pick(await omSearch(al));
  }
  if (!r) {
    // wttr.in 内置地理编码兜底（CORS *；中文地名可识别）
    try {
      const res = await fetchWithTimeout(`https://wttr.in/${encodeURIComponent(bare)}?format=j1`, 6000);
      if (res.ok) {
        const j = await res.json();
        const near = j && j.nearest_area && j.nearest_area[0];
        const country = String((near && near.country && near.country[0] && near.country[0].value) || '');
        if (near && Number.isFinite(Number(near.latitude)) && Number.isFinite(Number(near.longitude)) && country.indexOf('China') !== -1) {
          r = { name: bare, latitude: Number(near.latitude), longitude: Number(near.longitude), timezone: 'Asia/Shanghai' };
        }
      }
    } catch (e) { /* ignore */ }
  }
  if (!r) return null;
  let cname = String(r.name || '');
  if (!isZhCity(cname) || GEO_BAD_NAME.test(cname)) cname = bare; // 拼音/机场条目，显示仍用国内库给的中文城市名
  const out = { city: cname, lat: Number(Number(r.latitude).toFixed(3)), lon: Number(Number(r.longitude).toFixed(3)), tz: r.timezone || 'Asia/Shanghai', ts: Date.now() };
  cache[ck] = out;
  saveGeoc(cache);
  return out;
}

/* 用（可能锁定到的）ip 去问 5 个库，坐标聚簇加权多数票 */
async function lookupIpGeo(pinnedIp) {
  const settled = await Promise.all(IP_GEO_SOURCES.map((src) =>
    fetchWithTimeout(pinnedIp ? src.pin(pinnedIp) : src.base, 4200)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { const p = src.parse(j); return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { ...p, source: src.name, weight: src.weight } : null; })
      .catch(() => null)
  ));
  const valid = settled.filter(Boolean);
  if (!valid.length) return null;
  // 坐标聚簇（0.9° 内算同一城市圈）：成员数多的簇优先，其次加权分，再其次“有中文名”的簇得分高
  let bestMembers = null, bestScore = -1;
  for (const a of valid) {
    let score = 0, cnt = 0;
    const members = [];
    for (const b of valid) {
      if (Math.abs(a.lat - b.lat) <= 0.9 && Math.abs(a.lon - b.lon) <= 0.9) { score += b.weight + (isZhCity(b.city) ? 0.1 : 0); cnt += 1; members.push(b); }
    }
    const total = cnt * 10 + score; // 成员多的簇优先（10 倍权重）
    if (total > bestScore) { bestScore = total; bestMembers = members; }
  }
  const ranked = bestMembers.slice().sort((x, y) => (y.weight + (isZhCity(y.city) ? 0.2 : 0)) - (x.weight + (isZhCity(x.city) ? 0.2 : 0)));
  const top = ranked[0];
  const lat = Number(top.lat.toFixed(3));
  const lon = Number(top.lon.toFixed(3));
  let city = ranked.map((m) => m.city).find(isZhCity) || '';
  if (!city) {
    const rev = await reverseCity(lat, lon);
    if (isZhCity(rev)) city = rev;
    else city = ranked.map((m) => m.city).find(Boolean) || '';
  }
  // 从各库回包补齐访客 IPv4（直连时如果有的库回了 ip 字段就是 IPv4，可再锁定重查一次）
  const seenIp = valid.map((v) => v.ip).find(isIPv4) || '';
  return {
    city, lat, lon,
    tz: ranked.map((m) => m.tz).find(Boolean) || '',
    source: top.source,
    ip: pinnedIp || seenIp || '',
    votes: valid.map((v) => `${v.source}=${v.city || '?'}@${v.lat.toFixed(2)},${v.lon.toFixed(2)}`).join(' | '),
  };
}

/* 手动选城市（onedoi:city:v1）：访客点过城市后，一直用它，直到点「恢复自动定位」 */
function loadCityPick() {
  try { const v = JSON.parse(localStorage.getItem(CITY_KEY) || 'null'); return v && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lon)) ? v : null; } catch (e) { return null; }
}
function saveCityPick(v) { try { localStorage.setItem(CITY_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ } }
function clearCityPick() { try { localStorage.removeItem(CITY_KEY); } catch (e) { /* ignore */ } }

async function resolveGeo() {
  // 调试覆盖：URL 带 ?geo=纬度,经度（可选 ,城市名）时直接用，方便核对不同城市的天气（仅本机生效，不写缓存）
  try {
    const m = /[?&]geo=(-?[\d.]+),(-?[\d.]+)(?:,([^&#]+))?/.exec(location.search || '');
    if (m) {
      const lat = Number(m[1]), lon = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const city = m[3] ? decodeURIComponent(m[3]) : ((await reverseCity(lat, lon)) || '本地');
        return { city, lat, lon, tz: 'Asia/Shanghai', src: 'url', ts: Date.now() };
      }
    }
  } catch (e) { /* ignore */ }
  // 手动选城市优先（一旦选过就一直生效）
  const picked = loadCityPick();
  if (picked) return { city: picked.city, lat: Number(picked.lat), lon: Number(picked.lon), tz: picked.tz || 'Asia/Shanghai', src: 'manual', ts: Date.now() };
  const cached = loadGeo();
  if (cached && Date.now() - cached.ts < GEO_TTL && cached.city) return cached;
  const fallback = guessCity();
  // 1) 已授权定位：用精确坐标（反查城市名失败也能用）
  try {
    if (navigator.permissions && navigator.geolocation) {
      const perm = await navigator.permissions.query({ name: 'geolocation' });
      if (perm && perm.state === 'granted') {
        const pos = await new Promise((res, rej) => {
          const t = setTimeout(() => rej(new Error('timeout')), 4000);
          navigator.geolocation.getCurrentPosition(
            (p) => { clearTimeout(t); res(p); },
            (e) => { clearTimeout(t); rej(e); },
            { enableHighAccuracy: false, timeout: 4000, maximumAge: 10 * 60 * 1000 }
          );
        });
        const lat = Number(pos.coords.latitude.toFixed(3));
        const lon = Number(pos.coords.longitude.toFixed(3));
        const city = (await reverseCity(lat, lon)) || fallback.city;
        const out = { city, lat, lon, tz: fallback.tz, src: 'gps', ts: Date.now() };
        saveGeo(out);
        return out;
      }
    }
  } catch (e) { /* 定位不可用，继续 IP */ }
  // 2) v27：国内库对 IPv6 的城市级定位优先（自动校正国际库对 IPv4 出口池的省会误标）
  try {
    // 所有探测同时起跑：ipip 不依赖回显；国际 5 库先发出但不阻塞（只有国内库全无结果时才等它）
    const ipipP = lookupIpip().catch(() => null);
    const [v4, v6] = await Promise.all([
      detectIPv4().catch(() => null),
      detectIPv6().catch(() => null),
    ]);
    const ipv4 = v4 && v4.ip ? v4.ip : '';
    const ipv6 = v6 && v6.ip ? v6.ip : '';
    // 国际 5 库（锁定 IPv4）的多数票兜底：现在发出，不等
    const intlP = (async () => {
      if (ipv4) { const r = await lookupIpGeo(ipv4).catch(() => null); if (r) return r; }
      const r0 = await lookupIpGeo('').catch(() => null);
      if (r0 && r0.ip && (!v4 || v4.ip !== r0.ip)) { const retry = await lookupIpGeo(r0.ip).catch(() => null); if (retry) return retry; }
      return r0;
    })();
    intlP.catch(() => {});
    // 国内库：ipip.net（按连接协议，浏览器走 v6 时给 v6 城市）、zxinc（按 ipv6/ipv4 查）、Baidu（按 ipv4）
    const [ipip, zx6, zx4, baidu] = await Promise.all([
      ipipP,
      ipv6 ? lookupZxinc(ipv6).catch(() => null) : Promise.resolve(null),
      ipv4 ? lookupZxinc(ipv4).catch(() => null) : Promise.resolve(null),
      ipv4 ? lookupBaidu(ipv4).catch(() => null) : Promise.resolve(null),
    ]);
    // 候选国内城市（v6 优先：按城市分配的前缀更准）
    const cnCandidates = [];
    if (zx6 && zx6.city) cnCandidates.push({ city: zx6.city, province: zx6.province, source: 'zxinc6', ip: ipv6 });
    if (ipip && ipip.isV6 && ipip.city) cnCandidates.push({ city: ipip.city, province: ipip.province, source: 'ipip6', ip: ipip.ip });
    if (baidu && baidu.city) cnCandidates.push({ city: baidu.city, province: baidu.province, source: 'baidu', ip: ipv4 });
    if (zx4 && zx4.city) cnCandidates.push({ city: zx4.city, province: zx4.province, source: 'zxinc4', ip: ipv4 });
    if (ipip && !ipip.isV6 && ipip.city) cnCandidates.push({ city: ipip.city, province: ipip.province, source: 'ipip4', ip: ipip.ip });
    // 国内候选按“IPv6 城市级 > IPv4 城市级”排序；同一城市多票也稳定
    const cnVote = {};
    cnCandidates.forEach((c) => {
      const k = c.city.replace(/(市|地区|盟|州)$/g, '');
      if (!cnVote[k]) cnVote[k] = { city: c.city, province: c.province || '', votes: 0, sources: [], score: 0 };
      cnVote[k].votes += 1;
      cnVote[k].sources.push(c.source);
      cnVote[k].score += /6$/.test(c.source) ? 3 : 1; // IPv6 城市级权重高
      if (!cnVote[k].province && c.province) cnVote[k].province = c.province;
    });
    const cnRanked = Object.values(cnVote).sort((a, b) => b.score - a.score || b.votes - a.votes);
    // —— 决策：国内库（尤其 IPv6）能给出城市级坐标时，立即采用（不等国际库） ——
    for (const cand of cnRanked) {
      const place = await geocodeCity(cand.city, cand.province);
      if (place) {
        const intl = await Promise.race([intlP, new Promise((res) => setTimeout(() => res(null), 50))]).catch(() => null);
        const out = { city: place.city || cand.city, lat: place.lat, lon: place.lon, tz: place.tz || fallback.tz, src: 'ip', source: cand.sources[0], cn: cand.city, intl: intl ? intl.city : '', ip: ipv4 || '', votes: `cn(${cand.sources.join('+')})=${cand.city}@${place.lat},${place.lon}${intl ? ' | intl=' + intl.votes : ''}`, ts: Date.now() };
        saveGeo(out);
        return out;
      }
    }
    // 国内库没有可用城市 → 国际 IPv4 多数票兜底（与 v22 相同）
    const intl = await intlP.catch(() => null);
    if (intl) {
      let city = intl.city || '';
      if (!isZhCity(city)) {
        const cn = await reverseCity(intl.lat, intl.lon);
        if (isZhCity(cn)) city = cn;
      }
      if (!city) city = fallback.city;
      const out = { city, lat: intl.lat, lon: intl.lon, tz: intl.tz || fallback.tz, src: 'ip', source: intl.source, ip: intl.ip || '', votes: intl.votes, ts: Date.now() };
      saveGeo(out);
      return out;
    }
  } catch (e) { /* IP 定位失败，用默认 */ }
  return fallback;
}

async function fetchWeatherAt(lat, lon) {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&past_days=1&forecast_days=1&timezone=auto`, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    const cur = j && j.current, d = j && j.daily;
    if (!cur || cur.temperature_2m == null) return null;
    const todayIdx = Array.isArray(d?.time) ? d.time.length - 1 : 0;
    const yestIdx = todayIdx > 0 ? todayIdx - 1 : 0;
    return {
      temp: Math.round(cur.temperature_2m),
      feels: cur.apparent_temperature != null ? Math.round(cur.apparent_temperature) : null,
      code: cur.weather_code,
      isDay: cur.is_day === 1,
      max: d?.temperature_2m_max ? Math.round(d.temperature_2m_max[todayIdx]) : null,
      min: d?.temperature_2m_min ? Math.round(d.temperature_2m_min[todayIdx]) : null,
      prevMax: d?.temperature_2m_max && todayIdx > 0 ? Math.round(d.temperature_2m_max[yestIdx]) : null,
    };
  } catch (e) { return null; }
}

/* 贴心提醒：按天气码 + 体感/温差/高温/低温给一句 */
function buildWeatherAdvice(wx) {
  if (!wx) return { text: '', tag: '' };
  const scene = wmoScene(wx.code);
  const code = Number(wx.code);
  const t = wx.feels != null ? wx.feels : wx.temp;
  if (scene === 'rain' || code >= 95) {
    return { text: code >= 95 ? '外面在打雷下雨，雨具收好，非必要先别站在树下。' : '外面在下雨，出门记得带伞，路滑慢一点走。', tag: '雨天提醒' };
  }
  if (scene === 'snow') return { text: '下雪了，出门注意地滑，多穿一件别着凉。', tag: '雪天提醒' };
  const parts = [];
  if (wx.max != null && wx.min != null && wx.max - wx.min >= 10) parts.push('早晚温差大，随手带件薄外套');
  if (wx.prevMax != null && wx.max != null && wx.max - wx.prevMax >= 5) parts.push('今天降温了，注意保暖，别着凉感冒');
  if (t != null && t <= 5) parts.push('外面挺冷的，注意保暖，别着凉感冒');
  else if (t != null && t <= 12) parts.push('有点凉，多穿一件，别着凉');
  if (t != null && t >= 32) parts.push('天气热，多喝水，保持水分充足，身体更健康');
  else if (t != null && t >= 28 && !parts.length) parts.push('有点热，多喝水，保持水分充足');
  if (parts.length) return { text: parts.join('；') + '。', tag: '温度提醒' };
  if (scene === 'overcast') return { text: '今天是阴天，光线暗暗的——阴天也要保持好心情。', tag: '阴天提醒' };
  if (scene === 'cloudy') return { text: '云有点多，但风还不错，出门走两步心情会好一点。', tag: '多云提醒' };
  return { text: '今天晴得很好，多出去走走吧，晒晒太阳。', tag: '晴天提醒' };
}

function paintWeather(wx, place) {
  const wxChip = $('#loaderWx');
  const adv = $('#loaderAdvice');
  if (!wx) return;
  const scene = wmoScene(wx.code);
  const cond = WMO_LABEL[Number(wx.code)] || '天气';
  if (wxChip) {
    if ($('#lwxPlace')) $('#lwxPlace').textContent = place || '本地';
    if ($('#lwxTemp')) $('#lwxTemp').textContent = fmtTemp(wx.temp);
    if ($('#lwxCond')) $('#lwxCond').textContent = `${WMO_ICON(wx.code)} ${cond}`;
    if ($('#lwxRange')) $('#lwxRange').textContent = wx.max != null && wx.min != null ? `${wx.max}° / ${wx.min}°` : '';
    wxChip.hidden = false;
  }
  const a = buildWeatherAdvice(wx);
  if (adv && a.text) {
    adv.innerHTML = `<span><b>${a.tag}</b> · ${a.text}</span>`;
    adv.hidden = false;
  }
  // 顶部时钟栏的天气数字也跟着换成本地温度
  updateClock();
  void scene;
}

/* ------------------- v22: 手动选城市（天气位置的兜底开关） ------------------- */
/* 自动 IP 定位即使锁了 IPv4 也可能遇到库标注偏差（比如整段政企/校园网出口被标到省会）。
   这里给访客一个自己选城市的入口（点加载屏天气或顶部时间栏），选完存在 localStorage
   onedoi:city:v1，永久生效直到点「恢复自动定位」。城市检索用 Open-Meteo 的地理编码接口。 */
let __loaderApply = null;

async function searchCity(q) {
  const name = String(q || '').trim();
  if (!name) return [];
  try {
    const r = await fetchWithTimeout(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=zh&format=json`, 5000);
    if (!r.ok) return [];
    const j = await r.json();
    const list = Array.isArray(j && j.results) ? j.results : [];
    return list.filter((x) => Number.isFinite(Number(x.latitude)) && Number.isFinite(Number(x.longitude)));
  } catch (e) { return []; }
}

/* 切到手动城市：拉天气 → 写缓存 → 立刻重绘加载屏/提醒/时钟 */
async function applyManualCity(pick) {
  if (!pick || !Number.isFinite(Number(pick.lat)) || !Number.isFinite(Number(pick.lon))) return null;
  const wx = await fetchWeatherAt(Number(pick.lat), Number(pick.lon));
  if (!wx) return null;
  const geo = { city: pick.city, lat: Number(pick.lat), lon: Number(pick.lon), tz: pick.tz || 'Asia/Shanghai', src: 'manual' };
  saveWx({ ts: Date.now(), wx, geo: { lat: geo.lat, lon: geo.lon, city: geo.city } });
  window.__wx = { wx, geo };
  if (__loaderApply) __loaderApply(wmoScene(wx.code), wx.isDay);
  paintWeather(wx, geo.city);
  return wx;
}

/* 恢复自动定位：清掉手动城市和地理缓存 → 重新走 IPv4 锁定 + 多源共识 */
async function resetAutoGeo() {
  clearCityPick();
  try { localStorage.removeItem(GEO_KEY); } catch (e) { /* ignore */ }
  const geo = await resolveGeo();
  const wx = await fetchWeatherAt(geo.lat, geo.lon);
  if (!wx) return { geo, wx: null };
  saveWx({ ts: Date.now(), wx, geo: { lat: geo.lat, lon: geo.lon, city: geo.city } });
  window.__wx = { wx, geo };
  if (__loaderApply) __loaderApply(wmoScene(wx.code), wx.isDay);
  paintWeather(wx, geo.city);
  return { geo, wx };
}

function initWeatherPicker() {
  const modal = $('#wxCityModal');
  if (!modal) return;
  const input = $('#wxCityInput');
  const results = $('#wxCityResults');
  const msg = $('#wxCityMsg');
  const now = $('#wxCityNow');
  const setMsg = (t) => { if (!msg) return; msg.hidden = !t; msg.textContent = t || ''; };
  const close = () => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('wx-city-locked');
  };
  const paintNow = () => {
    if (!now) return;
    const w = window.__wx || {};
    const g = w.geo || {};
    const wx = w.wx || (loadWx()?.wx || null) || null;
    const pick = loadCityPick();
    const bits = [];
    if (g.city) bits.push(`当前：${g.city}${wx && wx.temp != null ? ' · ' + fmtTemp(wx.temp) + ' ' + (WMO_LABEL[Number(wx.code)] || '') : ''}`);
    if (pick) bits.push(`已手动指定城市，会自动记住`);
    else if (g.src === 'ip') bits.push(`自动定位${g.ip ? '（IPv4 ' + g.ip + '）' : ''}：${g.city || '未知'}`);
    else if (g.src === 'gps') bits.push('自动定位：GPS 精确位置');
    else if (g.src === 'tz' || g.src === 'default') bits.push('自动定位未成功，暂用了默认城市');
    now.textContent = bits.join('　');
  };
  const renderResults = (list) => {
    if (!results) return;
    results.innerHTML = '';
    if (!list.length) { results.hidden = true; return; }
    list.forEach((r) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wx-city-item';
      const subParts = [];
      // 去重：上级名和城市名相同或包含它（如 上海 / 上海市）就不再重复显示
      [r.admin1, r.admin2, r.country].forEach((v) => {
        if (!v) return;
        const s = String(v);
        if (s === r.name || s.indexOf(r.name) !== -1) return;
        if (subParts.indexOf(s) === -1) subParts.push(s);
      });
      const nm = document.createElement('span'); nm.className = 'wci-name'; nm.textContent = r.name || '';
      const sb = document.createElement('span'); sb.className = 'wci-sub'; sb.textContent = subParts.join(' · ');
      b.appendChild(nm); b.appendChild(sb);
      b.addEventListener('click', async () => {
        setMsg('正在获取天气…');
        const pick = { city: r.name, lat: Number(r.latitude), lon: Number(r.longitude), tz: r.timezone || 'Asia/Shanghai' };
        saveCityPick(pick);
        const wx = await applyManualCity(pick);
        if (wx) {
          setMsg(`已切到 ${r.name}：${fmtTemp(wx.temp)} ${WMO_LABEL[Number(wx.code)] || ''} · 已记住，下次打开还是这里`);
          paintNow();
          renderResults([]);
        } else setMsg('天气接口没返回，稍后再点一次试试');
      });
      results.appendChild(b);
    });
    results.hidden = false;
  };
  const open = () => {
    setMsg('');
    paintNow();
    renderResults([]);
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('wx-city-locked');
    setTimeout(() => { try { input?.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 80);
  };
  $('#timeLabel')?.addEventListener('click', open);
  $('#timeLabel')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  $('#loaderWx')?.addEventListener('click', open);
  $$('[data-wxcity-close]', modal).forEach((el) => el.addEventListener('click', close));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) { e.preventDefault(); close(); } });
  $('#wxCityForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = (input?.value || '').trim();
    if (!q) { setMsg('先输入城市名，比如“呼和浩特”或“上海”'); return; }
    setMsg('查询中…');
    const list = await searchCity(q);
    if (!list.length) { setMsg('没找到这个城市，换个写法试试（例如“呼和浩特”“上海”“东京”）'); renderResults([]); return; }
    setMsg('点一个城市就能切换');
    renderResults(list);
  });
  $('#wxCityAuto')?.addEventListener('click', async () => {
    setMsg('已恢复自动定位，正在重新定位…');
    const r = await resetAutoGeo().catch(() => null);
    if (r && r.wx) { setMsg(`已恢复自动定位：${r.geo.city} · ${fmtTemp(r.wx.temp)} ${WMO_LABEL[Number(r.wx.code)] || ''}`); paintNow(); }
    else if (r && r.geo) { setMsg(`已恢复自动定位：${r.geo.city || '本地'}`); paintNow(); }
    else setMsg('自动定位失败，请稍后再试');
  });
  window.__wxDebug = Object.assign(window.__wxDebug || {}, { searchCity, applyManualCity, resetAutoGeo });
}

function initLoaderScene() {
  const el = $('#loader');
  if (!el) return;
  const buildParticles = () => {
    const rain = el.querySelector('.ls-rain');
    const snow = el.querySelector('.ls-snow');
    const n = window.innerWidth < 720 ? 26 : 46;
    if (rain && !rain.children.length) {
      let html = '';
      for (let i = 0; i < n; i++) {
        const left = (i / n) * 112 - 6 + (i % 3) * 1.6;
        const dur = (0.55 + (i % 5) * 0.09).toFixed(2);
        const delay = (-(i % 9) * 0.13).toFixed(2);
        html += `<i style="left:${left.toFixed(1)}%;animation-duration:${dur}s;animation-delay:${delay}s"></i>`;
      }
      rain.innerHTML = html;
    }
    if (snow && !snow.children.length) {
      const n2 = window.innerWidth < 720 ? 22 : 38;
      let html = '';
      for (let i = 0; i < n2; i++) {
        const left = (i / n2) * 100 + ((i * 7) % 5);
        const dur = (3.2 + (i % 6) * 0.6).toFixed(2);
        const delay = (-(i % 11) * 0.55).toFixed(2);
        const size = 3 + (i % 4) * 1.3;
        html += `<i style="left:${left.toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;animation-duration:${dur}s;animation-delay:${delay}s"></i>`;
      }
      snow.innerHTML = html;
    }
  };
  buildParticles();

  // 时段：优先用当地 is_day（天气拿到后），其次本地时钟
  const timeOfDay = () => {
    const h = new Date().getHours();
    if (h >= 5 && h < 7) return 'sunrise';
    if (h >= 7 && h < 17) return 'day';
    if (h >= 17 && h < 19) return 'sunset';
    return 'night';
  };
  let time = timeOfDay();

  let userQuipTouched = false;
  const apply = (scene, isDay) => {
    if (isDay === 0) time = 'night';
    else if (isDay === 1 && time === 'night') time = timeOfDay();
    el.dataset.time = time;
    el.dataset.scene = scene;
    const h = new Date().getHours();
    el.classList.toggle('is-flying', scene === 'clear' && (time === 'day' || time === 'sunrise') && h >= 6 && h < 18);
    const quip = $('#loaderQuip');
    if (quip && !window.__loaderQuipRotated) {
      const lines = {
        clear: time === 'sunrise' ? '正在把日出装进浏览器…' : (time === 'sunset' ? '正在把晚霞铺开，稍等…' : '正在给小飞机让出航线…'),
        cloudy: '正在把云一朵朵摆好…',
        overcast: '天色有点阴，正在开灯…',
        rain: '外面在下雨，正在把页面撑起来…',
        snow: '下雪了，正在接住每一片…',
      };
      const nightLines = { clear: '正在把星星一颗颗点亮…', rain: '夜里也下雨，正在听雨…', snow: '夜里的雪，正在慢慢落下…', overcast: '夜色有点沉，正在点一盏灯…', cloudy: '云在夜里，正在慢慢走…' };
      quip.textContent = (time === 'night' && nightLines[scene]) ? nightLines[scene] : (lines[scene] || lines.clear);
      if (window.__loaderQuipRotated) { quipIdx = 0; }
    }
  };

  // v22: 暴露给「手动选城市」用，切换城市后可以立刻重绘场景/文案
  __loaderApply = apply;

  // 先用缓存（若新鲜），保证第一帧就是对的天气
  const cached = loadWx();
  const fresh = !!(cached && Date.now() - cached.ts < WX_TTL && cached.wx);
  if (fresh) {
    apply(wmoScene(cached.wx.code), cached.wx.isDay);
    paintWeather(cached.wx, cached.geo?.city);
  } else {
    apply('clear');
  }

  // 实时解析：地理 → 天气
  (async () => {
    const geo = await resolveGeo();
    // 若已有同坐标的更新缓存，直接用
    let wx = null;
    if (fresh && cached.geo && Math.abs(cached.geo.lat - geo.lat) < 0.05 && Math.abs(cached.geo.lon - geo.lon) < 0.05) {
      wx = cached.wx;
      window.__wx = { wx, geo };
      paintWeather(wx, geo.city || cached.geo.city);
      return;
    }
    wx = await fetchWeatherAt(geo.lat, geo.lon);
    if (!wx) {
      // 网络失败：回退到缓存里的旧天气，总比没有好
      if (cached && cached.wx) { paintWeather(cached.wx, cached.geo?.city); apply(wmoScene(cached.wx.code), cached.wx.isDay); }
      return;
    }
    // 调试覆盖（?geo=）不写缓存，避免把测试位置留给正常访问
    if (geo.src !== 'url') saveWx({ ts: Date.now(), wx, geo: { lat: geo.lat, lon: geo.lon, city: geo.city } });
    window.__wx = { wx, geo };
    apply(wmoScene(wx.code), wx.isDay);
    paintWeather(wx, geo.city);
  })();
  window.__wxDebug = Object.assign(window.__wxDebug || {}, { buildWeatherAdvice, wmoScene, WMO_LABEL });
}

/* --------------------- journal peek · 日长一角（碎碎念 / 相册） --------------------- */
/* 只显示云端 whispers / gallery 的真实内容；不内置任何样例照片或文案，
 * 没有内容时显示空态，绝不出现示例数据（样例图在日长本地模式里也另有开关）。 */
function pkEscape(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function pkShortDate(raw) {
  const d = new Date(raw || '');
  if (isNaN(d.getTime())) return '';
  const b = new Date(d.getTime() + 8 * 3600 * 1000);
  return `${b.getUTCMonth() + 1}/${b.getUTCDate()}`;
}
function pkMediaType(item) {
  const t = String(item.type || '');
  const u = String(item.url || '');
  if (t === 'video' || t === 'gif') return t;
  if (/\.(mp4|webm|mov|ogv)(\?|#|$)/i.test(u)) return 'video';
  if (/\.gif(\?|#|$)/i.test(u)) return 'gif';
  return 'image';
}
function pkPickGallery(remote) {
  // 过滤掉任何残留的示例路径，只保留真实上传的图片 / 动图 / 视频
  return (remote || []).filter((g) => g && g.url && !/\/gallery\/sample-|\/gallery\/g-sample|assets\/photos\//i.test(g.url)).slice(0, 6);
}
function initJournalPeek() {
  const host = $('#journal-peek');
  if (!host) return { refresh: () => {} };
  const notesEl = $('#pkNotes');
  const galEl = $('#pkGallery');
  const journalApi = window.__journal;

  const renderNotes = (list) => {
    if (!notesEl) return;
    const items = Array.isArray(list) ? list.slice(0, 4) : [];
    if (!items.length) { notesEl.innerHTML = '<p class="pk-empty">还没有碎碎念，去日长贴一张吧</p>'; return; }
    notesEl.innerHTML = items.map((w, i) => {
      const tone = Math.max(0, Math.min(4, Number(w.tone) || 0));
      const label = pkEscape(w.mood || ['平静', '开心', '松弛', '想事', '发呆'][tone] || '');
      return `<button type="button" class="pk-sticky tone-${tone}" data-journal-jump="whispers" style="--rot:${(i % 2 ? 1.4 : -1.2) + (i - 1.5) * 0.35}deg" aria-label="打开日长碎碎念：${pkEscape(w.text)}">
        <span class="pk-sticky-tape" aria-hidden="true"></span>
        <span class="pk-sticky-text">${pkEscape(w.text)}</span>
        <span class="pk-sticky-foot"><b>${pkShortDate(w.created_at)}</b><em>${label}</em></span>
      </button>`;
    }).join('');
  };
  const renderGallery = (list) => {
    if (!galEl) return;
    const items = Array.isArray(list) ? list.slice(0, 6) : [];
    if (!items.length) { galEl.innerHTML = '<p class="pk-empty">最近相册还空着，去日长放一张吧</p>'; return; }
    galEl.innerHTML = items.map((g, i) => {
      const type = pkMediaType(g);
      const big = i === 0 || i === 3;
      // v20: 视频 / 动图直接能在卡片里播放（点视频就地播放，不跳走）；图片保持原始比例不裁切
      const media = type === 'video'
        ? `<video src="${pkEscape(g.url)}"${g.poster ? ` poster="${pkEscape(g.poster)}"` : ''} muted loop playsinline preload="metadata" data-pk-video></video><span class="pk-gal-play" aria-hidden="true">▶</span>`
        : `<img src="${pkEscape(g.url)}" alt="${pkEscape(g.caption || '日长相册')}" loading="lazy" decoding="async" />`;
      return `<button type="button" class="pk-gal${big ? ' is-big' : ''}" data-journal-jump="gallery" aria-label="打开日长最近相册：${pkEscape(g.caption || '')}">
        <span class="pk-gal-inner">${media}${type === 'gif' ? '<span class="pk-gal-tag" aria-hidden="true">GIF</span>' : ''}<span class="pk-gal-cap">${pkEscape(g.caption || '')}</span></span>
      </button>`;
    }).join('');
  };

  renderNotes([]);
  renderGallery([]);

  // 点任意便签 / 照片 / 更多：打开日长并跳到对应区块
  const jump = (target) => {
    const api = window.__journal;
    if (api && api.openAt) api.openAt(target);
    else { const btn = $('#journalBtn'); if (btn) btn.click(); }
  };
  host.addEventListener('click', (e) => {
    const el = e.target.closest('[data-journal-jump]');
    if (!el) return;
    // v20: 点的是最近相册里的视频 → 就地播放 / 暂停，不跳去日长
    const vid = e.target.closest('[data-pk-video]');
    if (vid) {
      e.preventDefault();
      e.stopPropagation();
      try {
        if (vid.paused) {
          host.querySelectorAll('[data-pk-video]').forEach((v) => { if (v !== vid) { try { v.pause(); } catch (err) { /* ignore */ } } });
          vid.controls = true;
          vid.play().catch(() => { try { vid.controls = true; } catch (err) { /* ignore */ } });
        } else {
          vid.pause();
        }
      } catch (err) { /* ignore */ }
      return;
    }
    e.preventDefault();
    jump(el.dataset.journalJump || 'journal');
  });

  // 云端：只拉真实内容；空表或失败显示空态，不回退到样例
  const refresh = async () => {
    const [w, g] = await Promise.all([
      fetchRemoteWhispers(4).catch(() => null),
      fetchRemoteGallery(12).catch(() => null),
    ]);
    renderNotes(Array.isArray(w) ? w : []);
    renderGallery(pkPickGallery(Array.isArray(g) ? g : []));
  };
  refresh();
  // 每 45 秒静默刷新一次（页面可见时），日长那边发了新的，这边也能跟上
  let timer = 0;
  const tick = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!document.hidden) await refresh();
      tick();
    }, 45000);
  };
  tick();
  return { refresh };
}

/* ------------------------- nested journal layer -------------------------- */
function initJournal() {
  const layer = $('#journalLayer');
  const frame = $('#journalFrame');
  const closeBtn = $('#journalClose');
  if (!layer || !frame) return { isOpen: () => false };
  let open = false;
  let loaded = false;
  let lastTrigger = null;
  let quipTimer = 0;
  let waitTimer = 0;
  let readyTimer = 0;
  let pollTimer = 0;

  const stopJournalLoading = () => {
    clearInterval(quipTimer); quipTimer = 0;
    clearTimeout(waitTimer); waitTimer = 0;
    clearTimeout(readyTimer); readyTimer = 0;
    clearInterval(pollTimer); pollTimer = 0;
    layer.classList.add('ready');
  };
  // 幽默提示轮播（加载一久就换一句）
  const startQuips = () => {
    const quip = $('#jlQuip');
    if (!quip) return;
    const QUIPS = [
      '正在把日子一页页翻开…',
      '正在给天气挑一件好看的外套',
      '贴纸们听说你要来，正在排队',
      '马上就好，日长刚泡好一杯茶',
    ];
    let i = 0;
    quipTimer = setInterval(() => {
      quip.style.opacity = '0';
      setTimeout(() => { i = (i + 1) % QUIPS.length; quip.textContent = QUIPS[i]; quip.style.opacity = '1'; }, 180);
    }, 950);
  };
  // iframe 内部 DOM 真正就绪就解除（比 load 早很多，load 要等全部图片）
  const pollFrameReady = () => {
    let tries = 0;
    pollTimer = setInterval(() => {
      tries += 1;
      try {
        const doc = frame.contentDocument;
        if (doc && doc.readyState !== 'loading' && (doc.querySelector('#today') || doc.querySelector('.site-header'))) {
          stopJournalLoading();
          return;
        }
      } catch (e) { /* 跨域等异常，交给兜底 */ }
      if (tries > 60) clearInterval(pollTimer); // ~6s 后停止高频轮询，交给 load / 兜底
    }, 100);
  };

  const load = () => {
    if (loaded) return;
    loaded = true;
    startQuips();
    // 5 秒还没进入 → 显示耐心提示；8 秒硬兜底直接放行，绝不长时间卡黑屏
    waitTimer = setTimeout(() => { const w = $('#jlWait'); if (w && !layer.classList.contains('ready')) w.hidden = false; }, 5000);
    readyTimer = setTimeout(stopJournalLoading, 8000);
    frame.addEventListener('load', stopJournalLoading);
    pollFrameReady();
    frame.src = frame.dataset.src;
  };

  const setJournal = (next, trigger) => {
    if (next === open) return;
    open = next;
    if (open) {
      lastTrigger = trigger || document.activeElement;
      load();
      if (document.body.classList.contains('menu-open')) setMenu(false);
      layer.classList.add('open');
      layer.setAttribute('aria-hidden', 'false');
      document.body.classList.add('journal-open');
      document.documentElement.classList.add('journal-locked');
      window.setTimeout(() => closeBtn && closeBtn.focus({ preventScroll: true }), 80);
    } else {
      layer.classList.remove('open', 'sheet-open');
      layer.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('journal-open');
      document.documentElement.classList.remove('journal-locked');
      if (lastTrigger && lastTrigger.focus) lastTrigger.focus({ preventScroll: true });
    }
  };

  ['#journalBtn', '#journalBtnMobile'].forEach((sel) => {
    const btn = $(sel);
    if (!btn) return;
    btn.addEventListener('click', () => setJournal(true, btn));
    btn.addEventListener('pointerenter', load, { once: true });
  });
  // 首屏「日长」传送门车票：点击/回车打开，悬停预加载 + 指针 3D 倾斜
  const portal = $('#journalPortal');
  if (portal) {
    portal.addEventListener('click', (e) => { e.preventDefault(); setJournal(true, portal); });
    portal.addEventListener('pointerenter', load, { once: true });
    if (!isTouch) {
      portal.addEventListener('pointermove', (e) => {
        const r = portal.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        portal.style.setProperty('--ry', `${(nx * 5).toFixed(2)}deg`);
        portal.style.setProperty('--rx', `${(-ny * 4).toFixed(2)}deg`);
      });
      portal.addEventListener('pointerleave', () => {
        portal.style.setProperty('--ry', '0deg');
        portal.style.setProperty('--rx', '0deg');
      });
    }
  }
  closeBtn && closeBtn.addEventListener('click', () => setJournal(false));
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'Escape' || e.key === 'Esc') && open) {
      e.preventDefault();
      setJournal(false);
    }
  });
  // 从主站预览卡 / 其它区块带目标跳进日长：打开后向 iframe 发一条 solarlog:jump 消息
  let pendingJump = null;
  const sendJump = (target) => {
    try {
      if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'solarlog:jump', target }, '*');
    } catch (e) { /* 跨域等异常忽略 */ }
  };
  const openAt = (target) => {
    pendingJump = target || null;
    setJournal(true);
    if (pendingJump) {
      frame.addEventListener('load', () => { sendJump(pendingJump); pendingJump = null; }, { once: true });
      // 已经加载过：等一帧让它从幕布里出来再发
      if (loaded) setTimeout(() => { if (pendingJump) { sendJump(pendingJump); pendingJump = null; } }, 900);
    }
  };
  // v34：深链 —— 主站地址带 #d=<id>（阅读页「复制链接」得到的）→ 打开日长并直接翻开那一则
  const openPost = (id) => {
    if (!id || !layer) return;
    const go = () => {
      try { if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'solarlog:deep', id }, '*'); } catch (e) { /* ignore */ }
    };
    const wasOpen = open;
    setJournal(true);
    if (!wasOpen) { frame.addEventListener('load', () => setTimeout(go, 700), { once: true }); }
    setTimeout(go, wasOpen ? 200 : 1600);
    setTimeout(go, wasOpen ? 600 : 2600);
  };
  const hashDeep = () => {
    const h = String(location.hash || '');
    if (h.indexOf('#d=') !== 0) return '';
    try { return decodeURIComponent(h.slice(3)); } catch (e) { return h.slice(3); }
  };
  const bootDeep = hashDeep();
  if (bootDeep) setTimeout(() => openPost(bootDeep), 600);
  window.addEventListener('hashchange', () => { const id = hashDeep(); if (id) openPost(id); });

  window.addEventListener('message', (e) => {
    const d = e && e.data;
    if (d && d.type === 'solarlog:ready' && pendingJump) { sendJump(pendingJump); pendingJump = null; }
    if (d && d.type === 'solarlog:close') setJournal(false);
    // v28：日长阅读页是全屏的（自带顶栏与合上键）→ 它打开时把外层 journal 顶栏收起来，只留一个关闭入口
    if (d && d.type === 'solarlog:sheet') layer.classList.toggle('sheet-open', !!d.open);
  });
  window.__journal = { open: () => setJournal(true), close: () => setJournal(false), isOpen: () => open, openAt };
  return { isOpen: () => open, openAt };
}

/* ------------------- site copy (own words, synced) ------------------------ */
const PORTAL_STYLES = { a: '深色车票', b: '天气唱片', c: '竖排书签' };
function portalStyle() {
  let v = '';
  try { v = new URLSearchParams(location.search).get('portal') || ''; } catch (e) { /* ignore */ }
  if (!PORTAL_STYLES[v]) { try { v = localStorage.getItem('onedoi:portal:style') || ''; } catch (e) { v = ''; } }
  return PORTAL_STYLES[v] ? v : 'a';
}
function applyPortalStyle(v) {
  const p = $('#journalPortal');
  if (!p || !PORTAL_STYLES[v]) return;
  p.setAttribute('data-style', v);
  // 唱片外圈文字跟随入口文案
  const rim = $('#jpRimText');
  if (rim) {
    const c = activeSiteCopy || mergeCopy(loadLocalCopy());
    let base = `${c.portalTitle1 || "OneDoi's"} · ${c.portalTitle2 || 'Vivid Circle'} · 日长 SOLARLOG · `;
    while (base.length < 96) base += base;
    rim.textContent = base;
  }
}
function setPortalStyle(v) {
  if (!PORTAL_STYLES[v]) return;
  try { localStorage.setItem('onedoi:portal:style', v); } catch (e) { /* ignore */ }
  applyPortalStyle(v);
}
let activeSiteCopy = null;
function applyCopyAll(rawCopy) {
  activeSiteCopy = mergeCopy(rawCopy);
  applySiteCopy(activeSiteCopy, {
    reveal: () => {
      // 保存/同步后让当前 Manifesto 段落用上新文字
      const ml = $('#mLines');
      if (ml && currentKind && currentKind !== 'notes' && ml.style.display !== 'none') {
        ml.innerHTML = buildLines(LINE_SETS[currentKind] || []);
      }
      const notes = $('#mNotes');
      if (notes && currentKind === 'notes' && notes.classList.contains('active')) {
        notes.innerHTML = notesTemplate;
        notes.querySelectorAll('.m-ring ellipse').forEach((el) => {
          const len = Math.ceil(el.getTotalLength());
          el.style.setProperty('--len', len);
        });
      }
    },
    manifesto: (copy) => {
      LINE_SETS.primary = splitLines(copy.manPrimary);
      LINE_SETS.secondary = splitLines(copy.manSecondary);
      LINE_SETS.end = splitLines(copy.manEnd);
      rebuildNotesTemplate(copy);
      notesTemplate = ''; // force re-capture from rebuilt DOM
      captureNotesTemplate();
      if (currentKind && currentKind !== 'notes') {
        const ml = $('#mLines');
        if (ml && ml.style.display !== 'none') ml.innerHTML = buildLines(LINE_SETS[currentKind]);
      }
      const notes = $('#mNotes');
      if (notes && notes.classList.contains('active')) {
        notes.innerHTML = notesTemplate;
        notes.querySelectorAll('.m-ring ellipse').forEach((el) => {
          const len = Math.ceil(el.getTotalLength());
          el.style.setProperty('--len', len);
        });
      }
    },
  });
  applyPortalStyle(portalStyle());
  measure();
}

function initSiteCopy() {
  // 1) 本地缓存立即可见（不闪 TBD）
  applyCopyAll(loadLocalCopy());
  // 2) 云端最新覆盖
  const pull = async () => {
    const res = await fetchRemoteCopy();
    if (res && res.copy) {
      saveLocalCopy(res.copy);
      applyCopyAll(res.copy);
      if (ownerState.open && !ownerState.dirty && !ownerState.busy) { ownerState.draft = null; renderOwnerPanel(); }
    }
  };
  pull();
  // 3) 轮询同步其他设备/其他访客的修改
  watchRemoteCopy((copy) => {
    saveLocalCopy(copy);
    applyCopyAll(copy);
    if (ownerState.open && !ownerState.dirty && !ownerState.busy) { ownerState.draft = null; renderOwnerPanel(); }
  });
  // 4) 作品卡片链接
  $$('.work-card').forEach((card) => {
    const link = card.querySelector('.card-link[data-card-link]');
    if (!link) return;
    const go = () => {
      const href = link.getAttribute('data-href');
      if (!href) return;
      window.location.href = href;
    };
    link.addEventListener('click', (e) => {
      if (!link.getAttribute('data-href')) return;
      if (link.getAttribute('data-href').startsWith('#')) { e.preventDefault(); scrollToSelector(link.getAttribute('data-href')); return; }
      e.preventDefault();
      go();
    });
    link.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });
}

/* ------------------------- owner edit panel (站长编辑) --------------------- */
const ownerState = { open: false, authed: false, tab: 'hero', dirty: false, busy: false, draft: null };
function ownerToast(text, kind) {
  const st = $('#ownerStatus');
  if (!st) return;
  st.textContent = text;
  st.classList.toggle('ok', kind === 'ok');
  st.classList.toggle('bad', kind === 'bad');
}
function ownerErr(text) {
  const e = $('#ownerErr');
  if (!e) return;
  if (!text) { e.hidden = true; e.textContent = ''; return; }
  e.hidden = false;
  e.textContent = text;
}
function setOwnerMode(authed) {
  ownerState.authed = !!authed;
  const login = $('#ownerLogin');
  const editor = $('#ownerEditor');
  if (login) login.hidden = ownerState.authed;
  if (editor) editor.hidden = !ownerState.authed;
  $('#ownerEditBtn')?.classList.toggle('is-owner', ownerState.authed);
  if (ownerState.authed) { renderOwnerPanel(); }
}
function ownerTabs() {
  const host = $('#ownerTabs');
  if (!host) return;
  host.innerHTML = SITE_GROUPS.map((g) => `<button type="button" class="owner-tab${g.key === ownerState.tab ? ' is-on' : ''}" role="tab" aria-selected="${g.key === ownerState.tab}" data-owner-tab="${g.key}">${g.label}</button>`).join('');
}
function renderOwnerPanel() {
  ownerTabs();
  const host = $('#ownerPanel');
  const group = SITE_GROUPS.find((g) => g.key === ownerState.tab) || SITE_GROUPS[0];
  if (!host || !group) return;
  if (!ownerState.draft) ownerState.draft = { ...(activeSiteCopy || mergeCopy(loadLocalCopy())) };
  const copy = ownerState.draft;
  const wide = group.fields.some((f) => f.type === 'textarea') || group.key === 'work';
  const cur = portalStyle();
  const stylePicker = group.key === 'portal' ? `<div class="owner-styles"><p class="owner-styles-t">入口样式（只影响这台设备，保存文案不受影响）</p><div class="owner-style-row">${Object.keys(PORTAL_STYLES).map((k) => `<button type="button" class="owner-style${k === cur ? ' is-on' : ''}" data-portal-style="${k}"><b>${k.toUpperCase()}</b>${PORTAL_STYLES[k]}</button>`).join('')}</div></div>` : '';
  host.innerHTML = stylePicker + `<div class="owner-grid${wide ? '' : ''}">${group.fields.map((f) => {
    const val = copy[f.key] !== undefined && copy[f.key] !== null ? copy[f.key] : defaultForKey(f.key);
    const full = f.type === 'textarea' || group.key === 'work' ? ' full' : '';
    const hint = f.hint ? `<p class="owner-hint">${escapeHtml(f.hint)}</p>` : '';
    if (f.type === 'textarea') {
      return `<label class="owner-field${full}"><span>${escapeHtml(f.label)}</span><textarea data-owner-input="${f.key}" rows="3" spellcheck="false">${escapeHtml(val)}</textarea>${hint}</label>`;
    }
    return `<label class="owner-field${full}"><span>${escapeHtml(f.label)}</span><input type="text" data-owner-input="${f.key}" value="${escapeHtml(val)}" spellcheck="false" />${hint}</label>`;
  }).join('')}</div>`;
  host.scrollTop = 0;
}
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function collectOwner() {
  // 以草稿为准（切换 tab 不丢未保存的修改）；空字符串 / 空格都是合法内容，按原样保存
  const draft = ownerState.draft || {};
  const out = {};
  Object.keys(draft).forEach((k) => {
    const v = draft[k];
    if (v === undefined || v === null) return;
    out[k] = String(v);
  });
  return out;
}
function openOwner(force) {
  if (!force && ownerState.authed === false) {
    // 每次打开先看看是否已经登录过（和日长共用 session）
    (async () => {
      const s = await ensureFreshSession().catch(() => null);
      if (s && await checkOwner(s.access_token).catch(() => false)) { ownerState.draft = null; setOwnerMode(true); }
    })();
  }
  ownerState.open = true;
  const m = $('#ownerModal');
  if (!m) return;
  m.classList.add('open');
  m.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('owner-locked');
  if (ownerState.authed) { renderOwnerPanel(); }
  else { ownerErr(''); setTimeout(() => $('#ownerEmail')?.focus({ preventScroll: true }), 120); }
}
function closeOwner() {
  ownerState.open = false;
  const m = $('#ownerModal');
  if (!m) return;
  m.classList.remove('open');
  m.setAttribute('aria-hidden', 'true');
  document.documentElement.classList.remove('owner-locked');
}
function initOwnerEdit() {
  const btn = $('#ownerEditBtn');
  const modal = $('#ownerModal');
  if (!btn || !modal) return;
  btn.addEventListener('click', () => {
    if (ownerState.open) closeOwner(); else openOwner();
  });
  $$('[data-owner-close]', modal).forEach((el) => el.addEventListener('click', closeOwner));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ownerState.open) {
      if (document.documentElement.classList.contains('journal-locked')) return; // 日长开着时先关日长
      e.preventDefault();
      closeOwner();
    }
  });
  // 打开页面时静默恢复站长登录态（共享 richang:auth:v1）
  (async () => {
    const s = await ensureFreshSession().catch(() => null);
    if (s && await checkOwner(s.access_token).catch(() => false)) {
      ownerState.authed = true;
      $('#ownerEditBtn')?.classList.add('is-owner');
    }
  })();

  const form = $('#ownerLoginForm');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (ownerState.busy) return;
    ownerErr('');
    const email = ($('#ownerEmail')?.value || '').trim();
    const pass = $('#ownerPass')?.value || '';
    if (!email || !pass) { ownerErr('请填写站长邮箱和密码'); return; }
    ownerState.busy = true;
    const submit = $('#ownerLoginSubmit');
    if (submit) { submit.disabled = true; submit.textContent = '登录中…'; }
    try {
      await ownerSignIn(email, pass);
      ownerState.draft = null;
      setOwnerMode(true);
      ownerToast('已登录站长，改完点「保存并同步」', 'ok');
      if ($('#ownerPass')) $('#ownerPass').value = '';
    } catch (err) {
      ownerErr(err && err.message ? err.message : '登录失败，请稍后再试');
    } finally {
      ownerState.busy = false;
      if (submit) { submit.disabled = false; submit.textContent = '登录'; }
    }
  });

  // tabs
  $('#ownerTabs')?.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-owner-tab]');
    if (!tab) return;
    ownerState.tab = tab.getAttribute('data-owner-tab');
    renderOwnerPanel();
  });
  // 入口样式切换（本机预览）
  $('#ownerPanel')?.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-portal-style]');
    if (!b) return;
    setPortalStyle(b.getAttribute('data-portal-style'));
    $$('[data-portal-style]', $('#ownerPanel')).forEach((el) => el.classList.toggle('is-on', el === b));
    ownerToast('入口样式已切换为「' + PORTAL_STYLES[b.getAttribute('data-portal-style')] + '」', 'ok');
  });
  // live edit → 写进草稿（切 tab / 关掉再开都不丢）
  const onInput = (e) => {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    const k = el.getAttribute('data-owner-input');
    if (!k) return;
    if (!ownerState.draft) ownerState.draft = { ...(activeSiteCopy || mergeCopy(loadLocalCopy())) };
    ownerState.draft[k] = el.value;
    ownerState.dirty = true;
  };
  $('#ownerPanel')?.addEventListener('input', onInput);
  $('#ownerPanel')?.addEventListener('change', onInput);
  // save
  $('#ownerSave')?.addEventListener('click', async () => {
    if (ownerState.busy) return;
    ownerState.busy = true;
    const saveBtn = $('#ownerSave');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '同步中…'; }
    ownerToast('正在保存…');
    try {
      const copy = collectOwner();
      await saveRemoteCopy(copy);
      saveLocalCopy(copy);
      applyCopyAll(copy);
      ownerState.dirty = false;
      ownerState.draft = null;
      renderOwnerPanel();
      ownerToast('已保存并同步给所有访客 ✓', 'ok');
    } catch (err) {
      ownerToast(err && err.message ? err.message : '保存失败', 'bad');
    } finally {
      ownerState.busy = false;
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '保存并同步'; }
    }
  });
  // reset
  $('#ownerReset')?.addEventListener('click', async () => {
    if (ownerState.busy) return;
    ownerState.busy = true;
    ownerToast('正在恢复默认…');
    try {
      await saveRemoteCopy({});
      saveLocalCopy({});
      applyCopyAll({});
      ownerState.dirty = false;
      ownerState.draft = null;
      renderOwnerPanel();
      ownerToast('已全部恢复默认文字 ✓', 'ok');
    } catch (err) {
      ownerToast(err && err.message ? err.message : '恢复默认失败', 'bad');
    } finally {
      ownerState.busy = false;
    }
  });
  // logout
  $('#ownerLogout')?.addEventListener('click', async () => {
    ownerState.busy = true;
    try { await ownerSignOut(); } catch (e) { /* ignore */ }
    ownerState.busy = false;
    ownerState.authed = false;
    setOwnerMode(false);
    ownerToast('已退出站长');
    ownerErr('');
  });
  void cloudCfg;
}

/* ---------------------------------- boot --------------------------------- */
function boot() {
  initLoaderScene();
  initWeatherPicker();
  captureNotesTemplate();
  initSiteCopy();
  initOwnerEdit();
  buildGridOverlay();
  updateThemeUI();
  updateClock();
  setInterval(updateClock, 20000);
  setSoundUI();
  initReveal();
  initEmailSuffix();

  const canvas = $('#gl');
  // v19: three.js + 场景逻辑拆到独立的 scene.chunk.js（~590KB），启动屏不再等它：
  // 主脚本先跑起来，场景分包异步加载完再挂上（失败不影响页面其余部分）。
  const mountStage = () => {
    if (!canvas || stage) return;
    try {
      const factory = window.__HaoqiStage && window.__HaoqiStage.createStage;
      if (!factory) return;
      stage = factory(canvas);
      stage.applyTheme(resolvedTheme(), true);
      stage.setPointer(0.5, 0.5);
    } catch (e) {
      console.warn('WebGL stage unavailable, continuing with static sky.', e);
      stage = null;
      document.body.classList.add('no-webgl');
    }
  };
  window.__mountHaoqiStage = mountStage;
  if (window.__HaoqiStage) mountStage();
  else {
    const sc = document.createElement('script');
    sc.src = 'js/scene.chunk.js?v=27';
    sc.async = true;
    sc.onload = mountStage;
    sc.onerror = () => { document.body.classList.add('no-webgl'); };
    document.body.appendChild(sc);
  }

  // pointer parallax + coordinates
  let px = 0.5, py = 0.5;
  window.addEventListener('pointermove', (e) => {
    px = e.clientX / window.innerWidth;
    py = e.clientY / window.innerHeight;
    if (stage) stage.setPointer(px, py);
    const c = $('#coords');
    if (c) c.textContent = `${pad4(e.clientX)} X ${pad4(e.clientY)} Y`;
  }, { passive: true });

  // nav / theme / sound / menu
  $$('[data-scroll]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      if (document.body.classList.contains('menu-open')) setMenu(false);
      scrollToSelector(el.dataset.scroll);
    });
  });
  ['#themeBtn', '#themeBtnMobile'].forEach((s) => $(s)?.addEventListener('click', cycleTheme));
  ['#soundBtn', '#soundBtnMobile'].forEach((s) => $(s)?.addEventListener('click', toggleSound));
  $('#menuToggle')?.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  const journal = initJournal();
  initJournalPeek();

  // rays (infinite-zoom tunnel) + sticker rain + pointer marker + page curl
  rays = createZoomRays($('#rays'), rayState);
  const fx = initFx();
  const updateCurl = initCurl();

  measure();
  window.addEventListener('resize', () => {
    if (stage) stage.resize();
    rays.resize();
    measure();
    if (updateCurl && updateCurl.measure) updateCurl.measure();
  });
  window.addEventListener('load', () => { measure(); if (updateCurl && updateCurl.measure) updateCurl.measure(); });
  document.fonts?.ready.then(() => { measure(); if (updateCurl && updateCurl.measure) updateCurl.measure(); }).catch(() => {});
  window.addEventListener('scroll', onScrollFrame, { passive: true });
  onScrollFrame();

  // loader + reveal
  const fill = $('#loaderFill');
  const pctEl = $('#loaderPct');
  const quip = $('#loaderQuip');
  const QUIPS = [
    '马上就好，天空还在调色',
    '正在给贴纸排队，别插队哦',
    '正在唤醒 Hello，它有点起床气',
    '好东西值得等两秒，比如这个网站',
    '正在把太阳装进浏览器…',
  ];
  let quipIdx = 0;
  // 轮播时第一句用当前天气场景的开场白，之后接通用 quip
  const sceneQuip = () => {
    const el = $('#loader');
    const scene = el?.dataset.scene || 'clear';
    const time = el?.dataset.time || 'day';
    const map = {
      clear: time === 'sunrise' ? '正在把日出装进浏览器…' : (time === 'sunset' ? '正在把晚霞铺开，稍等…' : (time === 'night' ? '正在把星星一颗颗点亮…' : '正在给小飞机让出航线…')),
      cloudy: '正在把云一朵朵摆好…',
      overcast: time === 'night' ? '夜色有点沉，正在点一盏灯…' : '天色有点阴，正在开灯…',
      rain: time === 'night' ? '夜里也下雨，正在听雨…' : '外面在下雨，正在把页面撑起来…',
      snow: time === 'night' ? '夜里的雪，正在慢慢落下…' : '下雪了，正在接住每一片…',
    };
    return map[scene] || map.clear;
  };
  const quipList = () => [sceneQuip(), ...QUIPS];
  let quipRotated = false;
  const quipTimer = quip ? setInterval(() => {
    quipRotated = true;
    window.__loaderQuipRotated = true;
    quip.style.opacity = '0';
    setTimeout(() => {
      const list = quipList();
      quipIdx = (quipIdx + 1) % list.length;
      quip.textContent = list[quipIdx];
      quip.style.opacity = '1';
    }, 220);
  }, 1300) : 0;
  const stopQuips = () => { if (quipTimer) clearInterval(quipTimer); };
  // 5 秒还没进站 → 显示耐心提示（长时间加载时给用户一个交代）
  const waitTimer = setTimeout(() => {
    const w = $('#loaderWait');
    if (w && !document.body.classList.contains('loaded')) w.hidden = false;
  }, 5000);
  const started = performance.now();
  let progress = 0;
  let loaderStop = false;
  let loaderRaf = 0;
  const tick = () => {
    if (loaderStop) return;
    const target = Math.min(88, ((performance.now() - started) / 1300) * 88);
    progress += (target - progress) * 0.18;
    if (fill) fill.style.width = `${progress.toFixed(1)}%`;
    if (pctEl) pctEl.textContent = `${String(Math.round(progress)).padStart(2, '0')}%`;
    if (progress > 87.4 || document.body.classList.contains('loaded')) { loaderStop = true; return; }
    loaderRaf = requestAnimationFrame(tick);
  };
  loaderRaf = requestAnimationFrame(tick);

  const minDelay = new Promise((res) => setTimeout(res, bootBudget));
    Promise.all([stage ? stage.ready.catch(() => false) : Promise.resolve(false), minDelay]).then(() => {
      if (fill) fill.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      setTimeout(() => {
        loaderStop = true;
        cancelAnimationFrame(loaderRaf);
        stopQuips();
        clearTimeout(waitTimer);
        document.body.classList.remove('loading');
        document.body.classList.add('loaded');
      measure();
      if (updateCurl && updateCurl.measure) updateCurl.measure();
      onScrollFrame();
    }, prefersReduced ? 20 : 280);
  });
  // safety: never trap the user behind the loader
  const releaseLoader = () => {
    loaderStop = true;
    cancelAnimationFrame(loaderRaf);
    stopQuips();
    clearTimeout(waitTimer);
    document.body.classList.remove('loading');
    document.body.classList.add('loaded');
    measure();
    if (updateCurl && updateCurl.measure) updateCurl.measure();
    onScrollFrame();
  };
  setTimeout(() => {
    if (!document.body.classList.contains('loaded')) releaseLoader();
  }, isTouch ? 1400 : 2200);

  // main render loop
  let raf = 0;
  let sampleFrames = 0, sampleStart = 0, lastNow = 0, lastStageTime = 0;
  let stageVisible = true;
  let qualityLevel = 0;
  const qualitySteps = [0.78, 0.58, 0.42, 0.32];
  const loop = (now) => {
    if (!document.hidden && !journal.isOpen()) {
      const y = window.scrollY;
      if (fx) fx.step(now);
      if (updateCurl) updateCurl();

      // WebGL only renders when the hero or footer sky is actually on screen;
      // intro / work / manifesto are opaque and fully cover the canvas.
      const showStage = y < metrics.heroH * 1.06 || y + metrics.vh > metrics.footerTop - 24;
      if (showStage !== stageVisible) {
        stageVisible = showStage;
        if (canvas) canvas.style.display = showStage ? 'block' : 'none';
      }
      const stageDue = !document.documentElement.classList.contains('low-power') || now - lastStageTime >= 31;
      if (stage && showStage && stageDue) {
        lastStageTime = now;
        stage.update({
          scrollY: y,
          vh: metrics.vh,
          heroH: metrics.heroH,
          footerTop: metrics.footerTop,
          docH: metrics.docH,
        });
      }

      // only paint rays while the manifesto is near the viewport
      if (y + metrics.vh > metrics.manifestoTop - metrics.vh * 0.25 && y < metrics.footerTop + metrics.vh * 0.15) {
        rays.draw(now);
      }

      // adaptive quality: wall-clock based so even very slow devices step down quickly
      if (!sampleStart) sampleStart = now;
      sampleFrames++;
      if (now - sampleStart >= 850) {
        const avg = (now - sampleStart) / Math.max(1, sampleFrames);
        const threshold = qualityLevel === 0 ? 25 : 34;
        if (avg > threshold && qualityLevel < qualitySteps.length) {
          document.documentElement.classList.add('low-power');
          if (stage && stage.setQuality) stage.setQuality(qualitySteps[qualityLevel]);
          qualityLevel++;
        }
        sampleStart = now;
        sampleFrames = 0;
      }
      lastNow = now;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  void raf;
}

// Hard safety net, installed before boot() runs: no matter what fails during
// boot (WebGL context, extensions, cached stale code), never leave the user
// staring at the loader. This timer lives at module top level, so it survives
// any exception thrown inside boot().
function hardRelease() {
  document.body.classList.remove('loading');
  document.body.classList.add('loaded');
}
setTimeout(hardRelease, isTouch ? 1800 : 2600);

function safeBoot() {
  try {
    boot();
  } catch (e) {
    console.warn('boot failed, releasing loader anyway', e);
    hardRelease();
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeBoot);
else safeBoot();
