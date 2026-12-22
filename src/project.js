/* Project / case-study pages — data + renderer (study recreation) */
import { mergeCopy, loadLocalCopy, fetchRemoteCopy, watchRemoteCopy } from './site-store.js';

let siteCopy = mergeCopy(loadLocalCopy());

const PROJECTS = {
  tbd: {
    title: 'TBD',
    date: 'TBD',
    year: 'TBD',
    kind: 'TBD',
    image: '',
    imageAlt: 'TBD',
    links: [
      { label: '← 返回作品列表', href: 'index.html#selected-work' },
    ],
    blocks: [
      { type: 'p', lead: true, html: 'TBD — 待补充' },
    ],
  },
};

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* small tokenizer for the code samples (JS + bash) */
function highlight(code, lang) {
  if (lang === 'bash') {
    return escapeHtml(code).replace(/^(npm|npx|pnpm|yarn)\b/, '<span class="tok-fn">$1</span>');
  }
  const re = /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|var|await|async|new|return|true|false|null|undefined|function|if|else|for|of|in)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)(?=\s*\()/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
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
  const lines = block.code.split('\n').map((line, i) => {
    const html = highlight(line, block.lang);
    return `<div class="code-line"><span class="ln">${i + 1}</span><span class="tx">${html || ' '}</span></div>`;
  }).join('');
  const label = block.lang === 'bash' ? 'Bash' : block.lang === 'javascript' ? 'JavaScript' : block.lang;
  return `<div class="code-block"><div class="code-head"><span>${escapeHtml(label)}</span><button type="button" class="copy-btn" data-copy="code-${idx}">COPY</button></div><pre id="code-${idx}">${lines}</pre></div>`;
}

function renderBlock(b, idx) {
  switch (b.type) {
    case 'p': return `<p${b.lead ? ' class="lead"' : ''}>${b.html}</p>`;
    case 'h2': return `<h2>${escapeHtml(b.text)}</h2>`;
    case 'h3': return `<h3>${escapeHtml(b.text)}</h3>`;
    case 'ul': return `<ul>${b.items.map((it) => `<li>${it}</li>`).join('')}</ul>`;
    case 'code': return codeBlock(b, idx);
    case 'figure':
      return `<figure class="project-figure"><img src="${b.src}" alt="${escapeHtml(b.alt || '')}" loading="lazy" /><figcaption><span>${escapeHtml(b.caption || '')}</span><span>${escapeHtml(b.meta || '')}</span></figcaption></figure>`;
    default: return '';
  }
}

function projectFromCopy() {
  const c = siteCopy;
  const body = String(c.projBody || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const blocks = [{ type: 'p', lead: true, html: escapeHtml(c.projLead || 'TBD — 待补充') }];
  body.forEach((line) => blocks.push({ type: 'p', html: escapeHtml(line) }));
  return {
    title: c.projTitle || 'TBD',
    date: c.projDate || 'TBD',
    year: c.projYear || 'TBD',
    kind: c.projKind || 'TBD',
    image: '',
    imageAlt: c.projTitle || 'TBD',
    links: [{ label: '← 返回作品列表', href: 'index.html#selected-work' }],
    blocks,
    note: String(c.projNote || '').trim(),
  };
}

function renderProject() {
  const root = document.getElementById('projectRoot');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const key = params.get('p') || 'tbd';
  const p = key === 'tbd' ? projectFromCopy() : (PROJECTS[key] || projectFromCopy());
  document.title = `${p.title} — OneDoi's Vivid Circle`;

  const links = (p.links || []).map((l) => `<a class="project-link${l.primary ? ' primary' : ''}" href="${l.href}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${l.label}</a>`).join('');
  const body = p.blocks.map((b, i) => renderBlock(b, i)).join('');

  root.innerHTML = `
    <article class="project-article">
      <div class="project-top">
        <a class="back-link" href="index.html#selected-work"><span>←</span><span>All work</span></a>
        <span>${p.kind} / ${p.year}</span>
      </div>
      <h1 class="project-title">${escapeHtml(p.title)}</h1>
      <div class="project-meta">
        <span><span class="dot"></span>${p.date}</span>
        <span>${p.year}</span>
      </div>
      <div class="project-body">${body}</div>
      <div class="project-links">${links}</div>
      ${p.note ? `<div class="study-note">${escapeHtml(p.note)}</div>` : ''}
      <div class="project-footer">
        <a href="index.html">← Back to home</a>
        <a href="index.html#contact">Get in touch ↗</a>
      </div>
    </article>`;

  // copy buttons
  root.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pre = document.getElementById(btn.dataset.copy);
      if (!pre) return;
      const text = [...pre.querySelectorAll('.code-line')].map((l) => l.querySelector('.tx').innerText).join('\n');
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (err) { /* ignore */ }
        ta.remove();
      }
      btn.textContent = 'COPIED';
      btn.classList.add('copied');
      setTimeout(() => { btn.textContent = 'COPY'; btn.classList.remove('copied'); }, 1500);
    });
  });
}

