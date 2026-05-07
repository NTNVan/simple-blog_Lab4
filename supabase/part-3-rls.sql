-- Part 3: Row Level Security (RLS)
-- Source: bai-thuc-hanh-04 (Supabase + Next.js)
-- Run in Supabase Dashboard -> SQL Editor.

-- 3.2. Enable RLS
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;

-- 3.3. RLS policies: profiles
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
on public.profiles
for select
to anon, authenticated
using (true);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- 3.4. RLS policies: posts
drop policy if exists "Published posts are viewable by everyone" on public.posts;
create policy "Published posts are viewable by everyone"
on public.posts
for select
to anon, authenticated
using (status = 'published');

drop policy if exists "Authors can view all their own posts" on public.posts;
create policy "Authors can view all their own posts"
on public.posts
for select
to authenticated
using ((select auth.uid()) = author_id);

drop policy if exists "Authenticated users can create posts" on public.posts;
create policy "Authenticated users can create posts"
on public.posts
for insert
to authenticated
with check ((select auth.uid()) = author_id);

drop policy if exists "Authors can update their own posts" on public.posts;
create policy "Authors can update their own posts"
on public.posts
for update
to authenticated
using ((select auth.uid()) = author_id)
with check ((select auth.uid()) = author_id);

drop policy if exists "Authors can delete their own posts" on public.posts;
create policy "Authors can delete their own posts"
on public.posts
for delete
to authenticated
using ((select auth.uid()) = author_id);

-- 3.5. RLS policies: comments
drop policy if exists "Comments on published posts are viewable" on public.comments;
create policy "Comments on published posts are viewable"
on public.comments
for select
to anon, authenticated
using (
  exists (
    select 1 from public.posts
    where posts.id = comments.post_id
      and posts.status = 'published'
  )
);

drop policy if exists "Authenticated users can create comments" on public.comments;
create policy "Authenticated users can create comments"
on public.comments
for insert
to authenticated
with check ((select auth.uid()) = author_id);

drop policy if exists "Users can delete their own comments" on public.comments;
create policy "Users can delete their own comments"
on public.comments
for delete
to authenticated
using ((select auth.uid()) = author_id);

-- 3.6. Quick smoke test (optional): anonymous can only see published posts
-- set role anon;
-- select id, title, status from public.posts;
-- reset role;
