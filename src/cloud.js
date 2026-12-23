/* ==========================================================================
 *  日长 · SOLARLOG — 云端适配层（Supabase）
 *
 *  职责：把「动态 / 评论 / 便签 / 喜欢 / 资料 / 照片 / 站长登录 / 实时订阅」
 *  封装成简单函数；没有配置 CLOUD_CONFIG 时 cloudEnabled = false，
 *  主程序会自动退回纯本地模式（localStorage）。
 * ========================================================================== */

import { createClient } from '@supabase/supabase-js';

/* 配置来自站根目录的 cloud-config.js（普通脚本，先于 app.js 加载）：
 *   window.SOLARLOG_CLOUD = { url: 'https://xxx.supabase.co', anonKey: 'eyJ...' };
 * 这样部署后可以直接在 GitHub 网页上改这一个文件就生效，不需要重新打包。
 * 留空则 cloudEnabled = false，整个站退回纯本地（localStorage）模式。 */
function readCloudConfig() {
  const raw = (typeof window !== 'undefined' && window.SOLARLOG_CLOUD) || {};
  const url = String(raw.url || '').trim().replace(/\/+$/, '');
  const anonKey = String(raw.anonKey || '').trim();
  return { url, anonKey };
}
const CLOUD_CONFIG = readCloudConfig();
export const cloudEnabled = Boolean(CLOUD_CONFIG.url && CLOUD_CONFIG.anonKey);

let client = null;

export function getClient() {
  if (!cloudEnabled) return null;
  if (!client) {
    client = createClient(CLOUD_CONFIG.url, CLOUD_CONFIG.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'richang:auth:v1',
      },
    });
  }
  return client;
}

function fail(prefix, error) {
  const detail = error && error.message ? error.message : '';
  const err = new Error(detail ? `${prefix}（${detail}）` : prefix);
  err.cause = error;
  throw err;
}

/* ------------------------------ row mappers ------------------------------ */
function normMedia(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((m) => m && typeof m === 'object' && m.url)
    .map((m) => ({
      url: String(m.url),
      type: m.type === 'video' || m.type === 'audio' ? m.type : (m.type === 'gif' ? 'gif' : 'image'),
      poster: m.poster ? String(m.poster) : '',
      name: m.name ? String(m.name) : '',
      w: Number(m.w) > 0 ? Number(m.w) : 0,
      h: Number(m.h) > 0 ? Number(m.h) : 0,
    }));
}
function normMusic(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const title = String(obj.title || '').trim();
  const artist = String(obj.artist || '').trim();
  const url = String(obj.url || '').trim();
  if (!title && !artist && !url) return null;
  return { title, artist, url, cover: obj.cover ? String(obj.cover) : '' };
}
export function mapPost(row) {
  const media = normMedia(row.media);
  const music = normMusic(row.music);
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    mood: row.mood,
    place: row.place || '日常',
    date: row.date,
    img: row.img || '',
    media,
    music,
    colors: Array.isArray(row.colors) ? row.colors : [],
    size: row.size || 'md',
    sample: Boolean(row.sample),
    cloud: true,
  };
}
export function mapComment(row) {
  return { id: row.id, postId: row.post_id, name: row.name, body: row.body, visitor: row.visitor || '', createdAt: row.created_at };
}
export function mapNote(row) {
  return { id: row.id, name: row.name, text: row.text, visitor: row.visitor || '', createdAt: row.created_at };
}
export function mapReaction(row) {
  return { id: row.id, postId: row.post_id, visitor: row.visitor };
}
function mapProfile(row) {
  if (!row) return null;
  return {
    name: row.name, en: row.en, city: row.city, bio: row.bio, tagline: row.tagline,
    email: row.email, since: row.since, now: Array.isArray(row.now) ? row.now : [],
  };
}
export function mapWhisper(row) {
  return {
    id: row.id,
    text: row.text || '',
    tone: Number.isFinite(Number(row.tone)) ? Math.max(0, Math.min(4, Number(row.tone))) : 0,
    mood: row.mood || '',
    sample: Boolean(row.sample),
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    cloud: true,
  };
}
export function mapGalleryItem(row) {
  const type = row.type === 'video' || row.type === 'gif' ? row.type : 'image';
  return {
    id: row.id,
    url: row.url || '',
    type,
    poster: row.poster || '',
    caption: row.caption || '',
    sample: Boolean(row.sample),
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    cloud: true,
  };
}
function missingTable(error) {
  const code = (error && error.code) || '';
  const msg = (error && error.message) || '';
  return code === '42P01' || code === 'PGRST205' || /does not exist|Could not find the table|schema cache/i.test(msg);
}
function missingColumn(error) {
  const msg = (error && error.message) || '';
  return /media|music/i.test(msg);
}

