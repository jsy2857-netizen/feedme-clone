-- Saved articles: a snapshot of a conversion result, owner-only access.

create table public.saved_articles (
  id uuid not null primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source text not null,
  title text not null default '',
  author text not null default '',
  markdown text not null,
  created_at timestamptz not null default now(),
  -- One saved article per user and source. Concurrent saves race on this index.
  constraint saved_articles_user_source_key unique (user_id, source)
);

-- Serves the newest-first list for one user.
create index saved_articles_user_created_idx
  on public.saved_articles (user_id, created_at desc);

alter table public.saved_articles enable row level security;

-- Clients can read, save and delete their own rows. Rows are snapshots: no update.
revoke all on table public.saved_articles from anon, authenticated;
grant select, insert, delete on table public.saved_articles to authenticated;

create policy "Users can read their own saved articles"
  on public.saved_articles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can save articles as themselves"
  on public.saved_articles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved articles"
  on public.saved_articles for delete
  to authenticated
  using ((select auth.uid()) = user_id);
