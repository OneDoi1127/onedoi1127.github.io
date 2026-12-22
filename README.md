# HAOQI.DESIGN 学习复刻

对 <https://haoqi.design/> 的本地学习型复刻：还原其视觉系统、滚动叙事、主题切换与 3D 首屏 / 页脚氛围，并附带一份完整的设计拆解报告。

> **v3 重点**：性能优化 + 贴纸系统重做。
> · 贴纸恢复「以顶部凌乱无序掉落为主」：桌面约 14 张同时飘落（移动端约 6 张），随机大小 / 旋转 / 翻转 / 风向摆动；
> · 点击 / 触摸迸发 4–10 张贴纸作为补充，连击会短暂提高环境贴纸量；
> · 自创交互：鼠标靠近会推开贴纸，快速滚动会掀起一阵「贴纸阵风」；
> · 贴纸改为 DOM 精灵 + GPU transform（不再用全屏 Canvas 重绘）；WebGL 在被不透明区块遮挡时停止渲染并隐藏画布；卷页不再使用 filter、改为缓存布局坐标；着色器按主题分支、限制 DPR 并支持自动降级。

> **仅用于个人设计 / 前端学习与版式参考，请勿商用、公开部署或二次分发。**
> 原站的文案、作品图、贴纸、字体与 3D 模型版权归原作者 Haoqi Wen 所有；详见文末「资产来源与声明」。

---

## 1. 快速打开

**方式 A：直接打开（推荐，零依赖）**

双击 `index.html`。所有脚本已打包为普通 `bundle.js`，3D 模型数据已内嵌，`file://` 下也能运行。

**方式 B：本地静态服务器**

```bash
cd haoqi-clone
python -m http.server 8080
# 打开 http://localhost:8080/
```

> 需要支持 WebGL 的现代浏览器（Chrome / Edge / Safari / Firefox）。若 WebGL 不可用，页面会降级为静态浅色背景，其余内容仍可正常浏览。

---

## 2. 页面与操作

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 首页 | `index.html` | 首屏 3D Hello → Intro → 作品网格 → 800vh Manifesto → 页脚 |
| 项目页 | `project.html?p=reunimos` | 6 个项目：`reunimos` / `inspire_mono` / `wasm_design_utils` / `adrive` / `shore_icon` / `teambition` |

**可交互项：**

- **Work / Contact**：平滑滚动到作品区 / 页脚；Logo 与右下角地球回到顶部。
- **THEME[A]**：循环 `System → Light → Dark`，标签变为 `THEME[A] / [L] / [D]`；天空、3D 材质、贴纸、灰阶、辅助线同步切换，并写入 `localStorage`。
- **SOUND[ ]**：开启 / 暂停由 WebAudio 合成的环境垫音（五声部 + 偶发高音铃，不使用原站 `bgm.mp3`）。
- **作品卡片**：悬停交叉淡入第二张图；站内项目进入 `project.html`，站外项目在新标签打开原链接；卡片随滚动以「卷页」形式展开。
- **贴纸雨（主要）**：12 张图（`s_01–s_12`）从顶部持续、无序地掉落；随机 x / 初始高度 / 大小 / 旋转 / 翻转 / 下落速度 / 风向摆动，跳出边界会水平回绕。
- **点击 / 触摸（补充）**：在点击点迸发 `4–10` 张贴纸（1.1 秒内连击累积，最多 +6 张）；连击同时把环境贴纸目标数从 14 短暂提高到最多 20。实测连点 4 次后约 36 张（14 常驻 + 22 迸发），停手后回落。
- **自创交互**：① 鼠标 / 触摸靠近贴纸时会把它们推开并带起旋转；② 快速滚动会产生「阵风」，让贴纸横向漂移、加速落下。
- **鼠标 / 触摸位置标块**：荧光青柠小方块 + 扩散圆环实时跟随指针；悬停可点元素时圆环放大，点击时脉冲。
- **光束与流光**：Hero / Footer 的太阳与光束随指针移动；玻璃 Hello / HELLO 的表面有流动的色带、虹彩与跟随鼠标的高光；页脚 / 首屏叠加指针位置的柔光晕。
- **Manifesto**：在 800vh 区域滚动，依次经历 `Innovate with purpose` → `Innovate with a human touch` → 四段批注 + 黄色手绘圈 → `Future-first always`；放射线呈无限向外加速的隧道（250 条线 + 12 圈透视环 + 90 个光点），文字持续呼吸放大。
- **指针坐标**：底部中间实时显示 `XXXX X XXXX Y`；左下角显示 GMT+8 时间。
- **移动端**：右上角汉堡按钮打开全屏菜单。
- **项目页**：代码块支持 COPY；顶部导航返回首页对应区块；主题 / 时间 / 坐标同样可用。