/* -------------------------------- reads -------------------------------- */
const POST_COLS = 'id,title,body,mood,place,date,img,colors,size,sample';
const POST_COLS_FULL = `${POST_COLS},media,music`;

export async function fetchAll() {
  const sb = getClient();
  const [posts, reactions, profile] = await Promise.all([
    sb.from('posts').select(POST_COLS_FULL).order('date', { ascending: false }),
    sb.from('reactions').select('id,post_id,visitor'),
    sb.from('site_profile').select('*').eq('id', 1).maybeSingle(),
  ]);
  let comments = await sb.from('comments').select('id,post_id,name,body,visitor,created_at').order('created_at', { ascending: true });
  let notes = await sb.from('notes').select('id,name,text,visitor,created_at').order('created_at', { ascending: false }).limit(150);
  // 老库还没加 media / music 列：退回旧查询，不影响任何功能
  let postsList = posts;
  if (postsList.error && missingColumn(postsList.error)) {
    postsList = await sb.from('posts').select(POST_COLS).order('date', { ascending: false });
  }
  if (postsList.error) fail('读取动态失败', postsList.error);
  // 老库还没加 visitor 列：退回旧查询，不影响任何功能
  if (comments.error && /visitor/i.test(comments.error.message || '')) {
    comments = await sb.from('comments').select('id,post_id,name,body,created_at').order('created_at', { ascending: true });
  }
  if (notes.error && /visitor/i.test(notes.error.message || '')) {
    notes = await sb.from('notes').select('id,name,text,created_at').order('created_at', { ascending: false }).limit(150);
  }
  if (comments.error) fail('读取评论失败', comments.error);
  if (notes.error) fail('读取留言失败', notes.error);
  if (reactions.error) fail('读取喜欢失败', reactions.error);
  if (profile.error) fail('读取资料失败', profile.error);

  // 碎碎念 / 相册：表还没建时不报错，返回 null（前端认出「未启用」→ 用本机 / 内置示例）
  let whispers = null;
  let gallery = null;
  const wq = await sb.from('whispers').select('id,text,tone,mood,created_at').order('created_at', { ascending: false }).limit(120);
  if (!wq.error) whispers = (wq.data || []).map(mapWhisper);
  else if (!missingTable(wq.error)) console.warn('[solarlog] whispers load failed', wq.error.message);
  const gq = await sb.from('gallery').select('id,url,type,poster,caption,created_at').order('created_at', { ascending: false }).limit(60);
  if (!gq.error) gallery = (gq.data || []).map(mapGalleryItem);
  else if (!missingTable(gq.error)) console.warn('[solarlog] gallery load failed', gq.error.message);

  return {
    posts: (postsList.data || []).map(mapPost),
    comments: (comments.data || []).map(mapComment),
    notes: (notes.data || []).map(mapNote),
    reactions: (reactions.data || []).map(mapReaction),
    profile: mapProfile(profile.data),
    whispers,
    gallery,
  };
}

/* -------------------------------- auth -------------------------------- */
export async function getSession() {
  const sb = getClient();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return (data && data.session) || null;
  } catch (e) {
    return null;
  }
}

export async function signIn(email, password) {
  const sb = getClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) fail('登录失败', error);
  return data.session;
}

export async function signOut() {
  const sb = getClient();
  if (!sb) return;
  try { await sb.auth.signOut(); } catch (e) { /* ignore */ }
}

export async function checkOwner() {
  const sb = getClient();
  if (!sb) return false;
  try {
    const { data, error } = await sb.rpc('is_owner');
    return !error && data === true;
  } catch (e) {
    return false;
  }
}

