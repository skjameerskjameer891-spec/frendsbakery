-- Public demo synchronization tables (no email/password login required)
-- For production multi-user isolation, replace public policies with authenticated business-member policies.

create table if not exists public.app_state (
  state_key text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_records (
  record_key text primary key,
  state_key text not null,
  customer_id text,
  name text,
  phone text,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists customer_records_state_idx on public.customer_records(state_key,updated_at desc);

alter table public.app_state enable row level security;
alter table public.customer_records enable row level security;

create policy "demo_app_state_read" on public.app_state for select using (true);
create policy "demo_app_state_write" on public.app_state for insert with check (true);
create policy "demo_app_state_update" on public.app_state for update using (true) with check (true);

create policy "demo_customer_read" on public.customer_records for select using (true);
create policy "demo_customer_write" on public.customer_records for insert with check (true);
create policy "demo_customer_update" on public.customer_records for update using (true) with check (true);
