-- ScriptMatrix initial schema.
-- Every table has row level security on; each policy ties rows to the signed-in user.
-- Billing columns on profiles can only be written by the Stripe webhook (service role).

create schema if not exists private;

-- Profiles: one row per auth user, created automatically on sign-up.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'creator', 'pro')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  subscription_status text,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);
-- No insert/update/delete policies: the trigger creates rows, the webhook updates billing fields.

-- Saved generations, synced across devices.
create table public.campaigns (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id text not null default '',
  title text not null default '',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index campaigns_user_updated_idx on public.campaigns (user_id, updated_at desc);
alter table public.campaigns enable row level security;

create policy "campaigns: read own" on public.campaigns
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "campaigns: insert own" on public.campaigns
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "campaigns: update own" on public.campaigns
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "campaigns: delete own" on public.campaigns
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Usage events: one row per full generation, counted per calendar month for plan limits.
create table public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'generation',
  created_at timestamptz not null default now()
);
create index usage_events_user_created_idx on public.usage_events (user_id, created_at desc);
alter table public.usage_events enable row level security;

create policy "usage: read own" on public.usage_events
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "usage: insert own" on public.usage_events
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Grants: signed-in users only. Anonymous visitors get nothing from the Data API.
revoke all on public.profiles, public.campaigns, public.usage_events from anon;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.campaigns to authenticated;
grant select, insert on public.usage_events to authenticated;

-- New-user trigger. Lives in a private schema so it is not callable through the Data API.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