/* ------------------------------- storage ------------------------------- */
const EXT_BY_TYPE = {
  'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/ogg': 'ogv',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac',
  'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/webm': 'weba',
};
function friendlyUploadError(error) {
  const msg = (error && error.message) || '';
  if (/mime type|not supported|invalid_mime/i.test(msg)) return '这个文件类型还不支持上传（需要先在云端放开图片 / 动图 / 视频 / 音频的上传限制）';
  if (/too large|exceeded|maximum allowed size|file_size_limit/i.test(msg)) return '这个文件太大了（超出云端单文件大小上限），可以压缩一下再传';
  if (/bucket|not found/i.test(msg)) return '云端相册还没就绪（需要先建好 photos 存储桶）';
  return '文件上传失败';
}
/* 通用上传：接受 File / Blob / dataURL，按 MIME 自动定扩展名与 contentType；
 * pathHint 形如 posts/u-xxx/0、music/u-xxx、gallery/g-xxx —— 返回公开 URL。
 * 注意：photos 桶的 allowed_mime_types 必须包含对应类型（见 supabase/schema.sql 第 5 节）。 */
export async function uploadMedia(input, pathHint) {
  const sb = getClient();
  let blob = input;
  if (typeof input === 'string') {
    const res = await fetch(input);
    blob = await res.blob();
  }
  const mime = (blob && blob.type) || 'application/octet-stream';
  const ext = EXT_BY_TYPE[mime] || (mime.startsWith('video/') ? 'mp4' : (mime.startsWith('audio/') ? 'mp3' : 'jpg'));
  const contentType = mime === 'application/octet-stream' ? (ext === 'jpg' ? 'image/jpeg' : 'application/octet-stream') : mime;
  const path = `${pathHint}.${ext}`;
  const { error } = await sb.storage.from('photos').upload(path, blob, {
    contentType,
    upsert: true,
    cacheControl: '31536000',
  });
  if (error) fail(friendlyUploadError(error), error);
  const { data } = sb.storage.from('photos').getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadPhoto(dataUrl, postId) {
  return uploadMedia(dataUrl, `posts/${postId}`);
}

/* v20: 上传音频并自动返回公开直链。
 * 有些浏览器给 .m4a 的 MIME 是 audio/x-m4a / video/mp4（上传会被桶拒绝，报 invalid_mime_type），
 * 这里统一按扩展名 + 支持列表把 MIME / contentType 映射成云端认可的类型。 */
const AUDIO_MIME = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg',
  wav: 'audio/wav', weba: 'audio/webm', flac: 'audio/flac', opus: 'audio/ogg', m4b: 'audio/mp4',
  webm: 'audio/webm', mpeg: 'audio/mpeg', mpga: 'audio/mpeg', mp4: 'audio/mp4',
};
export async function uploadAudio(fileOrBlob, pathHint) {
  const sb = getClient();
  if (!sb) throw new Error('云端未启用，无法上传音频');
  let blob = fileOrBlob;
  const name = String((blob && blob.name) || '');
  const m = name.match(/\.([a-z0-9]+)$/i);
  let ext = m ? m[1].toLowerCase() : '';
  if (ext === 'oga') ext = 'ogg';
  let type = String((blob && blob.type) || '').toLowerCase().split(';')[0].trim();
  if (type === 'audio/x-m4a' || type === 'audio/x-mp4' || type === 'application/mp4') type = 'audio/mp4';
  if (type === 'audio/x-wav' || type === 'audio/wave') type = 'audio/wav';
  // 扩展名优先：浏览器把 m4a 标成 video/mp4 或空类型时，统一用 audio/mp4
  if (!ext || !AUDIO_MIME[ext]) {
    for (const [k, v] of Object.entries(AUDIO_MIME)) { if (type === v) { ext = k; break; } }
  }
  if (!ext) {
    if (type.includes('mpeg') || type.includes('mp3')) ext = 'mp3';
    else if (type.includes('mp4') || type.includes('m4a')) ext = 'm4a';
    else if (type.includes('aac')) ext = 'aac';
    else if (type.includes('ogg') || type.includes('opus')) ext = 'ogg';
    else if (type.includes('wav')) ext = 'wav';
    else if (type.includes('webm')) ext = 'weba';
    else ext = 'mp3';
  }
  const contentType = AUDIO_MIME[ext] || 'audio/mpeg';
  // 云端桶只收常见音频（mp3 / m4a / aac / ogg / wav / weba）；flac / opus / m4b 等先明确提示
  if (ext === 'flac' || ext === 'opus' || ext === 'm4b') {
    throw new Error('云端暂时不收 ' + ext + ' 格式，请转成 mp3 或 m4a 再上传');
  }
  if (blob instanceof Blob && blob.type !== contentType) {
    try { blob = new Blob([blob], { type: contentType }); } catch (e) { /* 保留原 blob */ }
  }
  const path = `${pathHint}.${ext === 'oga' ? 'ogg' : ext}`;
  const { error } = await sb.storage.from('photos').upload(path, blob, { contentType, upsert: true, cacheControl: '31536000' });
  if (error) fail(friendlyUploadError(error), error);
  const { data } = sb.storage.from('photos').getPublicUrl(path);
  return data.publicUrl;
}

