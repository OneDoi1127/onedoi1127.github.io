/* ==========================================================================
 *  日长 · SOLARLOG — 站点内容与配置
 *  想换成自己的站？先改这里：名字、城市、简介、社交链接都在 DEFAULT_PROFILE。
 * ========================================================================== */

export const MOODS = {
  sunny: {
    key: 'sunny', name: '晴', en: 'SUNNY', accent: '#EF6A2E', soft: '#FFD8A6', dark: false,
    sky: ['#F7C57D', '#EE8A5A', '#A7BDE2'],
    desc: '把被子晒得鼓鼓的，像接住了一整个下午的太阳。',
    yi: ['晒被子、走远一点的路', '把窗户全部打开', '给很久没联系的人发一条消息'],
    ji: ['反复刷新消息', '在室内浪费好天气', '把话留到明天再说'],
  },
  mist: {
    key: 'mist', name: '雾', en: 'MIST', accent: '#7E9089', soft: '#DDE4DD', dark: false,
    sky: ['#E7EAE4', '#C4CFC9', '#93A39C'],
    desc: '世界被调低了对比度，刚好适合慢一点走路。',
    yi: ['慢慢走一段不熟悉的路', '读几页很薄的书', '把手机调成静音'],
    ji: ['急着做决定', '和别人比较进度', '忘记吃早饭'],
  },
  rain: {
    key: 'rain', name: '雨', en: 'RAIN', accent: '#4F7392', soft: '#B6C9D8', dark: false,
    sky: ['#9BB1C5', '#67829A', '#3A4E60'],
    desc: '雨把城市擦得很干净，也把房间变得很小、很安全。',
    yi: ['整理房间的一角', '煮一壶热茶', '把唱片翻到 B 面'],
    ji: ['忘记带伞', '在雨里赶路', '把坏情绪带进被窝'],
  },
  wind: {
    key: 'wind', name: '风', en: 'WIND', accent: '#6F8F5E', soft: '#DCE6CC', dark: false,
    sky: ['#E3EACB', '#B5CC9E', '#7E9E77'],
    desc: '风把草吹得一边倒，也把心里的褶皱抚平了一点。',
    yi: ['去河边或公园散步', '穿一件被风吹起来的外套', '把窗户留一条缝'],
    ji: ['和头发较劲', '逆着风生气', '把帽子放在容易被吹走的地方'],
  },
  dusk: {
    key: 'dusk', name: '暮', en: 'DUSK', accent: '#B4597E', soft: '#F2C4C8', dark: false,
    sky: ['#F3B5B0', '#D27C9B', '#55558C'],
    desc: '太阳落下去的那十分钟，一切都值得被原谅。',
    yi: ['抬头看一会儿天', '给晚饭加一个菜', '拍一张不需要修的照片'],
    ji: ['在黄昏时做重大决定', '错过最后一班公交', '忘记和晚霞说再见'],
  },
  night: {
    key: 'night', name: '夜', en: 'NIGHT', accent: '#5A63B8', soft: '#B8BDEB', dark: true,
    sky: ['#2B3566', '#1A2248', '#0C1026'],
    desc: '夜深以后，世界终于只剩下自己的声音。',
    yi: ['写几行只给自己看的字', '听一首很旧很旧的歌', '早点关灯'],
    ji: ['在深夜点外卖', '翻三年前的朋友圈', '把明天的事想得太远'],
  },
};

export const MOOD_ORDER = ['sunny', 'mist', 'rain', 'wind', 'dusk', 'night'];

/* 六种天气的出厂文案快照（在站长改文案之前先留一份，用于「留空恢复默认」与比较是否改过） */
export const MOOD_COPY_DEFAULTS = Object.fromEntries(MOOD_ORDER.map((k) => [
  k, { desc: MOODS[k].desc, yi: MOODS[k].yi.join('\n'), ji: MOODS[k].ji.join('\n') },
]));

