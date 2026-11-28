create table public.firsat_reports (
  id uuid primary key,
  owner_hash text not null check (owner_hash ~ '^[a-f0-9]{64}$'),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  report jsonb not null,
  checked_at timestamptz not null,
  devnet_signature text unique,
  devnet_signer text,
  devnet_recorded_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.firsat_reports enable row level security;
revoke all on public.firsat_reports from public, anon, authenticated;
grant select, insert, update on public.firsat_reports to service_role;