/* v20: 更新某一则动态（目前用于发布后追加 / 更换配乐） */
export async function updatePost(id, patch) {
  const sb = getClient();
  const row = {};
  if (patch && typeof patch === 'object') {
    if (Object.prototype.hasOwnProperty.call(patch, 'music')) row.music = patch.music || {};
    if (Object.prototype.hasOwnProperty.call(patch, 'media')) row.media = patch.media || [];
    if (Object.prototype.hasOwnProperty.call(patch, 'img')) row.img = patch.img || '';
    if (Object.prototype.hasOwnProperty.call(patch, 'title')) row.title = patch.title;
    if (Object.prototype.hasOwnProperty.call(patch, 'body')) row.body = patch.body;
  }
  let { data, error } = await sb.from('posts').update(row).eq('id', id).select(POST_COLS_FULL).single();
  if (error && missingColumn(error)) {
    const legacy = {};
    if ('img' in row) legacy.img = row.img;
    ({ data, error } = await sb.from('posts').update(legacy).eq('id', id).select(POST_COLS).single());
  }
  if (error) fail('更新这一则失败', error);
  return mapPost(data);
}

export async function uploadAvatar(dataUrl) {
  const sb = getClient();
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const path = `avatar/owner.jpg`;
  const { error } = await sb.storage.from('photos').upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: true,
    cacheControl: '3600',
  });
  if (error) fail('头像上传失败', error);
  const { data } = sb.storage.from('photos').getPublicUrl(path);
  return data.publicUrl;
}

const STORAGE_MARKER = '/storage/v1/object/public/photos/';
function storagePathOf(url) {
  if (!url || typeof url !== 'string') return '';
  const i = url.indexOf(STORAGE_MARKER);
  return i < 0 ? '' : url.slice(i + STORAGE_MARKER.length);
}
async function removeStorageUrls(sb, urls) {
  const paths = [...new Set(urls.map(storagePathOf).filter(Boolean))];
  if (!paths.length) return;
  try { await sb.storage.from('photos').remove(paths); } catch (e) { /* ignore */ }
}

/* -------------------------------- posts -------------------------------- */
export async function createPost(post) {
  const sb = getClient();
  const base = {
    id: post.id,
    title: post.title,
    body: post.body,
    mood: post.mood,
    place: post.place,
    date: post.date,
    img: post.img || '',
    colors: post.colors || [],
    size: post.size || 'md',
    sample: false,
  };
  const extra = {};
  if (Array.isArray(post.media) && post.media.length) extra.media = post.media;
  if (post.music && typeof post.music === 'object') extra.music = post.music;
  let { data, error } = await sb.from('posts').insert({ ...base, ...extra }).select(POST_COLS_FULL).single();
  // 老库还没加 media / music 列：丢掉新字段再插入一次，正文照常发布
  if (error && missingColumn(error)) {
    ({ data, error } = await sb.from('posts').insert(base).select(POST_COLS).single());
  }
  if (error) fail('发布失败', error);
  return mapPost(data);
}

export async function removePost(id) {
  const sb = getClient();
  // 评论 / 喜欢没有外键级联（示例日常只存在于前端，也要允许被评论），按 post_id 一起清掉（只有站长有删除权限）
  await sb.from('comments').delete().eq('post_id', id);
  await sb.from('reactions').delete().eq('post_id', id);
  let urls = [];
  try {
    let { data: row, error } = await sb.from('posts').select('img,media,music').eq('id', id).maybeSingle();
    if (error && missingColumn(error)) {
      ({ data: row } = await sb.from('posts').select('img').eq('id', id).maybeSingle());
    }
    if (row) {
      urls.push(row.img);
      normMedia(row.media).forEach((m) => urls.push(m.url, m.poster));
      const mu = normMusic(row.music);
      if (mu) urls.push(mu.url, mu.cover);
    }
  } catch (e) { /* ignore */ }
  const { error } = await sb.from('posts').delete().eq('id', id);
  if (error) fail('删除失败', error);
  // 顺手清掉这一则日常在 Storage 里的照片 / 视频 / 音乐（public URL 形如 .../storage/v1/object/public/photos/posts/xxx.jpg）
  await removeStorageUrls(sb, urls.filter(Boolean));
}

