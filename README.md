# 日长 · SOLARLOG

> 把平凡的日子，过成一种天气。
> 一个把日常动态、照片与心情收进「天气」里的个人网站 / 轻博客。

这是参考 <https://www.xiqianyangyi.com> 的「沉浸式个人世界」气质后，独立设计并实现的原创个人站：
不复制参考站的视觉、文案与素材，只保留“有氛围、有互动、像一个人的小宇宙”的感觉，并把核心机制换成 **“心情 = 天气”**。

> 示例人物「小满」、简介、社交邮箱与 7 则示例日常都是占位内容，几分钟就能换成你自己的。

---

## 1. 怎么打开

**方式 A：直接双击 `index.html`**（零依赖，`file://` 下可运行；字体、图片、脚本全部本地化）

**方式 B：本地静态服务器**

```bash
cd richang
python -m http.server 8080
# 打开 http://localhost:8080/
```

没填云端配置时是**本地演示模式**：所有动态、资料、留言、主题都保存在**当前浏览器**的 `localStorage` 里，没有服务器、没有账号、没有推荐算法。

填好 `cloud-config.js`（见第 6 节）后自动切换为**云端共享模式**：你发布的动态、照片、评论、便签和资料保存在 Supabase，**所有访客看到同一份内容，并且实时更新**；访客无需登录，写个昵称就能评论、点喜欢、贴便签；只有站长（你）需要登录才能发布 / 删除。

---

## 2. 它能做什么

### 写一则日常（个人博客核心）

- 右上角「写一则」或首屏「记下今天」打开写作面板：
  - **照片**：点击 / 拖拽 / 直接 `Ctrl+V` 粘贴图片；自动压缩到最长边 1400px 的 JPG（约 100–250KB），并**从照片中提取三种主色**。也可以只写文字，系统会生成一张心情渐变封面。
  - **标题**（可留空，自动起名）、**正文**、**心情 / 天气**、**地点**、**时间**。
  - 右侧 **实时预览** 卡片，所见即所得。
- 发布后立刻出现在「日子」流顶部，带 `NEW` 标记；同时更新 30 天情绪日历带、本月颜色光谱、首页统计与滚动字幕。
- 支持**删除 / 隐藏**：打开任意一则 → 底部删除（示例内容只是隐藏，可在备份恢复后回来）。

### 心情 = 天气（首屏「今日气象」）

首屏右侧是一张会呼吸的天气卡，六种心情对应六种纯 Canvas 2D 场景：

| 心情 | 天气 | 主色 | 场景 |
| --- | --- | --- | --- |
| 晴 SUNNY | 暖橙 | `#EF6A2E` | 旋转光芒、光晕太阳、飘动云朵、浮尘 |
| 雾 MIST | 灰绿 | `#7E9089` | 淡日、流动雾带、层叠远山、孤鸟 |
| 雨 RAIN | 雨云蓝 | `#4F7392` | 雨丝、水洼涟漪、暖色窗光与光斑 |
| 风 WIND | 草叶绿 | `#6F8F5E` | 风的曲线、飘散的蒲公英种子、摇摆草丛 |
| 暮 DUSK | 晚霞粉 | `#B4597E` | 低垂落日、云带、归鸟、远山剪影 |
| 夜 NIGHT | 夜航靛 | `#5A63B8` | 星空、月牙、流星、山影、萤火虫 |

- 点选心情：全站强调色、首屏光晕、手写波浪线、按钮、天气卡、滚动字幕、今日签**整体换季**（并记入本地）。
- 鼠标在天气卡上移动：太阳 / 光斑 / 雾带随之偏移；**点击天气卡**：从点击处迸出一小簇星火。
- 今日签：每个心情有专属的「宜 / 忌」，按日期确定，也可点「换一支签」抽一支新的。

### 日子（动态流）

- **30 天情绪日历带**：最近 30 天每天一个小方格，有动态的日子按当天照片取色上色；今天有描边；悬停显示日期与标题，点击直接翻到那一天。
- **心情筛选**：全部 / 晴 / 雾 / 雨 / 风 / 暮 / 夜，带数量。
- **编辑式不规则网格**：大卡（7 列）/ 中卡（5 列）/ 小卡（4 列）按内容自动流动；悬停图片缓慢放大、标题变强调色、右上角出现「读一读」圆章。
- **拾光 · 随机一天**：从过去随机捡起一页，像从抽屉里翻到旧信。
- **阅读页**：左侧大图 / 渐变封面，右侧正文、阅读时长、三种颜色色卡、「同一种天气的另一天」推荐、上一则 / 下一则；支持 `Esc` 关闭、`←` `→` 翻页。
- **看更早的日子**：动态超过 8 则后出现，每次多展开 6 则。

