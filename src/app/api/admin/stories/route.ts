import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase";
import type { GenerationJobRow, StoryRow } from "@/types/story";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({
      supabaseConfigured: false,
      stories: [],
      jobs: [],
    });
  }

  const [storiesRes, jobsRes] = await Promise.all([
    admin
      .from("stories")
      .select(
        "id, slug, title, premise, thumbnail_url, status, publish_date, play_count, created_at, story_manifest"
      )
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("generation_jobs")
      .select("id, seed_prompt, status, story_id, error_log, cost_usd, created_at")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const stories = ((storiesRes.data ?? []) as Array<StoryRow>).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    premise: row.premise,
    thumbnail_url: row.thumbnail_url,
    status: row.status,
    publish_date: row.publish_date,
    play_count: row.play_count,
    created_at: row.created_at,
    brutality_tier: row.story_manifest?.brutality_tier ?? null,
    voiceLabel: row.story_manifest?.voiceLabel ?? null,
    narrator_persona_id: row.story_manifest?.narrator_persona_id ?? null,
    personaLabel: row.story_manifest?.personaLabel ?? null,
  }));

  return NextResponse.json({
    supabaseConfigured: true,
    stories,
    jobs: (jobsRes.data ?? []) as GenerationJobRow[],
    error: storiesRes.error?.message || jobsRes.error?.message || null,
  });
}
