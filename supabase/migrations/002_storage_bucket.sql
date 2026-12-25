-- =============================================================================
-- Daily Interactive Roast Story Game — Phase 2 Storage & Status Alignment
-- Migration: 002_storage_bucket.sql
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Create public 'story-assets' Supabase Storage bucket
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'story-assets',
  'story-assets',
  true,
  10485760, -- 10 MB per asset
  array['image/webp', 'image/png', 'image/jpeg', 'audio/mpeg', 'audio/mp3']
)
on conflict (id) do update set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read access for story-assets (writes restricted to service_role)
drop policy if exists "Public read access for story-assets" on storage.objects;
create policy "Public read access for story-assets"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'story-assets');

drop policy if exists "Service role full access for story-assets" on storage.objects;
create policy "Service role full access for story-assets"
  on storage.objects
  for all
  to service_role
  using (bucket_id = 'story-assets')
  with check (bucket_id = 'story-assets');

-- -----------------------------------------------------------------------------
-- 2. Align status enums to support Phase 2 uppercase statuses (DRAFT, LIVE,
--    ARCHIVED / QUEUED, RUNNING, COMPLETED, FAILED) while remaining compatible
--    with Phase 1 lowercase rows.
-- -----------------------------------------------------------------------------
alter table public.stories
  drop constraint if exists stories_status_check;

alter table public.stories
  add constraint stories_status_check
  check (status in ('DRAFT', 'LIVE', 'ARCHIVED', 'draft', 'scheduled', 'published', 'archived'));

alter table public.stories
  alter column status set default 'DRAFT';

create unique index if not exists stories_live_date_uidx
  on public.stories (publish_date)
  where status in ('LIVE', 'published') and publish_date is not null;

drop policy if exists "Public can read published stories" on public.stories;
create policy "Public can read published stories"
  on public.stories
  for select
  to anon, authenticated
  using (status in ('LIVE', 'published'));

drop policy if exists "Public can read choice stats for published stories" on public.choice_stats;
create policy "Public can read choice stats for published stories"
  on public.choice_stats
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.stories s
      where s.id = choice_stats.story_id
        and s.status in ('LIVE', 'published')
    )
  );

alter table public.generation_jobs
  drop constraint if exists generation_jobs_status_check;

alter table public.generation_jobs
  add constraint generation_jobs_status_check
  check (
    status in (
      'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED',
      'queued', 'running', 'succeeded', 'failed', 'cancelled'
    )
  );

alter table public.generation_jobs
  alter column status set default 'QUEUED';
