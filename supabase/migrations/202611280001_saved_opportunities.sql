create table public.saved_opportunities (
  user_id uuid not null references auth.users (id) on delete cascade,
  source_key text not null check (source_key ~ '^[0-9a-f]{64}$'),
  url text not null check (length(url) between 1 and 2048),
  title text not null check (length(title) between 1 and 520),
  category text not null check (category in (
    'scholarship', 'internship', 'research_support', 'competition', 'game_jam', 'hackathon', 'other', 'unknown'
  )),
  publisher text check (length(publisher) <= 240),
  deadline date,
  saved_at timestamptz not null default now(),
  primary key (user_id, source_key)
);

create index saved_opportunities_recent on public.saved_opportunities (user_id, saved_at desc);
alter table public.saved_opportunities enable row level security;
revoke all on public.saved_opportunities from public, anon, authenticated;
grant select, insert, delete on public.saved_opportunities to authenticated;

create policy "Read own saved opportunities" on public.saved_opportunities
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own saved opportunities" on public.saved_opportunities
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Delete own saved opportunities" on public.saved_opportunities
  for delete to authenticated using ((select auth.uid()) = user_id);