/* ------------------------------ whispers ------------------------------ */
export async function addWhisper({ text, tone, mood }) {
  const sb = getClient();
  const row = { text, tone: Number.isFinite(Number(tone)) ? Math.max(0, Math.min(4, Number(tone))) : 0, mood: mood || '' };
  const { data, error } = await sb.from('whispers').insert(row).select('id,text,tone,mood,created_at').single();
  if (error) fail(missingTable(error) ? '云端还没启用碎碎念（需要先执行最新的 schema.sql）' : '碎碎念没贴上', error);
  return mapWhisper(data);
}
export async function removeWhisper(id) {
  const sb = getClient();
  const { error } = await sb.from('whispers').delete().eq('id', id);
  if (error) fail('撕下碎碎念失败', error);
}

/* ------------------------------- gallery ------------------------------- */
export async function addGalleryItem({ url, type, poster, caption }) {
  const sb = getClient();
  const row = {
    url,
    type: type === 'video' || type === 'gif' ? type : 'image',
    poster: poster || '',
    caption: String(caption || '').slice(0, 80),
  };
  const { data, error } = await sb.from('gallery')
    .insert(row).select('id,url,type,poster,caption,created_at').single();
  if (error) fail(missingTable(error) ? '云端还没启用相册（需要先执行最新的 schema.sql）' : '相册存入失败', error);
  return mapGalleryItem(data);
}
export async function removeGalleryItem(id) {
  const sb = getClient();
  let urls = [];
  try {
    const { data: row } = await sb.from('gallery').select('url,poster').eq('id', id).maybeSingle();
    if (row) urls = [row.url, row.poster].filter(Boolean);
  } catch (e) { /* ignore */ }
  const { error } = await sb.from('gallery').delete().eq('id', id);
  if (error) fail('删除相册项失败', error);
  await removeStorageUrls(sb, urls);
}

/* ------------------------------- comments ------------------------------- */
export async function addComment({ postId, name, body, visitor }) {
  const sb = getClient();
  const row = { post_id: postId, name, body };
  if (visitor) row.visitor = String(visitor).slice(0, 80);
  let { data, error } = await sb.from('comments')
    .insert(row)
    .select('id,post_id,name,body,visitor,created_at').single();
  // 老库还没加 visitor 列时，自动退回旧写法，评论照常能发
  if (error && /visitor/i.test(error.message || '')) {
    const retry = await sb.from('comments').insert({ post_id: postId, name, body }).select('id,post_id,name,body,created_at').single();
    data = retry.data; error = retry.error;
  }
  if (error) fail('评论发送失败', error);
  return mapComment(data);
}

export async function removeComment(id) {
  const sb = getClient();
  const { error } = await sb.from('comments').delete().eq('id', id);
  if (error) fail('删除评论失败', error);
}

/* -------------------------------- notes -------------------------------- */
export async function addNote({ name, text, visitor }) {
  const sb = getClient();
  const row = { name, text };
  if (visitor) row.visitor = String(visitor).slice(0, 80);
  let { data, error } = await sb.from('notes')
    .insert(row)
    .select('id,name,text,visitor,created_at').single();
  if (error && /visitor/i.test(error.message || '')) {
    const retry = await sb.from('notes').insert({ name, text }).select('id,name,text,created_at').single();
    data = retry.data; error = retry.error;
  }
  if (error) fail('留言失败', error);
  return mapNote(data);
}

export async function removeNote(id) {
  const sb = getClient();
  const { error } = await sb.from('notes').delete().eq('id', id);
  if (error) fail('撕下便签失败', error);
}

/* ------------------------------ reactions ------------------------------ */
export async function addReaction({ postId, visitor }) {
  const sb = getClient();
  const { data, error } = await sb.from('reactions')
    .insert({ post_id: postId, visitor })
    .select('id,post_id,visitor').single();
  if (error) {
    if (error.code === '23505') return null; // 已经喜欢过了
    fail('操作失败', error);
  }
  return mapReaction(data);
}

