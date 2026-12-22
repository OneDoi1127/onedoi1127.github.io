-- ============================================================================
--  日长 · SOLARLOG — Supabase 初始化脚本（一次性执行，可重复执行）
--
--  在哪里执行：Supabase Dashboard → SQL Editor → New query → 粘贴全文 → Run
--
--  它会创建：
--    · 8 张业务表：posts（日常）/ comments（评论）/ notes（留言便签）/
--      reactions（喜欢）/ site_profile（站长资料）/ letters（私密来信）/
--      whispers（碎碎念便签墙）/ gallery（最近相册）
--    · 1 张权限表：admins（站长名单，只允许通过 is_owner() 间接查询）
--    · 行级安全策略 RLS：
--        所有人（含未登录访客）可读；
--        访客（anon）可评论、贴便签、点喜欢，但只能写不能改删；
--        只有站长（admins 里的账号）能发布/删除日常、删除评论和便签、改资料、
--        贴/撕碎碎念、往相册里放/移走照片视频；
--    · Realtime 发布：上述 7 张可读业务表加入 supabase_realtime，前端才能实时收到新内容；
--    · Storage bucket「photos」：公开读、上限 50MB、支持照片 / 动图 / 视频 / 音频，仅站长可上传/覆盖/删除。
--
--  老库升级（已执行过旧版 schema.sql）：直接再执行一次本文件即可 ——
--    posts 会用 add column if not exists 补上 media / music 两列；
--    whispers / gallery 两表用 create table if not exists 新建；
--    photos 桶的 MIME 与大小上限用 on conflict do update 自动放宽。
--
--  执行完还要做两件事（见本文末尾注释）：
--    1) 在 Authentication → Users 里创建站长账号（邮箱 + 密码）；
--    2) 把该账号的 user_id 插入 public.admins。
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. 站长名单
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- 不建任何 policy：anon / authenticated 都读不到这张表，只有下面的 is_owner() 能查。

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. 业务表
-- ---------------------------------------------------------------------------

