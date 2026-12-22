import { createStage } from './scene.js';
import { initFx, initCurl, createZoomRays } from './fx.js';
import {
  SITE_GROUPS, DEFAULT_SITE, defaultForKey, mergeCopy, splitLines,
  loadLocalCopy, saveLocalCopy, applySiteCopy, linesHTML,
  fetchRemoteCopy, saveRemoteCopy, watchRemoteCopy,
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
    if (d) d.textContent = `GMT+8 CN ${parts} 2°C`;
    if (m) m.textContent = parts;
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
    const txt = String(copy[`note${i + 1}`] || 'TBD');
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
function initLoaderScene() {
  const el = $('#loader');
  if (!el) return;
  // 生成雨丝 / 雪花粒子（数量随视口宽度收敛，避免手机上过重）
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
  // 1) 时段（按访客本地时间）
  const h = new Date().getHours();
  let time = 'day';
  if (h >= 5 && h < 7) time = 'sunrise';
  else if (h >= 7 && h < 17) time = 'day';
  else if (h >= 17 && h < 19) time = 'sunset';
  else time = 'night';

  // 2) 天气：优先用已缓存的实时天气（open-meteo，6 小时有效），没有就退回「晴」
  //    WMO weather code → clear / cloudy / overcast / rain / snow
  const fromCode = (code) => {
    if (code == null) return 'clear';
    if (code === 0) return 'clear';
    if (code <= 2) return 'cloudy';
    if (code === 3) return 'overcast';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    return 'clear';
  };
  const apply = (scene) => {
    el.dataset.time = time;
    el.dataset.scene = scene;
    el.classList.toggle('is-flying', scene === 'clear' && (time === 'day' || time === 'sunrise') && h >= 6 && h < 18);
    // 场景化文案：先给一句对应的开场白，随后由通用 quip 轮播接管
    const quip = $('#loaderQuip');
    if (quip) {
      const lines = {
        clear: time === 'sunrise' ? '正在把日出装进浏览器…' : (time === 'sunset' ? '正在把晚霞铺开，稍等…' : '正在给小飞机让出航线…'),
        cloudy: '正在把云一朵朵摆好…',
        overcast: '天色有点阴，正在开灯…',
        rain: '外面在下雨，正在把页面撑起来…',
        snow: '下雪了，正在接住每一片…',
      };
      const nightLines = { clear: '正在把星星一颗颗点亮…', rain: '夜里也下雨，正在听雨…', snow: '夜里的雪，正在慢慢落下…' };
      quip.textContent = (time === 'night' && nightLines[scene]) ? nightLines[scene] : (lines[scene] || lines.clear);
    }
  };

  // 尝试从缓存读取天气；同时用 Intl 猜一个城市（不弹权限、不阻塞）
  let scene = 'clear';
  try {
    const cache = JSON.parse(localStorage.getItem('onedoi:wx:v1') || 'null');
    if (cache && cache.ts && Date.now() - cache.ts < 6 * 3600 * 1000 && cache.code != null) scene = fromCode(cache.code);
  } catch (e) { /* ignore */ }
  apply(scene);

  // 夜间默认：星星和月亮已经由 CSS 显示；雨雪天夜间仍有雨雪
  try {
    const c = cacheStillFresh();
    if (!c) fetchWeatherScene(fromCode, apply);
  } catch (e) { /* ignore */ }
}
function cacheStillFresh() {
  try {
    const cache = JSON.parse(localStorage.getItem('onedoi:wx:v1') || 'null');
    return !!(cache && cache.ts && Date.now() - cache.ts < 6 * 3600 * 1000);
  } catch (e) { return false; }
}
function fetchWeatherScene(fromCode, apply) {
  if (!navigator.geolocation) return;
  const run = (lat, lon) => {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code`, { cache: 'no-store' })
      .then((r) => r.ok ? r.json() : null)
      .then((j) => {
        const code = j && j.current ? j.current.weather_code : null;
        if (code == null) return;
        try { localStorage.setItem('onedoi:wx:v1', JSON.stringify({ ts: Date.now(), code })); } catch (e) { /* ignore */ }
        const scene = fromCode(code);
        if (scene !== $('#loader')?.dataset.scene) apply(scene);
      })
      .catch(() => {});
  };
  // 不主动弹定位权限：只有已经授权过才取精确坐标，否则按北京时间默认杭州
  try {
    navigator.permissions?.query({ name: 'geolocation' }).then((p) => {
      if (p.state === 'granted') {
        navigator.geolocation.getCurrentPosition(
          (pos) => run(pos.coords.latitude, pos.coords.longitude),
          () => run(30.27, 120.15)
        );
      } else {
        run(30.27, 120.15);
      }
    }).catch(() => run(30.27, 120.15));
  } catch (e) { run(30.27, 120.15); }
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
      layer.classList.remove('open');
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
  window.__journal = { open: () => setJournal(true), close: () => setJournal(false), isOpen: () => open };
  return { isOpen: () => open };
}

/* ------------------- site copy (own words, synced) ------------------------ */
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
      LINE_SETS.primary = splitLines(copy.manPrimary, DEFAULT_SITE.manPrimary);
      LINE_SETS.secondary = splitLines(copy.manSecondary, DEFAULT_SITE.manSecondary);
      LINE_SETS.end = splitLines(copy.manEnd, DEFAULT_SITE.manEnd);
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
      if (ownerState.open && !ownerState.dirty) { ownerState.draft = null; renderOwnerPanel(); }
    }
  };
  pull();
  // 3) 轮询同步其他设备/其他访客的修改
  watchRemoteCopy((copy) => {
    saveLocalCopy(copy);
    applyCopyAll(copy);
    if (ownerState.open && !ownerState.dirty) { ownerState.draft = null; renderOwnerPanel(); }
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
  host.innerHTML = `<div class="owner-grid${wide ? '' : ''}">${group.fields.map((f) => {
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
  // 以草稿为准（切换 tab 不丢未保存的修改）；空字符串表示恢复默认，直接丢掉该键
  const draft = ownerState.draft || {};
  const out = {};
  Object.keys(draft).forEach((k) => {
    const v = draft[k];
    if (v === undefined || v === null) return;
    if (String(v).trim() === '') return;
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
      // 清掉空字符串，真正“留空恢复默认”
      Object.keys(copy).forEach((k) => { if (copy[k] === '') delete copy[k]; });
      await saveRemoteCopy(copy);
      saveLocalCopy(copy);
      applyCopyAll(copy);
      ownerState.dirty = false;
      ownerState.draft = null;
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
  if (canvas) {
    try {
      stage = createStage(canvas);
      stage.applyTheme(resolvedTheme(), true);
      stage.setPointer(0.5, 0.5);
    } catch (e) {
      console.warn('WebGL stage unavailable, continuing with static sky.', e);
      stage = null;
      document.body.classList.add('no-webgl');
    }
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
    '正在把太阳装进浏览器…',
    '正在给贴纸排队，别插队哦',
    '马上就好，天空还在调色',
    '正在唤醒 Hello，它有点起床气',
    '好东西值得等两秒，比如这个网站',
  ];
  let quipIdx = 0;
  const quipTimer = quip ? setInterval(() => {
    quip.style.opacity = '0';
    setTimeout(() => {
      quipIdx = (quipIdx + 1) % QUIPS.length;
      quip.textContent = QUIPS[quipIdx];
      quip.style.opacity = '1';
    }, 220);
  }, 700) : 0;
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
