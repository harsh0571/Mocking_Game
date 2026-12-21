import { notFound } from "next/navigation";
import { GameStage } from "@/components/game/GameStage";
import { getStoryBySlug, MOCK_STORY } from "@/lib/mockStory";
import { supabase } from "@/lib/supabase";
import type { FoldbackStory, StoryRow } from "@/types/story";

export const dynamic = "force-dynamic";

async function loadStory(slug: string): Promise<FoldbackStory | null> {
  if (supabase) {
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const query = supabase
        .from("stories")
        .select("*")
        .eq("status", "published");

      const { data: row } =
        slug === "today"
          ? await query
              .eq("publish_date", todayIso)
              .maybeSingle<StoryRow>()
          : await query.eq("slug", slug).maybeSingle<StoryRow>();

      if (row?.content_json) {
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
          coverImageUrl:
            row.cover_image_url ?? row.content_json.coverImageUrl ?? null,
          source: "supabase",
        };
      }
    } catch {
      // Fall through cleanly to local mock story
    }
  }

  if (slug === "today") {
    return MOCK_STORY;
  }
  return getStoryBySlug(slug);
}

export default async function PlayStoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const story = await loadStory(slug);

  if (!story) {
    notFound();
  }

  return <GameStage story={story} />;
}