-- 1.1 日常（id 由前端生成，形如 u-lxxxxxxx，保持 text）
create table if not exists public.posts (
  id         text primary key,
  title      text not null default '无题' check (char_length(btrim(title)) between 1 and 80),
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  mood       text not null default 'sunny'
             check (mood in ('sunny', 'mist', 'rain', 'wind', 'dusk', 'night')),
  place      text not null default '日常' check (char_length(place) <= 40),
  date       timestamptz not null default now(),
  img        text not null default '',
  colors     jsonb not null default '[]'::jsonb,
  size       text not null default 'md' check (size in ('sm', 'md', 'lg')),
  sample     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_date_idx on public.posts (date desc);

-- 1.1b 日常的多媒体与配乐（老库补列，重复执行安全）
--     media：照片 / 动图 / 视频混排数组，每项 { url, type: image|gif|video, poster, name }
--     music：这一则「此刻在听」的歌 { title, artist, url, cover }
alter table public.posts add column if not exists media jsonb not null default '[]'::jsonb;
alter table public.posts add column if not exists music jsonb not null default '{}'::jsonb;

-- 1.2 评论（post_id 故意不设外键：示例日常只存在于前端，也要允许被评论）
--     visitor：本机随机访客标识（v-xxxx，不带个人信息），用于识别「同一个人」，
--     方便评论时询问是否沿用上次的名字、将来问卷防重复。
create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    text not null,
  name       text not null default '匿名' check (char_length(btrim(name)) between 1 and 40),
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  visitor    text not null default '' check (char_length(visitor) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

-- 1.3 留言墙便签（visitor 含义同上）
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default '匿名' check (char_length(btrim(name)) between 1 and 40),
  text       text not null check (char_length(btrim(text)) between 1 and 300),
  visitor    text not null default '' check (char_length(visitor) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists notes_created_idx on public.notes (created_at desc);

-- 1.3b 老库补列：已经建过 comments / notes 的项目，重复执行本节即可加上 visitor
alter table public.comments add column if not exists visitor text not null default '';
alter table public.notes    add column if not exists visitor text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'comments_visitor_len') then
    alter table public.comments add constraint comments_visitor_len check (char_length(visitor) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'notes_visitor_len') then
    alter table public.notes add constraint notes_visitor_len check (char_length(visitor) <= 80);
  end if;
end $$;

-- 1.4 喜欢（同一访客对同一则只算一次）
create table if not exists public.reactions (
  id         uuid primary key default gen_random_uuid(),
  post_id    text not null,
  visitor    text not null check (char_length(visitor) between 4 and 80),
  created_at timestamptz not null default now(),
  unique (post_id, visitor)
);
create index if not exists reactions_post_idx on public.reactions (post_id);

-- 1.4b 碎碎念便签墙（一句话便签，所有人可读；只有站长能贴 / 撕）
--      tone：0 奶油黄·平静 / 1 蜜桃粉·开心 / 2 薄荷绿·松弛 / 3 雾霾蓝·想事 / 4 米白·发呆
create table if not exists public.whispers (
  id         uuid primary key default gen_random_uuid(),
  text       text not null check (char_length(btrim(text)) between 1 and 140),
  tone       smallint not null default 0 check (tone between 0 and 4),
  mood       text not null default '' check (char_length(mood) <= 12),
  created_at timestamptz not null default now()
);
create index if not exists whispers_created_idx on public.whispers (created_at desc);

-- 1.4c 最近相册（照片 / 动图 / 视频；文件本体在 Storage 的 photos 桶）
create table if not exists public.gallery (
  id         uuid primary key default gen_random_uuid(),
  url        text not null check (char_length(url) <= 600),
  type       text not null default 'image' check (type in ('image', 'gif', 'video')),
  poster     text not null default '',
  caption    text not null default '' check (char_length(caption) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists gallery_created_idx on public.gallery (created_at desc);

-- 1.5 站长资料（永远只有 id = 1 这一行）
create table if not exists public.site_profile (
  id         integer primary key default 1 check (id = 1),
  name       text not null default '小满',
  en         text not null default 'XIAOMAN',
  city       text not null default '杭州',
  bio        text not null default '',
  tagline    text not null default '',
  email      text not null default '',
  since      text not null default '2026',
  now        jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.site_profile (id, name, en, city, bio, tagline, email, since, now)
values (
  1, '小满', 'XIAOMAN', '杭州',
  '住在城市边缘的普通人。白天和代码打交道，傍晚散步，偶尔做饭。在这里收留一些容易被忘记的小事。',
  '把平凡的日子，过成一种天气。', '2633257829@qq.com', '2026',
  '[
    {"label": "正在读", "value": "《我与地坛》· 史铁生"},
    {"label": "正在听", "value": "坂本龙一《Merry Christmas Mr. Lawrence》"},
    {"label": "最近迷上", "value": "在阳台种薄荷，和等它发芽"},
    {"label": "今年想去", "value": "看一次冬天的海"}
  ]'::jsonb
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 2. 行级安全策略 RLS
-- ---------------------------------------------------------------------------
alter table public.posts        enable row level security;
alter table public.comments     enable row level security;
alter table public.notes        enable row level security;
alter table public.reactions    enable row level security;
alter table public.site_profile enable row level security;
alter table public.whispers     enable row level security;
alter table public.gallery      enable row level security;

-- 2.1 posts：所有人可读，只有站长可写 / 改 / 删
drop policy if exists "posts: public read" on public.posts;
create policy "posts: public read" on public.posts
  for select using (true);

drop policy if exists "posts: owner insert" on public.posts;
create policy "posts: owner insert" on public.posts
  for insert to authenticated with check (public.is_owner());

drop policy if exists "posts: owner update" on public.posts;
create policy "posts: owner update" on public.posts
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "posts: owner delete" on public.posts;
create policy "posts: owner delete" on public.posts
  for delete to authenticated using (public.is_owner());

-- 2.2 comments：所有人可读；任何人（含匿名访客）可评论；只有站长能删；谁都不能改
drop policy if exists "comments: public read" on public.comments;
create policy "comments: public read" on public.comments
  for select using (true);

drop policy if exists "comments: anyone insert" on public.comments;
create policy "comments: anyone insert" on public.comments
  for insert to anon, authenticated with check (true);

drop policy if exists "comments: owner delete" on public.comments;
create policy "comments: owner delete" on public.comments
  for delete to authenticated using (public.is_owner());

-- 2.3 notes：同上
drop policy if exists "notes: public read" on public.notes;
create policy "notes: public read" on public.notes
  for select using (true);

drop policy if exists "notes: anyone insert" on public.notes;
create policy "notes: anyone insert" on public.notes
  for insert to anon, authenticated with check (true);

drop policy if exists "notes: owner delete" on public.notes;
create policy "notes: owner delete" on public.notes
  for delete to authenticated using (public.is_owner());

-- 2.4 reactions：所有人可读；任何人可点喜欢；只有站长能删
drop policy if exists "reactions: public read" on public.reactions;
create policy "reactions: public read" on public.reactions
  for select using (true);

drop policy if exists "reactions: anyone insert" on public.reactions;
create policy "reactions: anyone insert" on public.reactions
  for insert to anon, authenticated with check (true);

drop policy if exists "reactions: owner delete" on public.reactions;
create policy "reactions: owner delete" on public.reactions
  for delete to authenticated using (public.is_owner());

-- 2.5 site_profile：所有人可读，只有站长能新增 / 更新，不允许删除
drop policy if exists "profile: public read" on public.site_profile;
create policy "profile: public read" on public.site_profile
  for select using (true);

drop policy if exists "profile: owner insert" on public.site_profile;
create policy "profile: owner insert" on public.site_profile
  for insert to authenticated with check (public.is_owner());

drop policy if exists "profile: owner update" on public.site_profile;
create policy "profile: owner update" on public.site_profile
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- 2.6 whispers：所有人可读，只有站长能贴 / 改 / 撕
drop policy if exists "whispers: public read" on public.whispers;
create policy "whispers: public read" on public.whispers
  for select using (true);

drop policy if exists "whispers: owner insert" on public.whispers;
create policy "whispers: owner insert" on public.whispers
  for insert to authenticated with check (public.is_owner());

drop policy if exists "whispers: owner update" on public.whispers;
create policy "whispers: owner update" on public.whispers
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "whispers: owner delete" on public.whispers;
create policy "whispers: owner delete" on public.whispers
  for delete to authenticated using (public.is_owner());

-- 2.7 gallery：所有人可读，只有站长能往相册里放 / 改说明 / 移走
drop policy if exists "gallery: public read" on public.gallery;
create policy "gallery: public read" on public.gallery
  for select using (true);

drop policy if exists "gallery: owner insert" on public.gallery;
create policy "gallery: owner insert" on public.gallery
  for insert to authenticated with check (public.is_owner());

drop policy if exists "gallery: owner update" on public.gallery;
create policy "gallery: owner update" on public.gallery
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "gallery: owner delete" on public.gallery;
create policy "gallery: owner delete" on public.gallery
  for delete to authenticated using (public.is_owner());

-- ---------------------------------------------------------------------------
-- 3. 表级权限（在 RLS 之外再加一层最小权限）
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

revoke all on public.admins from anon, authenticated;

grant select on public.posts, public.comments, public.notes, public.reactions, public.site_profile,
  public.whispers, public.gallery
  to anon, authenticated;

grant insert, update, delete on public.posts to authenticated;
grant insert on public.comments, public.notes, public.reactions to anon, authenticated;
grant delete on public.comments, public.notes, public.reactions to authenticated;
grant insert, update on public.site_profile to authenticated;
grant insert, update, delete on public.whispers, public.gallery to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Realtime：把 7 张表加入 supabase_realtime 发布
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['posts', 'comments', 'notes', 'reactions', 'site_profile', 'whispers', 'gallery'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Storage：照片桶「photos」
--    同时收纳：动态里的照片 / 动图 / 视频（posts/…）、配乐音频（music/…）、
--    相册文件（gallery/…）、站点头像（avatar/owner.jpg）。
--    上限 50MB；MIME 放开常见图片 / 动图 / 视频 / 音频。
--    注意：Supabase 免费的 Storage 单文件硬上限与套餐有关，超过时上传会返回错误，
--    前端会提示「这个文件太大了」。
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'photos', 'photos', true, 52428800,
  array[
    'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'video/mp4', 'video/webm', 'video/quicktime', 'video/ogg',
    'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/webm'
  ]
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos: public read" on storage.objects;
create policy "photos: public read" on storage.objects
  for select using (bucket_id = 'photos');

drop policy if exists "photos: owner upload" on storage.objects;
create policy "photos: owner upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and public.is_owner());

drop policy if exists "photos: owner update" on storage.objects;
create policy "photos: owner update" on storage.objects
  for update to authenticated using (bucket_id = 'photos' and public.is_owner())
  with check (bucket_id = 'photos' and public.is_owner());

drop policy if exists "photos: owner delete" on storage.objects;
create policy "photos: owner delete" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and public.is_owner());

-- ---------------------------------------------------------------------------
-- 6. 私密留言（给 OneDoi 写信 · letters）
--    只有站长和写信的那位访客本人能看到；不公开、不出现在留言墙。
--    不建任何表级 policy：所有读写都走下面的 security definer 函数，
--    这样 anon key 无法枚举 token，也读不到别人的信。
--    前端拿到的凭据：每台设备一份随机 token（l-xxxx），只存在本机。
-- ---------------------------------------------------------------------------
create table if not exists public.letters (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default '匿名' check (char_length(btrim(name)) between 1 and 40),
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  contact    text not null default '' check (char_length(contact) <= 120),
  token      text not null check (char_length(token) between 16 and 80),
  reply      text not null default '',
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists letters_token_idx on public.letters (token, created_at desc);
create index if not exists letters_created_idx on public.letters (created_at desc);

alter table public.letters enable row level security;
-- 不给 anon / authenticated 任何表权限，也不建 policy：只能经下面的函数访问
revoke all on public.letters from anon, authenticated;
grant all on public.letters to service_role;

-- 6.1 访客寄出一封私密留言
create or replace function public.send_letter(p_name text, p_body text, p_contact text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if p_token is null or char_length(p_token) < 16 then raise exception '缺少访客标识'; end if;
  if p_body is null or char_length(btrim(p_body)) < 1 then raise exception '留言内容不能为空'; end if;
  insert into public.letters(name, body, contact, token)
  values (coalesce(nullif(btrim(p_name), ''), '匿名'), btrim(p_body), coalesce(btrim(p_contact), ''), p_token)
  returning id, name, body, contact, reply, created_at into r;
  return jsonb_build_object('id', r.id, 'name', r.name, 'body', r.body, 'contact', r.contact, 'reply', r.reply, 'createdAt', r.created_at);
end $$;

-- 6.2 访客回看「我写过的信」（凭本机 token，看不到别人的）
create or replace function public.my_letters(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  if p_token is null or char_length(p_token) < 16 then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'body', l.body, 'contact', l.contact, 'reply', l.reply, 'repliedAt', l.replied_at, 'createdAt', l.created_at) order by l.created_at asc), '[]'::jsonb)
    into out from public.letters l where l.token = p_token;
  return out;
end $$;

-- 6.3 站长收件箱（不是站长直接 42501）
create or replace function public.owner_letters()
returns jsonb language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  if not public.is_owner() then raise exception '只有站长可以查看私密留言' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'body', l.body, 'contact', l.contact, 'reply', l.reply, 'repliedAt', l.replied_at, 'createdAt', l.created_at) order by l.created_at desc), '[]'::jsonb)
    into out from public.letters l;
  return out;
end $$;

-- 6.4 站长回信（传空字符串即撤回回信）
create or replace function public.reply_letter(p_id uuid, p_reply text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.is_owner() then raise exception '只有站长可以回信' using errcode = '42501'; end if;
  update public.letters
     set reply = coalesce(btrim(p_reply), ''),
         replied_at = case when length(coalesce(btrim(p_reply), '')) > 0 then now() else null end
   where id = p_id
   returning id, reply, replied_at into r;
  if r.id is null then raise exception '这封信不存在'; end if;
  return jsonb_build_object('id', r.id, 'reply', r.reply, 'repliedAt', r.replied_at);
end $$;

-- 6.5 站长删除私密留言
create or replace function public.delete_letter(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception '只有站长可以删除私密留言' using errcode = '42501'; end if;
  delete from public.letters where id = p_id;
end $$;

revoke all on function public.send_letter(text, text, text, text) from public;
revoke all on function public.my_letters(text) from public;
revoke all on function public.owner_letters() from public;
revoke all on function public.reply_letter(uuid, text) from public;
revoke all on function public.delete_letter(uuid) from public;
grant execute on function public.send_letter(text, text, text, text) to anon, authenticated;
grant execute on function public.my_letters(text) to anon, authenticated;
grant execute on function public.owner_letters() to anon, authenticated;
grant execute on function public.reply_letter(uuid, text) to anon, authenticated;
grant execute on function public.delete_letter(uuid) to anon, authenticated;

-- ============================================================================
--  执行完之后（必须手动做，SQL 无法替你创建登录账号）：
--
--  A. 关闭公开注册：Authentication → Sign In / Providers（或 User Signups）
--     → 关掉 “Allow new users to sign up”。（不然任何人都能注册账号，虽然进不了 admins、
--        写不了内容，但没必要开放。）
--
--  B. 创建站长账号：Authentication → Users → Add user → Create new user
--     填你的邮箱和密码，勾选 “Auto Confirm User”。不需要收验证邮件。
--
--  C. 把站长加入名单（把邮箱换成你自己的，然后去掉下面两行开头的 -- 再执行一次）：
--
--     insert into public.admins (user_id)
--     select id from auth.users where email = 'you@example.com'
--     on conflict do nothing;
--
--     可以用 select * from public.admins; 确认是否插入成功。
--
--  D. 去 Project Settings → API 复制 Project URL 和 anon public key，
--     填进站点根目录的 cloud-config.js（或部署后在 GitHub 网页直接改那个文件）。
-- ============================================================================
