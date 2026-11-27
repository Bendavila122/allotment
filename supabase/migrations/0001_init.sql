-- Allotment: private gardens + public Explore feed.

-- 1. Seeds: each user's private businesses. Whole seed kept as JSON for fast iteration.
create table if not exists public.seeds (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists seeds_user_idx on public.seeds (user_id);
alter table public.seeds enable row level security;

create policy "Gardeners read their own seeds" on public.seeds
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Gardeners add their own seeds" on public.seeds
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Gardeners change their own seeds" on public.seeds
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Gardeners delete their own seeds" on public.seeds
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 2. Posts: the public face of a seed, shown on Explore. Only safe fields:
--    never notes, money or AI chats.
create table if not exists public.posts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  idea text not null default '' check (char_length(idea) <= 600),
  bed text not null default 'Other' check (char_length(bed) <= 30),
  stage text not null default 'seed' check (stage in ('seed','sprout','growing','blooming','harvest')),
  tasks_done int not null default 0 check (tasks_done >= 0),
  tasks_total int not null default 0 check (tasks_total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_feed_idx on public.posts (updated_at desc);
alter table public.posts enable row level security;

create policy "Anyone can browse Explore" on public.posts
  for select to anon, authenticated using (true);
create policy "Gardeners publish their own posts" on public.posts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Gardeners update their own posts" on public.posts
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Gardeners remove their own posts" on public.posts
  for delete to authenticated using ((select auth.uid()) = user_id);