### 光谱（日子的颜色）

- 每一则日常按时间排成一条竖直色带（三色取自照片），悬停会展开并浮出标题，点击进入阅读。
- **本月底色**：自动统计当月出现最多的心情，给出这个月的底色、色名、色值与一句短评。
- **心情统计**：六种天气的数量与比例条。

### 关于 & 留言墙

- **可编辑资料**：「编辑我的资料」修改名字、英文名、城市、邮箱、简介、签名；头像章自动取名字首字并生成环形文字。
- **NOW 列表**：正在读 / 正在听 / 最近迷上 / 今年想去。
- **留言墙**：路过的人可以留一句话，便签带随机倾斜与纸胶带，刷新后仍在（本地模式存本机；云端模式所有人共享）；站长可以「撕下」任意便签。
- **导出 / 导入备份**：一键导出一个 JSON（资料、动态与图片、评论、喜欢、留言、心情、主题），换设备或清缓存前记得备份（云端模式内容已在云端，无需导入）。

### 云端模式（共享 · 实时 · 访客免登录）

开启后（右上角小锁图标变成金色 = 站长在线）：

- **站长**：点右上角锁图标 → 输入 Supabase 里创建的邮箱 + 密码登录 → 可以「写一则」（照片自动上传到 Storage）、删除日常、删除任何评论、撕下任何便签、修改资料。登录状态保存在本机，换设备需要重新登录。
- **访客**：什么都不用登录。打开任意一则日常即可在底部**发表评论**（任意昵称、最多 300 字）、点 **♡ 喜欢**；在留言墙贴便签。卡片与阅读页会显示评论数 / 喜欢数。
- **实时同步**：基于 Supabase Realtime，你发布的新日常、访客的新评论 / 新喜欢 / 新便签会**出现在所有正在浏览的人屏幕上**，并伴随一条小提示（如“新的一则日常：…”，“某某 评论了《…》”）。
- **断网兜底**：上次同步的内容缓存在本机 `richang:cloud-cache:v1`，云端暂时连不上时先展示缓存并提示；写操作会明确报错，不会假装成功。
- **防滥用**：数据库层强制每条评论 / 便签 / 喜欢的长度上限；`reactions` 表对 `(post_id, visitor)` 唯一，同一位访客对同一则只能喜欢一次；只有 `admins` 表里的账号能写内容（由行级安全 RLS 强制执行，不是前端藏按钮）。浏览器的访客 ID 只用于“是否已喜欢”的本地判断。

### HAOQI 联动皮肤（与 haoqi-clone 共用一套视觉语言）

博客被嵌套进 haoqi-clone 后，追加了一段位于 `css/style.css` 末尾的 **HAOQI SKIN** 覆盖层（不改动原结构与脚本，可整段删除还原）：

- **色板**：暖白点阵纸 `#FBFAF4` / 墨黑 `#0A0A0A` / **荧光青柠 `#C0FE04`**；夜读模式 `#0F1111`；`chroma` 光谱区改为 haoqi Manifesto 同款深蓝 `#071021` + 青紫极光晕 + 点阵；页脚 `#0F1111`，第二行大字换成青柠色 `SEE YOU TOMORROW.`。
- **字体**：引入 TikTok Sans（`assets/fonts/TikTokSans.ttf`）替换原 Fraunces / 宋体，标题改为粗黑 grotesk；标签、导航英文小标、说明文字切换为 Departure Mono 像素等宽（`此刻 NOW / 日子 DAYS / 光谱 COLOR / 关于 ABOUT`）。
- **交互语言**：导航变成胶囊，当前区块是青柠底黑字（随滚动切换）；主按钮墨黑胶囊 + 青柠加号，悬停变青柠；首屏「天气」改为青柠荧光高亮条；天气卡背后垫一张青柠色卡片；宜/忌印章、便签胶带、头像章、光标「读/写/拾/换」圆点统一青柠；卡片标题悬停出现青柠下划线；底色是 88px 点阵网格。
- 顶部嵌套条（haoqi-clone `css/effects.css`）：`JOURNAL` 入口加青柠圆点提示、黑色条与 `BACK TO HAOQI` 胶囊统一为像素等宽字，iframe 底色同步为 `#FBFAF4`。

### 其他细节