/* 页面可编辑文案。站长在「编辑我的资料 → 页面文案」里修改，存进云端实时同步。
 * 约定：*文字* = 斜体强调；换行 = 分段；留空 = 恢复该字段默认值（aboutStory 留空=隐藏）。 */
export const DEFAULT_COPY = {
  heroTitle1: '把平凡的日子，',
  heroTitle2: '过成一种*天气*。',
  heroEn: 'A small, sunlit archive of ordinary days.',
  heroLede: '这里收留一些容易被忘记的小事：\n一顿饭、一场雨、一次准时的日落，和当时的心情。',
  mobileFoot: '把平凡的日子，过成一种天气。',
  aboutTitle: '一个普通人，\n和他的天气。',
  aboutSub: 'hello, nice to meet you.',
  aboutStory: '',
  colophon: '这个站叫「OneDoi的日长」，取自“日长如小年”。没有算法推荐，只有一些被认真记下来的小事。每一则日常都同步保存在云端，所有人看到的是同一份日子；评论和留言无需登录，写个昵称就能说句话。',
  journalTitle: '最近的日子',
  journalSub: 'lately, in small pieces.',
  chromaTitle: '日子有它自己的颜色。',
  chromaSub: 'every ordinary day leaves a little pigment behind.',
  chromaNote: '每一则日常上传后，会从照片里取走三种颜色。\n它们按时间排在一起，就是这个月的生活底色。',
  notesTitle: '留言墙',
  notesSub: '路过的话，留一句话再走。',
  footerBig1: '明天见，',
  footerBig2: '*see you tomorrow.*',
  footerMid: '把平凡的日子，过成一种天气。',
  heroWrite: '记下今天',
  heroLook: '先随便看看',
  nowLabel: 'NOW / 最近在做的事',
  tickerTagline: '把平凡的日子，过成一种天气。',
  journalEmpty: '这一种天气里，还没有故事。',
  weatherTip: '点一下天气',
  commentEmpty: '还没有评论。说第一句话吧，不用登录，留个名字就行。',
  notesEmpty: '墙还是空的，来贴第一张便签吧。',
  whispersTitle: '碎碎念',
  whispersSub: 'some small thoughts, pinned with tape.',
  whispersEmpty: '还没有碎碎念。第一句话，写给今天吧。',
  galleryTitle: '最近相册',
  gallerySub: 'recent frames — photos, gifs & tiny videos.',
  galleryEmpty: '相册还空着。等下一个值得按快门的瞬间。',
  fileTitle: '个人档案',
  fileSub: 'a file about me, still being written.',
  composeMusicLabel: '此刻在听',
  composeMusicPlaceholder: '歌名 · 歌手（可选）',
  composeMusicHint: '可以上传一段音频，或者粘贴一个音频直链；访客读到这一则时就能听到',
  composeMediaHint: '照片 / 动图 / 视频都可以，一次可以选多个',
  detailMediaHint: '点缩略图切换，视频可播放声音',
  whispersHint: '只存一句话，轻一点。所有人可见，实时更新。',
  galleryHint: '照片、动图、视频都在这里；点开可以放大、播放声音。',
};

/* 六种天气的文案（描述 / 宜 / 忌）也允许站长在「编辑我的资料 → 页面文案」里改，
 * 键名形如 moodDesc_sunny、moodYi_sunny、moodJi_sunny；留空 = 使用 MOODS 里的默认值。 */
export function moodCopyFallback(key) {
  return MOOD_COPY_DEFAULTS[key] || { desc: '', yi: '', ji: '' };
}

/* 互动表情：喜欢 / 被治愈 / 心动 / 抱抱。存进 reactions 表时把类型编码在 visitor 里
 * （形如 v-xxxx~warm），无需改动数据库结构；旧数据没有 ~ 后缀，一律当作「喜欢」。 */
