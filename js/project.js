(() => {
  // haoqi-clone/src/site-store.js
  var LS_COPY = "onedoi:haoqi:copy:v1";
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
  function loadLocalCopy() {
    try {
      const v = JSON.parse(localStorage.getItem(LS_COPY) || "null");
      return v && typeof v === "object" ? v : {};
    } catch (e) {
      return {};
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

  // haoqi-clone/src/project.js
  var siteCopy = mergeCopy(loadLocalCopy());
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
  function projectFromCopy() {
    const c = siteCopy;
    const body = String(c.projBody || "").split("\n").map((l) => l.trim()).filter(Boolean);
    const blocks = [{ type: "p", lead: true, html: escapeHtml(c.projLead || "TBD \u2014 \u5F85\u8865\u5145") }];
    body.forEach((line) => blocks.push({ type: "p", html: escapeHtml(line) }));
    return {
      title: c.projTitle || "TBD",
      date: c.projDate || "TBD",
      year: c.projYear || "TBD",
      kind: c.projKind || "TBD",
      image: "",
      imageAlt: c.projTitle || "TBD",
      links: [{ label: "\u2190 \u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }],
      blocks,
      note: String(c.projNote || "").trim()
    };
  }
  function renderProject() {
    const root = document.getElementById("projectRoot");
    if (!root) return;
    const params = new URLSearchParams(location.search);
    const key = params.get("p") || "tbd";
    const p = key === "tbd" ? projectFromCopy() : PROJECTS[key] || projectFromCopy();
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
      ${p.note ? `<div class="study-note">${escapeHtml(p.note)}</div>` : ""}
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
  function applyNavCopy() {
    document.querySelectorAll("[data-site]").forEach((el) => {
      const key = el.getAttribute("data-site");
      if (key in siteCopy) el.textContent = siteCopy[key];
    });
  }
  function boot() {
    renderProject();
    applyNavCopy();
    const pull = async () => {
      const res = await fetchRemoteCopy().catch(() => null);
      if (res && res.copy) {
        siteCopy = mergeCopy(res.copy);
        renderProject();
        applyNavCopy();
      }
    };
    pull();
    watchRemoteCopy((copy) => {
      siteCopy = mergeCopy(copy);
      renderProject();
      applyNavCopy();
    });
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
