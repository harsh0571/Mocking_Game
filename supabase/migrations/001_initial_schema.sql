-- =============================================================================
-- Daily Interactive Roast Story Game — Initial Schema
-- Migration: 001_initial_schema.sql
-- Tables: stories, choice_stats, player_runs, generation_jobs
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. stories — Published & draft Foldback story manifests
-- -----------------------------------------------------------------------------
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  premise text not null,
  thumbnail_url text,
  story_manifest jsonb not null,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  publish_date date,
  play_count bigint not null default 0 check (play_count >= 0),
  created_at timestamptz not null default now()
);

-- At most one published story per calendar day
create unique index if not exists stories_published_date_uidx
  on public.stories (publish_date)
  where status = 'published' and publish_date is not null;

create index if not exists stories_status_publish_date_idx
  on public.stories (status, publish_date desc);

-- -----------------------------------------------------------------------------
-- 2. choice_stats — Aggregated crowd pick counters per story/scene/option
-- -----------------------------------------------------------------------------
create table if not exists public.choice_stats (
  story_id uuid not null references public.stories(id) on delete cascade,
  scene_id text not null,
  option_id text not null,
  pick_count bigint not null default 0 check (pick_count >= 0),
  primary key (story_id, scene_id, option_id)
);

-- Supporting index for scene-level lookups (also covers FK cascades on story_id)
create index if not exists choice_stats_story_scene_idx
  on public.choice_stats (story_id, scene_id);

-- -----------------------------------------------------------------------------
-- 3. player_runs — Completed playthrough summaries for analytics
-- -----------------------------------------------------------------------------
create table if not exists public.player_runs (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  ending_archetype text,
  avg_decision_ms integer check (avg_decision_ms is null or avg_decision_ms >= 0),
  timeouts_count integer not null default 0 check (timeouts_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists player_runs_story_id_idx
  on public.player_runs (story_id);

create index if not exists player_runs_created_at_idx
  on public.player_runs (created_at desc);

-- -----------------------------------------------------------------------------
-- 4. generation_jobs — Phase 2 Python Offline Story Factory queue & cost log
-- -----------------------------------------------------------------------------
create table if not exists public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  seed_prompt text not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  story_id uuid references public.stories(id) on delete set null,
  error_log text,
  cost_usd numeric(10, 4) not null default 0 check (cost_usd >= 0),
  created_at timestamptz not null default now()
);

create index if not exists generation_jobs_story_id_idx
  on public.generation_jobs (story_id);

create index if not exists generation_jobs_status_created_idx
  on public.generation_jobs (status, created_at asc);

-- -----------------------------------------------------------------------------
-- Atomic increment RPC: public.increment_choice_stat
-- Upserts and atomically increments pick_count, returning all option counts
-- for the given story/scene in one round-trip.
-- -----------------------------------------------------------------------------
create or replace function public.increment_choice_stat(
  p_story_id uuid,
  p_scene_id text,
  p_option_id text
)
returns table (
  option_id text,
  pick_count bigint
)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.choice_stats (story_id, scene_id, option_id, pick_count)
  values (p_story_id, p_scene_id, p_option_id, 1)
  on conflict (story_id, scene_id, option_id)
  do update set
    pick_count = public.choice_stats.pick_count + 1;

  return query
  select cs.option_id, cs.pick_count
  from public.choice_stats cs
  where cs.story_id = p_story_id
    and cs.scene_id = p_scene_id;
end;
$$;

revoke execute on function public.increment_choice_stat(uuid, text, text) from public, anon, authenticated;
grant execute on function public.increment_choice_stat(uuid, text, text) to service_role;

-- -----------------------------------------------------------------------------
-- Row-Level Security (RLS) & Explicit Grants
-- Public clients (anon / authenticated) can read published stories & stats.
-- Writes and RPC increments run server-side (or from /factory) via service_role.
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

create policy "Public can read published stories"
  on public.stories
  for select
  to anon, authenticated
  using (status = 'published');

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