export const REACTIONS = [
  { key: 'like', icon: '♡', label: '喜欢', say: '喜欢了这一则' },
  { key: 'warm', icon: '☀', label: '被治愈', say: '觉得被治愈了' },
  { key: 'wow', icon: '✦', label: '心动', say: '心动了' },
  { key: 'hug', icon: '☁', label: '抱抱', say: '给了一个抱抱' },
];

export const DEFAULT_PROFILE = {
  name: '小满',
  en: 'XIAOMAN',
  city: '杭州',
  bio: '住在城市边缘的普通人。白天和代码打交道，傍晚散步，偶尔做饭。在这里收留一些容易被忘记的小事。',
  tagline: '把平凡的日子，过成一种天气。',
  since: '2026',
  email: '2633257829@qq.com',
  now: [
    { label: '正在读', value: '《我与地坛》· 史铁生' },
    { label: '正在听', value: '坂本龙一《Merry Christmas Mr. Lawrence》' },
    { label: '最近迷上', value: '在阳台种薄荷，和等它发芽' },
    { label: '今年想去', value: '看一次冬天的海' },
  ],
};

/* 示例动态。图片为本地 AI 生成的原创示例照，可随时替换成你的照片。 */
export const SAMPLE_POSTS = [
  {
    id: 'p-sunset', title: '傍晚六点的橘子汽水', mood: 'sunny', place: '天桥', date: '2026-12-20T18:12:00+08:00',
    img: 'assets/photos/sunset.jpg', colors: ['#E07A45', '#7F92BC', '#F4C889'], size: 'lg', sample: true,
    body: '太阳落下去的那十分钟，整座天桥都被染成橘子汽水的颜色。\n\n有人停下来拍照，有人只是靠着栏杆发呆。我属于后者。风从桥洞下面钻上来，把外套吹得鼓鼓的，耳机里刚好放到一首很旧的歌。\n\n以前总觉得“好日子”要发生点什么大事，后来才慢慢明白，能在下班路上认认真真看完一次日落，就已经是很奢侈的一件事情了。',
  },
  {
    id: 'p-cat', title: '猫、窗台，和一杯凉掉的咖啡', mood: 'sunny', place: '家', date: '2026-12-18T15:40:00+08:00',
    img: 'assets/photos/cat-window.jpg', colors: ['#C89B62', '#8A6B43', '#F1E3CB'], size: 'sm', sample: true,
    body: '下午的光斜斜地铺在窗台上，猫睡得四脚朝天，肚皮一起一伏。\n\n我本来计划看完那本书的，结果只是和它一起晒了两个小时太阳。咖啡凉了也没舍得倒掉，杯壁上凝着一小圈水汽。\n\n窗纱被风轻轻吹起来的时候，我忽然觉得，所谓理想生活，大概就是有资格把一下午理直气壮地浪费掉。',
  },
  {
    id: 'p-rain', title: '下雨天，把房间整理成一座岛', mood: 'rain', place: '房间', date: '2026-12-15T21:05:00+08:00',
    img: 'assets/photos/rain-room.jpg', colors: ['#4E6D82', '#D9A45E', '#2F3B45'], size: 'sm', sample: true,
    body: '雨从傍晚开始下，一直没停。\n\n关掉大灯，只留床边一盏台灯，把唱片翻到 B 面，再把堆在椅子上的衣服一件件叠好。房间很小，但雨声把外面的一切都推远了，这里就变成了一座只属于我的小岛。\n\n以前不喜欢下雨，现在却有点期待。大概人长大了，就会开始珍惜那些“可以名正言顺待在家里”的夜晚。',
  },
  {
    id: 'p-persimmon', title: '今年冬天最甜的一颗柿子', mood: 'mist', place: '早市', date: '2026-12-12T10:26:00+08:00',
    img: 'assets/photos/persimmon.jpg', colors: ['#E2572B', '#F0C27C', '#8F5B3E'], size: 'md', sample: true,
    body: '早市门口的阿婆说，霜打过的柿子才甜。我挑了四个，她又往袋子里多塞了一个小的，说“这个你先尝”。\n\n回家摆在盘子里，橙红色的一小堆，像把一小团秋天留在了桌上。切开的时候汁水顺着刀流下来，甜得有点不讲道理。\n\n有些季节感，是超市的货架给不了的。',
  },
  {
    id: 'p-noodles', title: '给自己煮一碗面，是成年人的自我修复', mood: 'dusk', place: '厨房', date: '2026-12-06T19:48:00+08:00',
    img: 'assets/photos/noodles.jpg', colors: ['#C97A3D', '#F2D8A7', '#5E4228'], size: 'md', sample: true,
    body: '番茄炒出沙，打个蛋，面煮到刚刚好。端上桌的时候，窗外的天已经全黑了。\n\n一个人吃饭其实不将就，反而更愿意花心思：面要过一遍凉水才筋道，汤要留一点在碗底，最后撒一把葱花。热气扑在脸上的那一刻，白天那些乱七八糟的事情好像都被按了暂停键。\n\n热汤下肚，今天就算过关。',
  },
  {
    id: 'p-night', title: '凌晨的便利店，像一座小小的灯塔', mood: 'night', place: '街角', date: '2026-12-03T23:17:00+08:00',
    img: 'assets/photos/night-store.jpg', colors: ['#1F6E7A', '#F0A35E', '#1B2438'], size: 'lg', sample: true,
    body: '加完班出来，街上只剩自动贩卖机和便利店还亮着。\n\n推门进去，关东煮的锅冒着白气，店员在补货，角落里的高中生趴在桌上写题。我买了一瓶热牛奶，捧在手里走回家，路灯把影子拉得很长。\n\n有时候会觉得这座城市很冷，但看到那方亮着的玻璃窗，又觉得它其实一直在等每个晚归的人。',
  },
  {
    id: 'p-wildflowers', title: '没人鼓掌的野花，也开得很好', mood: 'wind', place: '河边', date: '2026-11-29T16:32:00+08:00',
    img: 'assets/photos/wildflowers.jpg', colors: ['#8A9A57', '#E3BF6A', '#4B5A33'], size: 'sm', sample: true,
    body: '沿着河边走了很久，风把草吹得一边倒。\n\n蹲下来才发现，草丛里全是细小的白花，一簇一簇，开得认真又安静。它们不赶时间，也不为谁开，路过的人可能根本不会低头看一眼。\n\n我拍了一张照片，又站了一会儿。回去的路上一直在想：如果没人鼓掌，我们还能不能也这样好好地开着。',
  },
];

