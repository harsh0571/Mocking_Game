-- =============================================================================
-- Daily Interactive Roast Story Game — Initial Schema (Phase 1)
-- Migration: 001_initial_schema.sql
-- Tables: stories, choice_stats, player_runs, generation_jobs
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Shared updated_at trigger helper
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. stories — Published & draft Foldback story bundles
-- -----------------------------------------------------------------------------
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  tagline text not null,
  synopsis text not null,
  publish_date date,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  is_featured boolean not null default false,
  difficulty text not null default 'brutal'
    check (difficulty in ('mild', 'sharp', 'brutal')),
  estimated_seconds integer not null default 120 check (estimated_seconds > 0),
  cover_image_url text,
  content_json jsonb not null,
  schema_version integer not null default 1 check (schema_version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

-- At most one published story per calendar day
create unique index if not exists stories_published_date_uidx
  on public.stories (publish_date)
  where status = 'published' and publish_date is not null;

create index if not exists stories_status_publish_date_idx
  on public.stories (status, publish_date desc);

create trigger stories_set_updated_at
  before update on public.stories
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. choice_stats — Aggregated crowd vote counters per story/scene/choice
-- -----------------------------------------------------------------------------
create table if not exists public.choice_stats (
  id bigint generated always as identity primary key,
  story_id uuid not null references public.stories(id) on delete cascade,
  scene_id text not null,
  choice_id text not null,
  vote_count bigint not null default 0 check (vote_count >= 0),
  timeout_count bigint not null default 0 check (timeout_count >= 0),
  updated_at timestamptz not null default now(),
  unique (story_id, scene_id, choice_id)
);

-- Index FK + fast scene stats lookups
create index if not exists choice_stats_story_id_idx
  on public.choice_stats (story_id);

create index if not exists choice_stats_story_scene_idx
  on public.choice_stats (story_id, scene_id);

create trigger choice_stats_set_updated_at
  before update on public.choice_stats
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. player_runs — Individual anonymous or authenticated playthrough telemetry
-- -----------------------------------------------------------------------------
create table if not exists public.player_runs (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  session_id text not null,
  choices_json jsonb not null default '[]'::jsonb,
  autopsy_archetype text,
  traits_json jsonb not null default '{}'::jsonb,
  completed boolean not null default false,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists player_runs_story_id_idx
  on public.player_runs (story_id);

create index if not exists player_runs_story_session_idx
  on public.player_runs (story_id, session_id);

create index if not exists player_runs_completed_at_idx
  on public.player_runs (completed_at desc)
  where completed = true;

-- -----------------------------------------------------------------------------
-- 4. generation_jobs — Phase 2 Python Offline Story Factory job queue
-- -----------------------------------------------------------------------------
create table if not exists public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  story_id uuid references public.stories(id) on delete set null,
  target_date date,
  job_type text not null
    check (job_type in ('full_story', 'script', 'audio', 'artwork', 'republish')),
  status text not null default 'queued'
    check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  provider_meta jsonb not null default '{}'::jsonb,
  prompt_payload jsonb not null default '{}'::jsonb,
  error_message text,
  attempts integer not null default 0 check (attempts >= 0),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists generation_jobs_story_id_idx
  on public.generation_jobs (story_id);

create index if not exists generation_jobs_status_created_idx
  on public.generation_jobs (status, created_at asc);

create trigger generation_jobs_set_updated_at
  before update on public.generation_jobs
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Atomic vote counter RPC (called exclusively by server-side API route)
-- -----------------------------------------------------------------------------
create or replace function public.increment_choice_stat(
  p_story_id uuid,
  p_scene_id text,
  p_choice_id text,
  p_timed_out boolean default false
)
returns table (
  choice_id text,
  vote_count bigint,
  timeout_count bigint
)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.choice_stats (story_id, scene_id, choice_id, vote_count, timeout_count)
  values (
    p_story_id,
    p_scene_id,
    p_choice_id,
    1,
    case when p_timed_out then 1 else 0 end
  )
  on conflict (story_id, scene_id, choice_id)
  do update set
    vote_count = public.choice_stats.vote_count + 1,
    timeout_count = public.choice_stats.timeout_count + (case when p_timed_out then 1 else 0 end),
    updated_at = pg_catalog.now();

  return query
  select cs.choice_id, cs.vote_count, cs.timeout_count
  from public.choice_stats cs
  where cs.story_id = p_story_id
    and cs.scene_id = p_scene_id;
end;
$$;

revoke execute on function public.increment_choice_stat(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.increment_choice_stat(uuid, text, text, boolean) to service_role;

-- -----------------------------------------------------------------------------
-- Row-Level Security (RLS) & Explicit Grants
-- Public clients (anon / authenticated) can read published stories and crowd stats.
-- Writes to choice_stats, player_runs, stories, and generation_jobs occur only
-- through server-side API routes or the Phase 2 Python worker using service_role.
-- -----------------------------------------------------------------------------
alter table public.stories enable row level security;
alter table public.choice_stats enable row level security;
alter table public.player_runs enable row level security;
alter table public.generation_jobs enable row level security;

revoke all on public.stories from public;
revoke all on public.choice_stats from public;
revoke all on public.player_runs from public;
revoke all on public.generation_jobs from public;

grant select on public.stories to anon, authenticated;
grant select on public.choice_stats to anon, authenticated;

grant all on public.stories to service_role;
grant all on public.choice_stats to service_role;
grant all on public.player_runs to service_role;
grant all on public.generation_jobs to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Read only published stories publicly
create policy "Public can read published stories"
  on public.stories
  for select
  to anon, authenticated
  using (status = 'published');

-- Read crowd percentages only for published stories
create policy "Public can read choice stats for published stories"
  on public.choice_stats
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.stories s
      where s.id = choice_stats.story_id
        and s.status = 'published'
    )
  );

-- Explicit deny-by-default for client access on player_runs & generation_jobs
-- (service_role bypasses RLS for API route logging and Phase 2 worker execution)