---

## 3. 目录结构

```
haoqi-clone/
├── index.html                  # 首页
├── project.html                # 项目文章模板（?p=key）
├── css/
│   ├── style.css               # 设计 tokens、布局、组件、动效、响应式
│   ├── effects.css             # v3：DOM 贴纸层、指针标块 / 光晕、卷页、Manifesto 呼吸
│   └── project.css             # 项目页排版、代码块
├── js/
│   ├── bundle.js               # 首页脚本（Three.js 场景 + 页面逻辑，已打包）
│   └── project.js              # 项目页数据 + 渲染（已打包）
├── src/                        # 源码（修改后运行 tools/build_site.js 重新打包）
│   ├── app.js                  # 加载、主题、声音、滚动分区、Manifesto、主循环
│   ├── scene.js                # Three.js：光束天空、虹彩玻璃 Hello / HELLO、3D 光标
│   ├── fx.js                   # v3：DOM 贴纸雨 / 爆发 / 悬停推开 / 滚动阵风、标块、卷页、隧道射线
│   ├── fx_v3.js                # fx.js 的同内容备份
│   ├── scene_v2.js             # scene.js 的同内容备份
│   ├── project.js              # 项目数据与文章渲染
│   └── modelData.js            # 自动生成：内嵌 glTF / GLB 数据
├── assets/
│   ├── fonts/                  # TikTokSans.ttf / GeistMono.ttf / DepartureMono-Regular.otf
│   ├── work/                   # 19 张作品图（含悬停图）
│   ├── sticker_img/            # 12 张贴纸
│   ├── models/                 # hello.gltf / cnt.gltf / cursor.glb（同时已内嵌进 bundle）
│   └── icon.svg
├── docs/
│   ├── 设计拆解报告.md          # ★ 设计系统、布局、动效、3D、学习要点
│   ├── design-tokens.json      # 颜色 / 字体 / 尺寸 / 动效 / 3D 参数
│   ├── reference/              # 原站关键截图（对照学习用）
│   └── screenshots/            # 复刻版截图
└── README.md
```

工作区上一级的 `tools/` 保存了分析 / 截图 / 打包脚本（`build_site.js`、`build_models.js`、`test_final.js` 等），`study/` 保存了抓取到的原始 CSS / JS / 页面 / 截图，便于继续研究。

---

## 4. 实现要点

- **无框架、无运行时依赖**：最终产物是纯 HTML + CSS + 两个 IIFE 脚本，可离线打开。
- **3D 场景**：Hello / HELLO 改为自写 `ShaderMaterial`（GLSL）：蓝白竖向渐变 + 五色虹彩环（azure / cyan / violet / pink / mint）+ 流动焦散光带 + 指针驱动高光 + Fresnel 边缘；天空 shader 增加随指针移动的太阳、god rays、斜向暖光束与夜间极光带；`hello.gltf` / `cnt.gltf` / `cursor.glb` 通过 `GLTFLoader.parse` 解析内嵌数据，避免 `file://` 下的 fetch 限制。
- **贴纸系统**：`#stickerLayer` DOM 精灵（z-index 24，`contain: strict`，最多 42 个 `<img>`），仅改 `transform: translate3d / rotate / scale`；对象池复用，掉出底部后重新从顶部随机位置投放。
- **指针标块与光晕**：`.cursor-mark` 荧光方块 + 圆环；`.hero-glow /.footer-glow` 为固定静态径向渐变贴图，仅通过 `translate3d` 跟随，避免全屏渐变重绘。
- **卷页**：`initCurl()` 启动时缓存每个元素相对文档的 top（`offsetTop` 链），滚动时只做减法与缓动，`--p` 量化到 1/250 后才写 DOM；CSS 用 `perspective + rotateX(-46°→0) + translateY + scale + opacity`，不再使用 `filter: brightness`。
- **Manifesto 放射线**：`createZoomRays()`，150 条线 + 8 圈透视环 + 46 个光点，径向映射 `u^2.1` 持续加速；无 `shadowBlur`，Canvas DPR 上限 1.25；进入低性能模式后自动降到 30fps、只画近层线与环。
- **性能策略**：① 主循环只在 Hero / Footer 可见时更新 WebGL，其余区块把 `#gl` 设为 `display:none`；② 天空 shader 按 `uDark` 分支，只计算当前主题；fbm 4 层；③ WebGL DPR 上限 1.25（移动 1.0），连续掉帧时按 0.78 → 0.58 → 0.42 → 0.32 逐级降分辨率并加上 `low-power` 类（关闭静态贴纸 / 星芒 / 文字呼吸动画、减少环境贴纸数量）；④ 加载进度 rAF 完成后立即停止；⑤ 移除所有 `drop-shadow` / `mix-blend-mode` / 大字模糊 `text-shadow`。
- **滚动分区**：`body[data-zone="hero|paper|manifesto|footer"]` 驱动导航颜色与辅助线 / 点阵颜色；Manifesto 用 `Math.floor((scrollY - top) / vh)` 映射 8 个分镜。
- **可访问性 / 降级**：`prefers-reduced-motion` 下关闭逐字、描边、浮动等动画并显示最终状态；WebGL 初始化失败不会阻塞页面；加载器 6.5s 安全兜底。
- **性能**：DPR 上限 1.75；3D 仅在 Hero / Footer 可见时显示对应模型；非可见区域不绘制放射线。

