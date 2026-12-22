/* ==========================================================================
 *  Interactive FX layer (v3 — performance pass)
 *  - Stickers are DOM sprites moved with GPU transform (no full-screen canvas)
 *    · messy, continuous rain from the top (main behaviour, like the original)
 *    · pointer / touch burst adds a few extra stickers at the click point
 *    · hover pushes nearby stickers away; fast scrolling blows a gust of wind
 *  - Pointer / touch marker + GPU-transformed bloom (no gradient repaint)
 *  - Scroll-driven "page curl" with cached layout tops (no per-frame reflow)
 *  - Infinite-zoom radial tunnel with cheap additive strokes (no shadowBlur)
 * ========================================================================== */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
// v18: 贴纸改用 WebP（约 1/5 体积）；浏览器不支持时回退 PNG
const SPRITES = Array.from({ length: 12 }, (_, i) => {
  const base = `assets/sticker_img/s_${String(i + 1).padStart(2, '0')}`;
  let webp = true;
  try { webp = document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { webp = false; }
  // v19: 贴纸雨用 256px 小图（sm/ 目录，单张 ~9KB），原图仍保留在 assets/sticker_img/
  return webp ? `${base.replace('assets/sticker_img/', 'assets/sticker_img/sm/')}.webp` : `${base}.png`;
});

function docTop(el) {
  let y = 0;
  let n = el;
  while (n) {
    y += n.offsetTop || 0;
    n = n.offsetParent;
  }
  return y;
}

/* --------------------------------------------------------------------------
 *  Sticker rain + bursts + pointer marker + bloom
 * -------------------------------------------------------------------------- */
export function initFx() {
  const layer = document.getElementById('stickerLayer');
  if (!layer) return { step() {} };

  let w = window.innerWidth;
  let h = window.innerHeight;
  const small = () => w < 768;
  const lowPower = () => document.documentElement.classList.contains('low-power');
  const baseTarget = () => (small() ? 6 : lowPower() ? 9 : 14);
  const MAX_PARTS = 42;

  let parts = [];
  let combo = 0;
  let lastClick = -1e9;
  let time = 0;
  let last = performance.now();
  let gust = 0;
  let lastScroll = window.scrollY;
  let footerTop = 0;

  function measure() {
    footerTop = document.getElementById('contact')?.offsetTop || 0;
  }

  function assignSprite(p, isBurst) {
    p.imgIndex = Math.floor(Math.random() * SPRITES.length);
    p.el.src = SPRITES[p.imgIndex];
    p.size = isBurst
      ? rand(26, 48)
      : small() ? rand(22, 44) : rand(28, 62);
    p.el.style.width = `${p.size}px`;
    p.el.style.height = `${p.size}px`;
    p.el.style.opacity = isBurst ? '1' : (0.82 + rand(0, 0.18)).toFixed(2);
  }

  function createEl() {
    const img = document.createElement('img');
    img.className = 'fall-stk';
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    layer.appendChild(img);
    return img;
  }

  function resetRain(p, initial) {
    p.mode = 'rain';
    p.retire = false;
    p.age = 0;
    p.life = 1e9;
    p.depth = rand(0.62, 1);
    p.x = rand(-20, w + 20);
    p.y = initial ? rand(-h * 0.75, h * 0.9) : -rand(20, 420);
    p.vx = rand(-26, 26);
    p.vy = rand(72, 150) * p.depth;
    p.rot = rand(-Math.PI, Math.PI);
    p.vr = rand(-1.7, 1.7) * p.depth;
    p.sway = rand(10, 34);
    p.swaySpeed = rand(0.45, 1.15);
    p.tumble = Math.random() < 0.42;
    p.tumblePhase = rand(0, Math.PI * 2);
    p.tumbleSpeed = rand(1.1, 2.6);
    assignSprite(p, false);
  }

  function addRain(initial = false) {
    if (parts.length >= MAX_PARTS) return;
    const p = { el: createEl() };
    resetRain(p, initial);
    parts.push(p);
  }

  function spawnBurst(x, y, power) {
    let n = 4 + Math.min(power, 6); // 4 .. 10
    for (let i = 0; i < n; i++) {
      if (parts.length >= MAX_PARTS) break;
      const p = { el: createEl() };
      const ang = rand(0, Math.PI * 2);
      const speed = rand(110, 300);
      p.mode = 'burst';
      p.age = 0;
      p.life = rand(1.5, 2.8);
      p.depth = 1;
      p.x = x + rand(-8, 8);
      p.y = y + rand(-8, 8);
      p.vx = Math.cos(ang) * speed;
      p.vy = Math.sin(ang) * speed - rand(40, 140);
      p.g = rand(520, 760);
      p.rot = rand(0, Math.PI * 2);
      p.vr = rand(-5, 5);
      p.sway = 0;
      p.swaySpeed = 1;
      p.tumble = false;
      p.tumblePhase = 0;
      p.tumbleSpeed = 1;
      assignSprite(p, true);
      parts.push(p);
    }
  }

  function burst(x, y) {
    const now = performance.now();
    combo = now - lastClick < 1100 ? Math.min(combo + 1, 6) : 0;
    lastClick = now;
    spawnBurst(x, y, combo);
    pulseMark();
  }

  /* ---------------- main per-frame update ---------------- */
  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;

    if (now - lastClick > 1150) combo = 0;

    // scroll-driven gust (own touch: fast scrolling shakes stickers loose)
    const sy = window.scrollY;
    const dy = sy - lastScroll;
    lastScroll = sy;
    if (Math.abs(dy) > 26) gust = clamp(gust + dy * 0.55, -140, 140);
    gust *= Math.pow(0.12, dt);

    // top-up messy rain: target count grows slightly with click combo
    const target = baseTarget() + Math.min(combo, 6);
    let rainCount = 0;
    for (const p of parts) if (p.mode === 'rain') rainCount++;
    if (rainCount < target) {
      addRain(false);
      if (rainCount < target - 2) addRain(false);
    } else if (rainCount > target) {
      // let the closest-to-bottom extras retire instead of recycling forever
      const extras = parts.filter((p) => p.mode === 'rain' && !p.retire).sort((a, b) => b.y - a.y);
      for (let k = 0; k < rainCount - target && k < extras.length; k++) extras[k].retire = true;
    }

    // pointer hover repulsion radius
    const px = pointer.x;
    const py = pointer.y;
    const hoverOn = pointer.active;
    const hoverR = small() ? 78 : 120;

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;

      // hover repulsion (playful, makes the rain feel alive)
      if (hoverOn) {
        const dx = p.x - px;
        const dy2 = p.y - py;
        const d2 = dx * dx + dy2 * dy2;
        if (d2 < hoverR * hoverR && d2 > 1) {
          const d = Math.sqrt(d2);
          const force = (1 - d / hoverR) * 1100;
          p.x += (dx / d) * force * dt;
          p.y += (dy2 / d) * force * 0.55 * dt;
          p.vr += (dx > 0 ? 1 : -1) * dt * 2.4;
        }
      }

      if (p.mode === 'burst') {
        p.vy += p.g * dt;
        p.vx *= 1 - 0.8 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.age > p.life - 0.5) p.el.style.opacity = Math.max(0, (p.life - p.age) / 0.5).toFixed(2);
        if (p.y > h + 100 || p.x < -120 || p.x > w + 120 || p.age > p.life) {
          p.el.remove();
          parts.splice(i, 1);
          continue;
        }
      } else {
        const wind = Math.sin(time * 0.34 * p.swaySpeed + p.x * 0.008 + p.tumblePhase) * p.sway + gust;
        p.x += (p.vx + wind) * dt;
        p.y += p.vy * (1 + Math.min(combo, 6) * 0.03) * dt;
        p.rot += p.vr * dt;
        if (p.tumble) p.tumblePhase += p.tumbleSpeed * dt;
        if (p.x < -p.size * 1.2) p.x = w + p.size;
        else if (p.x > w + p.size * 1.2) p.x = -p.size;
        if (p.y > h + p.size * 1.2) {
          if (p.retire) {
            p.el.remove();
            parts.splice(i, 1);
            continue;
          }
          // recycle into a fresh drop above the viewport
          p.retire = false;
          resetRain(p, false);
        }
      }

      const flip = p.tumble ? Math.cos(p.tumblePhase) : 1;
      const sx = 0.42 + 0.58 * Math.abs(flip);
      const sy2 = 0.94 + 0.06 * Math.abs(flip);
      p.el.style.transform =
        `translate3d(${(p.x - p.size / 2).toFixed(1)}px,${(p.y - p.size / 2).toFixed(1)}px,0) rotate(${p.rot.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy2.toFixed(3)})`;
    }
  }

  /* ---------------- cursor marker + bloom ---------------- */
  const mark = document.createElement('div');
  mark.className = 'cursor-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = '<span class="cm-ring"></span><span class="cm-square"></span>';
  document.body.appendChild(mark);

  function pulseMark() {
    mark.classList.remove('pulse');
    void mark.offsetWidth;
    mark.classList.add('pulse');
    clearTimeout(pulseMark._t);
    pulseMark._t = setTimeout(() => mark.classList.remove('pulse'), 520);
  }

  const pointer = { x: -999, y: -999, active: false };
  const heroGlow = document.querySelector('.hero-glow');
  const footerGlow = document.querySelector('.footer-glow');

  function moveMark(x, y) {
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;
    mark.style.transform = `translate3d(${x}px,${y}px,0)`;
    mark.classList.add('visible');
    // GPU-only bloom: move pre-rendered radial blobs with transforms
    if (heroGlow) heroGlow.style.transform = `translate3d(${x - 520}px,${y - 520}px,0)`;
    if (footerGlow) footerGlow.style.transform = `translate3d(${x - 520}px,${y - footerTop - 520}px,0)`;
  }

  window.addEventListener('pointermove', (e) => {
    moveMark(e.clientX, e.clientY);
    const t = e.target;
    mark.classList.toggle('is-link', !!(t && t.closest && t.closest('a,button,.card-link,[data-scroll]')));
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    moveMark(e.clientX, e.clientY);
    mark.classList.add('is-down');
    burst(e.clientX, e.clientY);
  }, { passive: true });

  window.addEventListener('pointerup', () => mark.classList.remove('is-down'), { passive: true });
  window.addEventListener('pointercancel', () => mark.classList.remove('is-down'), { passive: true });
  document.addEventListener('pointerleave', () => { mark.classList.remove('visible'); pointer.active = false; });
  window.addEventListener('blur', () => { mark.classList.remove('visible'); pointer.active = false; });

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    measure();
    // keep current rain inside the new bounds
    for (const p of parts) {
      if (p.mode === 'rain') { p.x = clamp(p.x, 0, w); p.y = clamp(p.y, 0, h); }
    }
  }
  measure();
  window.addEventListener('resize', resize, { passive: true });

  // initial messy rain: populate in one go
  const initCount = baseTarget();
  for (let i = 0; i < initCount; i++) addRain(true);

  window.__fxDebug = {
    get combo() { return combo; },
    get count() { return parts.length; },
    get rain() { return parts.filter((p) => p.mode === 'rain').length; },
    burst,
  };

  return { step };
}