- **白昼 / 夜读**：整站切换暖白 `#FBFAF4` 与深夜 `#0F1111`；`chroma` 与页脚始终是深色画廊，顶部导航经过时自动切换到深色模式（奶白字 + 青柠胶囊）。
- **环境声**：纯 WebAudio 合成（无音频文件）—— 雨是带通噪声、风是低频噪声 + 慢 LFO、晴 / 暮是暖垫音；随当前心情改变音色。只在点击后启动。
- **自定义光标**：桌面端圆形镜头跟随指针，悬停卡片显示「读」、写按钮显示「写」、随机按钮显示「拾」、心情按钮显示「换」；靠近深色画廊自动反色。
- **响应式**：手机端单列英雄、2 列 / 4 列自适应网格、全屏菜单、底部弹层式写作面板；支持 `prefers-reduced-motion`。
- **性能**：没有 WebGL；天气 Canvas 粒子 ≤ 90、DPR ≤ 1.5、离屏 / 切后台自动停画；示例照片压缩到 150–250KB；大量使用 `transform / opacity` 过渡。

---

## 3. 和参考站的关系 & 我们的创新点

参考站 <https://www.xiqianyangyi.com> 给人最深的印象不是某个版式，而是：**打开像进入一个私人小世界**——开场有仪式感、有会动的东西、有可以点的小彩蛋、有音乐和留言。我们保留了这种“世界感”，但做了完全不同的表达：

| 维度 | 参考站 | 日长 SOLARLOG（本站） |
| --- | --- | --- |
| 气质 | 暗绿、电影感、粉丝向互动小站 | 暖白点阵纸、墨黑、荧光青柠的独立杂志 / 生活年鉴（与 haoqi-clone 同一套视觉语言） |
| 核心隐喻 | 视频、相框、水波、留言与画板 | **心情 = 天气**；每一天是一种天气，全站随心情换季 |
| 内容组织 | 活动、视频、音乐、画板等模块 | 个人博客：写日常 → 情绪日历 → 颜色光谱 → 关于 / 留言 |
| 动态 | 欢迎视频、WebGL 过渡 | 六种会呼吸的天气场景、点击星火、旋转的太阳与日签 |
| 独有机制 | — | 照片自动取三色 → 卡片 / 光谱 / 本月底色；30 天情绪日历带；今日签「宜 / 忌」；拾光随机回看；环境声随天气变化；可编辑资料 + 本地备份 |

**一句话创新点：大多数博客用「分类 / 标签」组织内容，日长用「天气」和「颜色」来组织日子。**

---

## 4. 目录结构

```
richang/
├── index.html                  # 单页站点（此刻 / 日子 / 光谱 / 关于 / 页脚 / 四个弹层）
├── cloud-config.js             # ★ 云端配置（普通脚本；填 Supabase URL + anon key 即启用云端模式）
├── css/style.css               # 全部样式：tokens、版式、组件、动效、响应式
├── js/app.js                   # 打包后的脚本（IIFE，含 supabase-js，可直接 file:// 运行）
├── src/
│   ├── data.js                 # ★ 你的资料、6 种心情、示例动态、示例留言
│   ├── weather.js              # 6 种 Canvas 天气场景
│   ├── audio.js                # WebAudio 合成环境声
│   ├── cloud.js                # Supabase 适配层（读取 / 登录 / 上传 / 实时订阅 / 删除）
│   └── main.js                 # 状态、渲染、写作、阅读、评论、留言、备份、光标
├── supabase/schema.sql         # ★ Supabase 一次性初始化：建表 + RLS + Realtime + Storage 桶
├── assets/
│   ├── fonts/                  # TikTok Sans（粗黑）/ Fraunces / Geist Mono / Departure Mono
│   ├── photos/                 # 7 张 AI 生成的原创示例照片（压缩后共 ~1.4MB）
│   └── favicon.svg
├── docs/screenshots/           # 桌面 / 移动端效果截图
└── README.md
```

---

## 5. 换成你自己的站（3 种方式）

1. **站内改**：点「编辑我的资料」修改名字 / 简介 / 城市 / 邮箱 / 签名，立即生效并保存在本地。
2. **改示例内容**：编辑 `src/data.js`
   - `DEFAULT_PROFILE`：名字、英文名、城市、简介、签名、邮箱、`now` 列表；
   - `SAMPLE_POSTS`：示例动态（标题、正文、日期、心情、地点、图片路径、三种颜色、卡片尺寸 `lg / md / sm`）；
   - 图片放到 `assets/photos/`，在 `SAMPLE_POSTS` 里改 `img` 路径即可；`colors` 可手动挑三色，上传的新照片会自动取色。
