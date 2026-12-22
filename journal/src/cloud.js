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
export function mapPost(row) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    mood: row.mood,
    place: row.place || '日常',
    date: row.date,
    img: row.img || '',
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

/* -------------------------------- reads -------------------------------- */
export async function fetchAll() {
  const sb = getClient();
  const [posts, reactions, profile] = await Promise.all([
    sb.from('posts').select('id,title,body,mood,place,date,img,colors,size,sample').order('date', { ascending: false }),
    sb.from('reactions').select('id,post_id,visitor'),
    sb.from('site_profile').select('*').eq('id', 1).maybeSingle(),
  ]);
  let comments = await sb.from('comments').select('id,post_id,name,body,visitor,created_at').order('created_at', { ascending: true });
  let notes = await sb.from('notes').select('id,name,text,visitor,created_at').order('created_at', { ascending: false }).limit(150);
  if (posts.error) fail('读取动态失败', posts.error);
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
  return {
    posts: (posts.data || []).map(mapPost),
    comments: (comments.data || []).map(mapComment),
    notes: (notes.data || []).map(mapNote),
    reactions: (reactions.data || []).map(mapReaction),
    profile: mapProfile(profile.data),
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
export async function uploadPhoto(dataUrl, postId) {
  const sb = getClient();
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const path = `posts/${postId}.jpg`;
  const { error } = await sb.storage.from('photos').upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: true,
    cacheControl: '31536000',
  });
  if (error) fail('照片上传失败', error);
  const { data } = sb.storage.from('photos').getPublicUrl(path);
  return data.publicUrl;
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

/* -------------------------------- posts -------------------------------- */
export async function createPost(post) {
  const sb = getClient();
  const { data, error } = await sb.from('posts').insert({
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
  }).select('id,title,body,mood,place,date,img,colors,size,sample').single();
  if (error) fail('发布失败', error);
  return mapPost(data);
}

export async function removePost(id) {
  const sb = getClient();
  // 评论 / 喜欢没有外键级联（示例日常只存在于前端，也要允许被评论），按 post_id 一起清掉（只有站长有删除权限）
  await sb.from('comments').delete().eq('post_id', id);
  await sb.from('reactions').delete().eq('post_id', id);
  let img = '';
  try {
    const { data: row } = await sb.from('posts').select('img').eq('id', id).maybeSingle();
    img = (row && row.img) || '';
  } catch (e) { /* ignore */ }
  const { error } = await sb.from('posts').delete().eq('id', id);
  if (error) fail('删除失败', error);
  // 顺手清掉这张日常在 Storage 里的照片（public URL 形如 .../storage/v1/object/public/photos/posts/xxx.jpg）
  const marker = '/storage/v1/object/public/photos/';
  if (img.includes(marker)) {
    const path = img.slice(img.indexOf(marker) + marker.length);
    try { await sb.storage.from('photos').remove([path]); } catch (e) { /* ignore */ }
  }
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
  const row = {
    id: 1,
    name: profile.name,
    en: profile.en,
    city: profile.city,
    bio: profile.bio,
    tagline: profile.tagline,
    email: profile.email,
    since: profile.since,
    now: profile.now || [],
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
  channel.subscribe((status) => {
    if (handlers.status) { try { handlers.status(status); } catch (e) { /* ignore */ } }
  });
  return () => {
    try { sb.removeChannel(channel); } catch (e) { /* ignore */ }
  };
}