/* --------------------------------------------------------------------------
 *  Page curl — cached document tops, batched writes, no per-frame reflow
 * -------------------------------------------------------------------------- */
export function initCurl() {
  const els = [...document.querySelectorAll('.curl')];
  const state = els.map((el) => ({ el, top: 0, last: -1 }));

  function measure() {
    for (const s of state) s.top = docTop(s.el);
  }

  function update() {
    const vh = window.innerHeight;
    const y = window.scrollY;
    const start = vh * 1.05;
    const end = vh * 0.16;
    const span = start - end;
    const writes = [];
    for (const s of state) {
      const relTop = s.top - y;
      if (relTop > vh + 180 || relTop + 200 < -120) {
        // far off-screen: settle to a known end state once
        if (relTop + 200 < -120 && s.last !== 1) { s.last = 1; writes.push([s, 1]); }
        continue;
      }
      let p = (start - relTop) / span;
      p = clamp(p, 0, 1);
      p = 1 - Math.pow(1 - p, 1.7);
      // quantise to 1/250 so tiny scroll changes don't trigger style writes
      const q = Math.round(p * 250) / 250;
      if (q !== s.last) {
        s.last = q;
        writes.push([s, q]);
      }
    }
    for (const [s, v] of writes) s.el.style.setProperty('--p', v.toFixed(3));
  }

  measure();
  window.addEventListener('resize', measure, { passive: true });
  document.fonts?.ready.then(measure).catch(() => {});
  update();
  update.measure = measure;
  return update;
}

