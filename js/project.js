(() => {
  // haoqi-clone/src/project.js
  var PROJECTS = {
    tbd: {
      title: "TBD",
      date: "TBD",
      year: "TBD",
      kind: "TBD",
      image: "",
      imageAlt: "TBD",
      links: [
        { label: "\u2190 \u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }
      ],
      blocks: [
        { type: "p", lead: true, html: "TBD \u2014 \u5F85\u8865\u5145" }
      ]
    }
  };
  var escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function highlight(code, lang) {
    if (lang === "bash") {
      return escapeHtml(code).replace(/^(npm|npx|pnpm|yarn)\b/, '<span class="tok-fn">$1</span>');
    }
    const re = /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|var|await|async|new|return|true|false|null|undefined|function|if|else|for|of|in)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)(?=\s*\()/g;
    let out = "";
    let last = 0;
    let m;
    while (m = re.exec(code)) {
      out += escapeHtml(code.slice(last, m.index));
      if (m[1]) out += `<span class="tok-comment">${escapeHtml(m[1])}</span>`;
      else if (m[2]) out += `<span class="tok-str">${escapeHtml(m[2])}</span>`;
      else if (m[3]) out += `<span class="tok-key">${escapeHtml(m[3])}</span>`;
      else if (m[4]) out += `<span class="tok-num">${escapeHtml(m[4])}</span>`;
      else if (m[5]) out += `<span class="tok-fn">${escapeHtml(m[5])}</span>`;
      last = re.lastIndex;
    }
    out += escapeHtml(code.slice(last));
    return out;
  }
  function codeBlock(block, idx) {
    const lines = block.code.split("\n").map((line, i) => {
      const html = highlight(line, block.lang);
      return `<div class="code-line"><span class="ln">${i + 1}</span><span class="tx">${html || " "}</span></div>`;
    }).join("");
    const label = block.lang === "bash" ? "Bash" : block.lang === "javascript" ? "JavaScript" : block.lang;
    return `<div class="code-block"><div class="code-head"><span>${escapeHtml(label)}</span><button type="button" class="copy-btn" data-copy="code-${idx}">COPY</button></div><pre id="code-${idx}">${lines}</pre></div>`;
  }
  function renderBlock(b, idx) {
    switch (b.type) {
      case "p":
        return `<p${b.lead ? ' class="lead"' : ""}>${b.html}</p>`;
      case "h2":
        return `<h2>${escapeHtml(b.text)}</h2>`;
      case "h3":
        return `<h3>${escapeHtml(b.text)}</h3>`;
      case "ul":
        return `<ul>${b.items.map((it) => `<li>${it}</li>`).join("")}</ul>`;
      case "code":
        return codeBlock(b, idx);
      case "figure":
        return `<figure class="project-figure"><img src="${b.src}" alt="${escapeHtml(b.alt || "")}" loading="lazy" /><figcaption><span>${escapeHtml(b.caption || "")}</span><span>${escapeHtml(b.meta || "")}</span></figcaption></figure>`;
      default:
        return "";
    }
  }
  function renderProject() {
    const root = document.getElementById("projectRoot");
    if (!root) return;
    const params = new URLSearchParams(location.search);
    const key = params.get("p") || "tbd";
    const p = PROJECTS[key] || PROJECTS.tbd;
    document.title = `${p.title} \u2014 OneDoi's Vivid Circle`;
    const links = (p.links || []).map((l) => `<a class="project-link${l.primary ? " primary" : ""}" href="${l.href}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${l.label}</a>`).join("");
    const body = p.blocks.map((b, i) => renderBlock(b, i)).join("");
    root.innerHTML = `
    <article class="project-article">
      <div class="project-top">
        <a class="back-link" href="index.html#selected-work"><span>\u2190</span><span>All work</span></a>
        <span>${p.kind} / ${p.year}</span>
      </div>
      <h1 class="project-title">${escapeHtml(p.title)}</h1>
      <div class="project-meta">
        <span><span class="dot"></span>${p.date}</span>
        <span>${p.year}</span>
      </div>
      <div class="project-body">${body}</div>
      <div class="project-links">${links}</div>
      <div class="study-note">Study recreation \xB7 \u5185\u5BB9\u4E3A\u57FA\u4E8E\u539F\u7AD9\u516C\u5F00\u9879\u76EE\u9875\u7684\u6458\u8981\u6539\u5199\uFF0C\u4EC5\u7528\u4E8E\u8BBE\u8BA1\u5B66\u4E60\u4E0E\u7248\u5F0F\u53C2\u8003\uFF1B\u8BF7\u4EE5\u539F\u7AD9 haoqi.design \u4E3A\u51C6\u3002</div>
      <div class="project-footer">
        <a href="index.html">\u2190 Back to home</a>
        <a href="index.html#contact">Get in touch \u2197</a>
      </div>
    </article>`;
    root.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pre = document.getElementById(btn.dataset.copy);
        if (!pre) return;
        const text = [...pre.querySelectorAll(".code-line")].map((l) => l.querySelector(".tx").innerText).join("\n");
        try {
          await navigator.clipboard.writeText(text);
        } catch (e) {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try {
            document.execCommand("copy");
          } catch (err) {
          }
          ta.remove();
        }
        btn.textContent = "COPIED";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = "COPY";
          btn.classList.remove("copied");
        }, 1500);
      });
    });
  }
  var $ = (s, r = document) => r.querySelector(s);
  var $$ = (s, r = document) => [...r.querySelectorAll(s)];
  function buildGridOverlay() {
    const overlay = $("#gridOverlay");
    if (!overlay) return;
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
  }
  var THEME_KEY = "haoqi-study-theme";
  var mqDark = window.matchMedia("(prefers-color-scheme: dark)");
  var themeMode = "system";
  try {
    themeMode = localStorage.getItem(THEME_KEY) || "system";
  } catch (e) {
  }
  function resolvedTheme() {
    return themeMode === "dark" || themeMode === "system" && mqDark.matches ? "dark" : "light";
  }
  function updateThemeUI() {
    const res = resolvedTheme();
    document.documentElement.classList.toggle("dark", res === "dark");
    document.documentElement.classList.toggle("light", res !== "dark");
    const tag = themeMode === "system" ? "A" : themeMode === "light" ? "L" : "D";
    ["#themeLabel", "#themeLabelMobile"].forEach((s) => {
      const el = $(s);
      if (el) el.textContent = `THEME[${tag}]`;
    });
    ["#themeBtn", "#themeBtnMobile"].forEach((s) => {
      const el = $(s);
      if (el) el.setAttribute("aria-label", `Theme: ${themeMode}`);
    });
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
  var soundOn = false;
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
        el.setAttribute("aria-label", soundOn ? "Sound on" : "Sound off");
      }
    });
  }
  function updateClock() {
    try {
      const t = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false }).format(/* @__PURE__ */ new Date());
      if ($("#timeDesktop")) $("#timeDesktop").textContent = `GMT+8 CN ${t} 2\xB0C`;
      if ($("#timeMobile")) $("#timeMobile").textContent = t;
    } catch (e) {
    }
  }
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    document.body.classList.toggle("no-scroll", open);
    $("#menuToggle")?.setAttribute("aria-expanded", String(open));
    $("#mobileMenu")?.setAttribute("aria-hidden", String(!open));
  }
  function boot() {
    renderProject();
    buildGridOverlay();
    updateThemeUI();
    updateClock();
    setInterval(updateClock, 2e4);
    setSoundUI();
    ["#themeBtn", "#themeBtnMobile"].forEach((s) => $(s)?.addEventListener("click", cycleTheme));
    ["#soundBtn", "#soundBtnMobile"].forEach((s) => $(s)?.addEventListener("click", () => {
      soundOn = !soundOn;
      setSoundUI();
    }));
    $("#menuToggle")?.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
    $$("#mobileMenu a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
    window.addEventListener("pointermove", (e) => {
      const c = $("#coords");
      if (c) c.textContent = `${String(Math.round(e.clientX)).padStart(4, "0")} X ${String(Math.round(e.clientY)).padStart(4, "0")} Y`;
    }, { passive: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