export const SAMPLE_NOTES = [
  { id: 'n1', name: '阿树', text: '从这里偷走了一句「今天就算过关」，谢谢。', date: '12.19' },
  { id: 'n2', name: '一颗栗子', text: '你的文字有刚晒过被子的味道。', date: '12.17' },
  { id: 'n3', name: '匿名', text: '下雨天那篇，像极了我昨晚的房间。', date: '12.16' },
  { id: 'n4', name: '海盐苏打', text: '明天也记得看天气。', date: '12.12' },
];

/* 碎碎念：比日子更轻的一句话。站长在日长的「碎碎念」区随手贴，
 * 存在 whispers 表（没有迁移时自动退回本机 / 内置示例）。
 * tone 0..4 决定便签的粉彩颜色（黄 / 米 / 粉 / 薄荷 / 白）。 */
export const WHISPER_TONES = [
  { key: 'butter', name: '奶油黄', label: '平静' },
  { key: 'peach', name: '蜜桃粉', label: '开心' },
  { key: 'mint', name: '薄荷绿', label: '松弛' },
  { key: 'sky', name: '雾霾蓝', label: '想事' },
  { key: 'cream', name: '米白', label: '发呆' },
];

export const SAMPLE_WHISPERS = [
  { id: 'w-sample-1', text: '今天的光太好了，舍不得开窗帘。', tone: 0, mood: '平静', created_at: '2026-12-20T10:20:00+08:00', sample: true },
  { id: 'w-sample-2', text: '便利店的热牛奶，是冬天的续命水。', tone: 1, mood: '开心', created_at: '2026-12-19T23:10:00+08:00', sample: true },
  { id: 'w-sample-3', text: '把待办清单划掉一半，剩下的明天再说。', tone: 2, mood: '松弛', created_at: '2026-12-18T18:40:00+08:00', sample: true },
  { id: 'w-sample-4', text: '想给两年前的自己回一封信：别急，都会好的。', tone: 3, mood: '想事', created_at: '2026-12-17T21:05:00+08:00', sample: true },
  { id: 'w-sample-5', text: '阳台的薄荷冒了两片新叶，像在打招呼。', tone: 4, mood: '发呆', created_at: '2026-12-16T09:15:00+08:00', sample: true },
];

