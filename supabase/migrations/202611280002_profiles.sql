-- Optional student profile, search preferences and profile photo.
-- Every column is optional so existing accounts open with an empty profile.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  department text check (length(department) between 1 and 120),
  study_year text check (study_year in (
    'hazirlik', '1', '2', '3', '4', '5', '6', 'yuksek_lisans', 'doktora', 'mezun'
  )),
  interests text[] not null default '{}' check (
    cardinality(interests) <= 8 and length(array_to_string(interests, '')) <= 480
  ),
  opportunity_types text[] not null default '{}' check (
    opportunity_types <@ array['scholarship', 'internship', 'research_support', 'competition', 'game_jam', 'hackathon']::text[]
  ),
  suggestions_enabled boolean not null default true,
  hide_expired boolean not null default false,
  reduce_motion boolean not null default false,
  -- The photo is stored in the row because this project does not run Supabase Storage.
  avatar bytea check (octet_length(avatar) <= 1048576),
  avatar_type text check (avatar_type in ('image/jpeg', 'image/png', 'image/webp')),
  avatar_updated_at timestamptz,
  updated_at timestamptz not null default now(),
  check ((avatar is null) = (avatar_type is null))
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