3. **改主题色**：`MOODS` 里每个心情的 `accent / soft / sky`（首屏选中它时整站会跟着换色）；或直接改 `css/style.css` 顶部的 `:root` 变量。

修改 `src/` 或 `js` 源码后，在工作区根目录运行：

```bash
node tools/build_richang.js     # 重新打包 richang/js/app.js
```

> 重新打包需要 `tools/node_modules` 里的 `esbuild`（已安装）。仅改资料 / 图片不需要重新打包，刷新即可。
> 清空浏览器站点数据（或点「导入备份」）即可重置为初始示例状态。

---

## 6. 开启云端（Supabase 免费版，约 10 分钟）

GitHub Pages 只负责托管静态文件，本身不能保存评论。要“你更新一次，所有访客实时看到 + 访客免登录评论”，需要一个后端。这里用 **Supabase 免费层**（Postgres 数据库 + Storage 存照片 + Auth 站长登录 + Realtime 实时推送），**不需要自己买服务器**，也不绑信用卡。

### 第 1 步：建项目

1. 打开 <https://supabase.com> → Start your project → 用 GitHub 登录 → **New project**。
2. 名称随意（如 `solarlog`），Database Password 记下来（平时用不到），Region 选 **Southeast Asia (Singapore)**。等 1–2 分钟项目就绪。

### 第 2 步：执行初始化 SQL

左侧 **SQL Editor → New query** → 把 [`supabase/schema.sql`](supabase/schema.sql) 全文粘进去 → **Run**，看到 Success 即可（脚本可重复执行）。

它会一次性建好：`posts`（日常）/ `comments` / `notes` / `reactions` / `site_profile` / `admins` 六张表、全部 RLS 策略、把 5 张表加入 Realtime 发布、创建公开读的 `photos` 存储桶（5MB 上限）与上传策略。

### 第 3 步：创建站长账号并加入 `admins`

1. **Authentication → Sign In / Providers**（旧版叫 Settings）→ 关掉 **Allow new users to sign up**（不开放陌生人注册）。
2. **Authentication → Users → Add user → Create new user**：填你的邮箱和密码，勾选 **Auto Confirm User**。
3. 回 SQL Editor 执行（邮箱换成你自己的）：

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com'
on conflict do nothing;
```

`select * from public.admins;` 能看到一行就对了。

### 第 4 步：填配置（只改一个文件）

**Project Settings → API** 复制 **Project URL** 和 **anon public key**，填进 `cloud-config.js`：

```js
window.SOLARLOG_CLOUD = {
  url: 'https://xxxxxxxxxxxx.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIs...',
};
```

- 保存后刷新页面即生效，**不需要重新打包**（它是独立于 `js/app.js` 的普通脚本）。
- 嵌套版 `haoqi-clone/journal/` 需要同一份文件：改完 `richang/cloud-config.js` 后运行 `node tools/sync_journal.js`，或直接改 `haoqi-clone/journal/cloud-config.js`。
- **千万不要**把 `service_role` key 填进来，也不要提交到仓库。

### 第 5 步：验证

刷新页面 → 出现“已连接 · 新日常与评论会实时出现” → 点右上角小锁 → 登录 → 写一则带图日常。再用无痕窗口（或手机）打开同一地址：不登录也应看到这则日常，并能评论 / 喜欢 / 贴便签；两边的内容与提示都是实时出现的。

### 权限与安全边界（都在数据库里强制，不靠前端隐藏按钮）

| 谁 | 能做什么 |
| --- | --- |
| 任何人（`anon`，未登录访客） | 读 5 张表；发表评论、贴便签、点喜欢（只能插入）；读 `photos` 桶 |
| 已登录但不在 `admins` 里 | 与访客相同（前端登录后会被 `is_owner()` 拒绝并自动退出） |
| 站长（`admins` 里的账号） | 发布 / 删除日常、上传 / 覆盖 / 删除照片、删除任意评论与便签、修改资料 |

- 站长身份由 `public.is_owner()`（`security definer` 函数）判断，`admins` 表本身对前端不可读。
- 长度限制（评论 ≤ 1000、便签 ≤ 300、正文 ≤ 2000 等）是数据库 `check` 约束；`reactions` 有 `unique(post_id, visitor)`，同一位访客对同一则只能喜欢一次。
- 访客评论 / 便签没有“自行删除”的设计（避免别人冒名删帖）；垃圾信息由站长在阅读页 / 留言墙逐条删除，或在 Supabase Table Editor 里清理。
- 免费层额度（2026 年）：数据库 500MB、Storage 1GB、月流量 5GB、Realtime 同时在线 200 人——个人博客绰绰有余；长期无人访问时项目可能被暂停，去 Dashboard 点一下 Restore 即可。

---

## 7. 部署到 GitHub Pages（当前线上：`haoqi-clone/` 作为根目录）

**当前线上地址：<https://jacksonw1127.github.io/solarlog/>** —— 仓库 `JacksonW1127/solarlog` 的 `main` 根目录是 **`haoqi-clone/`**（内含 `journal/` 嵌套副本）：

- 打开域名 → **先进入 haoqi-clone**（3D Hello、光束、贴纸雨、卷页、Manifesto…）；
- 点顶部导航 **JOURNAL**（移动端菜单里的 Journal）→ 博客从下方滑入覆盖整屏（iframe），顶部条可 `BACK TO HAOQI` 或按 `Esc` 返回；
- 博客已套用上面的 HAOQI 联动皮肤；云端配置在 `journal/cloud-config.js`，线上已联通 Supabase。

**重新部署 / 迁移到别的账号：**

1. 在 GitHub 新建一个**空仓库**（不要勾选 README / .gitignore）。
2. 本地推送（用户名 / 仓库名换成你的）：

```bash
cd haoqi-clone
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

