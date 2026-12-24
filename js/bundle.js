(() => {
  // haoqi-clone/src/fx.js
  var clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  var rand = (a = 1, b) => b === void 0 ? Math.random() * a : a + Math.random() * (b - a);
  var SPRITES = Array.from({ length: 12 }, (_, i) => {
    const base = `assets/sticker_img/s_${String(i + 1).padStart(2, "0")}`;
    let webp = true;
    try {
      webp = document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") === 0;
    } catch (e) {
      webp = false;
    }
    return webp ? `${base.replace("assets/sticker_img/", "assets/sticker_img/sm/")}.webp` : `${base}.png`;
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
  function initFx() {
    const layer = document.getElementById("stickerLayer");
    if (!layer) return { step() {
    } };
    let w = window.innerWidth;
    let h = window.innerHeight;
    const small = () => w < 768;
    const lowPower = () => document.documentElement.classList.contains("low-power");
    const baseTarget = () => small() ? 6 : lowPower() ? 9 : 14;
    const MAX_PARTS = 42;
    let parts = [];
    let combo = 0;
    let lastClick = -1e9;
    let time = 0;
    let last = performance.now();
    let gust = 0;
    let lastScroll = window.scrollY;
    let footerTop = 0;
    function measure2() {
      footerTop = document.getElementById("contact")?.offsetTop || 0;
    }
    function assignSprite(p, isBurst) {
      p.imgIndex = Math.floor(Math.random() * SPRITES.length);
      p.el.src = SPRITES[p.imgIndex];
      p.size = isBurst ? rand(26, 48) : small() ? rand(22, 44) : rand(28, 62);
      p.el.style.width = `${p.size}px`;
      p.el.style.height = `${p.size}px`;
      p.el.style.opacity = isBurst ? "1" : (0.82 + rand(0, 0.18)).toFixed(2);
    }
    function createEl() {
      const img = document.createElement("img");
      img.className = "fall-stk";
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";
      layer.appendChild(img);
      return img;
    }
    function resetRain(p, initial) {
      p.mode = "rain";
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
      let n = 4 + Math.min(power, 6);
      for (let i = 0; i < n; i++) {
        if (parts.length >= MAX_PARTS) break;
        const p = { el: createEl() };
        const ang = rand(0, Math.PI * 2);
        const speed = rand(110, 300);
        p.mode = "burst";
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
    function step(now) {
      const dt = Math.min(0.05, (now - last) / 1e3 || 0.016);
      last = now;
      time += dt;
      if (now - lastClick > 1150) combo = 0;
      const sy = window.scrollY;
      const dy = sy - lastScroll;
      lastScroll = sy;
      if (Math.abs(dy) > 26) gust = clamp(gust + dy * 0.55, -140, 140);
      gust *= Math.pow(0.12, dt);
      const target = baseTarget() + Math.min(combo, 6);
      let rainCount = 0;
      for (const p of parts) if (p.mode === "rain") rainCount++;
      if (rainCount < target) {
        addRain(false);
        if (rainCount < target - 2) addRain(false);
      } else if (rainCount > target) {
        const extras = parts.filter((p) => p.mode === "rain" && !p.retire).sort((a, b) => b.y - a.y);
        for (let k = 0; k < rainCount - target && k < extras.length; k++) extras[k].retire = true;
      }
      const px = pointer.x;
      const py = pointer.y;
      const hoverOn = pointer.active;
      const hoverR = small() ? 78 : 120;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (hoverOn) {
          const dx = p.x - px;
          const dy2 = p.y - py;
          const d2 = dx * dx + dy2 * dy2;
          if (d2 < hoverR * hoverR && d2 > 1) {
            const d = Math.sqrt(d2);
            const force = (1 - d / hoverR) * 1100;
            p.x += dx / d * force * dt;
            p.y += dy2 / d * force * 0.55 * dt;
            p.vr += (dx > 0 ? 1 : -1) * dt * 2.4;
          }
        }
        if (p.mode === "burst") {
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
          const wind = Math.sin(time * 0.34 * p.swaySpeed + p.x * 8e-3 + p.tumblePhase) * p.sway + gust;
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
            p.retire = false;
            resetRain(p, false);
          }
        }
        const flip = p.tumble ? Math.cos(p.tumblePhase) : 1;
        const sx = 0.42 + 0.58 * Math.abs(flip);
        const sy2 = 0.94 + 0.06 * Math.abs(flip);
        p.el.style.transform = `translate3d(${(p.x - p.size / 2).toFixed(1)}px,${(p.y - p.size / 2).toFixed(1)}px,0) rotate(${p.rot.toFixed(3)}rad) scale(${sx.toFixed(3)},${sy2.toFixed(3)})`;
      }
    }
    const mark = document.createElement("div");
    mark.className = "cursor-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.innerHTML = '<span class="cm-ring"></span><span class="cm-square"></span>';
    document.body.appendChild(mark);
    function pulseMark() {
      mark.classList.remove("pulse");
      void mark.offsetWidth;
      mark.classList.add("pulse");
      clearTimeout(pulseMark._t);
      pulseMark._t = setTimeout(() => mark.classList.remove("pulse"), 520);
    }
    const pointer = { x: -999, y: -999, active: false };
    const heroGlow = document.querySelector(".hero-glow");
    const footerGlow = document.querySelector(".footer-glow");
    function moveMark(x, y) {
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;
      mark.style.transform = `translate3d(${x}px,${y}px,0)`;
      mark.classList.add("visible");
      if (heroGlow) heroGlow.style.transform = `translate3d(${x - 520}px,${y - 520}px,0)`;
      if (footerGlow) footerGlow.style.transform = `translate3d(${x - 520}px,${y - footerTop - 520}px,0)`;
    }
    window.addEventListener("pointermove", (e) => {
      moveMark(e.clientX, e.clientY);
      const t = e.target;
      mark.classList.toggle("is-link", !!(t && t.closest && t.closest("a,button,.card-link,[data-scroll]")));
    }, { passive: true });
    window.addEventListener("pointerdown", (e) => {
      moveMark(e.clientX, e.clientY);
      mark.classList.add("is-down");
      burst(e.clientX, e.clientY);
    }, { passive: true });
    window.addEventListener("pointerup", () => mark.classList.remove("is-down"), { passive: true });
    window.addEventListener("pointercancel", () => mark.classList.remove("is-down"), { passive: true });
    document.addEventListener("pointerleave", () => {
      mark.classList.remove("visible");
      pointer.active = false;
    });
    window.addEventListener("blur", () => {
      mark.classList.remove("visible");
      pointer.active = false;
    });
    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      measure2();
      for (const p of parts) {
        if (p.mode === "rain") {
          p.x = clamp(p.x, 0, w);
          p.y = clamp(p.y, 0, h);
        }
      }
    }
    measure2();
    window.addEventListener("resize", resize, { passive: true });
    const initCount = baseTarget();
    for (let i = 0; i < initCount; i++) addRain(true);
    window.__fxDebug = {
      get combo() {
        return combo;
      },
      get count() {
        return parts.length;
      },
      get rain() {
        return parts.filter((p) => p.mode === "rain").length;
      },
      burst
    };
    return { step };
  }
  function initCurl() {
    const els = [...document.querySelectorAll(".curl")];
    const state = els.map((el) => ({ el, top: 0, last: -1 }));
    function measure2() {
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
          if (relTop + 200 < -120 && s.last !== 1) {
            s.last = 1;
            writes.push([s, 1]);
          }
          continue;
        }
        let p = (start - relTop) / span;
        p = clamp(p, 0, 1);
        p = 1 - Math.pow(1 - p, 1.7);
        const q = Math.round(p * 250) / 250;
        if (q !== s.last) {
          s.last = q;
          writes.push([s, q]);
        }
      }
      for (const [s, v] of writes) s.el.style.setProperty("--p", v.toFixed(3));
    }
    measure2();
    window.addEventListener("resize", measure2, { passive: true });
    document.fonts?.ready.then(measure2).catch(() => {
    });
    update();
    update.measure = measure2;
    return update;
  }
  function createZoomRays(canvas, state) {
    const ctx = canvas.getContext("2d");
    let w = 1, h = 1, dpr = 1, last = 0, t = 0, lastDraw = 0;
    const colors = ["#3ff2ff", "#2fa8ff", "#4a7bff", "#7f55ff", "#9a6bff", "#5fe0ff", "#2f8dff", "#c07bff"];
    let seed = 20260421;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const N = 150;
    const lines = Array.from({ length: N }, (_, i) => {
      const r = rnd();
      return {
        angle: i / N * Math.PI * 2 + (rnd() - 0.5) * 0.2,
        phase: rnd(),
        len: 0.05 + rnd() * 0.27,
        width: 1 + rnd() * 3,
        color: colors[Math.floor(rnd() * colors.length)],
        alpha: 0.32 + rnd() * 0.58,
        speed: 0.55 + rnd() * 1.15,
        far: r > 0.35
      };
    });
    const rings = Array.from({ length: 8 }, () => ({
      phase: rnd(),
      speed: 0.32 + rnd() * 0.5,
      alpha: 0.06 + rnd() * 0.09,
      color: rnd() > 0.5 ? "#59e6ff" : "#7c6bff"
    }));
    const dots = Array.from({ length: 46 }, () => ({
      angle: rnd() * Math.PI * 2,
      phase: rnd(),
      speed: 0.7 + rnd() * 1.3,
      size: 1 + rnd() * 2.4,
      alpha: 0.28 + rnd() * 0.5,
      color: colors[Math.floor(rnd() * colors.length)]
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
      const low = document.documentElement.classList.contains("low-power");
      if (low && now - lastDraw < 30) return;
      lastDraw = now;
      const dt = Math.min(0.05, (now - last) / 1e3 || 0.016);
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
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.62);
      g.addColorStop(0, `rgba(70,120,255,${(0.11 + 0.05 * Math.sin(t * 1.6)).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(40,70,200,${(0.05 + 0.03 * Math.sin(t * 1.6 + 1)).toFixed(3)})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = "round";
      for (const rg of rings) {
        const u = (rg.phase + t * 0.062 * rg.speed * sp) % 1;
        const r = 34 + Math.pow(u, 2) * R * 1.16;
        const fade = clamp((1 - u) / 0.1, 0, 1) * clamp(u / 0.08, 0, 1);
        ctx.globalAlpha = clamp(rg.alpha * e * (0.35 + u * 0.9) * fade, 0, 1);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 1 + u * 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let pass = 0; pass < 2; pass++) {
        if (low && pass === 0) continue;
        for (const l of lines) {
          if (pass === 0 === l.far) continue;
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
      ctx.fillStyle = "#8fe9ff";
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
      ctx.globalCompositeOperation = "source-over";
    }
    resize();
    return { resize, draw };
  }

  // haoqi-clone/src/site-store.js
  var LS_COPY = "onedoi:haoqi:copy:v1";
  var AUTH_KEY = "richang:auth:v1";
  var CLOUD_FALLBACK = { url: "https://gdgsgehqiwqkbcswnuvo.supabase.co", anonKey: "sb_publishable_G-g79qahCprWve_hCVBgDA_L2cYZ8eG" };
  function cloudCfg() {
    const hasExplicit = typeof window !== "undefined" && window.SOLARLOG_CLOUD && typeof window.SOLARLOG_CLOUD === "object";
    const raw = hasExplicit ? window.SOLARLOG_CLOUD : CLOUD_FALLBACK;
    const url = String(raw.url || "").trim().replace(/\/+$/, "");
    const anonKey = String(raw.anonKey || "").trim();
    return { url, anonKey, enabled: Boolean(url && anonKey) };
  }
  var DEFAULT_SITE = {
    heroDesign: "TBD",
    heroSystems: "TBD",
    introEn: `Hello, hello, I'm OneDoi. Welcome to my small website. Hahahaha, this is something I've wanted to do for two years. Today, it was finally deployed by me. Although there are many social platforms now, it is also very convenient. But I always feel that there must be a way of daily recording that belongs to "me and us".`,
    introZh: "\u54C8\u55BD\u54C8\u55BD\uFF0C\u6211\u662F\u5927\u80C3\u738B\u3002\u975E\u5E38\u6B22\u8FCE\u6765\u5230\u6211\u7684\u5C0F\u7F51\u7AD9\u3002\u54C8\u54C8\u54C8\u54C8\uFF0C\u8FD9\u662F\u6211\u4ECE\u4E24\u5E74\u524D\u5C31\u60F3\u505A\u7684\u4E00\u4EF6\u4E8B\u60C5\u3002\u4ECA\u5929\u5B83\u7EC8\u4E8E\u88AB\u6211\u90E8\u7F72\u4E86\u3002\u867D\u7136\u73B0\u5728\u7684\u793E\u4EA4\u5E73\u53F0\u5F88\u591A\u4E5F\u5F88\u65B9\u4FBF\u3002\u4F46\u662F\u6211\u603B\u89C9\u5F97\u5F97\u6709\u4E00\u4E2A\u5C5E\u4E8E\u201C\u6211\u548C\u6211\u4EEC\u201D\u7684\u65E5\u5E38\u8BB0\u5F55\u65B9\u5F0F\u3002",
    heroTitle: "TBD",
    portalKicker: "ONEDOI'S VIVID CIRCLE \xB7 ENTER",
    portalTitle1: "OneDoi's",
    portalTitle2: "Vivid Circle",
    portalCaption: "\u65E5\u957F \xB7 \u628A\u65E5\u5B50\u8FC7\u6210\u4E00\u79CD\u5929\u6C14 \xB7 \u70B9\u6211\u8FDB\u53BB",
    manPrimary: "TBD",
    manSecondary: "TBD",
    manEnd: "TBD",
    note1: "TBD",
    note2: "TBD",
    note3: "TBD",
    note4: "TBD",
    logoText: "OneDoi's Vivid Circle",
    navWork: "Work",
    navJournal: "Journal",
    navContact: "Contact",
    introLead: "TBD",
    introSub: "TBD",
    pkKicker: "FROM THE JOURNAL \xB7 \u65E5\u957F\u4E00\u89D2",
    pkTitle: "\u6700\u8FD1\u5728\u8FC7\u7684\u65E5\u5B50",
    pkSub: "\u788E\u788E\u5FF5\u548C\u6700\u8FD1\u76F8\u518C\u4F1A\u5728\u65E5\u957F\u91CC\u5B9E\u65F6\u66F4\u65B0\uFF0C\u8FD9\u91CC\u53EA\u6311\u6700\u65B0\u7684\u51E0\u5F20\u8D34\u51FA\u6765\u3002\u70B9\u4EFB\u610F\u4E00\u5F20\uFF0C\u76F4\u63A5\u7FFB\u8FDB\u65E5\u957F\u5BF9\u5E94\u7684\u90A3\u4E00\u9875\u3002",
    pkOpen: "\u7FFB\u5F00\u65E5\u957F",
    pkStamp: "LIVE \xB7 \u5B9E\u65F6\u540C\u6B65",
    pkNotesLabel: "\u788E\u788E\u5FF5",
    pkGalleryLabel: "\u6700\u8FD1\u76F8\u518C",
    pkMore: "\u5168\u90E8",
    footLet: "TBD",
    footCreate: "TBD",
    footSomething: "TBD",
    footExtra: "TBD",
    footCopyright: "ONEDOI (C) 2026",
    projTitle: "TBD",
    projDate: "TBD",
    projYear: "TBD",
    projKind: "TBD",
    projLead: "TBD \u2014 \u5F85\u8865\u5145",
    projBody: "",
    projNote: ""
  };
  var CARD_DEFAULTS = Array.from({ length: 10 }, (_, i) => ({
    title: "TBD",
    meta: "TBD",
    tag: "TBD",
    href: ""
  }));
  var SITE_GROUPS = (() => {
    const cardFields = [];
    CARD_DEFAULTS.forEach((_, i) => {
      cardFields.push(
        { key: `card${i + 1}Title`, label: `\u5361\u7247 ${i + 1} \xB7 \u6807\u9898`, type: "text" },
        { key: `card${i + 1}Meta`, label: `\u5361\u7247 ${i + 1} \xB7 \u5C0F\u6807\uFF08\u65E5\u671F/\u7C7B\u578B\uFF09`, type: "text" },
        { key: `card${i + 1}Tag`, label: `\u5361\u7247 ${i + 1} \xB7 \u89D2\u6807`, type: "text" },
        { key: `card${i + 1}Href`, label: `\u5361\u7247 ${i + 1} \xB7 \u94FE\u63A5\uFF08\u53EF\u7A7A / project.html?p=tbd / https://\u2026\uFF09`, type: "text" }
      );
    });
    return [
      { key: "hero", label: "\u9996\u5C4F Hello", fields: [
        { key: "heroDesign", label: "\u5DE6\u5217\u5C0F\u6807\uFF08Design / Engineering\uFF09", type: "text" },
        { key: "heroSystems", label: "\u4E2D\u5217\u6587\u5B57\uFF08Systems / AI\uFF09", type: "text" },
        { key: "heroTitle", label: "\u5927\u6807\u9898\uFF08\u4E00\u884C\u4E00\u884C\uFF0C\u6700\u591A 3 \u884C\uFF09", type: "textarea", hint: "\u6362\u884C\u5C31\u5206\u6210\u591A\u884C\u5927\u5B57\uFF1B\u7559\u7A7A\u6062\u590D\u9ED8\u8BA4 TBD" },
        { key: "introEn", label: "\u82F1\u6587\u81EA\u6211\u4ECB\u7ECD", type: "textarea" },
        { key: "introZh", label: "\u4E2D\u6587\u81EA\u6211\u4ECB\u7ECD", type: "textarea" }
      ] },
      { key: "portal", label: "\u5165\u53E3\u8F66\u7968", fields: [
        { key: "portalKicker", label: "\u9876\u90E8\u5C0F\u5B57", type: "text" },
        { key: "portalTitle1", label: "\u5927\u6807\u9898 \xB7 \u7B2C\u4E00\u884C", type: "text" },
        { key: "portalTitle2", label: "\u5927\u6807\u9898 \xB7 \u7B2C\u4E8C\u884C\uFF08\u8367\u5149\u8272\uFF09", type: "text" },
        { key: "portalCaption", label: "\u8BF4\u660E\u5C0F\u5B57", type: "text" }
      ] },
      { key: "manifesto", label: "Manifesto \u533A", fields: [
        { key: "manPrimary", label: "\u7B2C\u4E00\u6BB5\u4E3B\u6807\u9898\uFF08\u4E00\u884C\u4E00\u884C\uFF09", type: "textarea" },
        { key: "manSecondary", label: "\u7B2C\u4E8C\u6BB5\u4E3B\u6807\u9898\uFF08\u4E00\u884C\u4E00\u884C\uFF09", type: "textarea" },
        { key: "manEnd", label: "\u7ED3\u5C3E\u5927\u5B57\uFF08\u4E00\u884C\u4E00\u884C\uFF09", type: "textarea" },
        { key: "note1", label: "\u6F02\u6D6E\u5C0F\u5B57 1", type: "text" },
        { key: "note2", label: "\u6F02\u6D6E\u5C0F\u5B57 2", type: "text" },
        { key: "note3", label: "\u6F02\u6D6E\u5C0F\u5B57 3", type: "text" },
        { key: "note4", label: "\u6F02\u6D6E\u5C0F\u5B57 4", type: "text" }
      ] },
      { key: "work", label: "\u4F5C\u54C1\u5361\u7247", fields: cardFields },
      { key: "nav", label: "\u5BFC\u822A\u4E0E\u9875\u7709", fields: [
        { key: "navWork", label: "\u5BFC\u822A \xB7 Work", type: "text" },
        { key: "navJournal", label: "\u5BFC\u822A \xB7 Journal", type: "text" },
        { key: "navContact", label: "\u5BFC\u822A \xB7 Contact", type: "text" },
        { key: "logoText", label: "\u7AD9\u540D / Logo \u6587\u6848", type: "text", hint: "\u9ED8\u8BA4\u4FDD\u7559 OneDoi's Vivid Circle \u539F\u6587\u5927\u5C0F\u5199\uFF1B\u7559\u7A7A\u5219\u9690\u85CF Logo \u6587\u5B57" }
      ] },
      { key: "about", label: "About \u533A", fields: [
        { key: "introLead", label: "\u5927\u5B57\u5F15\u8A00", type: "textarea" },
        { key: "introSub", label: "\u5C0F\u5B57\u8865\u5145", type: "textarea" }
      ] },
      { key: "journalpeek", label: "\u65E5\u957F\u4E00\u89D2", fields: [
        { key: "pkKicker", label: "\u5C0F\u6807", type: "text" },
        { key: "pkTitle", label: "\u6807\u9898", type: "text" },
        { key: "pkSub", label: "\u8BF4\u660E", type: "textarea" },
        { key: "pkOpen", label: "\u6309\u94AE\u6587\u5B57", type: "text" },
        { key: "pkStamp", label: "\u53F3\u4FA7\u5370\u7AE0", type: "text" },
        { key: "pkNotesLabel", label: "\u5DE6\u680F\u6807\u9898\uFF08\u788E\u788E\u5FF5\uFF09", type: "text" },
        { key: "pkGalleryLabel", label: "\u53F3\u680F\u6807\u9898\uFF08\u6700\u8FD1\u76F8\u518C\uFF09", type: "text" },
        { key: "pkMore", label: "\u300C\u5168\u90E8\u300D\u6309\u94AE\u6587\u5B57", type: "text" }
      ] },
      { key: "footer", label: "\u9875\u811A / Contact", fields: [
        { key: "footLet", label: "\u7B2C 1 \u884C \xB7 \u5DE6\uFF08LET'S\uFF09", type: "text" },
        { key: "footCreate", label: "\u7B2C 1 \u884C \xB7 \u53F3\uFF08CREATE\uFF09", type: "text" },
        { key: "footSomething", label: "\u7B2C 2 \u884C\uFF08SOMETHING\uFF09", type: "text" },
        { key: "footExtra", label: "\u7B2C 3 \u884C\uFF08EXTRA\uFF09", type: "text" },
        { key: "footCopyright", label: "\u5E95\u90E8\u7248\u6743\u4E00\u884C", type: "text" }
      ] },
      { key: "project", label: "\u9879\u76EE\u8BE6\u60C5\u9875", fields: [
        { key: "projTitle", label: "\u9879\u76EE\u6807\u9898", type: "text" },
        { key: "projDate", label: "\u65E5\u671F", type: "text" },
        { key: "projYear", label: "\u5E74\u4EFD", type: "text" },
        { key: "projKind", label: "\u7C7B\u578B / \u89D2\u8272", type: "text" },
        { key: "projLead", label: "\u7B2C\u4E00\u6BB5\u5BFC\u8BED", type: "textarea" },
        { key: "projBody", label: "\u6B63\u6587\u6BB5\u843D\uFF08\u4E00\u884C\u4E00\u6BB5\uFF09", type: "textarea", hint: "\u6BCF\u884C\u4F1A\u6210\u4E3A\u4E00\u4E2A\u6B63\u6587\u6BB5\u843D" },
        { key: "projNote", label: "\u5E95\u90E8\u5C0F\u6CE8\uFF08\u53EF\u7A7A\uFF09", type: "text", hint: "\u7559\u7A7A\u5C31\u4E0D\u663E\u793A\u8FD9\u884C\u5C0F\u6CE8" }
      ] }
    ];
  })();
  function defaultSiteCopy() {
    const out = { ...DEFAULT_SITE };
    CARD_DEFAULTS.forEach((c, i) => {
      out[`card${i + 1}Title`] = c.title;
      out[`card${i + 1}Meta`] = c.meta;
      out[`card${i + 1}Tag`] = c.tag;
      out[`card${i + 1}Href`] = c.href;
    });
    return out;
  }
  function defaultForKey(key) {
    if (key in DEFAULT_SITE) return DEFAULT_SITE[key];
    const m = /^card(\d+)(Title|Meta|Tag|Href)$/.exec(key);
    if (m) {
      const c = CARD_DEFAULTS[Number(m[1]) - 1];
      if (c) return c[m[2].toLowerCase()];
    }
    return "";
  }
  function loadLocalCopy() {
    try {
      const v = JSON.parse(localStorage.getItem(LS_COPY) || "null");
      return v && typeof v === "object" ? v : {};
    } catch (e) {
      return {};
    }
  }
  function saveLocalCopy(obj) {
    try {
      localStorage.setItem(LS_COPY, JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
    }
  }
  function mergeCopy(raw) {
    const out = defaultSiteCopy();
    if (raw && typeof raw === "object") {
      Object.keys(raw).forEach((k) => {
        if (k in out && raw[k] !== void 0 && raw[k] !== null) out[k] = String(raw[k]);
      });
    }
    return out;
  }
  function escapeText(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function applySiteCopy(rawCopy, hooks = {}) {
    const copy = mergeCopy(rawCopy);
    document.querySelectorAll("[data-site]").forEach((el) => {
      const key = el.getAttribute("data-site");
      if (key === "heroTitle" || key === "logoText") return;
      if (key.startsWith("card")) return;
      if (!(key in copy)) return;
      el.textContent = copy[key];
    });
    const logo = document.querySelector('[data-site="logoText"]');
    if (logo) {
      const val = copy.logoText;
      if (val === DEFAULT_SITE.logoText) logo.innerHTML = `<span>OneDoi's</span> <span class="logo-accent">Vivid Circle</span>`;
      else logo.textContent = val || "";
    }
    const ht = document.querySelector('[data-site="heroTitle"]');
    if (ht) {
      const lines = String(copy.heroTitle || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 3);
      const prev = [...ht.querySelectorAll(".line > span")].map((s) => s.textContent);
      if (prev.join("\n") !== lines.join("\n")) {
        ht.innerHTML = lines.map((l) => `<span class="line"><span>${escapeText(l)}</span></span>`).join("");
      }
    }
    document.querySelectorAll(".work-card").forEach((card, i) => {
      const n = i + 1;
      const title = copy[`card${n}Title`];
      const meta = copy[`card${n}Meta`];
      const tag = copy[`card${n}Tag`];
      const href = copy[`card${n}Href`];
      const titleEl = card.querySelector(".card-title");
      if (titleEl && title !== void 0) titleEl.textContent = title;
      const metaEl = card.querySelector(".card-meta > span:first-child");
      if (metaEl && meta !== void 0) metaEl.textContent = meta;
      const tagEl = card.querySelector(".card-tag");
      if (tagEl && tag !== void 0) tagEl.textContent = tag;
      if (href !== void 0) {
        const link = card.querySelector(".card-link");
        if (link) {
          if (href && href.trim()) {
            link.setAttribute("data-href", href.trim());
            link.setAttribute("role", "link");
            link.setAttribute("tabindex", "0");
            link.classList.add("is-linked");
          } else {
            link.removeAttribute("data-href");
            link.removeAttribute("role");
            link.removeAttribute("tabindex");
            link.classList.remove("is-linked");
          }
        }
      }
    });
    if (hooks.manifesto) hooks.manifesto(copy);
    if (hooks.reveal) hooks.reveal(copy);
    if (hooks.cards) hooks.cards(copy);
  }
  function splitLines(text) {
    return String(text == null ? "" : text).split("\n").map((s) => s.trim()).filter(Boolean);
  }
  function readSession() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || !s.access_token) return null;
      return s;
    } catch (e) {
      return null;
    }
  }
  function writeSession(s) {
    try {
      if (s) localStorage.setItem(AUTH_KEY, JSON.stringify(s));
      else localStorage.removeItem(AUTH_KEY);
    } catch (e) {
    }
  }
  function apiHeaders(token, extra = {}) {
    const { url, anonKey } = cloudCfg();
    const h = { apikey: anonKey, "Content-Type": "application/json" };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }
  async function ensureFreshSession() {
    const s = readSession();
    if (!s) return null;
    const nowSec = Math.floor(Date.now() / 1e3);
    if (s.expires_at && s.expires_at - 60 > nowSec) return s;
    if (!s.refresh_token) return null;
    const { url, anonKey } = cloudCfg();
    try {
      const r = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: anonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: s.refresh_token })
      });
      if (!r.ok) {
        writeSession(null);
        return null;
      }
      const j = await r.json();
      const next = { ...s, ...j, expires_at: j.expires_at || Math.floor(Date.now() / 1e3) + (j.expires_in || 3600) };
      writeSession(next);
      return next;
    } catch (e) {
      return null;
    }
  }
  async function ownerSignIn(email, password) {
    const { url, anonKey } = cloudCfg();
    const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(j && (j.error_description || j.msg || j.error) || "\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u90AE\u7BB1\u548C\u5BC6\u7801");
    const session = {
      access_token: j.access_token,
      token_type: j.token_type || "bearer",
      expires_in: j.expires_in,
      expires_at: j.expires_at || Math.floor(Date.now() / 1e3) + (j.expires_in || 3600),
      refresh_token: j.refresh_token,
      user: j.user
    };
    writeSession(session);
    const ok = await checkOwner(session.access_token);
    if (!ok) {
      writeSession(null);
      throw new Error("\u8FD9\u4E2A\u8D26\u53F7\u4E0D\u5728\u7AD9\u957F\u540D\u5355\u91CC");
    }
    return session;
  }
  async function ownerSignOut() {
    const s = readSession();
    writeSession(null);
    const { url, anonKey } = cloudCfg();
    if (s && s.access_token) {
      try {
        await fetch(`${url}/auth/v1/logout`, { method: "POST", headers: apiHeaders(s.access_token) });
      } catch (e) {
      }
    }
  }
  async function checkOwner(token) {
    const { url } = cloudCfg();
    if (!token) return false;
    try {
      const r = await fetch(`${url}/rest/v1/rpc/is_owner`, {
        method: "POST",
        headers: apiHeaders(token),
        body: "{}"
      });
      if (!r.ok) return false;
      const j = await r.json();
      return j === true;
    } catch (e) {
      return false;
    }
  }
  var saveEpoch = 0;
  var lastSavedAt = "";
  async function fetchRemoteCopy() {
    const { url, anonKey, enabled } = cloudCfg();
    if (!enabled) return null;
    const epoch = saveEpoch;
    try {
      const r = await fetch(`${url}/rest/v1/site_profile?id=eq.1&select=now,updated_at`, {
        headers: { apikey: anonKey, Accept: "application/json" },
        cache: "no-store"
      });
      if (!r.ok) return null;
      const rows = await r.json();
      if (epoch !== saveEpoch) return null;
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row || !Array.isArray(row.now)) return null;
      const updatedAt = row.updated_at || null;
      if (updatedAt && lastSavedAt && updatedAt <= lastSavedAt) return null;
      const item = row.now.find((n) => n && n.label === "__haoqi");
      if (!item || !item.value) return { copy: null, updatedAt };
      let copy = null;
      try {
        copy = JSON.parse(item.value);
      } catch (e) {
        copy = null;
      }
      return { copy: copy && typeof copy === "object" ? copy : null, updatedAt };
    } catch (e) {
      return null;
    }
  }
  async function saveRemoteCopy(copyObj) {
    const { url } = cloudCfg();
    const epoch = ++saveEpoch;
    const s = await ensureFreshSession();
    if (!s) throw new Error("\u8BF7\u5148\u767B\u5F55\u7AD9\u957F\u8D26\u53F7");
    const r1 = await fetch(`${url}/rest/v1/site_profile?id=eq.1&select=now,updated_at`, { headers: apiHeaders(s.access_token), cache: "no-store" });
    if (!r1.ok) throw new Error("\u8BFB\u53D6\u4E91\u7AEF\u8D44\u6599\u5931\u8D25");
    const rows = await r1.json();
    const now = Array.isArray(rows) && rows[0] && Array.isArray(rows[0].now) ? rows[0].now.slice() : [];
    const rest = now.filter((n) => !(n && n.label === "__haoqi"));
    rest.push({ label: "__haoqi", value: JSON.stringify(copyObj) });
    const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const r2 = await fetch(`${url}/rest/v1/site_profile?id=eq.1`, {
      method: "PATCH",
      headers: { ...apiHeaders(s.access_token), Prefer: "return=representation" },
      body: JSON.stringify({ now: rest, updated_at: updatedAt })
    });
    lastSavedAt = updatedAt;
    saveEpoch = Math.max(saveEpoch, epoch + 1);
    if (!r2.ok) {
      const t = await r2.text().catch(() => "");
      throw new Error(`\u4FDD\u5B58\u5931\u8D25\uFF08${r2.status}\uFF09${t.slice(0, 80)}`);
    }
    return await r2.json().catch(() => null);
  }
  async function fetchRemoteWhispers(limit = 5) {
    const { url, anonKey, enabled } = cloudCfg();
    if (!enabled) return null;
    const n = Math.max(1, Math.min(12, Number(limit) || 5));
    try {
      const r = await fetch(`${url}/rest/v1/whispers?select=id,text,tone,mood,created_at&order=created_at.desc&limit=${n}`, {
        headers: { apikey: anonKey, Accept: "application/json" },
        cache: "no-store"
      });
      if (!r.ok) return null;
      const rows = await r.json();
      return Array.isArray(rows) && rows.length ? rows : null;
    } catch (e) {
      return null;
    }
  }
  async function fetchRemoteGallery(limit = 6) {
    const { url, anonKey, enabled } = cloudCfg();
    if (!enabled) return null;
    const n = Math.max(1, Math.min(18, Number(limit) || 6));
    try {
      const r = await fetch(`${url}/rest/v1/gallery?select=id,url,type,poster,caption,created_at&order=created_at.desc&limit=${n}`, {
        headers: { apikey: anonKey, Accept: "application/json" },
        cache: "no-store"
      });
      if (!r.ok) return null;
      const rows = await r.json();
      return Array.isArray(rows) && rows.length ? rows : null;
    } catch (e) {
      return null;
    }
  }
  function watchRemoteCopy(onChange, intervalMs = 8e3) {
    const { enabled } = cloudCfg();
    if (!enabled) return () => {
    };
    let last = "";
    let stop = false;
    let timer = 0;
    const tick = async () => {
      if (stop) return;
      if (typeof document !== "undefined" && document.hidden) {
        timer = setTimeout(tick, intervalMs);
        return;
      }
      const res = await fetchRemoteCopy();
      if (res && res.copy) {
        const sig = `${res.updatedAt || ""}|${JSON.stringify(res.copy)}`;
        if (sig !== last) {
          last = sig;
          onChange(res.copy, res.updatedAt);
        }
      }
      if (!stop) timer = setTimeout(tick, intervalMs);
    };
    timer = setTimeout(tick, 1500);
    const onVis = () => {
      if (!document.hidden && !stop) {
        clearTimeout(timer);
        tick();
      }
    };
    try {
      document.addEventListener("visibilitychange", onVis);
    } catch (e) {
    }
    return () => {
      stop = true;
      clearTimeout(timer);
      try {
        document.removeEventListener("visibilitychange", onVis);
      } catch (e) {
      }
    };
  }

  // haoqi-clone/src/app.js
  var $ = (sel, root = document) => root.querySelector(sel);
  var $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  var clamp2 = (v, a, b) => Math.min(b, Math.max(a, v));
  var pad4 = (n) => String(Math.round(n)).padStart(4, "0");
  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isTouch = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  var bootBudget = prefersReduced ? 150 : isTouch ? 620 : 1250;
  function buildGridOverlay() {
    const overlay = $("#gridOverlay");
    if (!overlay) return;
    const ns = "http://www.w3.org/2000/svg";
    for (let i = 0; i <= 6; i++) {
      const v = document.createElement("span");
      v.className = "gv";
      v.style.left = `calc(var(--pad) + ${i * 2} * var(--col))`;
      overlay.appendChild(v);
    }
    [1 / 3, 2 / 3].forEach((p) => {
      const h = document.createElement("span");
      h.className = "gh";
      h.style.top = `${p * 100}%`;
      overlay.appendChild(h);
    });
    for (let i = 0; i <= 6; i++) {
      for (const p of [1 / 3, 2 / 3]) {
        const c = document.createElement("span");
        c.className = "gc";
        c.style.left = `calc(var(--pad) + ${i * 2} * var(--col))`;
        c.style.top = `${p * 100}%`;
        overlay.appendChild(c);
      }
    }
    void ns;
  }
  var THEME_KEY = "haoqi-study-theme";
  var mqDark = window.matchMedia("(prefers-color-scheme: dark)");
  var themeMode = "system";
  try {
    themeMode = localStorage.getItem(THEME_KEY) || "system";
  } catch (e) {
  }
  var stage = null;
  function resolvedTheme() {
    return themeMode === "dark" || themeMode === "system" && mqDark.matches ? "dark" : "light";
  }
  function updateThemeUI() {
    const res = resolvedTheme();
    document.documentElement.classList.toggle("dark", res === "dark");
    document.documentElement.classList.toggle("light", res !== "dark");
    const tag = themeMode === "system" ? "A" : themeMode === "light" ? "L" : "D";
    const label = `THEME[${tag}]`;
    ["#themeLabel", "#themeLabelMobile"].forEach((s) => {
      const el = $(s);
      if (el) el.textContent = label;
    });
    ["#themeBtn", "#themeBtnMobile"].forEach((s) => {
      const el = $(s);
      if (el) {
        el.setAttribute("aria-label", `Theme: ${themeMode}`);
        el.setAttribute("title", `Theme: ${themeMode} (system / light / dark)`);
      }
    });
    if (stage) stage.applyTheme(res);
  }
  function cycleTheme() {
    themeMode = themeMode === "system" ? "light" : themeMode === "light" ? "dark" : "system";
    try {
      localStorage.setItem(THEME_KEY, themeMode);
    } catch (e) {
    }
    updateThemeUI();
  }
  mqDark.addEventListener?.("change", () => {
    if (themeMode === "system") updateThemeUI();
  });
  var audioCtx = null;
  var masterGain = null;
  var padNodes = [];
  var soundOn = false;
  var padTimer = null;
  function initAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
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
    const freqs = [110, 164.81, 220, 246.94, 329.63];
    freqs.forEach((f, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = i % 2 ? "sine" : "triangle";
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
    padTimer = setInterval(() => {
      if (!soundOn || !audioCtx) return;
      const notes = [523.25, 659.25, 783.99, 880];
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
      g.gain.setValueAtTime(0, audioCtx.currentTime);
      g.gain.linearRampToValueAtTime(0.035, audioCtx.currentTime + 0.6);
      g.gain.exponentialRampToValueAtTime(1e-4, audioCtx.currentTime + 4.2);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      osc.stop(audioCtx.currentTime + 4.4);
    }, 5200);
    return true;
  }
  function setSoundUI() {
    const label = soundOn ? "SOUND[|]" : "SOUND[ ]";
    ["#soundLabel", "#soundLabelMobile"].forEach((s) => {
      const el = $(s);
      if (el) el.textContent = label;
    });
    ["#soundBtn", "#soundBtnMobile"].forEach((s) => {
      const el = $(s);
      if (el) {
        el.setAttribute("aria-pressed", String(soundOn));
        el.setAttribute("aria-label", soundOn ? "Sound playing, click to pause" : "Sound paused, click to play");
      }
    });
  }
  async function toggleSound() {
    if (!audioCtx && !initAudio()) return;
    if (audioCtx.state === "suspended") await audioCtx.resume();
    const now = audioCtx.currentTime;
    soundOn = !soundOn;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(soundOn ? 0.5 : 0, now + (soundOn ? 1.2 : 0.5));
    setSoundUI();
  }
  function updateClock() {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false }).format(/* @__PURE__ */ new Date());
      const d = $("#timeDesktop");
      const m = $("#timeMobile");
      let temp = "";
      try {
        const w = window.__wx && window.__wx.wx ? window.__wx.wx : loadWx()?.wx || null;
        if (w && w.temp != null) temp = ` ${fmtTemp(w.temp)}`;
      } catch (e) {
      }
      if (d) d.textContent = `GMT+8 CN ${parts}${temp || " 2\xB0C"}`;
      if (m) m.textContent = parts + temp;
    } catch (e) {
    }
  }
  var scrollAnim = null;
  function scrollToY(targetY, duration = 1050) {
    if (scrollAnim) cancelAnimationFrame(scrollAnim);
    const startY = window.scrollY;
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const endY = clamp2(targetY, 0, maxY);
    if (prefersReduced) {
      window.scrollTo(0, endY);
      return;
    }
    const t0 = performance.now();
    const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = (now) => {
      const p = clamp2((now - t0) / duration, 0, 1);
      window.scrollTo(0, startY + (endY - startY) * ease(p));
      if (p < 1) scrollAnim = requestAnimationFrame(step);
      else scrollAnim = null;
    };
    scrollAnim = requestAnimationFrame(step);
  }
  function scrollToSelector(sel) {
    if (sel === "#top" || !sel) {
      scrollToY(0);
      return;
    }
    const el = $(sel);
    if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY);
  }
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    document.body.classList.toggle("no-scroll", open);
    const btn = $("#menuToggle");
    const menu = $("#mobileMenu");
    if (btn) btn.setAttribute("aria-expanded", String(open));
    if (menu) menu.setAttribute("aria-hidden", String(!open));
  }
  var MANIFEST_STAGES = ["primary", "primary", "secondary", "secondary", "notes", "notes", "end", "end"];
  var LINE_SETS = {
    primary: ["TBD"],
    secondary: ["TBD"],
    end: ["TBD"]
  };
  var ENERGY = [1, 1.05, 1.15, 1.2, 1.25, 1.3, 1.45, 1.52];
  var SPEED = [1, 1.08, 1.15, 1.22, 1.28, 1.34, 1.5, 1.58];
  var currentKind = "";
  var currentStage = -1;
  var manifestoTimer = null;
  var notesTemplate = "";
  function captureNotesTemplate() {
    const notes = $("#mNotes");
    if (notes && !notesTemplate) notesTemplate = notes.innerHTML;
  }
  var NOTE_SLOTS = [2, 4, 6, 10];
  function rebuildNotesTemplate(copy) {
    const mNotes = $("#mNotes");
    if (!mNotes) return;
    const rings = [...mNotes.querySelectorAll(".m-ring")].map((el) => el.outerHTML).join("");
    let html = rings;
    for (let i = 0; i < 4; i++) {
      const rawNote = copy[`note${i + 1}`];
      const txt = rawNote === void 0 || rawNote === null ? "TBD" : String(rawNote);
      html += `<div class="m-note n${i + 1}"><span class="m-line">${charSpans(txt, NOTE_SLOTS[i])}</span></div>`;
    }
    mNotes.innerHTML = html;
  }
  var rayState = { energy: 0.72, speed: 0.72, targetEnergy: 0.72, targetSpeed: 0.72, scrollBoost: 0 };
  function charSpans(text, lineIndex, base = 0) {
    return [...text].map((ch, i) => `<span class="m-char" style="--i:${base + i};--l:${lineIndex}">${ch === " " ? "&nbsp;" : ch.replace("&", "&amp;").replace("<", "&lt;")}</span>`).join("");
  }
  function buildLines(lines) {
    return lines.map((line, li) => `<span class="m-line">${charSpans(line, li)}</span>`).join("");
  }
  function applyManifestoKind(kind) {
    const mlines = $("#mLines");
    const notes = $("#mNotes");
    if (!mlines || !notes) return;
    if (kind === "notes") {
      mlines.classList.add("leaving");
      manifestoTimer = setTimeout(() => {
        mlines.style.display = "none";
        mlines.classList.remove("leaving");
        notes.innerHTML = notesTemplate;
        notes.querySelectorAll(".m-ring ellipse").forEach((el) => {
          const len = Math.ceil(el.getTotalLength());
          el.style.strokeDasharray = `${len}`;
          el.style.strokeDashoffset = `${len}`;
          el.style.setProperty("--len", len);
        });
        notes.classList.add("active");
        notes.setAttribute("aria-hidden", "false");
      }, prefersReduced ? 0 : 150);
    } else {
      notes.classList.remove("active");
      notes.setAttribute("aria-hidden", "true");
      mlines.style.display = "";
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
    if (manifestoTimer) {
      clearTimeout(manifestoTimer);
      manifestoTimer = null;
    }
    if (prev && prev !== "notes" && !prefersReduced) {
      const mlines = $("#mLines");
      if (mlines) mlines.classList.add("leaving");
      manifestoTimer = setTimeout(() => {
        const ml = $("#mLines");
        if (ml) ml.classList.remove("leaving");
        applyManifestoKind(kind);
      }, 230);
    } else {
      applyManifestoKind(kind);
    }
  }
  var rays = {
    canvas: null,
    ctx: null,
    w: 1,
    h: 1,
    dpr: 1,
    lines: [],
    t: 0,
    last: 0,
    init() {
      this.canvas = $("#rays");
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext("2d");
      const colors = ["#35f0ff", "#2e9dff", "#3f6dff", "#7b4dff", "#4fd8ff", "#8a5cff", "#2f7dff"];
      const rnd = /* @__PURE__ */ (() => {
        let s = 20260421;
        return () => {
          s = (s * 1664525 + 1013904223) % 4294967296;
          return s / 4294967296;
        };
      })();
      const N = 176;
      this.lines = Array.from({ length: N }, (_, i) => {
        const r = rnd();
        return {
          angle: i / N * Math.PI * 2 + (rnd() - 0.5) * 0.14,
          phase: rnd(),
          len: 0.08 + rnd() * 0.3,
          width: 1.4 + rnd() * 3.8,
          color: colors[Math.floor(rnd() * colors.length)],
          alpha: 0.36 + rnd() * 0.6,
          speed: 0.55 + rnd() * 1.05,
          blur: rnd() > 0.55 ? 8 + rnd() * 18 : 0
        };
      });
      this.resize();
    },
    resize() {
      if (!this.canvas) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.w = w;
      this.h = h;
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    },
    draw(now) {
      if (!this.ctx) return;
      const dt = Math.min(0.05, (now - this.last) / 1e3 || 0.016);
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
      ctx.lineCap = "round";
      ctx.globalCompositeOperation = "lighter";
      for (const l of this.lines) {
        let u = (l.phase + this.t * 0.022 * l.speed * sp + rayState.scrollBoost * l.speed) % 1.06;
        if (u < 0) u += 1.06;
        const r0 = 46 + u * R;
        const len = l.len * (0.3 + u * 1.15) * R * 0.92;
        const ca = Math.cos(l.angle), sa = Math.sin(l.angle);
        const x0 = cx + ca * r0, y0 = cy + sa * r0;
        const x1 = cx + ca * (r0 + len), y1 = cy + sa * (r0 + len);
        const fade = clamp2((1.06 - u) / 0.12, 0, 1) * clamp2(u / 0.06, 0, 1);
        ctx.globalAlpha = clamp2(l.alpha * e * (0.35 + u * 0.8) * fade, 0, 1);
        ctx.strokeStyle = l.color;
        ctx.lineWidth = l.width * (0.55 + u * 1.15) * (0.85 + 0.15 * e);
        if (l.blur) {
          ctx.shadowColor = l.color;
          ctx.shadowBlur = l.blur * e;
        } else ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "source-over";
    }
  };
  var metrics = { heroH: 1, manifestoTop: 1, manifestoH: 1, footerTop: 1, docH: 1, vh: 1 };
  var lastScrollY = 0;
  function measure() {
    const vh = window.innerHeight;
    const hero = $("#hero");
    const manifesto = $("#manifesto");
    const contact = $("#contact");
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
    let zone = "hero";
    if (probe >= metrics.footerTop) zone = "footer";
    else if (probe >= metrics.manifestoTop) zone = "manifesto";
    else if (probe >= metrics.heroH) zone = "paper";
    if (document.body.dataset.zone !== zone) document.body.dataset.zone = zone;
    if (y + vh > metrics.manifestoTop && y < metrics.footerTop + vh) {
      const idx = clamp2(Math.floor((y - metrics.manifestoTop) / vh), 0, 7);
      setManifestoStage(idx);
    } else if (y + vh <= metrics.manifestoTop) {
      if (currentStage !== -1) {
        currentStage = -1;
        rayState.targetEnergy = 0.72;
        rayState.targetSpeed = 0.72;
      }
    }
    const dy = y - lastScrollY;
    lastScrollY = y;
    if (Math.abs(dy) < 220) rayState.scrollBoost += dy * 42e-5;
  }
  function initReveal() {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) en.target.classList.add("in");
      }
    }, { threshold: 0.06, rootMargin: "0px 0px -5% 0px" });
    $$(".work-card").forEach((el) => io.observe(el));
    const contact = $("#contact");
    if (contact) {
      const cio = new IntersectionObserver((entries) => {
        for (const en of entries) contact.classList.toggle("in-view", en.isIntersecting);
      }, { threshold: 0.22 });
      cio.observe(contact);
    }
    const sign = $("#signSvg");
    if (sign) {
      const paths = $$(".svg-sign__path", sign);
      let delay = 0.5;
      paths.forEach((p) => {
        const len = p.getTotalLength();
        const dur = len / 720;
        p.style.setProperty("--path-len", String(len));
        p.style.setProperty("--path-dur", `${dur}s`);
        p.style.setProperty("--path-delay", `${delay}s`);
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = `${len}`;
        delay += dur + 0.03;
      });
      const sio = new IntersectionObserver((entries) => {
        for (const en of entries) sign.classList.toggle("is-drawing", en.isIntersecting);
      }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
      sio.observe(sign);
    }
  }
  function initEmailSuffix() {
    const el = $("#emailSuffix");
    if (!el) return;
    const seq = ["\xD72", "\xD71", "\xD72", "\u2197", "\xD72", "\xD73"];
    let i = 0;
    setInterval(() => {
      i = (i + 1) % seq.length;
      el.textContent = seq[i];
    }, 2400);
  }
  var WX_KEY = "onedoi:wx:v5";
  var WX_TTL = 15 * 60 * 1e3;
  var GEO_KEY = "onedoi:geo:v4";
  var GEO_TTL = 24 * 3600 * 1e3;
  var CITY_KEY = "onedoi:city:v1";
  var GEOC_KEY = "onedoi:geoc:v1";
  var WX_PLACES = [
    { tz: "Asia/Shanghai", city: "\u676D\u5DDE", lat: 30.27, lon: 120.15 },
    { tz: "Asia/Shanghai", city: "\u5317\u4EAC", lat: 39.9, lon: 116.4 },
    { tz: "Asia/Tokyo", city: "\u4E1C\u4EAC", lat: 35.68, lon: 139.69 },
    { tz: "Asia/Singapore", city: "\u65B0\u52A0\u5761", lat: 1.35, lon: 103.82 },
    { tz: "Asia/Hong_Kong", city: "\u9999\u6E2F", lat: 22.32, lon: 114.17 },
    { tz: "Asia/Taipei", city: "\u53F0\u5317", lat: 25.03, lon: 121.56 },
    { tz: "Europe/London", city: "\u4F26\u6566", lat: 51.51, lon: -0.13 },
    { tz: "Europe/Paris", city: "\u5DF4\u9ECE", lat: 48.86, lon: 2.35 },
    { tz: "Europe/Berlin", city: "\u67CF\u6797", lat: 52.52, lon: 13.4 },
    { tz: "America/New_York", city: "\u7EBD\u7EA6", lat: 40.71, lon: -74.01 },
    { tz: "America/Los_Angeles", city: "\u6D1B\u6749\u77F6", lat: 34.05, lon: -118.24 },
    { tz: "America/Chicago", city: "\u829D\u52A0\u54E5", lat: 41.88, lon: -87.63 },
    { tz: "Australia/Sydney", city: "\u6089\u5C3C", lat: -33.87, lon: 151.21 }
  ];
  var WMO_LABEL = {
    0: "\u6674",
    1: "\u5927\u81F4\u6674\u6717",
    2: "\u591A\u4E91",
    3: "\u9634",
    45: "\u96FE",
    48: "\u96FE\u51C7",
    51: "\u6BDB\u6BDB\u96E8",
    53: "\u6BDB\u6BDB\u96E8",
    55: "\u6BDB\u6BDB\u96E8",
    56: "\u51BB\u6BDB\u6BDB\u96E8",
    57: "\u51BB\u6BDB\u6BDB\u96E8",
    61: "\u5C0F\u96E8",
    63: "\u4E2D\u96E8",
    65: "\u5927\u96E8",
    66: "\u51BB\u96E8",
    67: "\u51BB\u96E8",
    71: "\u5C0F\u96EA",
    73: "\u4E2D\u96EA",
    75: "\u5927\u96EA",
    77: "\u7C73\u96EA",
    80: "\u9635\u96E8",
    81: "\u9635\u96E8",
    82: "\u5F3A\u9635\u96E8",
    85: "\u9635\u96EA",
    86: "\u9635\u96EA",
    95: "\u96F7\u96E8",
    96: "\u96F7\u96E8\u51B0\u96F9",
    99: "\u96F7\u96E8\u51B0\u96F9"
  };
  var WMO_ICON = (code) => {
    const c = Number(code);
    if (c === 0) return "\u2600";
    if (c <= 2) return "\u26C5";
    if (c === 3) return "\u2601";
    if (c === 45 || c === 48) return "\u{1F32B}";
    if (c >= 51 && c <= 67 || c >= 80 && c <= 82 || c >= 95) return "\u2614";
    if (c >= 71 && c <= 77 || c === 85 || c === 86) return "\u2744";
    return "\u2600";
  };
  var wmoScene = (code) => {
    const c = Number(code);
    if (code == null || Number.isNaN(c)) return "clear";
    if (c === 0) return "clear";
    if (c <= 2) return "cloudy";
    if (c === 3) return "overcast";
    if (c >= 51 && c <= 67 || c >= 80 && c <= 82 || c >= 95) return "rain";
    if (c >= 71 && c <= 77 || c === 85 || c === 86) return "snow";
    return "clear";
  };
  var fmtTemp = (n) => `${Math.round(Number(n))}\xB0`;
  var loadWx = () => {
    try {
      const v = JSON.parse(localStorage.getItem(WX_KEY) || "null");
      return v && v.ts ? v : null;
    } catch (e) {
      return null;
    }
  };
  var saveWx = (v) => {
    try {
      localStorage.setItem(WX_KEY, JSON.stringify(v));
    } catch (e) {
    }
  };
  var loadGeo = () => {
    try {
      const v = JSON.parse(localStorage.getItem(GEO_KEY) || "null");
      return v && v.ts ? v : null;
    } catch (e) {
      return null;
    }
  };
  var saveGeo = (v) => {
    try {
      localStorage.setItem(GEO_KEY, JSON.stringify(v));
    } catch (e) {
    }
  };
  function guessCity() {
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) {
    }
    const hit = WX_PLACES.find((p) => p.tz === tz);
    if (hit) return { city: hit.city, lat: hit.lat, lon: hit.lon, tz, src: "tz" };
    return { city: "\u676D\u5DDE", lat: 30.27, lon: 120.15, tz: tz || "Asia/Shanghai", src: "default" };
  }
  async function reverseCity(lat, lon) {
    try {
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`, { cache: "no-store" });
      if (!r.ok) return "";
      const j = await r.json();
      return j.city || j.locality || j.principalSubdivision || j.countryName || "";
    } catch (e) {
      return "";
    }
  }
  var isZhCity = (s) => /[\u4e00-\u9fff]/.test(String(s || ""));
  var isIPv4 = (s) => /^(\d{1,3}\.){3}\d{1,3}$/.test(String(s || "").trim());
  var IPV4_ECHO = [
    { name: "icanhazip", url: "https://ipv4.icanhazip.com/", pick: (t) => t.trim() },
    { name: "seeip", url: "https://ipv4.seeip.org/jsonip", pick: (t) => {
      try {
        return (JSON.parse(t).ip || "").trim();
      } catch (e) {
        return "";
      }
    } },
    { name: "identme", url: "https://v4.ident.me/.json", pick: (t) => {
      try {
        return (JSON.parse(t).address || "").trim();
      } catch (e) {
        return "";
      }
    } }
  ];
  var IP_GEO_SOURCES = [
    {
      name: "ipwho.is",
      weight: 1.2,
      base: "https://ipwho.is/?lang=zh-CN",
      pin: (ip) => `https://ipwho.is/${ip}?lang=zh-CN`,
      parse: (j) => j && j.success !== false ? { ip: j.ip || "", city: j.city || "", lat: Number(j.latitude), lon: Number(j.longitude), tz: j.timezone && j.timezone.id || "" } : null
    },
    {
      name: "ipinfo.io",
      weight: 1,
      base: "https://ipinfo.io/json",
      pin: (ip) => `https://ipinfo.io/${ip}/json`,
      parse: (j) => {
        const m = /^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$/.exec(j && j.loc || "");
        return m ? { ip: j.ip || "", city: j.city || "", lat: Number(m[1]), lon: Number(m[2]), tz: j.timezone || "" } : null;
      }
    },
    {
      name: "ipapi.is",
      weight: 1,
      base: "https://api.ipapi.is/",
      pin: (ip) => `https://api.ipapi.is/?q=${ip}`,
      parse: (j) => j && j.lat != null ? { ip: j.ip || "", city: j.city || "", lat: Number(j.lat), lon: Number(j.lon), tz: j.timezone || "" } : null
    },
    {
      name: "freeipapi.com",
      weight: 0.8,
      base: "https://free.freeipapi.com/api/v1/json",
      pin: (ip) => `https://free.freeipapi.com/api/v1/json/${ip}`,
      parse: (j) => j && j.latitude != null ? { ip: j.ipAddress || "", city: j.cityName || "", lat: Number(j.latitude), lon: Number(j.longitude), tz: Array.isArray(j.timeZones) && j.timeZones[0] || "" } : null
    },
    {
      name: "get.geojs.io",
      weight: 0.5,
      base: "https://get.geojs.io/v1/ip/geo.json",
      pin: (ip) => `https://get.geojs.io/v1/ip/geo/${ip}.json`,
      parse: (j) => j && j.latitude != null ? { ip: j.ip || "", city: j.city || "", lat: Number(j.latitude), lon: Number(j.longitude), tz: j.timezone || "" } : null
    }
  ];
  function fetchWithTimeout(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    return fetch(url, { signal: ctrl.signal, cache: "no-store" }).finally(() => clearTimeout(timer));
  }
  async function detectIPv4() {
    const tries = IPV4_ECHO.map(
      (src) => fetchWithTimeout(src.url, 3500).then((r) => r.ok ? r.text() : "").then((t) => {
        const ip = src.pick(t || "");
        return isIPv4(ip) ? { ip, source: src.name } : null;
      }).catch(() => null)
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
    } catch (e) {
      return null;
    }
  }
  var IPV6_ECHO = [
    { name: "icanhazip6", url: "https://ipv6.icanhazip.com/", pick: (t) => t.trim() },
    { name: "identme6", url: "https://v6.ident.me/", pick: (t) => t.trim() },
    { name: "ipify6", url: "https://api6.ipify.org/", pick: (t) => t.trim() }
  ];
  var isIPv6 = (s) => /^[0-9a-fA-F:]{6,}$/.test(String(s || "").trim()) && String(s).indexOf(":") !== -1;
  async function detectIPv6() {
    const tries = IPV6_ECHO.map(
      (src) => fetchWithTimeout(src.url, 3500).then((r) => r.ok ? r.text() : "").then((t) => {
        const ip = src.pick(t || "");
        return isIPv6(ip) ? { ip, source: src.name } : null;
      }).catch(() => null)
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
    } catch (e) {
      return null;
    }
  }
  async function lookupIpip() {
    try {
      const r = await fetchWithTimeout("https://myip.ipip.net/json", 3800);
      if (!r.ok) return null;
      const j = await r.json();
      const d = j && j.data;
      if (!d) return null;
      const loc = Array.isArray(d.location) ? d.location : [];
      const ip = String(d.ip || "");
      const isCn = String(loc[0] || "").indexOf("\u4E2D\u56FD") !== -1;
      return {
        ip,
        isV6: ip.indexOf(":") !== -1,
        country: String(loc[0] || ""),
        province: String(loc[1] || "").trim(),
        city: String(loc[2] || "").trim(),
        foreign: !isCn
      };
    } catch (e) {
      return null;
    }
  }
  var CN_PROVINCES = /^(北京|天津|上海|重庆|河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾|内蒙古|广西|西藏|宁夏|新疆|香港|澳门)$/;
  var CN_TELECOM_RE = /^(电信|联通|移动|广电|教育网|铁通|鹏博士|长城宽带|阿里云|腾讯云|华为云|百度云|亚马逊|微软|谷歌|谷歌公司|Cloudflare|IDC|机房|无线基站网络|中国电信|中国联通|中国移动)/i;
  function parseZxincLocation(loc) {
    const s = String(loc || "");
    if (s.indexOf("\u4E2D\u56FD") !== 0) return null;
    const raw = s.replace(/–/g, "	").split(/\t+/).map((x) => x.trim()).filter(Boolean);
    if (raw.length < 2) return null;
    const names = raw.slice(1).map((x) => (x.split(/\s+/)[0] || "").trim()).filter((x) => /^[\u4e00-\u9fff]+$/.test(x));
    if (!names.length) return null;
    const bare = (x) => x.replace(/(特别行政区|自治区|自治州|地区|省|市|区|盟|州)$/g, "") || x;
    let province = "", city = "";
    const first = bare(names[0]);
    if (CN_PROVINCES.test(first)) {
      province = first;
      if (names.length >= 2) {
        const second = names[1];
        const sb = bare(second);
        if (CN_TELECOM_RE.test(second) || CN_TELECOM_RE.test(sb)) city = "";
        else city = CN_PROVINCES.test(sb) && sb === first ? first : second;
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
    } catch (e) {
      return null;
    }
  }
  function parseBaiduLocation(loc) {
    const raw = String(loc || "").split(/\s+/)[0];
    if (!raw || !/[\u4e00-\u9fff]/.test(raw)) return null;
    const m = /^(?:[\u4e00-\u9fff]+?(?:省|自治区|特别行政区))?([\u4e00-\u9fff]{2,12}?(?:市|自治州|地区|盟|州))/.exec(raw);
    const token = m ? m[1] : raw;
    const first = /^([\u4e00-\u9fff]{2,10}?市)/.exec(token);
    const city = first ? first[1] : /^[\u4e00-\u9fff]{2,12}$/.test(token) && /(市|州|盟|区)$/.test(token) ? token : "";
    if (!city) return null;
    let province = "";
    const pm = /^([\u4e00-\u9fff]+?(?:省|自治区))/.exec(raw);
    if (pm) province = pm[1].replace(/(省|自治区)$/, "");
    return { province, city };
  }
  function jsonpGet(url, cbParam, timeoutMs = 3800) {
    return new Promise((resolve) => {
      const cb = "__onedoi_jp_" + Math.random().toString(36).slice(2, 10);
      let done = false;
      const fin = (v) => {
        if (done) return;
        done = true;
        try {
          window[cb] = () => {
          };
        } catch (e) {
        }
        try {
          if (s && s.parentNode) s.parentNode.removeChild(s);
        } catch (e) {
        }
        resolve(v);
      };
      window[cb] = (d) => fin(d);
      const s = document.createElement("script");
      s.src = url + (url.indexOf("?") === -1 ? "?" : "&") + cbParam + "=" + cb;
      s.async = true;
      s.onerror = () => fin(null);
      (document.head || document.documentElement).appendChild(s);
      setTimeout(() => fin(null), timeoutMs);
    });
  }
  async function lookupBaidu(ip) {
    try {
      const j = await jsonpGet(`https://opendata.baidu.com/api.php?query=${encodeURIComponent(ip)}&resource_id=6006&format=json&oe=utf8`, "cb");
      const item = j && j.data && j.data[0];
      if (!item) return null;
      const p = parseBaiduLocation(item.location);
      return p ? { ...p, ip } : null;
    } catch (e) {
      return null;
    }
  }
  var CN_CITY_ALIAS = {
    "\u901A\u8FBD": "Tongliao",
    "\u5174\u5B89\u76DF": "Ulanhot",
    "\u4E4C\u5170\u6D69\u7279": "Ulanhot",
    "\u9521\u6797\u90ED\u52D2\u76DF": "Xilinhot",
    "\u9521\u6797\u6D69\u7279": "Xilinhot",
    "\u963F\u62C9\u5584\u76DF": "Bayanhot",
    "\u963F\u62C9\u5584\u5DE6\u65D7": "Bayanhot",
    "\u5DF4\u5F66\u6DD6\u5C14": "Bayan Nur",
    "\u5DF4\u5F66\u6DD6\u5C14\u5E02": "Bayan Nur",
    "\u5DF4\u5F66\u6D69\u7279": "Bayanhot",
    "\u4E4C\u6D77": "Wuhai",
    "\u629A\u987A": "Fushun",
    "\u5409\u6797": "Jilin",
    "\u5409\u6797\u5E02": "Jilin",
    "\u53A6\u95E8": "Xiamen",
    "\u5EF6\u8FB9": "Yanji",
    "\u5EF6\u5409": "Yanji",
    "\u54C8\u5BC6": "Hami",
    "\u535A\u5C14\u5854\u62C9": "Bole",
    "\u535A\u4E50": "Bole",
    "\u5DF4\u97F3\u90ED\u695E": "Korla",
    "\u5E93\u5C14\u52D2": "Korla",
    "\u5410\u9C81\u756A": "Turpan",
    "\u660C\u5409": "Changji",
    "\u4F0A\u7281": "Yining",
    "\u4F0A\u5B81": "Yining",
    "\u6D77\u5357\u5DDE": "Gonghe",
    "\u6D77\u897F\u5DDE": "Delingha",
    "\u5927\u7406": "Dali",
    "\u5927\u7406\u5DDE": "Dali",
    "\u547C\u4F26\u8D1D\u5C14": "Hulunbuir",
    "\u6D77\u62C9\u5C14": "Hailar",
    "\u6EE1\u6D32\u91CC": "Manzhouli",
    "\u4E8C\u8FDE\u6D69\u7279": "Erenhot",
    "\u9102\u5C14\u591A\u65AF": "Ordos",
    "\u4E4C\u5170\u5BDF\u5E03": "Ulanqab",
    "\u96C6\u5B81": "Ulanqab",
    "\u4E34\u6CB3": "Linhe",
    "\u4E1C\u80DC": "Dongsheng"
  };
  var loadGeoc = () => {
    try {
      const v = JSON.parse(localStorage.getItem(GEOC_KEY) || "{}");
      return v && typeof v === "object" ? v : {};
    } catch (e) {
      return {};
    }
  };
  var saveGeoc = (m) => {
    try {
      const keys = Object.keys(m);
      if (keys.length > 60) {
        keys.slice(0, keys.length - 60).forEach((k) => {
          delete m[k];
        });
      }
      localStorage.setItem(GEOC_KEY, JSON.stringify(m));
    } catch (e) {
    }
  };
  var GEO_BAD_NAME = /机场|Airport|村|电厂|农场|林场|监狱|公司|管理局/i;
  async function geocodeCity(rawName, provinceHint) {
    const name = String(rawName || "").trim();
    if (!name) return null;
    const bare = name.replace(/(特别行政区|自治区|自治州|地区|省|市|盟|州)$/g, "") || name;
    const cache = loadGeoc();
    const ck = bare + "|" + String(provinceHint || "");
    if (cache[ck] && cache[ck].ts && Date.now() - cache[ck].ts < 30 * 24 * 3600 * 1e3) return cache[ck];
    const omSearch = async (q) => {
      try {
        const r2 = await fetchWithTimeout(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=zh&format=json`, 4500);
        if (!r2.ok) return [];
        const j = await r2.json();
        return Array.isArray(j && j.results) ? j.results : [];
      } catch (e) {
        return [];
      }
    };
    const pick = (list) => {
      const cn = list.filter((x) => x && x.country_code === "CN" && Number.isFinite(Number(x.latitude)) && Number.isFinite(Number(x.longitude)));
      if (!cn.length) return null;
      const good = cn.filter((x) => !GEO_BAD_NAME.test(String(x.name || "")));
      const pool = good.length ? good : cn;
      if (provinceHint) {
        const prov = String(provinceHint).replace(/(省|自治区|市)$/, "");
        const hit = pool.find((x) => String(x.admin1 || "").indexOf(prov) !== -1 || String(x.admin2 || "").indexOf(prov) !== -1);
        if (hit) return hit;
        if (String(prov).length >= 2 && pool.every((x) => !String(x.admin1 || "").includes(prov[0]))) return null;
      }
      return pool[0];
    };
    let r = pick(await omSearch(bare));
    if (!r) {
      const al = CN_CITY_ALIAS[bare] || CN_CITY_ALIAS[name];
      if (al) r = pick(await omSearch(al));
    }
    if (!r) {
      try {
        const res = await fetchWithTimeout(`https://wttr.in/${encodeURIComponent(bare)}?format=j1`, 6e3);
        if (res.ok) {
          const j = await res.json();
          const near = j && j.nearest_area && j.nearest_area[0];
          const country = String(near && near.country && near.country[0] && near.country[0].value || "");
          if (near && Number.isFinite(Number(near.latitude)) && Number.isFinite(Number(near.longitude)) && country.indexOf("China") !== -1) {
            r = { name: bare, latitude: Number(near.latitude), longitude: Number(near.longitude), timezone: "Asia/Shanghai" };
          }
        }
      } catch (e) {
      }
    }
    if (!r) return null;
    let cname = String(r.name || "");
    if (!isZhCity(cname) || GEO_BAD_NAME.test(cname)) cname = bare;
    const out = { city: cname, lat: Number(Number(r.latitude).toFixed(3)), lon: Number(Number(r.longitude).toFixed(3)), tz: r.timezone || "Asia/Shanghai", ts: Date.now() };
    cache[ck] = out;
    saveGeoc(cache);
    return out;
  }
  async function lookupIpGeo(pinnedIp) {
    const settled = await Promise.all(IP_GEO_SOURCES.map(
      (src) => fetchWithTimeout(pinnedIp ? src.pin(pinnedIp) : src.base, 4200).then((r) => r.ok ? r.json() : null).then((j) => {
        const p = src.parse(j);
        return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { ...p, source: src.name, weight: src.weight } : null;
      }).catch(() => null)
    ));
    const valid = settled.filter(Boolean);
    if (!valid.length) return null;
    let bestMembers = null, bestScore = -1;
    for (const a of valid) {
      let score = 0, cnt = 0;
      const members = [];
      for (const b of valid) {
        if (Math.abs(a.lat - b.lat) <= 0.9 && Math.abs(a.lon - b.lon) <= 0.9) {
          score += b.weight + (isZhCity(b.city) ? 0.1 : 0);
          cnt += 1;
          members.push(b);
        }
      }
      const total = cnt * 10 + score;
      if (total > bestScore) {
        bestScore = total;
        bestMembers = members;
      }
    }
    const ranked = bestMembers.slice().sort((x, y) => y.weight + (isZhCity(y.city) ? 0.2 : 0) - (x.weight + (isZhCity(x.city) ? 0.2 : 0)));
    const top = ranked[0];
    const lat = Number(top.lat.toFixed(3));
    const lon = Number(top.lon.toFixed(3));
    let city = ranked.map((m) => m.city).find(isZhCity) || "";
    if (!city) {
      const rev = await reverseCity(lat, lon);
      if (isZhCity(rev)) city = rev;
      else city = ranked.map((m) => m.city).find(Boolean) || "";
    }
    const seenIp = valid.map((v) => v.ip).find(isIPv4) || "";
    return {
      city,
      lat,
      lon,
      tz: ranked.map((m) => m.tz).find(Boolean) || "",
      source: top.source,
      ip: pinnedIp || seenIp || "",
      votes: valid.map((v) => `${v.source}=${v.city || "?"}@${v.lat.toFixed(2)},${v.lon.toFixed(2)}`).join(" | ")
    };
  }
  function loadCityPick() {
    try {
      const v = JSON.parse(localStorage.getItem(CITY_KEY) || "null");
      return v && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lon)) ? v : null;
    } catch (e) {
      return null;
    }
  }
  function saveCityPick(v) {
    try {
      localStorage.setItem(CITY_KEY, JSON.stringify(v));
    } catch (e) {
    }
  }
  function clearCityPick() {
    try {
      localStorage.removeItem(CITY_KEY);
    } catch (e) {
    }
  }
  async function resolveGeo() {
    try {
      const m = /[?&]geo=(-?[\d.]+),(-?[\d.]+)(?:,([^&#]+))?/.exec(location.search || "");
      if (m) {
        const lat = Number(m[1]), lon = Number(m[2]);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          const city = m[3] ? decodeURIComponent(m[3]) : await reverseCity(lat, lon) || "\u672C\u5730";
          return { city, lat, lon, tz: "Asia/Shanghai", src: "url", ts: Date.now() };
        }
      }
    } catch (e) {
    }
    const picked = loadCityPick();
    if (picked) return { city: picked.city, lat: Number(picked.lat), lon: Number(picked.lon), tz: picked.tz || "Asia/Shanghai", src: "manual", ts: Date.now() };
    const cached = loadGeo();
    if (cached && Date.now() - cached.ts < GEO_TTL && cached.city) return cached;
    const fallback = guessCity();
    try {
      if (navigator.permissions && navigator.geolocation) {
        const perm = await navigator.permissions.query({ name: "geolocation" });
        if (perm && perm.state === "granted") {
          const pos = await new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error("timeout")), 4e3);
            navigator.geolocation.getCurrentPosition(
              (p) => {
                clearTimeout(t);
                res(p);
              },
              (e) => {
                clearTimeout(t);
                rej(e);
              },
              { enableHighAccuracy: false, timeout: 4e3, maximumAge: 10 * 60 * 1e3 }
            );
          });
          const lat = Number(pos.coords.latitude.toFixed(3));
          const lon = Number(pos.coords.longitude.toFixed(3));
          const city = await reverseCity(lat, lon) || fallback.city;
          const out = { city, lat, lon, tz: fallback.tz, src: "gps", ts: Date.now() };
          saveGeo(out);
          return out;
        }
      }
    } catch (e) {
    }
    try {
      const ipipP = lookupIpip().catch(() => null);
      const [v4, v6] = await Promise.all([
        detectIPv4().catch(() => null),
        detectIPv6().catch(() => null)
      ]);
      const ipv4 = v4 && v4.ip ? v4.ip : "";
      const ipv6 = v6 && v6.ip ? v6.ip : "";
      const intlP = (async () => {
        if (ipv4) {
          const r = await lookupIpGeo(ipv4).catch(() => null);
          if (r) return r;
        }
        const r0 = await lookupIpGeo("").catch(() => null);
        if (r0 && r0.ip && (!v4 || v4.ip !== r0.ip)) {
          const retry = await lookupIpGeo(r0.ip).catch(() => null);
          if (retry) return retry;
        }
        return r0;
      })();
      intlP.catch(() => {
      });
      const [ipip, zx6, zx4, baidu] = await Promise.all([
        ipipP,
        ipv6 ? lookupZxinc(ipv6).catch(() => null) : Promise.resolve(null),
        ipv4 ? lookupZxinc(ipv4).catch(() => null) : Promise.resolve(null),
        ipv4 ? lookupBaidu(ipv4).catch(() => null) : Promise.resolve(null)
      ]);
      const cnCandidates = [];
      if (zx6 && zx6.city) cnCandidates.push({ city: zx6.city, province: zx6.province, source: "zxinc6", ip: ipv6 });
      if (ipip && ipip.isV6 && ipip.city) cnCandidates.push({ city: ipip.city, province: ipip.province, source: "ipip6", ip: ipip.ip });
      if (baidu && baidu.city) cnCandidates.push({ city: baidu.city, province: baidu.province, source: "baidu", ip: ipv4 });
      if (zx4 && zx4.city) cnCandidates.push({ city: zx4.city, province: zx4.province, source: "zxinc4", ip: ipv4 });
      if (ipip && !ipip.isV6 && ipip.city) cnCandidates.push({ city: ipip.city, province: ipip.province, source: "ipip4", ip: ipip.ip });
      const cnVote = {};
      cnCandidates.forEach((c) => {
        const k = c.city.replace(/(市|地区|盟|州)$/g, "");
        if (!cnVote[k]) cnVote[k] = { city: c.city, province: c.province || "", votes: 0, sources: [], score: 0 };
        cnVote[k].votes += 1;
        cnVote[k].sources.push(c.source);
        cnVote[k].score += /6$/.test(c.source) ? 3 : 1;
        if (!cnVote[k].province && c.province) cnVote[k].province = c.province;
      });
      const cnRanked = Object.values(cnVote).sort((a, b) => b.score - a.score || b.votes - a.votes);
      for (const cand of cnRanked) {
        const place = await geocodeCity(cand.city, cand.province);
        if (place) {
          const intl2 = await Promise.race([intlP, new Promise((res) => setTimeout(() => res(null), 50))]).catch(() => null);
          const out = { city: place.city || cand.city, lat: place.lat, lon: place.lon, tz: place.tz || fallback.tz, src: "ip", source: cand.sources[0], cn: cand.city, intl: intl2 ? intl2.city : "", ip: ipv4 || "", votes: `cn(${cand.sources.join("+")})=${cand.city}@${place.lat},${place.lon}${intl2 ? " | intl=" + intl2.votes : ""}`, ts: Date.now() };
          saveGeo(out);
          return out;
        }
      }
      const intl = await intlP.catch(() => null);
      if (intl) {
        let city = intl.city || "";
        if (!isZhCity(city)) {
          const cn = await reverseCity(intl.lat, intl.lon);
          if (isZhCity(cn)) city = cn;
        }
        if (!city) city = fallback.city;
        const out = { city, lat: intl.lat, lon: intl.lon, tz: intl.tz || fallback.tz, src: "ip", source: intl.source, ip: intl.ip || "", votes: intl.votes, ts: Date.now() };
        saveGeo(out);
        return out;
      }
    } catch (e) {
    }
    return fallback;
  }
  async function fetchWeatherAt(lat, lon) {
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&past_days=1&forecast_days=1&timezone=auto`, { cache: "no-store" });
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
        prevMax: d?.temperature_2m_max && todayIdx > 0 ? Math.round(d.temperature_2m_max[yestIdx]) : null
      };
    } catch (e) {
      return null;
    }
  }
  function buildWeatherAdvice(wx) {
    if (!wx) return { text: "", tag: "" };
    const scene = wmoScene(wx.code);
    const code = Number(wx.code);
    const t = wx.feels != null ? wx.feels : wx.temp;
    if (scene === "rain" || code >= 95) {
      return { text: code >= 95 ? "\u5916\u9762\u5728\u6253\u96F7\u4E0B\u96E8\uFF0C\u96E8\u5177\u6536\u597D\uFF0C\u975E\u5FC5\u8981\u5148\u522B\u7AD9\u5728\u6811\u4E0B\u3002" : "\u5916\u9762\u5728\u4E0B\u96E8\uFF0C\u51FA\u95E8\u8BB0\u5F97\u5E26\u4F1E\uFF0C\u8DEF\u6ED1\u6162\u4E00\u70B9\u8D70\u3002", tag: "\u96E8\u5929\u63D0\u9192" };
    }
    if (scene === "snow") return { text: "\u4E0B\u96EA\u4E86\uFF0C\u51FA\u95E8\u6CE8\u610F\u5730\u6ED1\uFF0C\u591A\u7A7F\u4E00\u4EF6\u522B\u7740\u51C9\u3002", tag: "\u96EA\u5929\u63D0\u9192" };
    const parts = [];
    if (wx.max != null && wx.min != null && wx.max - wx.min >= 10) parts.push("\u65E9\u665A\u6E29\u5DEE\u5927\uFF0C\u968F\u624B\u5E26\u4EF6\u8584\u5916\u5957");
    if (wx.prevMax != null && wx.max != null && wx.max - wx.prevMax >= 5) parts.push("\u4ECA\u5929\u964D\u6E29\u4E86\uFF0C\u6CE8\u610F\u4FDD\u6696\uFF0C\u522B\u7740\u51C9\u611F\u5192");
    if (t != null && t <= 5) parts.push("\u5916\u9762\u633A\u51B7\u7684\uFF0C\u6CE8\u610F\u4FDD\u6696\uFF0C\u522B\u7740\u51C9\u611F\u5192");
    else if (t != null && t <= 12) parts.push("\u6709\u70B9\u51C9\uFF0C\u591A\u7A7F\u4E00\u4EF6\uFF0C\u522B\u7740\u51C9");
    if (t != null && t >= 32) parts.push("\u5929\u6C14\u70ED\uFF0C\u591A\u559D\u6C34\uFF0C\u4FDD\u6301\u6C34\u5206\u5145\u8DB3\uFF0C\u8EAB\u4F53\u66F4\u5065\u5EB7");
    else if (t != null && t >= 28 && !parts.length) parts.push("\u6709\u70B9\u70ED\uFF0C\u591A\u559D\u6C34\uFF0C\u4FDD\u6301\u6C34\u5206\u5145\u8DB3");
    if (parts.length) return { text: parts.join("\uFF1B") + "\u3002", tag: "\u6E29\u5EA6\u63D0\u9192" };
    if (scene === "overcast") return { text: "\u4ECA\u5929\u662F\u9634\u5929\uFF0C\u5149\u7EBF\u6697\u6697\u7684\u2014\u2014\u9634\u5929\u4E5F\u8981\u4FDD\u6301\u597D\u5FC3\u60C5\u3002", tag: "\u9634\u5929\u63D0\u9192" };
    if (scene === "cloudy") return { text: "\u4E91\u6709\u70B9\u591A\uFF0C\u4F46\u98CE\u8FD8\u4E0D\u9519\uFF0C\u51FA\u95E8\u8D70\u4E24\u6B65\u5FC3\u60C5\u4F1A\u597D\u4E00\u70B9\u3002", tag: "\u591A\u4E91\u63D0\u9192" };
    return { text: "\u4ECA\u5929\u6674\u5F97\u5F88\u597D\uFF0C\u591A\u51FA\u53BB\u8D70\u8D70\u5427\uFF0C\u6652\u6652\u592A\u9633\u3002", tag: "\u6674\u5929\u63D0\u9192" };
  }
  function paintWeather(wx, place) {
    const wxChip = $("#loaderWx");
    const adv = $("#loaderAdvice");
    if (!wx) return;
    const scene = wmoScene(wx.code);
    const cond = WMO_LABEL[Number(wx.code)] || "\u5929\u6C14";
    if (wxChip) {
      if ($("#lwxPlace")) $("#lwxPlace").textContent = place || "\u672C\u5730";
      if ($("#lwxTemp")) $("#lwxTemp").textContent = fmtTemp(wx.temp);
      if ($("#lwxCond")) $("#lwxCond").textContent = `${WMO_ICON(wx.code)} ${cond}`;
      if ($("#lwxRange")) $("#lwxRange").textContent = wx.max != null && wx.min != null ? `${wx.max}\xB0 / ${wx.min}\xB0` : "";
      wxChip.hidden = false;
    }
    const a = buildWeatherAdvice(wx);
    if (adv && a.text) {
      adv.innerHTML = `<span><b>${a.tag}</b> \xB7 ${a.text}</span>`;
      adv.hidden = false;
    }
    updateClock();
    void scene;
  }
  var __loaderApply = null;
  async function searchCity(q) {
    const name = String(q || "").trim();
    if (!name) return [];
    try {
      const r = await fetchWithTimeout(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=zh&format=json`, 5e3);
      if (!r.ok) return [];
      const j = await r.json();
      const list = Array.isArray(j && j.results) ? j.results : [];
      return list.filter((x) => Number.isFinite(Number(x.latitude)) && Number.isFinite(Number(x.longitude)));
    } catch (e) {
      return [];
    }
  }
  async function applyManualCity(pick) {
    if (!pick || !Number.isFinite(Number(pick.lat)) || !Number.isFinite(Number(pick.lon))) return null;
    const wx = await fetchWeatherAt(Number(pick.lat), Number(pick.lon));
    if (!wx) return null;
    const geo = { city: pick.city, lat: Number(pick.lat), lon: Number(pick.lon), tz: pick.tz || "Asia/Shanghai", src: "manual" };
    saveWx({ ts: Date.now(), wx, geo: { lat: geo.lat, lon: geo.lon, city: geo.city } });
    window.__wx = { wx, geo };
    if (__loaderApply) __loaderApply(wmoScene(wx.code), wx.isDay);
    paintWeather(wx, geo.city);
    return wx;
  }
  async function resetAutoGeo() {
    clearCityPick();
    try {
      localStorage.removeItem(GEO_KEY);
    } catch (e) {
    }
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
    const modal = $("#wxCityModal");
    if (!modal) return;
    const input = $("#wxCityInput");
    const results = $("#wxCityResults");
    const msg = $("#wxCityMsg");
    const now = $("#wxCityNow");
    const setMsg = (t) => {
      if (!msg) return;
      msg.hidden = !t;
      msg.textContent = t || "";
    };
    const close = () => {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      document.documentElement.classList.remove("wx-city-locked");
    };
    const paintNow = () => {
      if (!now) return;
      const w = window.__wx || {};
      const g = w.geo || {};
      const wx = w.wx || (loadWx()?.wx || null) || null;
      const pick = loadCityPick();
      const bits = [];
      if (g.city) bits.push(`\u5F53\u524D\uFF1A${g.city}${wx && wx.temp != null ? " \xB7 " + fmtTemp(wx.temp) + " " + (WMO_LABEL[Number(wx.code)] || "") : ""}`);
      if (pick) bits.push(`\u5DF2\u624B\u52A8\u6307\u5B9A\u57CE\u5E02\uFF0C\u4F1A\u81EA\u52A8\u8BB0\u4F4F`);
      else if (g.src === "ip") bits.push(`\u81EA\u52A8\u5B9A\u4F4D${g.ip ? "\uFF08IPv4 " + g.ip + "\uFF09" : ""}\uFF1A${g.city || "\u672A\u77E5"}`);
      else if (g.src === "gps") bits.push("\u81EA\u52A8\u5B9A\u4F4D\uFF1AGPS \u7CBE\u786E\u4F4D\u7F6E");
      else if (g.src === "tz" || g.src === "default") bits.push("\u81EA\u52A8\u5B9A\u4F4D\u672A\u6210\u529F\uFF0C\u6682\u7528\u4E86\u9ED8\u8BA4\u57CE\u5E02");
      now.textContent = bits.join("\u3000");
    };
    const renderResults = (list) => {
      if (!results) return;
      results.innerHTML = "";
      if (!list.length) {
        results.hidden = true;
        return;
      }
      list.forEach((r) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "wx-city-item";
        const subParts = [];
        [r.admin1, r.admin2, r.country].forEach((v) => {
          if (!v) return;
          const s = String(v);
          if (s === r.name || s.indexOf(r.name) !== -1) return;
          if (subParts.indexOf(s) === -1) subParts.push(s);
        });
        const nm = document.createElement("span");
        nm.className = "wci-name";
        nm.textContent = r.name || "";
        const sb = document.createElement("span");
        sb.className = "wci-sub";
        sb.textContent = subParts.join(" \xB7 ");
        b.appendChild(nm);
        b.appendChild(sb);
        b.addEventListener("click", async () => {
          setMsg("\u6B63\u5728\u83B7\u53D6\u5929\u6C14\u2026");
          const pick = { city: r.name, lat: Number(r.latitude), lon: Number(r.longitude), tz: r.timezone || "Asia/Shanghai" };
          saveCityPick(pick);
          const wx = await applyManualCity(pick);
          if (wx) {
            setMsg(`\u5DF2\u5207\u5230 ${r.name}\uFF1A${fmtTemp(wx.temp)} ${WMO_LABEL[Number(wx.code)] || ""} \xB7 \u5DF2\u8BB0\u4F4F\uFF0C\u4E0B\u6B21\u6253\u5F00\u8FD8\u662F\u8FD9\u91CC`);
            paintNow();
            renderResults([]);
          } else setMsg("\u5929\u6C14\u63A5\u53E3\u6CA1\u8FD4\u56DE\uFF0C\u7A0D\u540E\u518D\u70B9\u4E00\u6B21\u8BD5\u8BD5");
        });
        results.appendChild(b);
      });
      results.hidden = false;
    };
    const open = () => {
      setMsg("");
      paintNow();
      renderResults([]);
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.documentElement.classList.add("wx-city-locked");
      setTimeout(() => {
        try {
          input?.focus({ preventScroll: true });
        } catch (e) {
        }
      }, 80);
    };
    $("#timeLabel")?.addEventListener("click", open);
    $("#timeLabel")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
    $("#loaderWx")?.addEventListener("click", open);
    $$("[data-wxcity-close]", modal).forEach((el) => el.addEventListener("click", close));
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open")) {
        e.preventDefault();
        close();
      }
    });
    $("#wxCityForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = (input?.value || "").trim();
      if (!q) {
        setMsg("\u5148\u8F93\u5165\u57CE\u5E02\u540D\uFF0C\u6BD4\u5982\u201C\u547C\u548C\u6D69\u7279\u201D\u6216\u201C\u4E0A\u6D77\u201D");
        return;
      }
      setMsg("\u67E5\u8BE2\u4E2D\u2026");
      const list = await searchCity(q);
      if (!list.length) {
        setMsg("\u6CA1\u627E\u5230\u8FD9\u4E2A\u57CE\u5E02\uFF0C\u6362\u4E2A\u5199\u6CD5\u8BD5\u8BD5\uFF08\u4F8B\u5982\u201C\u547C\u548C\u6D69\u7279\u201D\u201C\u4E0A\u6D77\u201D\u201C\u4E1C\u4EAC\u201D\uFF09");
        renderResults([]);
        return;
      }
      setMsg("\u70B9\u4E00\u4E2A\u57CE\u5E02\u5C31\u80FD\u5207\u6362");
      renderResults(list);
    });
    $("#wxCityAuto")?.addEventListener("click", async () => {
      setMsg("\u5DF2\u6062\u590D\u81EA\u52A8\u5B9A\u4F4D\uFF0C\u6B63\u5728\u91CD\u65B0\u5B9A\u4F4D\u2026");
      const r = await resetAutoGeo().catch(() => null);
      if (r && r.wx) {
        setMsg(`\u5DF2\u6062\u590D\u81EA\u52A8\u5B9A\u4F4D\uFF1A${r.geo.city} \xB7 ${fmtTemp(r.wx.temp)} ${WMO_LABEL[Number(r.wx.code)] || ""}`);
        paintNow();
      } else if (r && r.geo) {
        setMsg(`\u5DF2\u6062\u590D\u81EA\u52A8\u5B9A\u4F4D\uFF1A${r.geo.city || "\u672C\u5730"}`);
        paintNow();
      } else setMsg("\u81EA\u52A8\u5B9A\u4F4D\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5");
    });
    window.__wxDebug = Object.assign(window.__wxDebug || {}, { searchCity, applyManualCity, resetAutoGeo });
  }
  function initLoaderScene() {
    const el = $("#loader");
    if (!el) return;
    const buildParticles = () => {
      const rain = el.querySelector(".ls-rain");
      const snow = el.querySelector(".ls-snow");
      const n = window.innerWidth < 720 ? 26 : 46;
      if (rain && !rain.children.length) {
        let html = "";
        for (let i = 0; i < n; i++) {
          const left = i / n * 112 - 6 + i % 3 * 1.6;
          const dur = (0.55 + i % 5 * 0.09).toFixed(2);
          const delay = (-(i % 9) * 0.13).toFixed(2);
          html += `<i style="left:${left.toFixed(1)}%;animation-duration:${dur}s;animation-delay:${delay}s"></i>`;
        }
        rain.innerHTML = html;
      }
      if (snow && !snow.children.length) {
        const n2 = window.innerWidth < 720 ? 22 : 38;
        let html = "";
        for (let i = 0; i < n2; i++) {
          const left = i / n2 * 100 + i * 7 % 5;
          const dur = (3.2 + i % 6 * 0.6).toFixed(2);
          const delay = (-(i % 11) * 0.55).toFixed(2);
          const size = 3 + i % 4 * 1.3;
          html += `<i style="left:${left.toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;animation-duration:${dur}s;animation-delay:${delay}s"></i>`;
        }
        snow.innerHTML = html;
      }
    };
    buildParticles();
    const timeOfDay = () => {
      const h = (/* @__PURE__ */ new Date()).getHours();
      if (h >= 5 && h < 7) return "sunrise";
      if (h >= 7 && h < 17) return "day";
      if (h >= 17 && h < 19) return "sunset";
      return "night";
    };
    let time = timeOfDay();
    let userQuipTouched = false;
    const apply = (scene, isDay) => {
      if (isDay === 0) time = "night";
      else if (isDay === 1 && time === "night") time = timeOfDay();
      el.dataset.time = time;
      el.dataset.scene = scene;
      const h = (/* @__PURE__ */ new Date()).getHours();
      el.classList.toggle("is-flying", scene === "clear" && (time === "day" || time === "sunrise") && h >= 6 && h < 18);
      const quip = $("#loaderQuip");
      if (quip && !window.__loaderQuipRotated) {
        const lines = {
          clear: time === "sunrise" ? "\u6B63\u5728\u628A\u65E5\u51FA\u88C5\u8FDB\u6D4F\u89C8\u5668\u2026" : time === "sunset" ? "\u6B63\u5728\u628A\u665A\u971E\u94FA\u5F00\uFF0C\u7A0D\u7B49\u2026" : "\u6B63\u5728\u7ED9\u5C0F\u98DE\u673A\u8BA9\u51FA\u822A\u7EBF\u2026",
          cloudy: "\u6B63\u5728\u628A\u4E91\u4E00\u6735\u6735\u6446\u597D\u2026",
          overcast: "\u5929\u8272\u6709\u70B9\u9634\uFF0C\u6B63\u5728\u5F00\u706F\u2026",
          rain: "\u5916\u9762\u5728\u4E0B\u96E8\uFF0C\u6B63\u5728\u628A\u9875\u9762\u6491\u8D77\u6765\u2026",
          snow: "\u4E0B\u96EA\u4E86\uFF0C\u6B63\u5728\u63A5\u4F4F\u6BCF\u4E00\u7247\u2026"
        };
        const nightLines = { clear: "\u6B63\u5728\u628A\u661F\u661F\u4E00\u9897\u9897\u70B9\u4EAE\u2026", rain: "\u591C\u91CC\u4E5F\u4E0B\u96E8\uFF0C\u6B63\u5728\u542C\u96E8\u2026", snow: "\u591C\u91CC\u7684\u96EA\uFF0C\u6B63\u5728\u6162\u6162\u843D\u4E0B\u2026", overcast: "\u591C\u8272\u6709\u70B9\u6C89\uFF0C\u6B63\u5728\u70B9\u4E00\u76CF\u706F\u2026", cloudy: "\u4E91\u5728\u591C\u91CC\uFF0C\u6B63\u5728\u6162\u6162\u8D70\u2026" };
        quip.textContent = time === "night" && nightLines[scene] ? nightLines[scene] : lines[scene] || lines.clear;
        if (window.__loaderQuipRotated) {
          quipIdx = 0;
        }
      }
    };
    __loaderApply = apply;
    const cached = loadWx();
    const fresh = !!(cached && Date.now() - cached.ts < WX_TTL && cached.wx);
    if (fresh) {
      apply(wmoScene(cached.wx.code), cached.wx.isDay);
      paintWeather(cached.wx, cached.geo?.city);
    } else {
      apply("clear");
    }
    (async () => {
      const geo = await resolveGeo();
      let wx = null;
      if (fresh && cached.geo && Math.abs(cached.geo.lat - geo.lat) < 0.05 && Math.abs(cached.geo.lon - geo.lon) < 0.05) {
        wx = cached.wx;
        window.__wx = { wx, geo };
        paintWeather(wx, geo.city || cached.geo.city);
        return;
      }
      wx = await fetchWeatherAt(geo.lat, geo.lon);
      if (!wx) {
        if (cached && cached.wx) {
          paintWeather(cached.wx, cached.geo?.city);
          apply(wmoScene(cached.wx.code), cached.wx.isDay);
        }
        return;
      }
      if (geo.src !== "url") saveWx({ ts: Date.now(), wx, geo: { lat: geo.lat, lon: geo.lon, city: geo.city } });
      window.__wx = { wx, geo };
      apply(wmoScene(wx.code), wx.isDay);
      paintWeather(wx, geo.city);
    })();
    window.__wxDebug = Object.assign(window.__wxDebug || {}, { buildWeatherAdvice, wmoScene, WMO_LABEL });
  }
  function pkEscape(v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function pkShortDate(raw) {
    const d = new Date(raw || "");
    if (isNaN(d.getTime())) return "";
    const b = new Date(d.getTime() + 8 * 3600 * 1e3);
    return `${b.getUTCMonth() + 1}/${b.getUTCDate()}`;
  }
  function pkMediaType(item) {
    const t = String(item.type || "");
    const u = String(item.url || "");
    if (t === "video" || t === "gif") return t;
    if (/\.(mp4|webm|mov|ogv)(\?|#|$)/i.test(u)) return "video";
    if (/\.gif(\?|#|$)/i.test(u)) return "gif";
    return "image";
  }
  function pkPickGallery(remote) {
    return (remote || []).filter((g) => g && g.url && !/\/gallery\/sample-|\/gallery\/g-sample|assets\/photos\//i.test(g.url)).slice(0, 6);
  }
  function initJournalPeek() {
    const host = $("#journal-peek");
    if (!host) return { refresh: () => {
    } };
    const notesEl = $("#pkNotes");
    const galEl = $("#pkGallery");
    const journalApi = window.__journal;
    const renderNotes = (list) => {
      if (!notesEl) return;
      const items = Array.isArray(list) ? list.slice(0, 4) : [];
      if (!items.length) {
        notesEl.innerHTML = '<p class="pk-empty">\u8FD8\u6CA1\u6709\u788E\u788E\u5FF5\uFF0C\u53BB\u65E5\u957F\u8D34\u4E00\u5F20\u5427</p>';
        return;
      }
      notesEl.innerHTML = items.map((w, i) => {
        const tone = Math.max(0, Math.min(4, Number(w.tone) || 0));
        const label = pkEscape(w.mood || ["\u5E73\u9759", "\u5F00\u5FC3", "\u677E\u5F1B", "\u60F3\u4E8B", "\u53D1\u5446"][tone] || "");
        return `<button type="button" class="pk-sticky tone-${tone}" data-journal-jump="whispers" style="--rot:${(i % 2 ? 1.4 : -1.2) + (i - 1.5) * 0.35}deg" aria-label="\u6253\u5F00\u65E5\u957F\u788E\u788E\u5FF5\uFF1A${pkEscape(w.text)}">
        <span class="pk-sticky-tape" aria-hidden="true"></span>
        <span class="pk-sticky-text">${pkEscape(w.text)}</span>
        <span class="pk-sticky-foot"><b>${pkShortDate(w.created_at)}</b><em>${label}</em></span>
      </button>`;
      }).join("");
    };
    const renderGallery = (list) => {
      if (!galEl) return;
      const items = Array.isArray(list) ? list.slice(0, 6) : [];
      if (!items.length) {
        galEl.innerHTML = '<p class="pk-empty">\u6700\u8FD1\u76F8\u518C\u8FD8\u7A7A\u7740\uFF0C\u53BB\u65E5\u957F\u653E\u4E00\u5F20\u5427</p>';
        return;
      }
      galEl.innerHTML = items.map((g, i) => {
        const type = pkMediaType(g);
        const big = i === 0 || i === 3;
        const media = type === "video" ? `<video src="${pkEscape(g.url)}"${g.poster ? ` poster="${pkEscape(g.poster)}"` : ""} muted loop playsinline preload="metadata" data-pk-video></video><span class="pk-gal-play" aria-hidden="true">\u25B6</span>` : `<img src="${pkEscape(g.url)}" alt="${pkEscape(g.caption || "\u65E5\u957F\u76F8\u518C")}" loading="lazy" decoding="async" />`;
        return `<button type="button" class="pk-gal${big ? " is-big" : ""}" data-journal-jump="gallery" aria-label="\u6253\u5F00\u65E5\u957F\u6700\u8FD1\u76F8\u518C\uFF1A${pkEscape(g.caption || "")}">
        <span class="pk-gal-inner">${media}${type === "gif" ? '<span class="pk-gal-tag" aria-hidden="true">GIF</span>' : ""}<span class="pk-gal-cap">${pkEscape(g.caption || "")}</span></span>
      </button>`;
      }).join("");
    };
    renderNotes([]);
    renderGallery([]);
    const jump = (target) => {
      const api = window.__journal;
      if (api && api.openAt) api.openAt(target);
      else {
        const btn = $("#journalBtn");
        if (btn) btn.click();
      }
    };
    host.addEventListener("click", (e) => {
      const el = e.target.closest("[data-journal-jump]");
      if (!el) return;
      const vid = e.target.closest("[data-pk-video]");
      if (vid) {
        e.preventDefault();
        e.stopPropagation();
        try {
          if (vid.paused) {
            host.querySelectorAll("[data-pk-video]").forEach((v) => {
              if (v !== vid) {
                try {
                  v.pause();
                } catch (err) {
                }
              }
            });
            vid.controls = true;
            vid.play().catch(() => {
              try {
                vid.controls = true;
              } catch (err) {
              }
            });
          } else {
            vid.pause();
          }
        } catch (err) {
        }
        return;
      }
      e.preventDefault();
      jump(el.dataset.journalJump || "journal");
    });
    const refresh = async () => {
      const [w, g] = await Promise.all([
        fetchRemoteWhispers(4).catch(() => null),
        fetchRemoteGallery(12).catch(() => null)
      ]);
      renderNotes(Array.isArray(w) ? w : []);
      renderGallery(pkPickGallery(Array.isArray(g) ? g : []));
    };
    refresh();
    let timer = 0;
    const tick = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (!document.hidden) await refresh();
        tick();
      }, 45e3);
    };
    tick();
    return { refresh };
  }
  function initJournal() {
    const layer = $("#journalLayer");
    const frame = $("#journalFrame");
    const closeBtn = $("#journalClose");
    if (!layer || !frame) return { isOpen: () => false };
    let open = false;
    let loaded = false;
    let lastTrigger = null;
    let quipTimer = 0;
    let waitTimer = 0;
    let readyTimer = 0;
    let pollTimer = 0;
    const stopJournalLoading = () => {
      clearInterval(quipTimer);
      quipTimer = 0;
      clearTimeout(waitTimer);
      waitTimer = 0;
      clearTimeout(readyTimer);
      readyTimer = 0;
      clearInterval(pollTimer);
      pollTimer = 0;
      layer.classList.add("ready");
    };
    const startQuips = () => {
      const quip = $("#jlQuip");
      if (!quip) return;
      const QUIPS = [
        "\u6B63\u5728\u628A\u65E5\u5B50\u4E00\u9875\u9875\u7FFB\u5F00\u2026",
        "\u6B63\u5728\u7ED9\u5929\u6C14\u6311\u4E00\u4EF6\u597D\u770B\u7684\u5916\u5957",
        "\u8D34\u7EB8\u4EEC\u542C\u8BF4\u4F60\u8981\u6765\uFF0C\u6B63\u5728\u6392\u961F",
        "\u9A6C\u4E0A\u5C31\u597D\uFF0C\u65E5\u957F\u521A\u6CE1\u597D\u4E00\u676F\u8336"
      ];
      let i = 0;
      quipTimer = setInterval(() => {
        quip.style.opacity = "0";
        setTimeout(() => {
          i = (i + 1) % QUIPS.length;
          quip.textContent = QUIPS[i];
          quip.style.opacity = "1";
        }, 180);
      }, 950);
    };
    const pollFrameReady = () => {
      let tries = 0;
      pollTimer = setInterval(() => {
        tries += 1;
        try {
          const doc = frame.contentDocument;
          if (doc && doc.readyState !== "loading" && (doc.querySelector("#today") || doc.querySelector(".site-header"))) {
            stopJournalLoading();
            return;
          }
        } catch (e) {
        }
        if (tries > 60) clearInterval(pollTimer);
      }, 100);
    };
    const load = () => {
      if (loaded) return;
      loaded = true;
      startQuips();
      waitTimer = setTimeout(() => {
        const w = $("#jlWait");
        if (w && !layer.classList.contains("ready")) w.hidden = false;
      }, 5e3);
      readyTimer = setTimeout(stopJournalLoading, 8e3);
      frame.addEventListener("load", stopJournalLoading);
      pollFrameReady();
      frame.src = frame.dataset.src;
    };
    const setJournal = (next, trigger) => {
      if (next === open) return;
      open = next;
      if (open) {
        lastTrigger = trigger || document.activeElement;
        load();
        if (document.body.classList.contains("menu-open")) setMenu(false);
        layer.classList.add("open");
        layer.setAttribute("aria-hidden", "false");
        document.body.classList.add("journal-open");
        document.documentElement.classList.add("journal-locked");
        window.setTimeout(() => closeBtn && closeBtn.focus({ preventScroll: true }), 80);
      } else {
        layer.classList.remove("open", "sheet-open");
        layer.setAttribute("aria-hidden", "true");
        document.body.classList.remove("journal-open");
        document.documentElement.classList.remove("journal-locked");
        if (lastTrigger && lastTrigger.focus) lastTrigger.focus({ preventScroll: true });
      }
    };
    ["#journalBtn", "#journalBtnMobile"].forEach((sel) => {
      const btn = $(sel);
      if (!btn) return;
      btn.addEventListener("click", () => setJournal(true, btn));
      btn.addEventListener("pointerenter", load, { once: true });
    });
    const portal = $("#journalPortal");
    if (portal) {
      portal.addEventListener("click", (e) => {
        e.preventDefault();
        setJournal(true, portal);
      });
      portal.addEventListener("pointerenter", load, { once: true });
      if (!isTouch) {
        portal.addEventListener("pointermove", (e) => {
          const r = portal.getBoundingClientRect();
          const nx = (e.clientX - r.left) / r.width - 0.5;
          const ny = (e.clientY - r.top) / r.height - 0.5;
          portal.style.setProperty("--ry", `${(nx * 5).toFixed(2)}deg`);
          portal.style.setProperty("--rx", `${(-ny * 4).toFixed(2)}deg`);
        });
        portal.addEventListener("pointerleave", () => {
          portal.style.setProperty("--ry", "0deg");
          portal.style.setProperty("--rx", "0deg");
        });
      }
    }
    closeBtn && closeBtn.addEventListener("click", () => setJournal(false));
    window.addEventListener("keydown", (e) => {
      if ((e.key === "Escape" || e.key === "Esc") && open) {
        e.preventDefault();
        setJournal(false);
      }
    });
    let pendingJump = null;
    const sendJump = (target) => {
      try {
        if (frame.contentWindow) frame.contentWindow.postMessage({ type: "solarlog:jump", target }, "*");
      } catch (e) {
      }
    };
    const openAt = (target) => {
      pendingJump = target || null;
      setJournal(true);
      if (pendingJump) {
        frame.addEventListener("load", () => {
          sendJump(pendingJump);
          pendingJump = null;
        }, { once: true });
        if (loaded) setTimeout(() => {
          if (pendingJump) {
            sendJump(pendingJump);
            pendingJump = null;
          }
        }, 900);
      }
    };
    const openPost = (id) => {
      if (!id || !layer) return;
      const go = () => {
        try {
          if (frame.contentWindow) frame.contentWindow.postMessage({ type: "solarlog:deep", id }, "*");
        } catch (e) {
        }
      };
      const wasOpen = open;
      setJournal(true);
      if (!wasOpen) {
        frame.addEventListener("load", () => setTimeout(go, 700), { once: true });
      }
      setTimeout(go, wasOpen ? 200 : 1600);
      setTimeout(go, wasOpen ? 600 : 2600);
    };
    const hashDeep = () => {
      const h = String(location.hash || "");
      if (h.indexOf("#d=") !== 0) return "";
      try {
        return decodeURIComponent(h.slice(3));
      } catch (e) {
        return h.slice(3);
      }
    };
    const bootDeep = hashDeep();
    if (bootDeep) setTimeout(() => openPost(bootDeep), 600);
    window.addEventListener("hashchange", () => {
      const id = hashDeep();
      if (id) openPost(id);
    });
    window.addEventListener("message", (e) => {
      const d = e && e.data;
      if (d && d.type === "solarlog:ready" && pendingJump) {
        sendJump(pendingJump);
        pendingJump = null;
      }
      if (d && d.type === "solarlog:close") setJournal(false);
      if (d && d.type === "solarlog:sheet") layer.classList.toggle("sheet-open", !!d.open);
    });
    window.__journal = { open: () => setJournal(true), close: () => setJournal(false), isOpen: () => open, openAt };
    return { isOpen: () => open, openAt };
  }
  var PORTAL_STYLES = { a: "\u6DF1\u8272\u8F66\u7968", b: "\u5929\u6C14\u5531\u7247", c: "\u7AD6\u6392\u4E66\u7B7E" };
  function portalStyle() {
    let v = "";
    try {
      v = new URLSearchParams(location.search).get("portal") || "";
    } catch (e) {
    }
    if (!PORTAL_STYLES[v]) {
      try {
        v = localStorage.getItem("onedoi:portal:style") || "";
      } catch (e) {
        v = "";
      }
    }
    return PORTAL_STYLES[v] ? v : "a";
  }
  function applyPortalStyle(v) {
    const p = $("#journalPortal");
    if (!p || !PORTAL_STYLES[v]) return;
    p.setAttribute("data-style", v);
    const rim = $("#jpRimText");
    if (rim) {
      const c = activeSiteCopy || mergeCopy(loadLocalCopy());
      let base = `${c.portalTitle1 || "OneDoi's"} \xB7 ${c.portalTitle2 || "Vivid Circle"} \xB7 \u65E5\u957F SOLARLOG \xB7 `;
      while (base.length < 96) base += base;
      rim.textContent = base;
    }
  }
  function setPortalStyle(v) {
    if (!PORTAL_STYLES[v]) return;
    try {
      localStorage.setItem("onedoi:portal:style", v);
    } catch (e) {
    }
    applyPortalStyle(v);
  }
  var activeSiteCopy = null;
  function applyCopyAll(rawCopy) {
    activeSiteCopy = mergeCopy(rawCopy);
    applySiteCopy(activeSiteCopy, {
      reveal: () => {
        const ml = $("#mLines");
        if (ml && currentKind && currentKind !== "notes" && ml.style.display !== "none") {
          ml.innerHTML = buildLines(LINE_SETS[currentKind] || []);
        }
        const notes = $("#mNotes");
        if (notes && currentKind === "notes" && notes.classList.contains("active")) {
          notes.innerHTML = notesTemplate;
          notes.querySelectorAll(".m-ring ellipse").forEach((el) => {
            const len = Math.ceil(el.getTotalLength());
            el.style.setProperty("--len", len);
          });
        }
      },
      manifesto: (copy) => {
        LINE_SETS.primary = splitLines(copy.manPrimary);
        LINE_SETS.secondary = splitLines(copy.manSecondary);
        LINE_SETS.end = splitLines(copy.manEnd);
        rebuildNotesTemplate(copy);
        notesTemplate = "";
        captureNotesTemplate();
        if (currentKind && currentKind !== "notes") {
          const ml = $("#mLines");
          if (ml && ml.style.display !== "none") ml.innerHTML = buildLines(LINE_SETS[currentKind]);
        }
        const notes = $("#mNotes");
        if (notes && notes.classList.contains("active")) {
          notes.innerHTML = notesTemplate;
          notes.querySelectorAll(".m-ring ellipse").forEach((el) => {
            const len = Math.ceil(el.getTotalLength());
            el.style.setProperty("--len", len);
          });
        }
      }
    });
    applyPortalStyle(portalStyle());
    measure();
  }
  function initSiteCopy() {
    applyCopyAll(loadLocalCopy());
    const pull = async () => {
      const res = await fetchRemoteCopy();
      if (res && res.copy) {
        saveLocalCopy(res.copy);
        applyCopyAll(res.copy);
        if (ownerState.open && !ownerState.dirty && !ownerState.busy) {
          ownerState.draft = null;
          renderOwnerPanel();
        }
      }
    };
    pull();
    watchRemoteCopy((copy) => {
      saveLocalCopy(copy);
      applyCopyAll(copy);
      if (ownerState.open && !ownerState.dirty && !ownerState.busy) {
        ownerState.draft = null;
        renderOwnerPanel();
      }
    });
    $$(".work-card").forEach((card) => {
      const link = card.querySelector(".card-link[data-card-link]");
      if (!link) return;
      const go = () => {
        const href = link.getAttribute("data-href");
        if (!href) return;
        window.location.href = href;
      };
      link.addEventListener("click", (e) => {
        if (!link.getAttribute("data-href")) return;
        if (link.getAttribute("data-href").startsWith("#")) {
          e.preventDefault();
          scrollToSelector(link.getAttribute("data-href"));
          return;
        }
        e.preventDefault();
        go();
      });
      link.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          go();
        }
      });
    });
  }
  var ownerState = { open: false, authed: false, tab: "hero", dirty: false, busy: false, draft: null };
  function ownerToast(text, kind) {
    const st = $("#ownerStatus");
    if (!st) return;
    st.textContent = text;
    st.classList.toggle("ok", kind === "ok");
    st.classList.toggle("bad", kind === "bad");
  }
  function ownerErr(text) {
    const e = $("#ownerErr");
    if (!e) return;
    if (!text) {
      e.hidden = true;
      e.textContent = "";
      return;
    }
    e.hidden = false;
    e.textContent = text;
  }
  function setOwnerMode(authed) {
    ownerState.authed = !!authed;
    const login = $("#ownerLogin");
    const editor = $("#ownerEditor");
    if (login) login.hidden = ownerState.authed;
    if (editor) editor.hidden = !ownerState.authed;
    $("#ownerEditBtn")?.classList.toggle("is-owner", ownerState.authed);
    if (ownerState.authed) {
      renderOwnerPanel();
    }
  }
  function ownerTabs() {
    const host = $("#ownerTabs");
    if (!host) return;
    host.innerHTML = SITE_GROUPS.map((g) => `<button type="button" class="owner-tab${g.key === ownerState.tab ? " is-on" : ""}" role="tab" aria-selected="${g.key === ownerState.tab}" data-owner-tab="${g.key}">${g.label}</button>`).join("");
  }
  function renderOwnerPanel() {
    ownerTabs();
    const host = $("#ownerPanel");
    const group = SITE_GROUPS.find((g) => g.key === ownerState.tab) || SITE_GROUPS[0];
    if (!host || !group) return;
    if (!ownerState.draft) ownerState.draft = { ...activeSiteCopy || mergeCopy(loadLocalCopy()) };
    const copy = ownerState.draft;
    const wide = group.fields.some((f) => f.type === "textarea") || group.key === "work";
    const cur = portalStyle();
    const stylePicker = group.key === "portal" ? `<div class="owner-styles"><p class="owner-styles-t">\u5165\u53E3\u6837\u5F0F\uFF08\u53EA\u5F71\u54CD\u8FD9\u53F0\u8BBE\u5907\uFF0C\u4FDD\u5B58\u6587\u6848\u4E0D\u53D7\u5F71\u54CD\uFF09</p><div class="owner-style-row">${Object.keys(PORTAL_STYLES).map((k) => `<button type="button" class="owner-style${k === cur ? " is-on" : ""}" data-portal-style="${k}"><b>${k.toUpperCase()}</b>${PORTAL_STYLES[k]}</button>`).join("")}</div></div>` : "";
    host.innerHTML = stylePicker + `<div class="owner-grid${wide ? "" : ""}">${group.fields.map((f) => {
      const val = copy[f.key] !== void 0 && copy[f.key] !== null ? copy[f.key] : defaultForKey(f.key);
      const full = f.type === "textarea" || group.key === "work" ? " full" : "";
      const hint = f.hint ? `<p class="owner-hint">${escapeHtml(f.hint)}</p>` : "";
      if (f.type === "textarea") {
        return `<label class="owner-field${full}"><span>${escapeHtml(f.label)}</span><textarea data-owner-input="${f.key}" rows="3" spellcheck="false">${escapeHtml(val)}</textarea>${hint}</label>`;
      }
      return `<label class="owner-field${full}"><span>${escapeHtml(f.label)}</span><input type="text" data-owner-input="${f.key}" value="${escapeHtml(val)}" spellcheck="false" />${hint}</label>`;
    }).join("")}</div>`;
    host.scrollTop = 0;
  }
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function collectOwner() {
    const draft = ownerState.draft || {};
    const out = {};
    Object.keys(draft).forEach((k) => {
      const v = draft[k];
      if (v === void 0 || v === null) return;
      out[k] = String(v);
    });
    return out;
  }
  function openOwner(force) {
    if (!force && ownerState.authed === false) {
      (async () => {
        const s = await ensureFreshSession().catch(() => null);
        if (s && await checkOwner(s.access_token).catch(() => false)) {
          ownerState.draft = null;
          setOwnerMode(true);
        }
      })();
    }
    ownerState.open = true;
    const m = $("#ownerModal");
    if (!m) return;
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("owner-locked");
    if (ownerState.authed) {
      renderOwnerPanel();
    } else {
      ownerErr("");
      setTimeout(() => $("#ownerEmail")?.focus({ preventScroll: true }), 120);
    }
  }
  function closeOwner() {
    ownerState.open = false;
    const m = $("#ownerModal");
    if (!m) return;
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("owner-locked");
  }
  function initOwnerEdit() {
    const btn = $("#ownerEditBtn");
    const modal = $("#ownerModal");
    if (!btn || !modal) return;
    btn.addEventListener("click", () => {
      if (ownerState.open) closeOwner();
      else openOwner();
    });
    $$("[data-owner-close]", modal).forEach((el) => el.addEventListener("click", closeOwner));
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && ownerState.open) {
        if (document.documentElement.classList.contains("journal-locked")) return;
        e.preventDefault();
        closeOwner();
      }
    });
    (async () => {
      const s = await ensureFreshSession().catch(() => null);
      if (s && await checkOwner(s.access_token).catch(() => false)) {
        ownerState.authed = true;
        $("#ownerEditBtn")?.classList.add("is-owner");
      }
    })();
    const form = $("#ownerLoginForm");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (ownerState.busy) return;
      ownerErr("");
      const email = ($("#ownerEmail")?.value || "").trim();
      const pass = $("#ownerPass")?.value || "";
      if (!email || !pass) {
        ownerErr("\u8BF7\u586B\u5199\u7AD9\u957F\u90AE\u7BB1\u548C\u5BC6\u7801");
        return;
      }
      ownerState.busy = true;
      const submit = $("#ownerLoginSubmit");
      if (submit) {
        submit.disabled = true;
        submit.textContent = "\u767B\u5F55\u4E2D\u2026";
      }
      try {
        await ownerSignIn(email, pass);
        ownerState.draft = null;
        setOwnerMode(true);
        ownerToast("\u5DF2\u767B\u5F55\u7AD9\u957F\uFF0C\u6539\u5B8C\u70B9\u300C\u4FDD\u5B58\u5E76\u540C\u6B65\u300D", "ok");
        if ($("#ownerPass")) $("#ownerPass").value = "";
      } catch (err) {
        ownerErr(err && err.message ? err.message : "\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5");
      } finally {
        ownerState.busy = false;
        if (submit) {
          submit.disabled = false;
          submit.textContent = "\u767B\u5F55";
        }
      }
    });
    $("#ownerTabs")?.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-owner-tab]");
      if (!tab) return;
      ownerState.tab = tab.getAttribute("data-owner-tab");
      renderOwnerPanel();
    });
    $("#ownerPanel")?.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-portal-style]");
      if (!b) return;
      setPortalStyle(b.getAttribute("data-portal-style"));
      $$("[data-portal-style]", $("#ownerPanel")).forEach((el) => el.classList.toggle("is-on", el === b));
      ownerToast("\u5165\u53E3\u6837\u5F0F\u5DF2\u5207\u6362\u4E3A\u300C" + PORTAL_STYLES[b.getAttribute("data-portal-style")] + "\u300D", "ok");
    });
    const onInput = (e) => {
      const el = e.target;
      if (!el || !el.getAttribute) return;
      const k = el.getAttribute("data-owner-input");
      if (!k) return;
      if (!ownerState.draft) ownerState.draft = { ...activeSiteCopy || mergeCopy(loadLocalCopy()) };
      ownerState.draft[k] = el.value;
      ownerState.dirty = true;
    };
    $("#ownerPanel")?.addEventListener("input", onInput);
    $("#ownerPanel")?.addEventListener("change", onInput);
    $("#ownerSave")?.addEventListener("click", async () => {
      if (ownerState.busy) return;
      ownerState.busy = true;
      const saveBtn = $("#ownerSave");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "\u540C\u6B65\u4E2D\u2026";
      }
      ownerToast("\u6B63\u5728\u4FDD\u5B58\u2026");
      try {
        const copy = collectOwner();
        await saveRemoteCopy(copy);
        saveLocalCopy(copy);
        applyCopyAll(copy);
        ownerState.dirty = false;
        ownerState.draft = null;
        renderOwnerPanel();
        ownerToast("\u5DF2\u4FDD\u5B58\u5E76\u540C\u6B65\u7ED9\u6240\u6709\u8BBF\u5BA2 \u2713", "ok");
      } catch (err) {
        ownerToast(err && err.message ? err.message : "\u4FDD\u5B58\u5931\u8D25", "bad");
      } finally {
        ownerState.busy = false;
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "\u4FDD\u5B58\u5E76\u540C\u6B65";
        }
      }
    });
    $("#ownerReset")?.addEventListener("click", async () => {
      if (ownerState.busy) return;
      ownerState.busy = true;
      ownerToast("\u6B63\u5728\u6062\u590D\u9ED8\u8BA4\u2026");
      try {
        await saveRemoteCopy({});
        saveLocalCopy({});
        applyCopyAll({});
        ownerState.dirty = false;
        ownerState.draft = null;
        renderOwnerPanel();
        ownerToast("\u5DF2\u5168\u90E8\u6062\u590D\u9ED8\u8BA4\u6587\u5B57 \u2713", "ok");
      } catch (err) {
        ownerToast(err && err.message ? err.message : "\u6062\u590D\u9ED8\u8BA4\u5931\u8D25", "bad");
      } finally {
        ownerState.busy = false;
      }
    });
    $("#ownerLogout")?.addEventListener("click", async () => {
      ownerState.busy = true;
      try {
        await ownerSignOut();
      } catch (e) {
      }
      ownerState.busy = false;
      ownerState.authed = false;
      setOwnerMode(false);
      ownerToast("\u5DF2\u9000\u51FA\u7AD9\u957F");
      ownerErr("");
    });
    void cloudCfg;
  }
  function boot() {
    initLoaderScene();
    initWeatherPicker();
    captureNotesTemplate();
    initSiteCopy();
    initOwnerEdit();
    buildGridOverlay();
    updateThemeUI();
    updateClock();
    setInterval(updateClock, 2e4);
    setSoundUI();
    initReveal();
    initEmailSuffix();
    const canvas = $("#gl");
    const mountStage = () => {
      if (!canvas || stage) return;
      try {
        const factory = window.__HaoqiStage && window.__HaoqiStage.createStage;
        if (!factory) return;
        stage = factory(canvas);
        stage.applyTheme(resolvedTheme(), true);
        stage.setPointer(0.5, 0.5);
      } catch (e) {
        console.warn("WebGL stage unavailable, continuing with static sky.", e);
        stage = null;
        document.body.classList.add("no-webgl");
      }
    };
    window.__mountHaoqiStage = mountStage;
    if (window.__HaoqiStage) mountStage();
    else {
      const sc = document.createElement("script");
      sc.src = "js/scene.chunk.js?v=27";
      sc.async = true;
      sc.onload = mountStage;
      sc.onerror = () => {
        document.body.classList.add("no-webgl");
      };
      document.body.appendChild(sc);
    }
    let px = 0.5, py = 0.5;
    window.addEventListener("pointermove", (e) => {
      px = e.clientX / window.innerWidth;
      py = e.clientY / window.innerHeight;
      if (stage) stage.setPointer(px, py);
      const c = $("#coords");
      if (c) c.textContent = `${pad4(e.clientX)} X ${pad4(e.clientY)} Y`;
    }, { passive: true });
    $$("[data-scroll]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        if (document.body.classList.contains("menu-open")) setMenu(false);
        scrollToSelector(el.dataset.scroll);
      });
    });
    ["#themeBtn", "#themeBtnMobile"].forEach((s) => $(s)?.addEventListener("click", cycleTheme));
    ["#soundBtn", "#soundBtnMobile"].forEach((s) => $(s)?.addEventListener("click", toggleSound));
    $("#menuToggle")?.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
    const journal = initJournal();
    initJournalPeek();
    rays = createZoomRays($("#rays"), rayState);
    const fx = initFx();
    const updateCurl = initCurl();
    measure();
    window.addEventListener("resize", () => {
      if (stage) stage.resize();
      rays.resize();
      measure();
      if (updateCurl && updateCurl.measure) updateCurl.measure();
    });
    window.addEventListener("load", () => {
      measure();
      if (updateCurl && updateCurl.measure) updateCurl.measure();
    });
    document.fonts?.ready.then(() => {
      measure();
      if (updateCurl && updateCurl.measure) updateCurl.measure();
    }).catch(() => {
    });
    window.addEventListener("scroll", onScrollFrame, { passive: true });
    onScrollFrame();
    const fill = $("#loaderFill");
    const pctEl = $("#loaderPct");
    const quip = $("#loaderQuip");
    const QUIPS = [
      "\u9A6C\u4E0A\u5C31\u597D\uFF0C\u5929\u7A7A\u8FD8\u5728\u8C03\u8272",
      "\u6B63\u5728\u7ED9\u8D34\u7EB8\u6392\u961F\uFF0C\u522B\u63D2\u961F\u54E6",
      "\u6B63\u5728\u5524\u9192 Hello\uFF0C\u5B83\u6709\u70B9\u8D77\u5E8A\u6C14",
      "\u597D\u4E1C\u897F\u503C\u5F97\u7B49\u4E24\u79D2\uFF0C\u6BD4\u5982\u8FD9\u4E2A\u7F51\u7AD9",
      "\u6B63\u5728\u628A\u592A\u9633\u88C5\u8FDB\u6D4F\u89C8\u5668\u2026"
    ];
    let quipIdx2 = 0;
    const sceneQuip = () => {
      const el = $("#loader");
      const scene = el?.dataset.scene || "clear";
      const time = el?.dataset.time || "day";
      const map = {
        clear: time === "sunrise" ? "\u6B63\u5728\u628A\u65E5\u51FA\u88C5\u8FDB\u6D4F\u89C8\u5668\u2026" : time === "sunset" ? "\u6B63\u5728\u628A\u665A\u971E\u94FA\u5F00\uFF0C\u7A0D\u7B49\u2026" : time === "night" ? "\u6B63\u5728\u628A\u661F\u661F\u4E00\u9897\u9897\u70B9\u4EAE\u2026" : "\u6B63\u5728\u7ED9\u5C0F\u98DE\u673A\u8BA9\u51FA\u822A\u7EBF\u2026",
        cloudy: "\u6B63\u5728\u628A\u4E91\u4E00\u6735\u6735\u6446\u597D\u2026",
        overcast: time === "night" ? "\u591C\u8272\u6709\u70B9\u6C89\uFF0C\u6B63\u5728\u70B9\u4E00\u76CF\u706F\u2026" : "\u5929\u8272\u6709\u70B9\u9634\uFF0C\u6B63\u5728\u5F00\u706F\u2026",
        rain: time === "night" ? "\u591C\u91CC\u4E5F\u4E0B\u96E8\uFF0C\u6B63\u5728\u542C\u96E8\u2026" : "\u5916\u9762\u5728\u4E0B\u96E8\uFF0C\u6B63\u5728\u628A\u9875\u9762\u6491\u8D77\u6765\u2026",
        snow: time === "night" ? "\u591C\u91CC\u7684\u96EA\uFF0C\u6B63\u5728\u6162\u6162\u843D\u4E0B\u2026" : "\u4E0B\u96EA\u4E86\uFF0C\u6B63\u5728\u63A5\u4F4F\u6BCF\u4E00\u7247\u2026"
      };
      return map[scene] || map.clear;
    };
    const quipList = () => [sceneQuip(), ...QUIPS];
    let quipRotated = false;
    const quipTimer = quip ? setInterval(() => {
      quipRotated = true;
      window.__loaderQuipRotated = true;
      quip.style.opacity = "0";
      setTimeout(() => {
        const list = quipList();
        quipIdx2 = (quipIdx2 + 1) % list.length;
        quip.textContent = list[quipIdx2];
        quip.style.opacity = "1";
      }, 220);
    }, 1300) : 0;
    const stopQuips = () => {
      if (quipTimer) clearInterval(quipTimer);
    };
    const waitTimer = setTimeout(() => {
      const w = $("#loaderWait");
      if (w && !document.body.classList.contains("loaded")) w.hidden = false;
    }, 5e3);
    const started = performance.now();
    let progress = 0;
    let loaderStop = false;
    let loaderRaf = 0;
    const tick = () => {
      if (loaderStop) return;
      const target = Math.min(88, (performance.now() - started) / 1300 * 88);
      progress += (target - progress) * 0.18;
      if (fill) fill.style.width = `${progress.toFixed(1)}%`;
      if (pctEl) pctEl.textContent = `${String(Math.round(progress)).padStart(2, "0")}%`;
      if (progress > 87.4 || document.body.classList.contains("loaded")) {
        loaderStop = true;
        return;
      }
      loaderRaf = requestAnimationFrame(tick);
    };
    loaderRaf = requestAnimationFrame(tick);
    const minDelay = new Promise((res) => setTimeout(res, bootBudget));
    Promise.all([stage ? stage.ready.catch(() => false) : Promise.resolve(false), minDelay]).then(() => {
      if (fill) fill.style.width = "100%";
      if (pctEl) pctEl.textContent = "100%";
      setTimeout(() => {
        loaderStop = true;
        cancelAnimationFrame(loaderRaf);
        stopQuips();
        clearTimeout(waitTimer);
        document.body.classList.remove("loading");
        document.body.classList.add("loaded");
        measure();
        if (updateCurl && updateCurl.measure) updateCurl.measure();
        onScrollFrame();
      }, prefersReduced ? 20 : 280);
    });
    const releaseLoader = () => {
      loaderStop = true;
      cancelAnimationFrame(loaderRaf);
      stopQuips();
      clearTimeout(waitTimer);
      document.body.classList.remove("loading");
      document.body.classList.add("loaded");
      measure();
      if (updateCurl && updateCurl.measure) updateCurl.measure();
      onScrollFrame();
    };
    setTimeout(() => {
      if (!document.body.classList.contains("loaded")) releaseLoader();
    }, isTouch ? 1400 : 2200);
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
        const showStage = y < metrics.heroH * 1.06 || y + metrics.vh > metrics.footerTop - 24;
        if (showStage !== stageVisible) {
          stageVisible = showStage;
          if (canvas) canvas.style.display = showStage ? "block" : "none";
        }
        const stageDue = !document.documentElement.classList.contains("low-power") || now - lastStageTime >= 31;
        if (stage && showStage && stageDue) {
          lastStageTime = now;
          stage.update({
            scrollY: y,
            vh: metrics.vh,
            heroH: metrics.heroH,
            footerTop: metrics.footerTop,
            docH: metrics.docH
          });
        }
        if (y + metrics.vh > metrics.manifestoTop - metrics.vh * 0.25 && y < metrics.footerTop + metrics.vh * 0.15) {
          rays.draw(now);
        }
        if (!sampleStart) sampleStart = now;
        sampleFrames++;
        if (now - sampleStart >= 850) {
          const avg = (now - sampleStart) / Math.max(1, sampleFrames);
          const threshold = qualityLevel === 0 ? 25 : 34;
          if (avg > threshold && qualityLevel < qualitySteps.length) {
            document.documentElement.classList.add("low-power");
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
  function hardRelease() {
    document.body.classList.remove("loading");
    document.body.classList.add("loaded");
  }
  setTimeout(hardRelease, isTouch ? 1800 : 2600);
  function safeBoot() {
    try {
      boot();
    } catch (e) {
      console.warn("boot failed, releasing loader anyway", e);
      hardRelease();
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", safeBoot);
  else safeBoot();
})();