export async function removeReaction(id) {
  const sb = getClient();
  const { error } = await sb.from('reactions').delete().eq('id', id);
  if (error) fail('取消回应失败', error);
}

/* ------------------------------- letters -------------------------------
 * 私密留言（给我写信）：只有站长和写信的那位访客本人能看到。
 * 表 letters 不对外开放，全部通过下面的 security definer 函数读写：
 *   send_letter(p_name, p_body, p_contact, p_token)
 *   my_letters(p_token)         → 访客凭本机保存的 token 取回自己写过的信与回信
 *   owner_letters()             → 仅站长（is_owner）
 *   reply_letter(p_id, p_reply) → 仅站长
 *   delete_letter(p_id)         → 仅站长
 */
export function mapLetter(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || '匿名',
    body: row.body || '',
    contact: row.contact || '',
    reply: row.reply || '',
    repliedAt: row.repliedAt || row.replied_at || null,
    createdAt: row.createdAt || row.created_at || new Date().toISOString(),
  };
}

export async function addLetter({ name, body, contact, token }) {
  const sb = getClient();
  const { data, error } = await sb.rpc('send_letter', { p_name: name, p_body: body, p_contact: contact || '', p_token: token });
  if (error) fail('私密留言没送出去', error);
  return mapLetter(data);
}

export async function fetchMyLetters(token) {
  const sb = getClient();
  const { data, error } = await sb.rpc('my_letters', { p_token: token });
  if (error) fail('读取私信失败', error);
  return (Array.isArray(data) ? data.map(mapLetter) : []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function fetchOwnerLetters() {
  const sb = getClient();
  const { data, error } = await sb.rpc('owner_letters');
  if (error) fail('读取收件箱失败', error);
  return Array.isArray(data) ? data.map(mapLetter) : [];
}

export async function replyLetter(id, reply) {
  const sb = getClient();
  const { data, error } = await sb.rpc('reply_letter', { p_id: id, p_reply: reply || '' });
  if (error) fail('回信失败', error);
  return { id: data && data.id, reply: (data && data.reply) || '', repliedAt: data && data.repliedAt };
}

export async function deleteLetter(id) {
  const sb = getClient();
  const { error } = await sb.rpc('delete_letter', { p_id: id });
  if (error) fail('删除私密留言失败', error);
}

/* ------------------------------- profile ------------------------------- */
export async function saveProfile(profile) {
  const sb = getClient();
  // 先读云端最新 now：主站编辑器会把 __haoqi 文案存在同一行，日长保存时不能把它覆盖掉
  const { data: cur } = await sb.from('site_profile').select('now').eq('id', 1).maybeSingle();
  const incoming = Array.isArray(profile.now) ? profile.now.slice() : [];
  const incomingLabels = new Set(incoming.filter((n) => n && n.label).map((n) => n.label));
  const keep = ((cur && cur.now) || []).filter((n) => n && n.label && n.label.startsWith('__') && !incomingLabels.has(n.label));
  const row = {
    id: 1,
    name: profile.name,
    en: profile.en,
    city: profile.city,
    bio: profile.bio,
    tagline: profile.tagline,
    email: profile.email,
    since: profile.since,
    now: [...keep, ...incoming],
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await sb.from('site_profile').upsert(row).select('*').single();
  if (error) fail('资料保存失败', error);
  return mapProfile(data);
}

/* ------------------------------- realtime ------------------------------- */
export function subscribe(handlers = {}) {
  const sb = getClient();
  if (!sb) return () => {};
  const channel = sb.channel('solarlog-realtime');
  const bind = (table, cb) => {
    if (!cb) return;
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      try { cb(payload); } catch (e) { console.warn('[solarlog] realtime handler error', e); }
    });
  };
  bind('posts', handlers.posts);
  bind('comments', handlers.comments);
  bind('notes', handlers.notes);
  bind('reactions', handlers.reactions);
  bind('site_profile', handlers.profile);
  bind('whispers', handlers.whispers);
  bind('gallery', handlers.gallery);
  channel.subscribe((status) => {
    if (handlers.status) { try { handlers.status(status); } catch (e) { /* ignore */ } }
  });
  return () => {
    try { sb.removeChannel(channel); } catch (e) { /* ignore */ }
  };
}