3. 打开仓库 **Settings → Pages → Build and deployment → Source**，选 **GitHub Actions**。工作流 `.github/workflows/pages.yml` 会先 `node --check` 校验脚本，再把整个目录上传发布。
4. 等 Actions 的 “Deploy static site to GitHub Pages” 跑完，访问 `https://<用户名>.github.io/<仓库名>/`（仓库名若为 `<用户名>.github.io`，地址就是 `https://<用户名>.github.io/`）。

**只想单独部署纯博客？** 把 `richang/` 当作仓库根目录（同样带 `.github/workflows/pages.yml`），`git push` 后开启 Pages 即可；`cloud-config.js` 需位于仓库根。

> ⚠️ 版权提醒：`haoqi-clone/` 是对 haoqi.design 的学习型复刻，`assets/` 中的作品图、贴纸、模型与文案来自原站。当前仓库是公开的（GitHub 免费账号的 Pages 需要公开仓库）；若要长期公开运营，建议把复刻素材替换为自有内容，或改用私有仓库 + Cloudflare Pages / Vercel 免费层（输出目录填 `.`，`cloud-config.js` 照样生效）。

### 部署后怎么更新

- **发新日常 / 删评论 / 改资料**：不用碰 GitHub。打开线上站点 → 右上角锁 → 登录 → 发布，访客实时可见。
- **改云端配置 / 示例文案（`cloud-config.js`、`src/data.js` 以外的静态文件）**：直接在 GitHub 网页打开对应文件 → 编辑 → Commit，Actions 自动重新部署。
- **改了 `richang/src/*.js`**：本地运行 `node tools/build_richang.js && node tools/sync_journal.js`，再提交并推送。
- **绑定自己的域名**：Settings → Pages → Custom domain；按提示在域名服务商加一条 CNAME。

---

## 8. 数据说明与限额

- **本地演示模式**（未填 `cloud-config.js`）：所有内容保存在 `localStorage`（`richang:posts:v1`、`richang:profile:v1`、`richang:notes:v1`、`richang:comments:v1`、`richang:reactions:v1`、`richang:mood:v1`、`richang:mode:v1`、`richang:hidden:v1`），约 5MB，每张照片压缩后 100–250KB；换设备 / 清缓存会丢失，请用「导出全部数据」备份。
- **云端模式**：内容在 Supabase；本机只保存站长登录态（`richang:auth:v1`）、访客 ID、昵称与上次同步缓存（`richang:cloud-cache:v1`）。导出仍可用，但导入备份在云端模式下会提示“不需要”（避免误覆盖线上数据）。
- 环境声需要一次用户点击后才能播放（浏览器自动播放策略）；不点完全静音。

---

## 9. 资产与版权

- **示例照片**：7 张均由 AI 生成的原创图片（暖调胶片日常），可自由替换为你的生活照。
- **字体**：TikTok Sans（同样取自原站公开的 OFL 字体，用于 HAOQI 联动皮肤）、Fraunces、Geist Mono、Departure Mono，均为 SIL Open Font License 开源字体，已本地化。
- **文案与代码**：本站示例文案与实现为原创；参考站仅作气质与交互思路参考，未使用其任何图片、视频、文案或代码。
