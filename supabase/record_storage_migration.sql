-- Move shared app data from one growing JSON document into individual records.
-- Deploy the updated website and reload it on every device before running this
-- once in the Supabase SQL Editor. The legacy row is cleared after backfill.

begin;

create table if not exists public.app_data_records (
  state_key text not null,
  collection text not null,
  record_key text not null,
  payload jsonb not null default '{}'::jsonb,
  position integer not null default 0,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (state_key, collection, record_key)
);

create index if not exists app_data_records_sync_idx
  on public.app_data_records(state_key, updated_at);

alter table public.app_data_records enable row level security;

drop policy if exists "demo_records_read" on public.app_data_records;
create policy "demo_records_read" on public.app_data_records for select using (true);

drop policy if exists "demo_records_insert" on public.app_data_records;
create policy "demo_records_insert" on public.app_data_records for insert with check (true);

drop policy if exists "demo_records_update" on public.app_data_records;
create policy "demo_records_update" on public.app_data_records for update using (true) with check (true);

grant select, insert, update on public.app_data_records to anon, authenticated;

create or replace function public.app_record_key(
  p_collection text,
  p_payload jsonb,
  p_position integer,
  p_is_array boolean
) returns text
language sql
immutable
as $$
  select case
    when not p_is_array then '__singleton__'
    when jsonb_typeof(p_payload) = 'string' then p_payload #>> '{}'
    when p_payload ? 'id' then p_payload ->> 'id'
    when p_collection = 'sales' then coalesce(p_payload ->> 'inv', 'position:' || p_position::text)
    when p_collection = 'plans' then coalesce(p_payload ->> 'name', 'position:' || p_position::text)
    when p_collection = 'staff' then
      coalesce(p_payload ->> 'name', '') || '|' ||
      coalesce(p_payload ->> 'role', '') || '|' ||
      coalesce(p_payload ->> 'branch', '')
    when p_collection = 'payments' then
      coalesce(p_payload ->> 'ref', '') || '|' ||
      coalesce(p_payload ->> 'date', '') || '|' ||
      coalesce(p_payload ->> 'plan', '') || '|' ||
      coalesce(p_payload ->> 'amount', '')
    when p_collection = 'tickets' then
      coalesce(p_payload ->> 'subject', '') || '|' ||
      coalesce(p_payload ->> 'msg', '')
    else 'position:' || p_position::text
  end;
$$;

create or replace function public.prevent_app_record_resurrection()
returns trigger
language plpgsql
as $$
begin
  if old.deleted_at is not null and new.deleted_at is null then
    return null;
  end if;
  return new;
end;
$$;

create or replace function public.touch_app_record_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

drop trigger if exists app_record_no_resurrection on public.app_data_records;
create trigger app_record_no_resurrection
before update on public.app_data_records
for each row execute function public.prevent_app_record_resurrection();

drop trigger if exists app_record_touch_updated_at on public.app_data_records;
create trigger app_record_touch_updated_at
before insert or update on public.app_data_records
for each row execute function public.touch_app_record_timestamp();

with expanded as (
  select
    source_row.state_key,
    entry.collection,
    public.app_record_key(entry.collection, item.payload, item.ordinality::integer - 1, jsonb_typeof(entry.value) = 'array') as base_key,
    item.payload,
    item.ordinality::integer - 1 as position
  from public.app_state as source_row
  cross join lateral jsonb_each(source_row.payload) as entry(collection, value)
  cross join lateral jsonb_array_elements(
    case
      when jsonb_typeof(entry.value) = 'array' then entry.value
      else jsonb_build_array(entry.value)
    end
  ) with ordinality as item(payload, ordinality)
  where source_row.state_key = 'friends-bakery-live'
),
ranked as (
  select
    expanded.*,
    count(*) over (partition by state_key, collection, base_key) as duplicate_count,
    row_number() over (partition by state_key, collection, base_key order by position) as occurrence
  from expanded
)
insert into public.app_data_records(state_key, collection, record_key, payload, position)
select
  state_key,
  collection,
  base_key || case when duplicate_count > 1 then '#' || (occurrence - 1)::text else '' end,
  payload,
  position
from ranked
on conflict (state_key, collection, record_key) do nothing;

update public.app_state
set payload = '{}'::jsonb, updated_at = now()
where state_key = 'friends-bakery-live';

commit;
