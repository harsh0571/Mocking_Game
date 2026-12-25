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
      .select("id, slug, title, premise, thumbnail_url, status, publish_date, play_count, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("generation_jobs")
      .select("id, seed_prompt, status, story_id, error_log, cost_usd, created_at")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  return NextResponse.json({
    supabaseConfigured: true,
    stories: (storiesRes.data ?? []) as Array<Omit<StoryRow, "story_manifest">>,
    jobs: (jobsRes.data ?? []) as GenerationJobRow[],
    error: storiesRes.error?.message || jobsRes.error?.message || null,
  });
}
