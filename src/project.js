/* Project / case-study pages — data + renderer (study recreation) */

const PROJECTS = {
  reunimos: {
    title: 'Reunimos™',
    date: 'May 31, 2026',
    year: '2024-2026',
    kind: 'Coding Project',
    image: 'assets/work/reunimos01.png',
    imageAlt: 'Reunimos™ — visual-first AI inspiration library',
    links: [
      { label: '访问 reunimos.cc ↗', href: 'https://reunimos.cc', primary: true },
      { label: '← 返回作品列表', href: 'index.html#selected-work' },
    ],
    blocks: [
      { type: 'p', lead: true, html: 'Reunimos™ 是一个从 2024 年起持续构建的<strong>个人 AI 灵感收藏夹</strong>：把浏览、阅读、随手截图时掉落的图片、链接、文档和片段想法先收进同一个地方，不必在收藏之前就想好该放进哪个文件夹。' },
      { type: 'figure', src: 'assets/work/reunimos01.png', alt: 'Reunimos 界面截图', caption: 'Reunimos™ — visual-first inspiration library', meta: '1332 × 750' },
      { type: 'h2', text: '为个人而设计' },
      { type: 'p', html: '它刻意不做协作，也不催促你「整理得更漂亮」。比起另一款效率工具，它更接近一块<strong>私人的视觉记忆板</strong>：少花时间管理，多留空间给真正会回访的灵感。保存之后，AI 会理解内容并补全上下文；界面以视觉优先的方式呈现，让人可以按颜色、意象，或某一刻模糊的印象把它找回来。' },
      { type: 'h2', text: '质感与动效' },
      { type: 'p', html: '界面的动效与质感由 Rive、Motion 与 Shader 共同驱动，整体视觉圆润平滑。2025 年还在 Chrome 下接入了 Liquid Glass 特效，让玻璃质感与这套界面语言更统一。' },
      { type: 'h2', text: '自研 UI 工具库' },
      { type: 'p', html: '为了达到想要的界面细节，作者把沉淀下来的能力打包开源为 <a href="project.html?p=wasm_design_utils"><code class="inline">@wenhaoqi/wasm_design_utils</code></a>：图片取色支撑视觉检索与卡片氛围，OKLCH 负责色彩换算，squircle 路径撑起圆润的界面形态。' },
      { type: 'p', html: '这些工具在 Reunimos 里同时出现：取色、色彩空间转换与平滑圆角路径，既是产品的地基，也是设计系统的一部分。' },
    ],
  },

  inspire_mono: {
    title: 'Inspire Mono',
    date: 'May 07, 2026',
    year: '2025',
    kind: 'Coding Project',
    image: 'assets/work/inspire_mono_01.png',
    imageAlt: 'Inspire Mono — orange and grey logotype',
    links: [
      { label: '返回作品列表', href: 'index.html#selected-work' },
    ],
    blocks: [
      { type: 'p', lead: true, html: 'InspireMono 是 2025 年的一次 <strong>vibe coding</strong> 实验：从在 Figma 里绘制字形并导出字体出发，最后长成了一款完整的字体构建插件，以及一套名为 InspireMono 的字体。' },
      { type: 'figure', src: 'assets/work/inspire_mono_01.png', alt: 'Inspire Mono logotype', caption: 'Inspire Mono — orange / grey logotype', meta: '3840 × 2160' },
      { type: 'h2', text: '从图标字体开始' },
      { type: 'p', html: '最初的灵感来自 RSMS 的字体工作流：在 Figma 中绘制 glyph，再通过脚本把字形导出成字体。项目一开始只是想做一个类似 VectorSymbols 的图标字体管理工具，但随着对字体构建本身的兴趣增加，重心逐渐转向了完整的字体构建插件。' },
      { type: 'h2', text: '基于 opentype.js' },
      { type: 'p', html: '实现落在 <code class="inline">opentype.js</code> 上——目前 JavaScript 生态里较成熟的字体读写与构建库之一。它负责把 Figma 里的字形、元信息和 OpenType 特性组织成可安装的字体文件。' },
      { type: 'h2', text: '能力范围' },
      { type: 'ul', items: [
        '字体元信息与基础字形表',
        'OpenType Ligatures（连字）',
        '数字与符号变体（Stylistic Sets）',
        '替换字形与图标字体支持',
        '字体管理工具与最终产出的 InspireMono 字体',
      ] },
      { type: 'p', html: '字体的外观参考并融合了部分 TikTok Sans 的设计特征。作者也计划开源 InspireMono 的 Figma 源文件。' },
    ],
  },

  wasm_design_utils: {
    title: 'Wasm design utils',
    date: 'May 31, 2026',
    year: '2025',
    kind: 'Coding Project',
    image: 'assets/work/wasm01.png',
    imageAlt: 'Wasm design utils — design tooling cards',
    links: [
      { label: 'npm 安装包 ↗', href: 'https://www.npmjs.com/package/@wenhaoqi/wasm_design_utils', primary: true },
      { label: '返回作品列表', href: 'index.html#selected-work' },
    ],
    blocks: [
      { type: 'p', lead: true, html: '<code class="inline">@wenhaoqi/wasm_design_utils</code> 是一组浏览器端设计小工具：sRGB ↔ OKLCH 色彩转换、图片取色，以及 squircle / capsule 的 SVG 路径生成。它最初是在做 Reunimos™ 时沉淀下来的，后来打包开源。' },
      { type: 'figure', src: 'assets/work/wasm01.png', alt: 'Wasm design utils — squircle, palette and OKLCH controls', caption: 'Wasm design utils — three utility cards', meta: '3840 × 2160' },
      { type: 'h2', text: '安装' },
      { type: 'code', lang: 'bash', code: 'npm install @wenhaoqi/wasm_design_utils' },
      { type: 'p', html: '包是 ESM，WASM 默认内联在包里，一般不需要自己托管 <code class="inline">.wasm</code> 文件。所有 API 都是 async，调用时需要 <code class="inline">await</code>。' },
      { type: 'h2', text: '三个模块，按需引入' },
      { type: 'ul', items: [
        '<code class="inline">@wenhaoqi/wasm_design_utils/color</code> — RGB ↔ OKLCH',
        '<code class="inline">@wenhaoqi/wasm_design_utils/extract-colors</code> — 从图片提取主色',
        '<code class="inline">@wenhaoqi/wasm_design_utils/squircle</code> — 生成平滑圆角 SVG path',
      ] },
      { type: 'p', html: '也可以从根路径 <code class="inline">@wenhaoqi/wasm_design_utils</code> 一次性导入全部 API。' },
      { type: 'h2', text: '颜色' },
      { type: 'code', lang: 'javascript', code: `import { rgb2oklch, oklch2rgb_abs, oklch2rgb_rel } from "@wenhaoqi/wasm_design_utils/color";

// sRGB 0–255 → OKLCH
const { L, C, h } = await rgb2oklch(128, 100, 231);

// OKLCH → sRGB，直接指定色度
const { R, G, B } = await oklch2rgb_abs(L, C, h);

// 只定明暗和色相，彩度用 0–1 滑杆（更直觉）
const tint = await oklch2rgb_rel(L, h, 0.5);` },
      { type: 'p', html: '<code class="inline">init()</code> 是可选的。不传的话，第一次调用转换函数时会自动加载 WASM；想在页面启动时预热，可以提前 <code class="inline">await init()</code>。' },
      { type: 'h2', text: '取色' },
      { type: 'code', lang: 'javascript', code: `import extractColors from "@wenhaoqi/wasm_design_utils/extract-colors";

// 从 <img> 提取调色板，第一个色块通常是主色
const [dominant, ...rest] = await extractColors(img);

// 常用参数
const palette = await extractColors(img, {
  pixels: 64000,        // 抽样分辨率，默认 64000
  distance: 0.22,       // 聚类距离
  crossOrigin: "anonymous", // 跨域图片 URL 时需要
});` },
      { type: 'p', html: 'input 支持图片 URL 字符串、<code class="inline">&lt;img&gt;</code> / <code class="inline">Image</code> 以及 <code class="inline">ImageData</code>。' },
      { type: 'h2', text: '平滑圆角' },
      { type: 'p', html: '普通 <code class="inline">border-radius</code> 在大圆角时转角容易发尖；squircle 用 SVG path 过渡更顺滑，capsule 则适合胶囊形。' },
      { type: 'code', lang: 'javascript', code: `import { getSquircle, getPath } from "@wenhaoqi/wasm_design_utils/squircle";

// 生成 squircle / capsule 的 SVG path
// 具体参数与返回值以 npm README 为准` },
    ],
  },

  adrive: {
    title: 'aDrive 阿里云盘',
    date: 'Jan 07, 2022',
    year: '2020-2022',
    kind: 'Coding Project',
    image: 'assets/work/ali01.png',
    imageAlt: 'aDrive 阿里云盘 — phone interface',
    links: [
      { label: '访问阿里云盘 ↗', href: 'https://www.alipan.com/', primary: true },
      { label: '返回作品列表', href: 'index.html#selected-work' },
    ],
    blocks: [
      { type: 'p', lead: true, html: '从零搭建<strong>阿里云盘设计系统 ADS</strong>，并参与其长期维护，支撑全端设计语言统一与组件复用。同时参与首页、各版本导航与启动器框架、影音播放器等业务设计，并开发设计系统文档工具与 Figma token 导出工具。' },
      { type: 'figure', src: 'assets/work/ali01.png', alt: 'aDrive 阿里云盘 app icon on iPhone', caption: 'aDrive — 阿里云盘客户端', meta: '1064 × 1496' },
      { type: 'h2', text: '从 Teambition 网盘生长出来' },
      { type: 'p', html: '阿里云盘的前身是 Teambition 网盘。早期为了快速验证方向，团队选择在 Teambition 主产品内「生长」：底层天然具备协作能力，设计侧沿用成熟的 Clarity design，不必从零再搭一套系统。在获得内部与外部认可之后，产品才独立为客户端，并争取到更充裕的研发资源，从零建立新的设计系统。' },
      { type: 'h2', text: 'ADS 架构' },
      { type: 'p', html: 'ADS 有两个驱动核心：<strong>设计目标</strong>与<strong>业务目标</strong>。二者不被混为一谈——业务诉求本身不会自动指向更好的体验；持续迭代、不断补全的设计目标才是拉升体验的主轴，而业务目标负责在收益与体验之间拿捏分寸，避免过度设计。' },
      { type: 'h2', text: 'ADS 设计原则' },
      { type: 'ul', items: [
        '<strong>规范简洁</strong>：场景命名、使用缩写、层级清晰。',
        '<strong>高度复用</strong>：组件复用、跨端一致性、统一 Token 管理。',
        '<strong>可持续性</strong>：反馈敏捷，并保留受控逃逸（Escape hatch），为真实业务留出可控出口。',
      ] },
      { type: 'h2', text: '周边工具链' },
      { type: 'p', html: 'ADS 客户端基于 Gatsby 与 Electron 开发，用来承载设计系统文档、组件演示与设计资源整合；Fridge 把更完整的色板与 icon 实时同步给使用者；Figma Time Line 则用 Auto Layout 搭出一块排期看板，让全组日程对齐。' },
      { type: 'h2', text: '产品设计概览' },
      { type: 'p', html: '阿里云盘在早期收获好评之后，团队探索了以「场景」为核心的个人云：用户不仅能把数字资产放进云盘，还能按不同场景在云盘内完成消费，形成「存—用」一体的个人数字资产闭环。滑动导航、启动器、多功能菜单、分享菜单以及音频 / 视频 / 放映室播放器，都是这一阶段的探索。' },
    ],
  },

  shore_icon: {
    title: 'Shore Icon',
    date: 'Mar 01, 2022',
    year: '2022',
    kind: 'Coding Project',
    image: 'assets/work/si.png',
    imageAlt: 'Shore Icon — white icon set on black',
    links: [
      { label: '返回作品列表', href: 'index.html#selected-work' },
    ],
    blocks: [
      { type: 'p', lead: true, html: '在 Shore 的工作时间不长，但在这里做了一套风格现代、维护成本可控的<strong>图标系统（Icon System）</strong>。文章记录了从风格统一、识别清晰到跨端交付的经验，也希望对正在搭建或准备重构图标系统的团队有所帮助。' },
      { type: 'figure', src: 'assets/work/si.png', alt: 'Shore Icon — 16 枚线性图标', caption: 'Shore Icon — 16 icons / 4 × 4 grid', meta: '2160 × 2160' },
      { type: 'h2', text: '痛点' },
      { type: 'h3', text: '风格统一' },
      { type: 'p', html: '一套图标能不能称为「系统」，第一条往往是够不够统一。常见做法是在统一尺寸的画布上，用网格约束、几档圆角和统一描边去框图形——但这最多统一了表层样式。网格卡得太死，执行时容易出现「多一格嫌长、少一格嫌短」的别扭，反而违背视觉直觉。' },
      { type: 'h3', text: '识别清晰' },
      { type: 'p', html: '图标传达内容不只靠外形，还与最小可用尺寸、正负形是否一致有关；这些细节直接影响识别，也容易制造视觉错觉。' },
      { type: 'h3', text: '交付与管理' },
      { type: 'p', html: '把多人绘制的图标收成一套资源本身就很费神。Figma 让协作与历史版本变得可行，但设计稿的版本并不等于研发最终接手的版本；如果还要按端单独导出格式、没有专人维护，输出就会越来越乱。' },
      { type: 'h2', text: '参考与学习' },
      { type: 'p', html: '过程中主要参考了刚完成重构的 <strong>Spotify Icon System</strong>、微软的 <strong>Microsoft Fluent System Icons</strong>，以及业内的 <strong>SF Symbols</strong>。SF Symbols 与 SF Pro 一起为混排设计，字形的中线、基线也进入图标参考；Fluent 则把网格、外形分类、视觉权重测量、填充图标处理与角标规范讲得很清楚；Spotify 的重构过程提供了另一套系统化视角。' },
      { type: 'p', html: '这些参考最终服务于同一个目标：让图标系统在风格管理、版本管理、跨端表现和自动化交付上都更顺手。' },
    ],
  },

  teambition: {
    title: 'Teambition',
    date: 'May 31, 2026',
    year: '2018-2020',
    kind: 'Coding Project',
    image: 'assets/work/c4.png',
    imageAlt: 'Teambition — blue 3D mark',
    links: [
      { label: '访问 Teambition ↗', href: 'https://www.teambition.com/', primary: true },
      { label: '返回作品列表', href: 'index.html#selected-work' },
    ],
    blocks: [
      { type: 'p', lead: true, html: '<strong>Work in progress.</strong> 2018 到 2020 年，在 Teambition（阿里巴巴）从事产品与设计工作，聚焦协作与项目管理方向。' },
      { type: 'figure', src: 'assets/work/c4.png', alt: 'Teambition blue 3D mark', caption: 'Teambition — 3D mark', meta: '1200 × 1200' },
      { type: 'p', html: '这一页在原站上也仍是未完成状态，更多项目细节还在整理中。' },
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

function renderProject() {
  const root = document.getElementById('projectRoot');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const key = params.get('p') || 'reunimos';
  const p = PROJECTS[key] || PROJECTS.reunimos;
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
      <div class="study-note">Study recreation · 内容为基于原站公开项目页的摘要改写，仅用于设计学习与版式参考；请以原站 haoqi.design 为准。</div>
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

function boot() {
  renderProject();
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
