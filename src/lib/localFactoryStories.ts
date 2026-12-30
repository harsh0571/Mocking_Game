import fs from "node:fs";
import path from "node:path";
import { LOCAL_STORIES, type StoryLibraryCard } from "@/lib/mockStory";
import type { FoldbackStory } from "@/types/story";

const FACTORY_OUTPUT_DIR = path.join(process.cwd(), "factory", "output");
const SAFE_SLUG_RE = /^[a-z0-9-]+$/;

const BUILT_IN_SLUGS = new Set(LOCAL_STORIES.map((story) => story.slug));

function rewriteAssetUrl(
  slug: string,
  url: string | null | undefined
): string | null | undefined {
  if (!url) return url;
  if (url.startsWith("./")) {
    const filename = url.slice(2);
    if (filename && !filename.includes("/") && !filename.includes("\\")) {
      return `/api/local-assets/${encodeURIComponent(slug)}/${encodeURIComponent(filename)}`;
    }
  }
  return url;
}

function hydrateLocalAssetUrls(slug: string, story: FoldbackStory): FoldbackStory {
  const scenes = story.scenes.map((scene) => ({
    ...scene,
    imageUrl: rewriteAssetUrl(slug, scene.imageUrl),
    audioUrl: rewriteAssetUrl(slug, scene.audioUrl),
    narration_audio_url: rewriteAssetUrl(slug, scene.narration_audio_url),
    options_audio_url: rewriteAssetUrl(slug, scene.options_audio_url),
    choices: scene.choices.map((choice) => ({
      ...choice,
      roastAudioUrl: rewriteAssetUrl(slug, choice.roastAudioUrl),
    })) as typeof scene.choices,
    timeoutOutcome: {
      ...scene.timeoutOutcome,
      roastAudioUrl: rewriteAssetUrl(slug, scene.timeoutOutcome.roastAudioUrl),
    },
  }));

  const endingImages: FoldbackStory["endingImages"] = {};
  if (story.endingImages) {
    for (const [k, v] of Object.entries(story.endingImages)) {
      const rewritten = rewriteAssetUrl(slug, v);
      if (typeof rewritten === "string") {
        endingImages[k as keyof typeof endingImages] = rewritten;
      }
    }
  }

  const flawDiagnoses = story.flawDiagnoses
    ? Object.fromEntries(
        Object.entries(story.flawDiagnoses).map(([k, diag]) => [
          k,
          {
            ...diag,
            ending_image_url: rewriteAssetUrl(slug, diag.ending_image_url),
            verdict_audio_url: rewriteAssetUrl(slug, diag.verdict_audio_url),
          },
        ])
      )
    : undefined;

  return {
    ...story,
    slug,
    coverImageUrl: rewriteAssetUrl(slug, story.coverImageUrl),
    intro_audio_url: rewriteAssetUrl(slug, story.intro_audio_url),
    scenes,
    endingImages,
    flawDiagnoses: flawDiagnoses as FoldbackStory["flawDiagnoses"],
    source: "mock",
  };
}

export function getLocalFactoryStories(): FoldbackStory[] {
  if (process.env.NODE_ENV === "production") return [];
  if (!fs.existsSync(FACTORY_OUTPUT_DIR)) return [];

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(FACTORY_OUTPUT_DIR, { withFileTypes: true });
  } catch {
    return [];
  }

  const results: Array<{ story: FoldbackStory; mtimeMs: number }> = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    if (!SAFE_SLUG_RE.test(slug) || BUILT_IN_SLUGS.has(slug)) continue;

    const manifestPath = path.join(FACTORY_OUTPUT_DIR, slug, "manifest.json");
    if (!fs.existsSync(manifestPath)) continue;

    try {
      const stat = fs.statSync(manifestPath);
      const raw = JSON.parse(
        fs.readFileSync(manifestPath, "utf-8")
      ) as FoldbackStory;
      if (!raw?.scenes?.length) continue;
      results.push({
        story: hydrateLocalAssetUrls(slug, raw),
        mtimeMs: stat.mtimeMs,
      });
    } catch {
      // Skip malformed bundles gracefully
    }
  }

  results.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return results.map((item) => item.story);
}

export function getLocalFactoryStoryBySlug(slug: string): FoldbackStory | null {
  if (process.env.NODE_ENV === "production") return null;
  if (!SAFE_SLUG_RE.test(slug)) return null;
  const manifestPath = path.join(FACTORY_OUTPUT_DIR, slug, "manifest.json");
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const raw = JSON.parse(
      fs.readFileSync(manifestPath, "utf-8")
    ) as FoldbackStory;
    if (!raw?.scenes?.length) return null;
    return hydrateLocalAssetUrls(slug, raw);
  } catch {
    return null;
  }
}

export function getLocalFactoryStoryById(id: string): FoldbackStory | null {
  return getLocalFactoryStories().find((story) => story.id === id) ?? null;
}

export function getLocalFactoryLibraryCards(): StoryLibraryCard[] {
  if (process.env.NODE_ENV === "production") return [];
  const localStories = getLocalFactoryStories();
  return localStories.map((story, idx) => ({
    id: story.id,
    slug: story.slug,
    episodeNumber: 5 + idx,
    title: story.title,
    tagline: story.tagline,
    difficulty: story.difficulty,
    estimatedSeconds: story.estimatedSeconds,
    status: "playable",
    publishDate: story.publishDate,
    accentHex: "#FF5C77",
    sceneCount: story.scenes.length,
    coverImageUrl: story.coverImageUrl,
    voiceLabel:
      story.voiceLabel ??
      (story.brutality_tier === "16_SHARP"
        ? "16+ SHARP"
        : story.brutality_tier === "18_RAW"
          ? "18+ RAW"
          : "Local Draft"),
    personaLabel:
      story.personaLabel ??
      (story.narrator_persona_id
        ? story.narrator_persona_id.replace("_", " ")
        : undefined),
  }));
}
