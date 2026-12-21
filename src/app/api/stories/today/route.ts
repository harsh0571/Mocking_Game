import { NextResponse } from "next/server";
import { MOCK_STORY } from "@/lib/mockStory";
import { supabase } from "@/lib/supabase";
import type {
  FoldbackStory,
  StoryRow,
  TodayStoryApiResponse,
} from "@/types/story";

export const dynamic = "force-dynamic";

function mapRowToStory(row: StoryRow): FoldbackStory {
  return {
    ...row.content_json,
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    synopsis: row.synopsis,
    publishDate: row.publish_date ?? row.content_json.publishDate,
    status: row.status,
    difficulty: row.difficulty,
    estimatedSeconds: row.estimated_seconds,
    coverImageUrl: row.cover_image_url ?? row.content_json.coverImageUrl ?? null,
    source: "supabase",
  };
}

export async function GET() {
  if (!supabase) {
    const payload: TodayStoryApiResponse = {
      story: MOCK_STORY,
      source: "mock",
      fallbackReason: "Supabase credentials are not configured; serving Phase 1 mock story.",
    };
    return NextResponse.json(payload, { status: 200 });
  }

  try {
    const todayIso = new Date().toISOString().slice(0, 10);

    // 1. Try exact match for today's published story
    const { data: todayRow, error: todayError } = await supabase
      .from("stories")
      .select("*")
      .eq("status", "published")
      .eq("publish_date", todayIso)
      .maybeSingle<StoryRow>();

    if (!todayError && todayRow) {
      const payload: TodayStoryApiResponse = {
        story: mapRowToStory(todayRow),
        source: "supabase",
      };
      return NextResponse.json(payload, { status: 200 });
    }

    // 2. Otherwise fall back to the most recent published story
    const { data: latestRow, error: latestError } = await supabase
      .from("stories")
      .select("*")
      .eq("status", "published")
      .order("publish_date", { ascending: false, nullsFirst: false })
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle<StoryRow>();

    if (!latestError && latestRow) {
      const payload: TodayStoryApiResponse = {
        story: mapRowToStory(latestRow),
        source: "supabase",
      };
      return NextResponse.json(payload, { status: 200 });
    }

    const payload: TodayStoryApiResponse = {
      story: MOCK_STORY,
      source: "mock",
      fallbackReason:
        todayError?.message ||
        latestError?.message ||
        "No published stories found in database; serving mock story.",
    };
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected database error";
    const payload: TodayStoryApiResponse = {
      story: MOCK_STORY,
      source: "mock",
      fallbackReason: `Fallback triggered: ${message}`,
    };
    return NextResponse.json(payload, { status: 200 });
  }
}
