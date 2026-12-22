/* ==========================================================================
 *  日长 · 天气小场景
 *  每个心情 = 一种会呼吸的天气：晴 / 雾 / 雨 / 风 / 暮 / 夜
 *  纯 Canvas 2D，粒子 ≤ 90，DPR ≤ 1.5；离屏或切后台自动停画。
 * ========================================================================== */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

export class WeatherScene {
  constructor(canvas, mood, onBurst) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mood = mood;
    this.onBurst = onBurst;
    this.w = 0; this.h = 0; this.dpr = 1;
    this.t = 0; this.last = 0;
    this.px = 0; this.py = 0; this.tx = 0; this.ty = 0;
    this.visible = true;
    this.sparks = [];
    this.grad = null;
    this.stars = null; this.rain = null; this.seeds = null; this.blades = null; this.birds = null; this.motes = null; this.bokeh = null; this.flies = null; this.shoot = null;
    this.build();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver((en) => { this.visible = en[0].isIntersecting; }, { threshold: 0.02 });
      this.io.observe(canvas);
    }
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      this.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    }, { passive: true });
    canvas.addEventListener('pointerleave', () => { this.tx = 0; this.ty = 0; });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.burst(e.clientX - r.left, e.clientY - r.top, 18);
      if (this.onBurst) this.onBurst();
    });
    this.resize();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  setMood(mood) {
    this.mood = mood;
    this.build();
    if (this.stars !== null || this.rain !== null) { /* rebuild lazily on resize */ }
    this.grad = null;
    this.resize();
  }

  build() {
    const k = this.mood.key;
    this.stars = Array.from({ length: 64 }, () => ({ x: Math.random(), y: Math.random() * 0.72, r: rnd(0.5, 1.8), ph: rnd(0, 6.28), sp: rnd(0.4, 1.4) }));
    this.rain = Array.from({ length: 72 }, () => ({ x: Math.random(), y: Math.random(), len: rnd(10, 26), sp: rnd(0.55, 1.1), a: rnd(0.18, 0.5), w: rnd(0.8, 1.6) }));
    this.seeds = Array.from({ length: 30 }, () => ({ x: Math.random(), y: rnd(0.15, 0.85), sp: rnd(0.025, 0.07), ph: rnd(0, 6.28), s: rnd(0.6, 1.3), rot: rnd(-0.7, 0.7) }));
    this.blades = Array.from({ length: 30 }, (_, i) => ({ x: (i + rnd(-0.3, 0.3)) / 30, h: rnd(0.28, 0.5), lean: rnd(-0.25, 0.25), ph: rnd(0, 6.28), w: rnd(1.2, 2.4) }));
    this.birds = Array.from({ length: 11 }, () => ({ x: rnd(-0.15, 0.9), y: rnd(0.16, 0.55), sp: rnd(0.012, 0.03), s: rnd(3.5, 7.5), ph: rnd(0, 6.28), f: rnd(3.5, 6) }));
    this.motes = Array.from({ length: 24 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.8, 2.4), ph: rnd(0, 6.28), sp: rnd(0.008, 0.024), a: rnd(0.2, 0.65) }));
    this.bokeh = Array.from({ length: 12 }, () => ({ x: rnd(0.05, 0.95), y: rnd(0.45, 1.0), r: rnd(0.03, 0.11), a: rnd(0.05, 0.16), ph: rnd(0, 6.28) }));
    this.flies = Array.from({ length: 16 }, () => ({ x: Math.random(), y: rnd(0.55, 0.95), ph: rnd(0, 6.28), sp: rnd(0.25, 0.6), r: rnd(1.1, 2.3), a: rnd(0.45, 0.95) }));
    this.shoot = { next: 3.5, active: 0, x: 0, y: 0, vx: 0, vy: 0 };
    void k;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.w = r.width; this.h = r.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const g = this.ctx.createLinearGradient(0, 0, 0, r.height);
    g.addColorStop(0, this.mood.sky[0]);
    g.addColorStop(0.55, this.mood.sky[1]);
    g.addColorStop(1, this.mood.sky[2]);
    this.grad = g;
  }

  burst(x, y, n = 16) {
    const colors = [this.mood.soft, this.mood.accent, '#FFFFFF'];
    for (let i = 0; i < n; i++) {
      if (this.sparks.length > 70) break;
      const a = rnd(0, Math.PI * 2), sp = rnd(30, 150);
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(10, 70), life: rnd(0.6, 1.3), age: 0, s: rnd(1.4, 4.2), c: colors[Math.floor(rnd(0, colors.length))] });
    }
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.visible || document.hidden || !this.w) { this.last = now; return; }
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.t += dt;
    this.px += (this.tx - this.px) * Math.min(1, dt * 3);
    this.py += (this.ty - this.py) * Math.min(1, dt * 3);
    this.draw(dt);
  }

  draw(dt) {
    const ctx = this.ctx, w = this.w, h = this.h, t = this.t, mood = this.mood, px = this.px, py = this.py;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = this.grad;
    ctx.fillRect(0, 0, w, h);

    switch (mood.key) {
      case 'sunny': this.drawSunny(ctx, w, h, t, px, py); break;
      case 'mist': this.drawMist(ctx, w, h, t, px, py); break;
      case 'rain': this.drawRain(ctx, w, h, t, px, py); break;
      case 'wind': this.drawWind(ctx, w, h, t, px, py); break;
      case 'dusk': this.drawDusk(ctx, w, h, t, px, py); break;
      default: this.drawNight(ctx, w, h, t, px, py); break;
    }

    // sparks (click burst, shared by every mood)
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      s.vy += 150 * dt; s.vx *= 1 - 1.2 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const a = clamp(1 - s.age / s.life, 0, 1);
      if (a <= 0) { this.sparks.splice(i, 1); continue; }
      ctx.globalAlpha = a;
      ctx.fillStyle = s.c;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* -------------------------------- sunny -------------------------------- */
  drawSunny(ctx, w, h, t, px, py) {
    const sx = w * 0.68 + px * 12, sy = h * 0.34 - py * 8;
    // rays
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 0.035);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const len = (i % 2 ? 0.62 : 0.95) * Math.max(w, h);
      const alpha = 0.08 + 0.05 * Math.sin(t * 0.7 + i * 1.7);
      ctx.strokeStyle = `rgba(255,244,218,${alpha.toFixed(3)})`;
      ctx.lineWidth = i % 2 ? 10 : 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();
    // sun glow
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * 0.56);
    g.addColorStop(0, 'rgba(255,247,224,0.95)');
    g.addColorStop(0.16, 'rgba(255,231,190,0.75)');
    g.addColorStop(0.45, 'rgba(255,200,140,0.26)');
    g.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // sun disc
    const sd = ctx.createRadialGradient(sx - 8, sy - 8, 0, sx, sy, 34);
    sd.addColorStop(0, '#FFFDF4'); sd.addColorStop(0.6, '#FFE9BC'); sd.addColorStop(1, '#FFC987');
    ctx.fillStyle = sd;
    ctx.beginPath(); ctx.arc(sx, sy, 32, 0, Math.PI * 2); ctx.fill();
    // clouds
    const cloud = (cx, cy, sc, a) => {
      ctx.save(); ctx.globalAlpha = a;
      for (let i = 0; i < 4; i++) {
        const r = (36 + i * 13) * sc;
        const cg = ctx.createRadialGradient(cx + i * 26 * sc - 30 * sc, cy - i * 4 * sc, 0, cx + i * 26 * sc - 30 * sc, cy - i * 4 * sc, r);
        cg.addColorStop(0, 'rgba(255,250,242,0.85)'); cg.addColorStop(1, 'rgba(255,245,235,0)');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx + i * 26 * sc - 30 * sc, cy - i * 4 * sc, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };
    cloud(w * 0.22 + Math.sin(t * 0.08) * 18, h * 0.24, 1.05, 0.8);
    cloud(w * 0.7 + Math.sin(t * 0.06 + 2) * 22, h * 0.18, 0.8, 0.55);
    // far hill
    ctx.fillStyle = 'rgba(255,228,196,0.35)';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.quadraticCurveTo(w * 0.28, h * 0.82, w * 0.55, h * 0.93); ctx.quadraticCurveTo(w * 0.8, h * 1.0, w, h * 0.88); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    // dust motes
    for (const m of this.motes) {
      const x = ((m.x + t * m.sp) % 1) * w, y = ((m.y - t * m.sp * 0.7 + 1) % 1) * h;
      ctx.globalAlpha = m.a * (0.5 + 0.5 * Math.sin(t * 1.2 + m.ph));
      ctx.fillStyle = '#FFF4D8';
      ctx.beginPath(); ctx.arc(x, y, m.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* --------------------------------- mist -------------------------------- */
  drawMist(ctx, w, h, t, px, py) {
    const sx = w * 0.62 + px * 8, sy = h * 0.32;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.55);
    sg.addColorStop(0, 'rgba(255,252,240,0.75)'); sg.addColorStop(0.35, 'rgba(255,250,240,0.28)'); sg.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,252,244,0.55)';
    ctx.beginPath(); ctx.arc(sx, sy, 24, 0, Math.PI * 2); ctx.fill();
    // fog bands
    for (let i = 0; i < 6; i++) {
      const y = h * (0.26 + i * 0.12) + Math.sin(t * 0.22 + i * 1.4) * 12;
      const ox = Math.sin(t * 0.11 + i * 2.1) * w * 0.18 + px * (12 + i * 3);
      const band = ctx.createRadialGradient(w * 0.5 + ox, y, 0, w * 0.5 + ox, y, w * 0.62);
      band.addColorStop(0, `rgba(250,252,248,${0.34 - i * 0.025})`);
      band.addColorStop(0.6, 'rgba(244,248,243,0.12)');
      band.addColorStop(1, 'rgba(244,248,243,0)');
      ctx.save(); ctx.translate(w * 0.5 + ox, y); ctx.scale(1, 0.2); ctx.translate(-(w * 0.5 + ox), -y);
      ctx.fillStyle = band; ctx.beginPath(); ctx.arc(w * 0.5 + ox, y, w * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // layered hills
    ctx.fillStyle = 'rgba(122,146,136,0.28)';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.quadraticCurveTo(w * 0.25, h * 0.72, w * 0.52, h * 0.88); ctx.quadraticCurveTo(w * 0.78, h * 0.98, w, h * 0.8); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(86,108,100,0.34)';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.quadraticCurveTo(w * 0.32, h * 0.88, w * 0.62, h * 0.95); ctx.quadraticCurveTo(w * 0.85, h * 1.0, w, h * 0.9); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    // a lone bird
    const bx = ((t * 0.02 + 0.1) % 1.1) * w, by = h * 0.3 + Math.sin(t * 0.6) * 6;
    ctx.strokeStyle = 'rgba(70,86,82,0.45)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    const fl = Math.sin(t * 4) * 4;
    ctx.beginPath(); ctx.moveTo(bx - 9, by - fl); ctx.quadraticCurveTo(bx - 4, by - 2, bx, by); ctx.quadraticCurveTo(bx + 4, by - 2, bx + 9, by - fl); ctx.stroke();
  }

  /* --------------------------------- rain -------------------------------- */
  drawRain(ctx, w, h, t, px, py) {
    // glow of distant window
    const gx = w * 0.25 + px * 6, gy = h * 0.3;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, h * 0.6);
    g.addColorStop(0, 'rgba(255,236,206,0.5)'); g.addColorStop(0.4, 'rgba(230,220,205,0.16)'); g.addColorStop(1, 'rgba(230,220,205,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // bokeh lights
    for (const b of this.bokeh) {
      const x = (b.x + Math.sin(t * 0.15 + b.ph) * 0.015) * w, y = b.y * h;
      const bg = ctx.createRadialGradient(x, y, 0, x, y, b.r * w);
      bg.addColorStop(0, `rgba(255,214,150,${(b.a * (0.75 + 0.25 * Math.sin(t * 0.8 + b.ph))).toFixed(3)})`);
      bg.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, b.r * w, 0, Math.PI * 2); ctx.fill();
    }
    // rain
    ctx.lineCap = 'round';
    for (const d of this.rain) {
      d.y += d.sp * 0.55 * 0.016 * 60 * 0.016 + d.sp * 0.55 * 0.016; // gentle frame-rate tolerant
      d.y = (d.y + d.sp * 0.012) % 1.08;
      const x = ((d.x + t * 0.012 * d.sp) % 1) * w, y = d.y * h;
      ctx.strokeStyle = `rgba(232,242,250,${d.a})`;
      ctx.lineWidth = d.w;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - d.len * 0.28, y + d.len); ctx.stroke();
    }
    // puddle ripples
    for (let i = 0; i < 7; i++) {
      const ph = (t * 0.35 + i * 0.14) % 1;
      const x = w * (0.1 + ((i * 0.137 + 0.08) % 0.82)), y = h * (0.86 + (i % 3) * 0.035);
      const rx = 6 + ph * 34;
      ctx.strokeStyle = `rgba(230,240,250,${(0.34 * (1 - ph)).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // bottom haze
    const hz = ctx.createLinearGradient(0, h * 0.7, 0, h);
    hz.addColorStop(0, 'rgba(30,44,56,0)'); hz.addColorStop(1, 'rgba(24,36,46,0.42)');
    ctx.fillStyle = hz; ctx.fillRect(0, h * 0.7, w, h * 0.3);
  }

  /* --------------------------------- wind -------------------------------- */
  drawWind(ctx, w, h, t, px, py) {
    // low warm sun
    const sx = w * 0.24, sy = h * 0.34;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.6);
    sg.addColorStop(0, 'rgba(255,240,196,0.8)'); sg.addColorStop(0.3, 'rgba(255,226,170,0.3)'); sg.addColorStop(1, 'rgba(255,226,170,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
    // wind curves
    for (let i = 0; i < 5; i++) {
      const y0 = h * (0.18 + i * 0.13) + py * 6;
      const off = (t * (26 + i * 8) + i * 80) % (w + 300);
      ctx.strokeStyle = `rgba(255,255,248,${0.3 - i * 0.03})`;
      ctx.lineWidth = 1.4 + (i % 2);
      ctx.lineCap = 'round';
      ctx.setLineDash([70 + i * 20, 150 + i * 25]);
      ctx.lineDashOffset = -off;
      ctx.beginPath();
      ctx.moveTo(-100, y0);
      ctx.bezierCurveTo(w * 0.25, y0 - 34, w * 0.5, y0 + 34, w * 0.72, y0 - 10);
      ctx.bezierCurveTo(w * 0.85, y0 - 28, w * 0.95, y0 + 8, w + 100, y0 - 14);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // drifting seeds
    for (const s of this.seeds) {
      s.x = (s.x + s.sp * 0.016) % 1.08;
      const x = s.x * w, y = s.y * h + Math.sin(t * 0.9 + s.ph) * 14;
      const rot = s.rot + Math.sin(t * 0.8 + s.ph) * 0.3;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s.s, s.s);
      ctx.strokeStyle = 'rgba(255,252,240,0.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(0, 0); ctx.stroke();
      for (let k = 0; k < 5; k++) { const a = -0.9 + k * 0.45; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,250,235,0.8)';
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(7 + k * 2, -3 + k * 3, 1.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    // grass foreground
    ctx.lineCap = 'round';
    for (const b of this.blades) {
      const x = b.x * w, sway = Math.sin(t * 1.1 + b.ph + b.x * 5) * 0.14 + 0.1;
      const tipX = x + (b.lean + sway) * w * 0.16, tipY = h - b.h * h;
      ctx.strokeStyle = `rgba(44,64,42,${0.3 + b.w * 0.07})`;
      ctx.lineWidth = b.w;
      ctx.beginPath(); ctx.moveTo(x, h + 4); ctx.quadraticCurveTo(x + (b.lean + sway) * w * 0.05, h - b.h * h * 0.55, tipX, tipY); ctx.stroke();
    }
    // haze bottom
    const hz = ctx.createLinearGradient(0, h * 0.72, 0, h);
    hz.addColorStop(0, 'rgba(60,84,52,0)'); hz.addColorStop(1, 'rgba(44,64,42,0.34)');
    ctx.fillStyle = hz; ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }

  /* --------------------------------- dusk -------------------------------- */
  drawDusk(ctx, w, h, t, px, py) {
    const sx = w * 0.52 + px * 10, sy = h * 0.72;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.72);
    sg.addColorStop(0, 'rgba(255,236,205,0.95)'); sg.addColorStop(0.22, 'rgba(255,196,160,0.62)'); sg.addColorStop(0.55, 'rgba(238,150,160,0.24)'); sg.addColorStop(1, 'rgba(238,150,160,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
    // sun
    const sd = ctx.createRadialGradient(sx, sy - 8, 0, sx, sy, 62);
    sd.addColorStop(0, '#FFF8E6'); sd.addColorStop(0.55, '#FFDAA4'); sd.addColorStop(1, '#F4A26B');
    ctx.fillStyle = sd; ctx.beginPath(); ctx.arc(sx, sy, 58, 0, Math.PI * 2); ctx.fill();
    // cloud streaks
    for (let i = 0; i < 5; i++) {
      const y = h * (0.22 + i * 0.1), x = ((t * (0.01 + i * 0.004) + i * 0.23) % 1.2 - 0.1) * w;
      const cw = w * (0.28 + (i % 3) * 0.08);
      const cg = ctx.createLinearGradient(x - cw, y, x + cw, y);
      cg.addColorStop(0, 'rgba(255,230,214,0)'); cg.addColorStop(0.5, `rgba(255,226,212,${0.34 - i * 0.03})`); cg.addColorStop(1, 'rgba(255,230,214,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(x, y, cw, h * 0.022, 0, 0, Math.PI * 2); ctx.fill();
    }
    // birds
    ctx.strokeStyle = 'rgba(52,44,70,0.7)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    for (const b of this.birds) {
      b.x = (b.x + b.sp * 0.016) % 1.15;
      const x = (b.x - 0.05) * w, y = b.y * h + Math.sin(t * 0.5 + b.ph) * 8;
      const fl = Math.sin(t * b.f + b.ph) * b.s * 0.55;
      ctx.beginPath(); ctx.moveTo(x - b.s * 1.8, y - fl); ctx.quadraticCurveTo(x - b.s * 0.6, y - 2, x, y); ctx.quadraticCurveTo(x + b.s * 0.6, y - 2, x + b.s * 1.8, y - fl); ctx.stroke();
    }
    // hills
    ctx.fillStyle = 'rgba(58,48,84,0.72)';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.86); ctx.quadraticCurveTo(w * 0.26, h * 0.79, w * 0.48, h * 0.87); ctx.quadraticCurveTo(w * 0.74, h * 0.95, w, h * 0.84); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(36,32,60,0.82)';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.93); ctx.quadraticCurveTo(w * 0.34, h * 0.88, w * 0.62, h * 0.94); ctx.quadraticCurveTo(w * 0.84, h * 0.98, w, h * 0.92); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  }

  /* --------------------------------- night ------------------------------- */
  drawNight(ctx, w, h, t, px, py) {
    // stars
    for (const s of this.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.ph));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#F2ECDC';
      ctx.beginPath(); ctx.arc(s.x * w + px * 4 * s.r, s.y * h + py * 3 * s.r, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // moon
    const mx = w * 0.74 + px * 8, my = h * 0.26 - py * 5;
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, 120);
    mg.addColorStop(0, 'rgba(214,220,255,0.35)'); mg.addColorStop(0.4, 'rgba(160,170,240,0.14)'); mg.addColorStop(1, 'rgba(160,170,240,0)');
    ctx.fillStyle = mg; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#F5EEDC'; ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = this.mood.sky[1]; ctx.beginPath(); ctx.arc(mx + 15, my - 8, 28, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // shooting star
    const sh = this.shoot;
    sh.next -= 0.016;
    if (sh.next <= 0 && !sh.active) { sh.active = 1; sh.age = 0; sh.x = rnd(0.15, 0.75) * w; sh.y = rnd(0.08, 0.3) * h; sh.vx = rnd(160, 260); sh.vy = rnd(50, 90); sh.next = rnd(4.5, 8); }
    if (sh.active) {
      sh.age += 0.016;
      const x = sh.x + sh.vx * sh.age * 1.5, y = sh.y + sh.vy * sh.age * 1.5;
      const a = clamp(1 - sh.age / 0.6, 0, 1);
      const lg = ctx.createLinearGradient(x, y, x - sh.vx * 0.42, y - sh.vy * 0.42);
      lg.addColorStop(0, `rgba(255,250,232,${a})`); lg.addColorStop(1, 'rgba(255,250,232,0)');
      ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - sh.vx * 0.42, y - sh.vy * 0.42); ctx.stroke();
      if (a <= 0) sh.active = 0;
    }
    // hills silhouette
    ctx.fillStyle = 'rgba(8,12,28,0.82)';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.86); ctx.quadraticCurveTo(w * 0.3, h * 0.78, w * 0.56, h * 0.88); ctx.quadraticCurveTo(w * 0.8, h * 0.97, w, h * 0.84); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    // fireflies
    for (const f of this.flies) {
      const x = (f.x + Math.sin(t * f.sp + f.ph) * 0.05 + 1) % 1 * w;
      const y = f.y * h + Math.cos(t * f.sp * 0.8 + f.ph * 1.3) * 14;
      const a = f.a * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + f.ph)));
      const fg = ctx.createRadialGradient(x, y, 0, x, y, f.r * 6);
      fg.addColorStop(0, `rgba(255,226,160,${a})`); fg.addColorStop(0.35, `rgba(255,210,130,${(a * 0.35).toFixed(3)})`); fg.addColorStop(1, 'rgba(255,210,130,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, f.r * 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,244,214,${a})`; ctx.beginPath(); ctx.arc(x, y, f.r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
}
