-- FlowCraft Initial Database Schema (Supabase / PostgreSQL)
-- Safe to execute multiple times (idempotent) in the Supabase SQL Editor
-- or via `supabase db push`.
-- Full cloud synchronization is planned for the next phase.

-- Enable pgcrypto for gen_random_uuid() if not already enabled
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. Helper Trigger Function: Keep updated_at current on every UPDATE
-- =============================================================================
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.handle_updated_at() from public, anon, authenticated;

-- =============================================================================
-- 2. Profiles Table (1:1 with auth.users)
-- =============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_display_name_len check (char_length(display_name) <= 120)
);

drop trigger if exists on_profiles_updated on public.profiles;
create trigger on_profiles_updated
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Automatically create a profile row when a new auth user signs up.
-- Hardened SECURITY DEFINER with empty search_path and fully qualified objects.
-- Truncates display_name to 120 chars to prevent check constraint failures.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    pg_catalog.left(
      coalesce(
        nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'display_name'), ''),
        nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'name'), ''),
        nullif(pg_catalog.split_part(coalesce(new.email, ''), '@', 1), ''),
        'User'
      ),
      120
    ),
    coalesce(
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'avatar_url'), ''),
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'picture'), '')
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Idempotent backfill: create missing profile rows for users who signed up
-- (e.g. via Google OAuth) before this migration was executed.
insert into public.profiles (id, display_name, avatar_url)
select
  u.id,
  pg_catalog.left(
    coalesce(
      nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'display_name'), ''),
      nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'name'), ''),
      nullif(pg_catalog.split_part(coalesce(u.email, ''), '@', 1), ''),
      'User'
    ),
    120
  ) as display_name,
  coalesce(
    nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'picture'), '')
  ) as avatar_url
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

-- =============================================================================
-- 3. Workflows Table (User-owned diagram records)
-- =============================================================================
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Untitled Workflow',
  description text not null default '',
  nodes jsonb not null default '[]'::jsonb,
  edges jsonb not null default '[]'::jsonb,
  viewport jsonb not null default '{"x":0,"y":0,"zoom":1}'::jsonb,
  schema_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint workflows_name_nonempty check (char_length(trim(name)) between 1 and 120),
  constraint workflows_description_len check (char_length(description) <= 1000),
  constraint workflows_schema_version_positive check (schema_version >= 1),
  constraint workflows_nodes_is_array check (jsonb_typeof(nodes) = 'array'),
  constraint workflows_edges_is_array check (jsonb_typeof(edges) = 'array'),
  constraint workflows_viewport_is_object check (jsonb_typeof(viewport) = 'object')
);

drop trigger if exists on_workflows_updated on public.workflows;
create trigger on_workflows_updated
  before update on public.workflows
  for each row execute function public.handle_updated_at();

-- Indexes for fast dashboard listing & ownership lookups
create index if not exists idx_workflows_user_id
  on public.workflows (user_id);

create index if not exists idx_workflows_user_updated_at
  on public.workflows (user_id, updated_at desc);

create index if not exists idx_workflows_updated_at
  on public.workflows (updated_at desc);

-- =============================================================================
-- 4. Table Privileges (Least-Privilege Model)
-- Revoke access from PUBLIC and anon; grant only CRUD to authenticated.
-- =============================================================================
revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;

revoke all on table public.workflows from public, anon, authenticated;
grant select, insert, update, delete on table public.workflows to authenticated;

-- =============================================================================
-- 5. Row Level Security (RLS)
-- Restricted to authenticated role; users can only access their own records.
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.workflows enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles
  for delete
  to authenticated
  using ((select auth.uid()) = id);

-- Workflows policies
drop policy if exists "Users can view own workflows" on public.workflows;
create policy "Users can view own workflows"
  on public.workflows
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create own workflows" on public.workflows;
create policy "Users can create own workflows"
  on public.workflows
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own workflows" on public.workflows;
create policy "Users can update own workflows"
  on public.workflows
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own workflows" on public.workflows;
create policy "Users can delete own workflows"
  on public.workflows
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
