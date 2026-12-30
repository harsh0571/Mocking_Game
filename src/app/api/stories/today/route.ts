import { NextResponse } from "next/server";
import { VOICE_NOTE_STORY } from "@/lib/mockStory";
import { supabase } from "@/lib/supabase";
import type {
  FoldbackStory,
  StoryRow,
  TodayStoryApiResponse,
} from "@/types/story";

export const dynamic = "force-dynamic";

function mapRowToStory(row: StoryRow): FoldbackStory {
  const manifest = row.story_manifest;
  return {
    ...manifest,
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: manifest.tagline ?? row.premise,
    synopsis: row.premise,
    publishDate: row.publish_date ?? manifest.publishDate,
    status: row.status,
    coverImageUrl: row.thumbnail_url ?? manifest.coverImageUrl ?? null,
    source: "supabase",
  };
}

export async function GET() {
  if (!supabase) {
    const payload: TodayStoryApiResponse = {
      story: VOICE_NOTE_STORY,
      source: "mock",
      fallbackReason: "Supabase credentials are not configured; serving featured launch episode.",
    };
    return NextResponse.json(payload, { status: 200 });
  }

  try {
    const todayIso = new Date().toISOString().slice(0, 10);

    // 1. Try exact match for today's LIVE (or legacy published) story
    const { data: todayRow, error: todayError } = await supabase
      .from("stories")
      .select("*")
      .in("status", ["LIVE", "published"])
      .eq("publish_date", todayIso)
      .maybeSingle<StoryRow>();

    if (!todayError && todayRow) {
      const payload: TodayStoryApiResponse = {
        story: mapRowToStory(todayRow),
        source: "supabase",
      };
      return NextResponse.json(payload, { status: 200 });
    }

    // 2. Otherwise fall back to the most recent LIVE story
    const { data: latestRow, error: latestError } = await supabase
      .from("stories")
      .select("*")
      .in("status", ["LIVE", "published"])
      .order("publish_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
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
      story: VOICE_NOTE_STORY,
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
      story: VOICE_NOTE_STORY,
      source: "mock",
      fallbackReason: `Fallback triggered: ${message}`,
    };
    return NextResponse.json(payload, { status: 200 });
  }
}