---

## 5. 重新构建（可选）

只有修改 `src/` 后才需要：

```bash
# 在项目根目录（haoqi-clone 的上一级）
node tools/build_models.js   # 如替换了模型，重新生成 src/modelData.js
node tools/build_site.js     # 重新打包 js/bundle.js 与 js/project.js
```

依赖位于 `tools/node_modules`（`three@0.160.0`、`esbuild`、`playwright-core` 用于本地测试）。

---

## 6. 与原站的差异（诚实说明）

**已还原：**

- 5 个区块的版式、字号、间距、12 列网格与辅助线 / 点阵系统
- 10 张作品卡的网格位置、比例、角标、标题 / 年份 / 类型标记、悬停换图
- Light / Dark 两套主题与完整 token（含 `THEME[A]/[L]/[D]` 循环）
- 3D 玻璃 Hello、3D 光标、页脚 3D HELLO、程序化天空、镜头星芒、贴纸分布
- 手绘「hi」描边、首屏逐行揭示、Manifesto 4 个分镜 + 字符渐显 + 黄圈 + 放射线 + 能量变化
- 页脚大字排版、邮箱动态后缀、版权行、社交链接
- 6 个项目页的文章排版与代码块 COPY
- 移动端布局与全屏菜单

**v2 已补强的体验：**

- 首屏 / 页脚「光束照射 + 流光溢彩 + 随鼠标变化」：天空 god rays / 极光带、玻璃流动色带与虹彩、指针高光、指针柔光晕
- 贴纸：静态贴纸在 Light / Dark 都清晰可见；顶部持续凌乱掉落为主，点击 / 触摸只迸发少量（4–10 张）；悬停推开与滚动阵风为复刻自创交互
- 指针 / 触摸位置标块：荧光方块 + 圆环 + 点击脉冲
- 滚动「卷页」：Intro、作品卡、页脚标题从屏幕外翻起并逐渐贴合
- Manifesto 无限放大 / 增多的放射隧道 + 文字呼吸放大

**仍未还原 / 做了近似：**

- 原站自研 GLSL 折射玻璃（FBO 折射、色散、实时环境采样）→ 复刻为自写虹彩着色器（渐变 + 流动色带 + 指针高光 + Fresnel），不是真实折射
- 作品图原为 WebGL 纹理平面（带视差与缩放）→ 复刻为双 `<img>` 交叉淡入
- 原站 3D 贴纸粒子为实例化网格 → 复刻为 Canvas 2D 贴纸层（同样支持顶部飘落、点击爆发、连击加速）
- 路由 / 主题切换的 4px 点阵像素过渡 → 未实现
- 受密码保护的隐藏项目（`/2026`）→ 未包含
- 和风天气实时温度 → 固定显示 `2°C`
- 原站 `bgm.mp3` → 替换为 WebAudio 合成的环境音
- 项目页正文为**摘要改写**（非原文全文），图片仅保留主图；原站部分项目页含更多截图、视频与外链
- 原站 `hello.gltf` 在首屏的初始旋转为 `240° → 90°`；复刻为了让字形正对镜头，改为 `0° → 50°`（否则模型会侧对 / 背对镜头）

---

## 7. 资产来源与声明

本项目是一个**个人学习用途的本地复刻**，不用于任何商业场景，也不代表原作者。

| 资产 | 来源 | 说明 |
| --- | --- | --- |
| 文案、作品图（`assets/work/*`）、贴纸（`assets/sticker_img/*`）、3D 模型（`assets/models/*`）、`icon.svg` | 抓取自 <https://haoqi.design/> 公开资源 | 版权归原作者 Haoqi Wen 所有；仅作本地学习对照，请勿二次分发 |
| `TikTokSans.ttf`、`GeistMono[wght].ttf`、`DepartureMono-Regular.otf` | 原站公开字体文件 | 均为开源字体（SIL Open Font License），使用时请遵循各自许可证 |
| 复刻代码（`src/`、`css/`、打包脚本） | 本项目原创实现 | 可自由用于学习；不得用于复制原站并公开商用 |
| `docs/reference/*` | 原站运行截图 | 仅作设计分析对照 |
| `docs/设计拆解报告.md`、`design-tokens.json` | 基于原站公开 CSS / JS / 页面观察整理 | 数据为学习记录，可能与原站后续版本存在差异 |