/* 最近相册：照片 / 动图 / 短视频 混排。sample 项引用仓库里已有的示例照；
 * 站长在日长上传自己的照片、Live 动图和视频（云端 Storage 放开限制后生效）。 */
export const SAMPLE_GALLERY = [
  { id: 'g-sample-1', url: 'assets/photos/sunset.jpg', type: 'image', caption: '傍晚六点的天桥', created_at: '2026-12-20T18:12:00+08:00', sample: true },
  { id: 'g-sample-2', url: 'assets/photos/rain-room.jpg', type: 'image', caption: '下雨天的房间', created_at: '2026-12-15T21:05:00+08:00', sample: true },
  { id: 'g-sample-3', url: 'assets/photos/persimmon.jpg', type: 'image', caption: '霜打过的柿子', created_at: '2026-12-12T10:26:00+08:00', sample: true },
  { id: 'g-sample-4', url: 'assets/photos/night-store.jpg', type: 'image', caption: '凌晨的便利店', created_at: '2026-12-03T23:17:00+08:00', sample: true },
  { id: 'g-sample-5', url: 'assets/photos/wildflowers.jpg', type: 'image', caption: '河边的野花', created_at: '2026-11-29T16:32:00+08:00', sample: true },
  { id: 'g-sample-6', url: 'assets/photos/cat-window.jpg', type: 'image', caption: '窗台上的猫', created_at: '2026-12-18T15:40:00+08:00', sample: true },
];

/* 关于区「立体个人档案夹」的出厂内容：站长资料（profile）+ 这几项组成档案。
 * 站长可在「编辑我的资料 → 档案夹」里改（存进 now 的 __file JSON，无需迁移）。 */
export const DEFAULT_PROFILE_FILE = {
  kicker: 'PERSONAL FILE',
  sub: 'A HUMAN IN PROGRESS',
  stamp: 'WORK IN PROGRESS',
  tagline: 'still exploring.',
  skillsTitle: 'THINGS I CAN DO',
  skills: [
    { name: 'Design Engineering', note: '把想法做成能点、能动的界面' },
    { name: 'Front-end / WebGL', note: '用代码给网页加上温度和触感' },
    { name: 'AI Exploration', note: '和模型一起把小事做得更好' },
    { name: 'Daily Archiving', note: '认真记录每一件容易被忘掉的小事' },
  ],
  note: '慢慢来，比较快。',
  welcome: 'WELCOME TO MY LITTLE WORLD',
  quote: '把平凡的日子，过成一种天气。',
};

export const WEATHER_LABEL = {
  sunny: '晴 · 宜晒太阳',
  mist: '雾 · 宜慢慢走',
  rain: '雨 · 宜待在房间',
  wind: '风 · 宜去河边',
  dusk: '暮 · 宜抬头看天',
  night: '夜 · 宜早点睡',
};
