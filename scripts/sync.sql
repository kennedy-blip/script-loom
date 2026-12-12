-- Optional. Run once for a deployment that enables encrypted device pairing.
create table if not exists public.loom_packets (
  address text primary key check (address ~ '^[a-zA-Z0-9_-]{43}$'),
  version bigint not null check (version > 0),
  payload text not null check (length(payload) < 4000000)
);
alter table public.loom_packets enable row level security;
revoke all on public.loom_packets from anon, authenticated;
grant select, insert, update on public.loom_packets to service_role;