如果你是本项目的权利人并希望移除相关内容，请删除对应文件即可；公开传播前请务必替换为自有文案、图片与 3D 资产。

---

## 8. 建议的阅读顺序

1. 先打开 `index.html` 滚一遍，切换 Light / Dark 主题，感受节奏；
2. 读 `docs/设计拆解报告.md` 的「视觉系统」与「逐段拆解」；
3. 打开 `docs/design-tokens.json`，对照 `css/style.css` 顶部的 `:root` 与 `html.dark`；
4. 想改 3D：看 `src/scene.js`（天空 shader、`GLASS_FRAG`、`createStage`）；
5. 想改交互：看 `src/fx.js`（贴纸雨 / 点击爆发、指针标块、卷页、`createZoomRays`）与 `src/app.js`（`setManifestoStage`、`onScrollFrame`）；
6. 对照 `docs/reference/` 与 `docs/screenshots/` 看还原度与取舍。


## 嵌套的个人博客：日长 SOLARLOG

首页导航新增 `JOURNAL`（移动端菜单同步新增 `Journal`）。点击后，个人博客会以全屏层从下方滑入、嵌套在原站内部打开；关闭后原站状态保持不变。原站的所有样式、3D 场景、贴纸雨、点击爆发、指针标块、卷页、Manifesto 放射隧道与主题切换均未改动。

- 嵌套层：`index.html` 末尾的 `#journalLayer`（含顶部条与 `iframe`），内容来自 `journal/index.html`，首次打开/悬停时才加载。
- 打开时：关闭移动端菜单、锁定页面滚动、暂停主渲染循环与贴纸层、隐藏指针标块；`Esc` 或 `BACK TO HAOQI` 关闭后恢复。
- 同步来源：`journal/` 是 `richang/` 的副本。改完 `richang/` 后运行 `node tools/sync_journal.js` 即可同步。
- 可直接打开 `journal/index.html` 单独浏览博客。

---

## 9. 个人博客 `journal/` 的云端模式与部署

`journal/` 是工作区 `richang/`（日长 SOLARLOG）的同步副本，支持两种数据模式：

- **本地演示模式**：不配置则所有动态 / 评论 / 留言只存在当前浏览器（localStorage）。
- **云端共享 + 实时模式**：在 `journal/cloud-config.js`（普通脚本，不需要重新打包）填入 Supabase 的 Project URL 与 anon key；并先在 Supabase SQL Editor 执行一次 `journal/supabase/schema.sql`（建表、RLS、Realtime 发布、`photos` 存储桶、站长权限）。之后你在线上登录站长（右上角小锁）发布的新日常、照片，访客不用登录发表的评论 / 喜欢 / 便签都会**实时**出现在所有人的页面上（Supabase Realtime）。完整步骤、权限边界与限额见 `journal/README.md` 第 6 节。

### 部署到 GitHub Pages（当前线上）

**线上地址：<https://jacksonw1127.github.io/solarlog/>** —— 仓库 `JacksonW1127/solarlog` 的 `main` 根目录就是本目录（含 `journal/`）。打开先进入本站首屏，点 **JOURNAL** 才滑入博客；`journal/` 已套用与本站一致的 HAOQI 皮肤（暖白点阵纸 + 墨黑 + 荧光青柠 + TikTok Sans / Departure Mono，详见 `journal/README.md`），实时云端已接通。

- 工作流 `.github/workflows/pages.yml`：push `main` 自动 `node --check` 校验并整目录发布；仓库 Settings → Pages → Source 选 **GitHub Actions**。
- 迁移 / 重新部署：GitHub 新建空仓库 → `cd haoqi-clone && git remote add origin https://github.com/<用户名>/<仓库名>.git && git push -u origin main` → 开启 Pages。
- 上线后的内容更新（发日常、删评论等）都在站内完成，不需要重新部署；改了 `richang/`（博客部分）需在工作区根目录运行 `node tools/build_richang.js && node tools/sync_journal.js` 再提交本目录；改了本站 `src/` 或 `css/` 运行 `node tools/build_site.js`。
- ⚠️ **版权提醒**：本目录含 haoqi.design 复刻素材，仅限学习。当前仓库为公开状态（免费账号 Pages 需公开仓库）；若要长期公开运营，建议把 `assets/` 中的作品图 / 贴纸 / 模型 / 文案替换为自有素材，或改用私有仓库 + Cloudflare Pages / Vercel（输出目录填 `.`）。
