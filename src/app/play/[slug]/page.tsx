import { notFound } from "next/navigation";
import { GameStage } from "@/components/game/GameStage";
import { getLocalFactoryStoryBySlug } from "@/lib/localFactoryStories";
import { getStoryBySlug, MOCK_STORY } from "@/lib/mockStory";
import { getSupabaseAdminClient, supabase } from "@/lib/supabase";
import type { FoldbackStory, StoryRow } from "@/types/story";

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

async function loadStory(
  slug: string,
  preview: boolean
): Promise<FoldbackStory | null> {
  // Admin preview mode can load DRAFT / ARCHIVED rows via server-only admin client
  const client = preview ? getSupabaseAdminClient() ?? supabase : supabase;

  if (client) {
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      let query = client.from("stories").select("*");

      if (!preview) {
        query = query.in("status", ["LIVE", "published"]);
      }

      const { data: row } =
        slug === "today"
          ? await query
              .eq("publish_date", todayIso)
              .maybeSingle<StoryRow>()
          : await query.eq("slug", slug).maybeSingle<StoryRow>();

      if (row?.story_manifest) {
        return mapRowToStory(row);
      }

      // If /play/today has no exact date match, fall back to latest LIVE story
      if (slug === "today" && !preview) {
        const { data: latestRow } = await client
          .from("stories")
          .select("*")
          .in("status", ["LIVE", "published"])
          .order("publish_date", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle<StoryRow>();

        if (latestRow?.story_manifest) {
          return mapRowToStory(latestRow);
        }
      }
    } catch {
      // Fall through cleanly to local mock story
    }
  }

  if (slug === "today") {
    return MOCK_STORY;
  }
  return getStoryBySlug(slug) ?? getLocalFactoryStoryBySlug(slug);
}

export default async function PlayStoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const isPreview = preview === "true" || preview === "1";
  const story = await loadStory(slug, isPreview);

  if (!story) {
    notFound();
  }

  return <GameStage story={story} />;
}