/* ------------------------------ page chrome ------------------------------ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function buildGridOverlay() {
  const overlay = $('#gridOverlay');
  if (!overlay) return;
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
}

const THEME_KEY = 'haoqi-study-theme';
const mqDark = window.matchMedia('(prefers-color-scheme: dark)');
let themeMode = 'system';
try { themeMode = localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { /* ignore */ }
function resolvedTheme() { return themeMode === 'dark' || (themeMode === 'system' && mqDark.matches) ? 'dark' : 'light'; }
function updateThemeUI() {
  const res = resolvedTheme();
  document.documentElement.classList.toggle('dark', res === 'dark');
  document.documentElement.classList.toggle('light', res !== 'dark');
  const tag = themeMode === 'system' ? 'A' : themeMode === 'light' ? 'L' : 'D';
  ['#themeLabel', '#themeLabelMobile'].forEach((s) => { const el = $(s); if (el) el.textContent = `THEME[${tag}]`; });
  ['#themeBtn', '#themeBtnMobile'].forEach((s) => { const el = $(s); if (el) el.setAttribute('aria-label', `Theme: ${themeMode}`); });
}
function cycleTheme() {
  themeMode = themeMode === 'system' ? 'light' : themeMode === 'light' ? 'dark' : 'system';
  try { localStorage.setItem(THEME_KEY, themeMode); } catch (e) { /* ignore */ }
  updateThemeUI();
}
mqDark.addEventListener?.('change', () => { if (themeMode === 'system') updateThemeUI(); });

let soundOn = false;
function setSoundUI() {
  const label = soundOn ? 'SOUND[|]' : 'SOUND[ ]';
  ['#soundLabel', '#soundLabelMobile'].forEach((s) => { const el = $(s); if (el) el.textContent = label; });
  ['#soundBtn', '#soundBtnMobile'].forEach((s) => {
    const el = $(s);
    if (el) { el.setAttribute('aria-pressed', String(soundOn)); el.setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off'); }
  });
}
function updateClock() {
  try {
    const t = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    if ($('#timeDesktop')) $('#timeDesktop').textContent = `GMT+8 CN ${t} 2°C`;
    if ($('#timeMobile')) $('#timeMobile').textContent = t;
  } catch (e) { /* ignore */ }
}
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  document.body.classList.toggle('no-scroll', open);
  $('#menuToggle')?.setAttribute('aria-expanded', String(open));
  $('#mobileMenu')?.setAttribute('aria-hidden', String(!open));
}

function applyNavCopy() {
  document.querySelectorAll('[data-site]').forEach((el) => {
    const key = el.getAttribute('data-site');
    if (key in siteCopy) el.textContent = siteCopy[key];
  });
}
function boot() {
  renderProject();
  applyNavCopy();
  // 云端项目页文案（站长在首页「编辑页面 → 项目详情页」改的）
  const pull = async () => {
    const res = await fetchRemoteCopy().catch(() => null);
    if (res && res.copy) {
      siteCopy = mergeCopy(res.copy);
      renderProject();
      applyNavCopy();
    }
  };
  pull();
  watchRemoteCopy((copy) => { siteCopy = mergeCopy(copy); renderProject(); applyNavCopy(); });
  buildGridOverlay();
  updateThemeUI();
  updateClock();
  setInterval(updateClock, 20000);
  setSoundUI();

  ['#themeBtn', '#themeBtnMobile'].forEach((s) => $(s)?.addEventListener('click', cycleTheme));
  ['#soundBtn', '#soundBtnMobile'].forEach((s) => $(s)?.addEventListener('click', () => { soundOn = !soundOn; setSoundUI(); }));
  $('#menuToggle')?.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('#mobileMenu a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

  window.addEventListener('pointermove', (e) => {
    const c = $('#coords');
    if (c) c.textContent = `${String(Math.round(e.clientX)).padStart(4, '0')} X ${String(Math.round(e.clientY)).padStart(4, '0')} Y`;
  }, { passive: true });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