/* --------------------------------------------------------------------------
 *  Infinite-zoom radial tunnel — fast additive strokes, no shadowBlur
 * -------------------------------------------------------------------------- */
export function createZoomRays(canvas, state) {
  const ctx = canvas.getContext('2d');
  let w = 1, h = 1, dpr = 1, last = 0, t = 0, lastDraw = 0;
  const colors = ['#3ff2ff', '#2fa8ff', '#4a7bff', '#7f55ff', '#9a6bff', '#5fe0ff', '#2f8dff', '#c07bff'];

  let seed = 20260421;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

  const N = 150;
  const lines = Array.from({ length: N }, (_, i) => {
    const r = rnd();
    return {
      angle: (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.2,
      phase: rnd(),
      len: 0.05 + rnd() * 0.27,
      width: 1.0 + rnd() * 3.0,
      color: colors[Math.floor(rnd() * colors.length)],
      alpha: 0.32 + rnd() * 0.58,
      speed: 0.55 + rnd() * 1.15,
      far: r > 0.35,
    };
  });
  const rings = Array.from({ length: 8 }, () => ({
    phase: rnd(),
    speed: 0.32 + rnd() * 0.5,
    alpha: 0.06 + rnd() * 0.09,
    color: rnd() > 0.5 ? '#59e6ff' : '#7c6bff',
  }));
  const dots = Array.from({ length: 46 }, () => ({
    angle: rnd() * Math.PI * 2,
    phase: rnd(),
    speed: 0.7 + rnd() * 1.3,
    size: 1.0 + rnd() * 2.4,
    alpha: 0.28 + rnd() * 0.5,
    color: colors[Math.floor(rnd() * colors.length)],
  }));

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const low = document.documentElement.classList.contains('low-power');
    if (low && now - lastDraw < 30) return; // ~30fps cap on low-power devices
    lastDraw = now;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;
    state.energy += (state.targetEnergy - state.energy) * Math.min(1, dt * 2.6);
    state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * 2.6);
    state.scrollBoost *= Math.pow(0.06, dt);

    const e = state.energy * (1 + 0.055 * Math.sin(t * 1.35));
    const sp = state.speed;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const R = Math.hypot(w, h) * 0.58;

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    // pulsing core bloom (one gradient per frame)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.62);
    g.addColorStop(0, `rgba(70,120,255,${(0.11 + 0.05 * Math.sin(t * 1.6)).toFixed(3)})`);
    g.addColorStop(0.45, `rgba(40,70,200,${(0.05 + 0.03 * Math.sin(t * 1.6 + 1)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.lineCap = 'round';

    // rings
    for (const rg of rings) {
      const u = (rg.phase + t * 0.062 * rg.speed * sp) % 1;
      const r = 34 + Math.pow(u, 2.0) * R * 1.16;
      const fade = clamp((1 - u) / 0.1, 0, 1) * clamp(u / 0.08, 0, 1);
      ctx.globalAlpha = clamp(rg.alpha * e * (0.35 + u * 0.9) * fade, 0, 1);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 1 + u * 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // lines (two passes: thin far lines, thicker near lines => depth without blur)
    for (let pass = 0; pass < 2; pass++) {
      if (low && pass === 0) continue;
      for (const l of lines) {
        if ((pass === 0) === l.far) continue;
        const u = (l.phase + t * 0.052 * l.speed * sp + state.scrollBoost * l.speed) % 1;
        const ue = Math.pow(u, 2.1);
        const r0 = 30 + ue * R * 1.14;
        const len = l.len * (0.18 + ue * 2.5) * R;
        const ca = Math.cos(l.angle), sa = Math.sin(l.angle);
        const x0 = cx + ca * r0, y0 = cy + sa * r0;
        const x1 = cx + ca * (r0 + len), y1 = cy + sa * (r0 + len);
        const fade = clamp((1 - u) / 0.09, 0, 1) * clamp(u / 0.05, 0, 1);
        ctx.globalAlpha = clamp(l.alpha * e * (0.3 + ue * 0.95) * fade, 0, 1);
        ctx.strokeStyle = l.color;
        ctx.lineWidth = l.width * (0.5 + ue * 1.45) * (pass === 0 ? 0.8 : 1.35);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }

    // dots
    ctx.fillStyle = '#8fe9ff';
    if (!low) for (const d of dots) {
      const u = (d.phase + t * 0.06 * d.speed * sp) % 1;
      const ue = Math.pow(u, 2.2);
      const r = 26 + ue * R * 1.16;
      const fade = clamp((1 - u) / 0.12, 0, 1) * clamp(u / 0.08, 0, 1);
      ctx.globalAlpha = clamp(d.alpha * e * fade, 0, 1);
      ctx.fillStyle = d.color;
      const s = d.size * (0.5 + ue * 1.5);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(d.angle) * r, cy + Math.sin(d.angle) * r, s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  resize();
  return { resize, draw };
}
