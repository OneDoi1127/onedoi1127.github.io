(() => {
  // haoqi-clone/src/project.js
  var PROJECTS = {
    reunimos: {
      title: "Reunimos\u2122",
      date: "May 31, 2026",
      year: "2024-2026",
      kind: "Coding Project",
      image: "assets/work/reunimos01.png",
      imageAlt: "Reunimos\u2122 \u2014 visual-first AI inspiration library",
      links: [
        { label: "\u8BBF\u95EE reunimos.cc \u2197", href: "https://reunimos.cc", primary: true },
        { label: "\u2190 \u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }
      ],
      blocks: [
        { type: "p", lead: true, html: "Reunimos\u2122 \u662F\u4E00\u4E2A\u4ECE 2024 \u5E74\u8D77\u6301\u7EED\u6784\u5EFA\u7684<strong>\u4E2A\u4EBA AI \u7075\u611F\u6536\u85CF\u5939</strong>\uFF1A\u628A\u6D4F\u89C8\u3001\u9605\u8BFB\u3001\u968F\u624B\u622A\u56FE\u65F6\u6389\u843D\u7684\u56FE\u7247\u3001\u94FE\u63A5\u3001\u6587\u6863\u548C\u7247\u6BB5\u60F3\u6CD5\u5148\u6536\u8FDB\u540C\u4E00\u4E2A\u5730\u65B9\uFF0C\u4E0D\u5FC5\u5728\u6536\u85CF\u4E4B\u524D\u5C31\u60F3\u597D\u8BE5\u653E\u8FDB\u54EA\u4E2A\u6587\u4EF6\u5939\u3002" },
        { type: "figure", src: "assets/work/reunimos01.png", alt: "Reunimos \u754C\u9762\u622A\u56FE", caption: "Reunimos\u2122 \u2014 visual-first inspiration library", meta: "1332 \xD7 750" },
        { type: "h2", text: "\u4E3A\u4E2A\u4EBA\u800C\u8BBE\u8BA1" },
        { type: "p", html: "\u5B83\u523B\u610F\u4E0D\u505A\u534F\u4F5C\uFF0C\u4E5F\u4E0D\u50AC\u4FC3\u4F60\u300C\u6574\u7406\u5F97\u66F4\u6F02\u4EAE\u300D\u3002\u6BD4\u8D77\u53E6\u4E00\u6B3E\u6548\u7387\u5DE5\u5177\uFF0C\u5B83\u66F4\u63A5\u8FD1\u4E00\u5757<strong>\u79C1\u4EBA\u7684\u89C6\u89C9\u8BB0\u5FC6\u677F</strong>\uFF1A\u5C11\u82B1\u65F6\u95F4\u7BA1\u7406\uFF0C\u591A\u7559\u7A7A\u95F4\u7ED9\u771F\u6B63\u4F1A\u56DE\u8BBF\u7684\u7075\u611F\u3002\u4FDD\u5B58\u4E4B\u540E\uFF0CAI \u4F1A\u7406\u89E3\u5185\u5BB9\u5E76\u8865\u5168\u4E0A\u4E0B\u6587\uFF1B\u754C\u9762\u4EE5\u89C6\u89C9\u4F18\u5148\u7684\u65B9\u5F0F\u5448\u73B0\uFF0C\u8BA9\u4EBA\u53EF\u4EE5\u6309\u989C\u8272\u3001\u610F\u8C61\uFF0C\u6216\u67D0\u4E00\u523B\u6A21\u7CCA\u7684\u5370\u8C61\u628A\u5B83\u627E\u56DE\u6765\u3002" },
        { type: "h2", text: "\u8D28\u611F\u4E0E\u52A8\u6548" },
        { type: "p", html: "\u754C\u9762\u7684\u52A8\u6548\u4E0E\u8D28\u611F\u7531 Rive\u3001Motion \u4E0E Shader \u5171\u540C\u9A71\u52A8\uFF0C\u6574\u4F53\u89C6\u89C9\u5706\u6DA6\u5E73\u6ED1\u30022025 \u5E74\u8FD8\u5728 Chrome \u4E0B\u63A5\u5165\u4E86 Liquid Glass \u7279\u6548\uFF0C\u8BA9\u73BB\u7483\u8D28\u611F\u4E0E\u8FD9\u5957\u754C\u9762\u8BED\u8A00\u66F4\u7EDF\u4E00\u3002" },
        { type: "h2", text: "\u81EA\u7814 UI \u5DE5\u5177\u5E93" },
        { type: "p", html: '\u4E3A\u4E86\u8FBE\u5230\u60F3\u8981\u7684\u754C\u9762\u7EC6\u8282\uFF0C\u4F5C\u8005\u628A\u6C89\u6DC0\u4E0B\u6765\u7684\u80FD\u529B\u6253\u5305\u5F00\u6E90\u4E3A <a href="project.html?p=wasm_design_utils"><code class="inline">@wenhaoqi/wasm_design_utils</code></a>\uFF1A\u56FE\u7247\u53D6\u8272\u652F\u6491\u89C6\u89C9\u68C0\u7D22\u4E0E\u5361\u7247\u6C1B\u56F4\uFF0COKLCH \u8D1F\u8D23\u8272\u5F69\u6362\u7B97\uFF0Csquircle \u8DEF\u5F84\u6491\u8D77\u5706\u6DA6\u7684\u754C\u9762\u5F62\u6001\u3002' },
        { type: "p", html: "\u8FD9\u4E9B\u5DE5\u5177\u5728 Reunimos \u91CC\u540C\u65F6\u51FA\u73B0\uFF1A\u53D6\u8272\u3001\u8272\u5F69\u7A7A\u95F4\u8F6C\u6362\u4E0E\u5E73\u6ED1\u5706\u89D2\u8DEF\u5F84\uFF0C\u65E2\u662F\u4EA7\u54C1\u7684\u5730\u57FA\uFF0C\u4E5F\u662F\u8BBE\u8BA1\u7CFB\u7EDF\u7684\u4E00\u90E8\u5206\u3002" }
      ]
    },
    inspire_mono: {
      title: "Inspire Mono",
      date: "May 07, 2026",
      year: "2025",
      kind: "Coding Project",
      image: "assets/work/inspire_mono_01.png",
      imageAlt: "Inspire Mono \u2014 orange and grey logotype",
      links: [
        { label: "\u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }
      ],
      blocks: [
        { type: "p", lead: true, html: "InspireMono \u662F 2025 \u5E74\u7684\u4E00\u6B21 <strong>vibe coding</strong> \u5B9E\u9A8C\uFF1A\u4ECE\u5728 Figma \u91CC\u7ED8\u5236\u5B57\u5F62\u5E76\u5BFC\u51FA\u5B57\u4F53\u51FA\u53D1\uFF0C\u6700\u540E\u957F\u6210\u4E86\u4E00\u6B3E\u5B8C\u6574\u7684\u5B57\u4F53\u6784\u5EFA\u63D2\u4EF6\uFF0C\u4EE5\u53CA\u4E00\u5957\u540D\u4E3A InspireMono \u7684\u5B57\u4F53\u3002" },
        { type: "figure", src: "assets/work/inspire_mono_01.png", alt: "Inspire Mono logotype", caption: "Inspire Mono \u2014 orange / grey logotype", meta: "3840 \xD7 2160" },
        { type: "h2", text: "\u4ECE\u56FE\u6807\u5B57\u4F53\u5F00\u59CB" },
        { type: "p", html: "\u6700\u521D\u7684\u7075\u611F\u6765\u81EA RSMS \u7684\u5B57\u4F53\u5DE5\u4F5C\u6D41\uFF1A\u5728 Figma \u4E2D\u7ED8\u5236 glyph\uFF0C\u518D\u901A\u8FC7\u811A\u672C\u628A\u5B57\u5F62\u5BFC\u51FA\u6210\u5B57\u4F53\u3002\u9879\u76EE\u4E00\u5F00\u59CB\u53EA\u662F\u60F3\u505A\u4E00\u4E2A\u7C7B\u4F3C VectorSymbols \u7684\u56FE\u6807\u5B57\u4F53\u7BA1\u7406\u5DE5\u5177\uFF0C\u4F46\u968F\u7740\u5BF9\u5B57\u4F53\u6784\u5EFA\u672C\u8EAB\u7684\u5174\u8DA3\u589E\u52A0\uFF0C\u91CD\u5FC3\u9010\u6E10\u8F6C\u5411\u4E86\u5B8C\u6574\u7684\u5B57\u4F53\u6784\u5EFA\u63D2\u4EF6\u3002" },
        { type: "h2", text: "\u57FA\u4E8E opentype.js" },
        { type: "p", html: '\u5B9E\u73B0\u843D\u5728 <code class="inline">opentype.js</code> \u4E0A\u2014\u2014\u76EE\u524D JavaScript \u751F\u6001\u91CC\u8F83\u6210\u719F\u7684\u5B57\u4F53\u8BFB\u5199\u4E0E\u6784\u5EFA\u5E93\u4E4B\u4E00\u3002\u5B83\u8D1F\u8D23\u628A Figma \u91CC\u7684\u5B57\u5F62\u3001\u5143\u4FE1\u606F\u548C OpenType \u7279\u6027\u7EC4\u7EC7\u6210\u53EF\u5B89\u88C5\u7684\u5B57\u4F53\u6587\u4EF6\u3002' },
        { type: "h2", text: "\u80FD\u529B\u8303\u56F4" },
        { type: "ul", items: [
          "\u5B57\u4F53\u5143\u4FE1\u606F\u4E0E\u57FA\u7840\u5B57\u5F62\u8868",
          "OpenType Ligatures\uFF08\u8FDE\u5B57\uFF09",
          "\u6570\u5B57\u4E0E\u7B26\u53F7\u53D8\u4F53\uFF08Stylistic Sets\uFF09",
          "\u66FF\u6362\u5B57\u5F62\u4E0E\u56FE\u6807\u5B57\u4F53\u652F\u6301",
          "\u5B57\u4F53\u7BA1\u7406\u5DE5\u5177\u4E0E\u6700\u7EC8\u4EA7\u51FA\u7684 InspireMono \u5B57\u4F53"
        ] },
        { type: "p", html: "\u5B57\u4F53\u7684\u5916\u89C2\u53C2\u8003\u5E76\u878D\u5408\u4E86\u90E8\u5206 TikTok Sans \u7684\u8BBE\u8BA1\u7279\u5F81\u3002\u4F5C\u8005\u4E5F\u8BA1\u5212\u5F00\u6E90 InspireMono \u7684 Figma \u6E90\u6587\u4EF6\u3002" }
      ]
    },
    wasm_design_utils: {
      title: "Wasm design utils",
      date: "May 31, 2026",
      year: "2025",
      kind: "Coding Project",
      image: "assets/work/wasm01.png",
      imageAlt: "Wasm design utils \u2014 design tooling cards",
      links: [
        { label: "npm \u5B89\u88C5\u5305 \u2197", href: "https://www.npmjs.com/package/@wenhaoqi/wasm_design_utils", primary: true },
        { label: "\u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }
      ],
      blocks: [
        { type: "p", lead: true, html: '<code class="inline">@wenhaoqi/wasm_design_utils</code> \u662F\u4E00\u7EC4\u6D4F\u89C8\u5668\u7AEF\u8BBE\u8BA1\u5C0F\u5DE5\u5177\uFF1AsRGB \u2194 OKLCH \u8272\u5F69\u8F6C\u6362\u3001\u56FE\u7247\u53D6\u8272\uFF0C\u4EE5\u53CA squircle / capsule \u7684 SVG \u8DEF\u5F84\u751F\u6210\u3002\u5B83\u6700\u521D\u662F\u5728\u505A Reunimos\u2122 \u65F6\u6C89\u6DC0\u4E0B\u6765\u7684\uFF0C\u540E\u6765\u6253\u5305\u5F00\u6E90\u3002' },
        { type: "figure", src: "assets/work/wasm01.png", alt: "Wasm design utils \u2014 squircle, palette and OKLCH controls", caption: "Wasm design utils \u2014 three utility cards", meta: "3840 \xD7 2160" },
        { type: "h2", text: "\u5B89\u88C5" },
        { type: "code", lang: "bash", code: "npm install @wenhaoqi/wasm_design_utils" },
        { type: "p", html: '\u5305\u662F ESM\uFF0CWASM \u9ED8\u8BA4\u5185\u8054\u5728\u5305\u91CC\uFF0C\u4E00\u822C\u4E0D\u9700\u8981\u81EA\u5DF1\u6258\u7BA1 <code class="inline">.wasm</code> \u6587\u4EF6\u3002\u6240\u6709 API \u90FD\u662F async\uFF0C\u8C03\u7528\u65F6\u9700\u8981 <code class="inline">await</code>\u3002' },
        { type: "h2", text: "\u4E09\u4E2A\u6A21\u5757\uFF0C\u6309\u9700\u5F15\u5165" },
        { type: "ul", items: [
          '<code class="inline">@wenhaoqi/wasm_design_utils/color</code> \u2014 RGB \u2194 OKLCH',
          '<code class="inline">@wenhaoqi/wasm_design_utils/extract-colors</code> \u2014 \u4ECE\u56FE\u7247\u63D0\u53D6\u4E3B\u8272',
          '<code class="inline">@wenhaoqi/wasm_design_utils/squircle</code> \u2014 \u751F\u6210\u5E73\u6ED1\u5706\u89D2 SVG path'
        ] },
        { type: "p", html: '\u4E5F\u53EF\u4EE5\u4ECE\u6839\u8DEF\u5F84 <code class="inline">@wenhaoqi/wasm_design_utils</code> \u4E00\u6B21\u6027\u5BFC\u5165\u5168\u90E8 API\u3002' },
        { type: "h2", text: "\u989C\u8272" },
        { type: "code", lang: "javascript", code: `import { rgb2oklch, oklch2rgb_abs, oklch2rgb_rel } from "@wenhaoqi/wasm_design_utils/color";

// sRGB 0\u2013255 \u2192 OKLCH
const { L, C, h } = await rgb2oklch(128, 100, 231);

// OKLCH \u2192 sRGB\uFF0C\u76F4\u63A5\u6307\u5B9A\u8272\u5EA6
const { R, G, B } = await oklch2rgb_abs(L, C, h);

// \u53EA\u5B9A\u660E\u6697\u548C\u8272\u76F8\uFF0C\u5F69\u5EA6\u7528 0\u20131 \u6ED1\u6746\uFF08\u66F4\u76F4\u89C9\uFF09
const tint = await oklch2rgb_rel(L, h, 0.5);` },
        { type: "p", html: '<code class="inline">init()</code> \u662F\u53EF\u9009\u7684\u3002\u4E0D\u4F20\u7684\u8BDD\uFF0C\u7B2C\u4E00\u6B21\u8C03\u7528\u8F6C\u6362\u51FD\u6570\u65F6\u4F1A\u81EA\u52A8\u52A0\u8F7D WASM\uFF1B\u60F3\u5728\u9875\u9762\u542F\u52A8\u65F6\u9884\u70ED\uFF0C\u53EF\u4EE5\u63D0\u524D <code class="inline">await init()</code>\u3002' },
        { type: "h2", text: "\u53D6\u8272" },
        { type: "code", lang: "javascript", code: `import extractColors from "@wenhaoqi/wasm_design_utils/extract-colors";

// \u4ECE <img> \u63D0\u53D6\u8C03\u8272\u677F\uFF0C\u7B2C\u4E00\u4E2A\u8272\u5757\u901A\u5E38\u662F\u4E3B\u8272
const [dominant, ...rest] = await extractColors(img);

// \u5E38\u7528\u53C2\u6570
const palette = await extractColors(img, {
  pixels: 64000,        // \u62BD\u6837\u5206\u8FA8\u7387\uFF0C\u9ED8\u8BA4 64000
  distance: 0.22,       // \u805A\u7C7B\u8DDD\u79BB
  crossOrigin: "anonymous", // \u8DE8\u57DF\u56FE\u7247 URL \u65F6\u9700\u8981
});` },
        { type: "p", html: 'input \u652F\u6301\u56FE\u7247 URL \u5B57\u7B26\u4E32\u3001<code class="inline">&lt;img&gt;</code> / <code class="inline">Image</code> \u4EE5\u53CA <code class="inline">ImageData</code>\u3002' },
        { type: "h2", text: "\u5E73\u6ED1\u5706\u89D2" },
        { type: "p", html: '\u666E\u901A <code class="inline">border-radius</code> \u5728\u5927\u5706\u89D2\u65F6\u8F6C\u89D2\u5BB9\u6613\u53D1\u5C16\uFF1Bsquircle \u7528 SVG path \u8FC7\u6E21\u66F4\u987A\u6ED1\uFF0Ccapsule \u5219\u9002\u5408\u80F6\u56CA\u5F62\u3002' },
        { type: "code", lang: "javascript", code: `import { getSquircle, getPath } from "@wenhaoqi/wasm_design_utils/squircle";

// \u751F\u6210 squircle / capsule \u7684 SVG path
// \u5177\u4F53\u53C2\u6570\u4E0E\u8FD4\u56DE\u503C\u4EE5 npm README \u4E3A\u51C6` }
      ]
    },
    adrive: {
      title: "aDrive \u963F\u91CC\u4E91\u76D8",
      date: "Jan 07, 2022",
      year: "2020-2022",
      kind: "Coding Project",
      image: "assets/work/ali01.png",
      imageAlt: "aDrive \u963F\u91CC\u4E91\u76D8 \u2014 phone interface",
      links: [
        { label: "\u8BBF\u95EE\u963F\u91CC\u4E91\u76D8 \u2197", href: "https://www.alipan.com/", primary: true },
        { label: "\u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }
      ],
      blocks: [
        { type: "p", lead: true, html: "\u4ECE\u96F6\u642D\u5EFA<strong>\u963F\u91CC\u4E91\u76D8\u8BBE\u8BA1\u7CFB\u7EDF ADS</strong>\uFF0C\u5E76\u53C2\u4E0E\u5176\u957F\u671F\u7EF4\u62A4\uFF0C\u652F\u6491\u5168\u7AEF\u8BBE\u8BA1\u8BED\u8A00\u7EDF\u4E00\u4E0E\u7EC4\u4EF6\u590D\u7528\u3002\u540C\u65F6\u53C2\u4E0E\u9996\u9875\u3001\u5404\u7248\u672C\u5BFC\u822A\u4E0E\u542F\u52A8\u5668\u6846\u67B6\u3001\u5F71\u97F3\u64AD\u653E\u5668\u7B49\u4E1A\u52A1\u8BBE\u8BA1\uFF0C\u5E76\u5F00\u53D1\u8BBE\u8BA1\u7CFB\u7EDF\u6587\u6863\u5DE5\u5177\u4E0E Figma token \u5BFC\u51FA\u5DE5\u5177\u3002" },
        { type: "figure", src: "assets/work/ali01.png", alt: "aDrive \u963F\u91CC\u4E91\u76D8 app icon on iPhone", caption: "aDrive \u2014 \u963F\u91CC\u4E91\u76D8\u5BA2\u6237\u7AEF", meta: "1064 \xD7 1496" },
        { type: "h2", text: "\u4ECE Teambition \u7F51\u76D8\u751F\u957F\u51FA\u6765" },
        { type: "p", html: "\u963F\u91CC\u4E91\u76D8\u7684\u524D\u8EAB\u662F Teambition \u7F51\u76D8\u3002\u65E9\u671F\u4E3A\u4E86\u5FEB\u901F\u9A8C\u8BC1\u65B9\u5411\uFF0C\u56E2\u961F\u9009\u62E9\u5728 Teambition \u4E3B\u4EA7\u54C1\u5185\u300C\u751F\u957F\u300D\uFF1A\u5E95\u5C42\u5929\u7136\u5177\u5907\u534F\u4F5C\u80FD\u529B\uFF0C\u8BBE\u8BA1\u4FA7\u6CBF\u7528\u6210\u719F\u7684 Clarity design\uFF0C\u4E0D\u5FC5\u4ECE\u96F6\u518D\u642D\u4E00\u5957\u7CFB\u7EDF\u3002\u5728\u83B7\u5F97\u5185\u90E8\u4E0E\u5916\u90E8\u8BA4\u53EF\u4E4B\u540E\uFF0C\u4EA7\u54C1\u624D\u72EC\u7ACB\u4E3A\u5BA2\u6237\u7AEF\uFF0C\u5E76\u4E89\u53D6\u5230\u66F4\u5145\u88D5\u7684\u7814\u53D1\u8D44\u6E90\uFF0C\u4ECE\u96F6\u5EFA\u7ACB\u65B0\u7684\u8BBE\u8BA1\u7CFB\u7EDF\u3002" },
        { type: "h2", text: "ADS \u67B6\u6784" },
        { type: "p", html: "ADS \u6709\u4E24\u4E2A\u9A71\u52A8\u6838\u5FC3\uFF1A<strong>\u8BBE\u8BA1\u76EE\u6807</strong>\u4E0E<strong>\u4E1A\u52A1\u76EE\u6807</strong>\u3002\u4E8C\u8005\u4E0D\u88AB\u6DF7\u4E3A\u4E00\u8C08\u2014\u2014\u4E1A\u52A1\u8BC9\u6C42\u672C\u8EAB\u4E0D\u4F1A\u81EA\u52A8\u6307\u5411\u66F4\u597D\u7684\u4F53\u9A8C\uFF1B\u6301\u7EED\u8FED\u4EE3\u3001\u4E0D\u65AD\u8865\u5168\u7684\u8BBE\u8BA1\u76EE\u6807\u624D\u662F\u62C9\u5347\u4F53\u9A8C\u7684\u4E3B\u8F74\uFF0C\u800C\u4E1A\u52A1\u76EE\u6807\u8D1F\u8D23\u5728\u6536\u76CA\u4E0E\u4F53\u9A8C\u4E4B\u95F4\u62FF\u634F\u5206\u5BF8\uFF0C\u907F\u514D\u8FC7\u5EA6\u8BBE\u8BA1\u3002" },
        { type: "h2", text: "ADS \u8BBE\u8BA1\u539F\u5219" },
        { type: "ul", items: [
          "<strong>\u89C4\u8303\u7B80\u6D01</strong>\uFF1A\u573A\u666F\u547D\u540D\u3001\u4F7F\u7528\u7F29\u5199\u3001\u5C42\u7EA7\u6E05\u6670\u3002",
          "<strong>\u9AD8\u5EA6\u590D\u7528</strong>\uFF1A\u7EC4\u4EF6\u590D\u7528\u3001\u8DE8\u7AEF\u4E00\u81F4\u6027\u3001\u7EDF\u4E00 Token \u7BA1\u7406\u3002",
          "<strong>\u53EF\u6301\u7EED\u6027</strong>\uFF1A\u53CD\u9988\u654F\u6377\uFF0C\u5E76\u4FDD\u7559\u53D7\u63A7\u9003\u9038\uFF08Escape hatch\uFF09\uFF0C\u4E3A\u771F\u5B9E\u4E1A\u52A1\u7559\u51FA\u53EF\u63A7\u51FA\u53E3\u3002"
        ] },
        { type: "h2", text: "\u5468\u8FB9\u5DE5\u5177\u94FE" },
        { type: "p", html: "ADS \u5BA2\u6237\u7AEF\u57FA\u4E8E Gatsby \u4E0E Electron \u5F00\u53D1\uFF0C\u7528\u6765\u627F\u8F7D\u8BBE\u8BA1\u7CFB\u7EDF\u6587\u6863\u3001\u7EC4\u4EF6\u6F14\u793A\u4E0E\u8BBE\u8BA1\u8D44\u6E90\u6574\u5408\uFF1BFridge \u628A\u66F4\u5B8C\u6574\u7684\u8272\u677F\u4E0E icon \u5B9E\u65F6\u540C\u6B65\u7ED9\u4F7F\u7528\u8005\uFF1BFigma Time Line \u5219\u7528 Auto Layout \u642D\u51FA\u4E00\u5757\u6392\u671F\u770B\u677F\uFF0C\u8BA9\u5168\u7EC4\u65E5\u7A0B\u5BF9\u9F50\u3002" },
        { type: "h2", text: "\u4EA7\u54C1\u8BBE\u8BA1\u6982\u89C8" },
        { type: "p", html: "\u963F\u91CC\u4E91\u76D8\u5728\u65E9\u671F\u6536\u83B7\u597D\u8BC4\u4E4B\u540E\uFF0C\u56E2\u961F\u63A2\u7D22\u4E86\u4EE5\u300C\u573A\u666F\u300D\u4E3A\u6838\u5FC3\u7684\u4E2A\u4EBA\u4E91\uFF1A\u7528\u6237\u4E0D\u4EC5\u80FD\u628A\u6570\u5B57\u8D44\u4EA7\u653E\u8FDB\u4E91\u76D8\uFF0C\u8FD8\u80FD\u6309\u4E0D\u540C\u573A\u666F\u5728\u4E91\u76D8\u5185\u5B8C\u6210\u6D88\u8D39\uFF0C\u5F62\u6210\u300C\u5B58\u2014\u7528\u300D\u4E00\u4F53\u7684\u4E2A\u4EBA\u6570\u5B57\u8D44\u4EA7\u95ED\u73AF\u3002\u6ED1\u52A8\u5BFC\u822A\u3001\u542F\u52A8\u5668\u3001\u591A\u529F\u80FD\u83DC\u5355\u3001\u5206\u4EAB\u83DC\u5355\u4EE5\u53CA\u97F3\u9891 / \u89C6\u9891 / \u653E\u6620\u5BA4\u64AD\u653E\u5668\uFF0C\u90FD\u662F\u8FD9\u4E00\u9636\u6BB5\u7684\u63A2\u7D22\u3002" }
      ]
    },
    shore_icon: {
      title: "Shore Icon",
      date: "Mar 01, 2022",
      year: "2022",
      kind: "Coding Project",
      image: "assets/work/si.png",
      imageAlt: "Shore Icon \u2014 white icon set on black",
      links: [
        { label: "\u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }
      ],
      blocks: [
        { type: "p", lead: true, html: "\u5728 Shore \u7684\u5DE5\u4F5C\u65F6\u95F4\u4E0D\u957F\uFF0C\u4F46\u5728\u8FD9\u91CC\u505A\u4E86\u4E00\u5957\u98CE\u683C\u73B0\u4EE3\u3001\u7EF4\u62A4\u6210\u672C\u53EF\u63A7\u7684<strong>\u56FE\u6807\u7CFB\u7EDF\uFF08Icon System\uFF09</strong>\u3002\u6587\u7AE0\u8BB0\u5F55\u4E86\u4ECE\u98CE\u683C\u7EDF\u4E00\u3001\u8BC6\u522B\u6E05\u6670\u5230\u8DE8\u7AEF\u4EA4\u4ED8\u7684\u7ECF\u9A8C\uFF0C\u4E5F\u5E0C\u671B\u5BF9\u6B63\u5728\u642D\u5EFA\u6216\u51C6\u5907\u91CD\u6784\u56FE\u6807\u7CFB\u7EDF\u7684\u56E2\u961F\u6709\u6240\u5E2E\u52A9\u3002" },
        { type: "figure", src: "assets/work/si.png", alt: "Shore Icon \u2014 16 \u679A\u7EBF\u6027\u56FE\u6807", caption: "Shore Icon \u2014 16 icons / 4 \xD7 4 grid", meta: "2160 \xD7 2160" },
        { type: "h2", text: "\u75DB\u70B9" },
        { type: "h3", text: "\u98CE\u683C\u7EDF\u4E00" },
        { type: "p", html: "\u4E00\u5957\u56FE\u6807\u80FD\u4E0D\u80FD\u79F0\u4E3A\u300C\u7CFB\u7EDF\u300D\uFF0C\u7B2C\u4E00\u6761\u5F80\u5F80\u662F\u591F\u4E0D\u591F\u7EDF\u4E00\u3002\u5E38\u89C1\u505A\u6CD5\u662F\u5728\u7EDF\u4E00\u5C3A\u5BF8\u7684\u753B\u5E03\u4E0A\uFF0C\u7528\u7F51\u683C\u7EA6\u675F\u3001\u51E0\u6863\u5706\u89D2\u548C\u7EDF\u4E00\u63CF\u8FB9\u53BB\u6846\u56FE\u5F62\u2014\u2014\u4F46\u8FD9\u6700\u591A\u7EDF\u4E00\u4E86\u8868\u5C42\u6837\u5F0F\u3002\u7F51\u683C\u5361\u5F97\u592A\u6B7B\uFF0C\u6267\u884C\u65F6\u5BB9\u6613\u51FA\u73B0\u300C\u591A\u4E00\u683C\u5ACC\u957F\u3001\u5C11\u4E00\u683C\u5ACC\u77ED\u300D\u7684\u522B\u626D\uFF0C\u53CD\u800C\u8FDD\u80CC\u89C6\u89C9\u76F4\u89C9\u3002" },
        { type: "h3", text: "\u8BC6\u522B\u6E05\u6670" },
        { type: "p", html: "\u56FE\u6807\u4F20\u8FBE\u5185\u5BB9\u4E0D\u53EA\u9760\u5916\u5F62\uFF0C\u8FD8\u4E0E\u6700\u5C0F\u53EF\u7528\u5C3A\u5BF8\u3001\u6B63\u8D1F\u5F62\u662F\u5426\u4E00\u81F4\u6709\u5173\uFF1B\u8FD9\u4E9B\u7EC6\u8282\u76F4\u63A5\u5F71\u54CD\u8BC6\u522B\uFF0C\u4E5F\u5BB9\u6613\u5236\u9020\u89C6\u89C9\u9519\u89C9\u3002" },
        { type: "h3", text: "\u4EA4\u4ED8\u4E0E\u7BA1\u7406" },
        { type: "p", html: "\u628A\u591A\u4EBA\u7ED8\u5236\u7684\u56FE\u6807\u6536\u6210\u4E00\u5957\u8D44\u6E90\u672C\u8EAB\u5C31\u5F88\u8D39\u795E\u3002Figma \u8BA9\u534F\u4F5C\u4E0E\u5386\u53F2\u7248\u672C\u53D8\u5F97\u53EF\u884C\uFF0C\u4F46\u8BBE\u8BA1\u7A3F\u7684\u7248\u672C\u5E76\u4E0D\u7B49\u4E8E\u7814\u53D1\u6700\u7EC8\u63A5\u624B\u7684\u7248\u672C\uFF1B\u5982\u679C\u8FD8\u8981\u6309\u7AEF\u5355\u72EC\u5BFC\u51FA\u683C\u5F0F\u3001\u6CA1\u6709\u4E13\u4EBA\u7EF4\u62A4\uFF0C\u8F93\u51FA\u5C31\u4F1A\u8D8A\u6765\u8D8A\u4E71\u3002" },
        { type: "h2", text: "\u53C2\u8003\u4E0E\u5B66\u4E60" },
        { type: "p", html: "\u8FC7\u7A0B\u4E2D\u4E3B\u8981\u53C2\u8003\u4E86\u521A\u5B8C\u6210\u91CD\u6784\u7684 <strong>Spotify Icon System</strong>\u3001\u5FAE\u8F6F\u7684 <strong>Microsoft Fluent System Icons</strong>\uFF0C\u4EE5\u53CA\u4E1A\u5185\u7684 <strong>SF Symbols</strong>\u3002SF Symbols \u4E0E SF Pro \u4E00\u8D77\u4E3A\u6DF7\u6392\u8BBE\u8BA1\uFF0C\u5B57\u5F62\u7684\u4E2D\u7EBF\u3001\u57FA\u7EBF\u4E5F\u8FDB\u5165\u56FE\u6807\u53C2\u8003\uFF1BFluent \u5219\u628A\u7F51\u683C\u3001\u5916\u5F62\u5206\u7C7B\u3001\u89C6\u89C9\u6743\u91CD\u6D4B\u91CF\u3001\u586B\u5145\u56FE\u6807\u5904\u7406\u4E0E\u89D2\u6807\u89C4\u8303\u8BB2\u5F97\u5F88\u6E05\u695A\uFF1BSpotify \u7684\u91CD\u6784\u8FC7\u7A0B\u63D0\u4F9B\u4E86\u53E6\u4E00\u5957\u7CFB\u7EDF\u5316\u89C6\u89D2\u3002" },
        { type: "p", html: "\u8FD9\u4E9B\u53C2\u8003\u6700\u7EC8\u670D\u52A1\u4E8E\u540C\u4E00\u4E2A\u76EE\u6807\uFF1A\u8BA9\u56FE\u6807\u7CFB\u7EDF\u5728\u98CE\u683C\u7BA1\u7406\u3001\u7248\u672C\u7BA1\u7406\u3001\u8DE8\u7AEF\u8868\u73B0\u548C\u81EA\u52A8\u5316\u4EA4\u4ED8\u4E0A\u90FD\u66F4\u987A\u624B\u3002" }
      ]
    },
    teambition: {
      title: "Teambition",
      date: "May 31, 2026",
      year: "2018-2020",
      kind: "Coding Project",
      image: "assets/work/c4.png",
      imageAlt: "Teambition \u2014 blue 3D mark",
      links: [
        { label: "\u8BBF\u95EE Teambition \u2197", href: "https://www.teambition.com/", primary: true },
        { label: "\u8FD4\u56DE\u4F5C\u54C1\u5217\u8868", href: "index.html#selected-work" }
      ],
      blocks: [
        { type: "p", lead: true, html: "<strong>Work in progress.</strong> 2018 \u5230 2020 \u5E74\uFF0C\u5728 Teambition\uFF08\u963F\u91CC\u5DF4\u5DF4\uFF09\u4ECE\u4E8B\u4EA7\u54C1\u4E0E\u8BBE\u8BA1\u5DE5\u4F5C\uFF0C\u805A\u7126\u534F\u4F5C\u4E0E\u9879\u76EE\u7BA1\u7406\u65B9\u5411\u3002" },
        { type: "figure", src: "assets/work/c4.png", alt: "Teambition blue 3D mark", caption: "Teambition \u2014 3D mark", meta: "1200 \xD7 1200" },
        { type: "p", html: "\u8FD9\u4E00\u9875\u5728\u539F\u7AD9\u4E0A\u4E5F\u4ECD\u662F\u672A\u5B8C\u6210\u72B6\u6001\uFF0C\u66F4\u591A\u9879\u76EE\u7EC6\u8282\u8FD8\u5728\u6574\u7406\u4E2D\u3002" }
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
    const key = params.get("p") || "reunimos";
    const p = PROJECTS[key] || PROJECTS.reunimos;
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
