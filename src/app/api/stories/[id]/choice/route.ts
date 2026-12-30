import { NextResponse } from "next/server";
import { getLocalFactoryStoryById } from "@/lib/localFactoryStories";
import {
  computeCrowdBreakdown,
  getSceneById,
  getStoryById,
  MOCK_STORY,
} from "@/lib/mockStory";
import { getSupabaseAdminClient } from "@/lib/supabase";
import {
  HIDDEN_TIMEOUT_CHOICE_ID,
  type ChoiceApiRequest,
  type ChoiceApiResponse,
  type StoryRow,
} from "@/types/story";

export const dynamic = "force-dynamic";

/**
 * In-memory vote tally fallback for Phase 1 mock mode so repeated plays
 * in the same dev server process reflect real incremented crowd counts.
 */
const mockVoteRegistry = new Map<string, number>();

function getMockKey(storyId: string, sceneId: string, choiceId: string): string {
  return `${storyId}:${sceneId}:${choiceId}`;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: storyId } = await context.params;

  let body: Partial<ChoiceApiRequest>;
  try {
    body = (await request.json()) as Partial<ChoiceApiRequest>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const sceneId = typeof body.sceneId === "string" ? body.sceneId.trim() : "";
  const choiceId =
    typeof body.choiceId === "string" ? body.choiceId.trim() : "";
  const sessionId =
    typeof body.sessionId === "string" && body.sessionId.trim()
      ? body.sessionId.trim().slice(0, 128)
      : "anonymous";
  const timedOut = Boolean(body.timedOut);
  const rawTimeTaken =
    typeof body.time_taken_ms === "number"
      ? body.time_taken_ms
      : body.elapsedMs;
  const elapsedMs =
    typeof rawTimeTaken === "number" && Number.isFinite(rawTimeTaken)
      ? Math.max(0, Math.min(60000, Math.round(rawTimeTaken)))
      : 0;

  if (!sceneId || !choiceId) {
    return NextResponse.json(
      { error: "Missing required fields: sceneId and choiceId." },
      { status: 400 }
    );
  }

  const adminClient = getSupabaseAdminClient();
  const localStory = getStoryById(storyId) ?? getLocalFactoryStoryById(storyId);

  // Attempt live Supabase persistence when configured with a non-local story UUID
  if (adminClient && isUuid(storyId) && !localStory) {
    try {
      const { data: storyRow, error: storyErr } = await adminClient
        .from("stories")
        .select("id, story_manifest")
        .eq("id", storyId)
        .maybeSingle<Pick<StoryRow, "id" | "story_manifest">>();

      if (!storyErr && storyRow?.story_manifest) {
        const scene = getSceneById(storyRow.story_manifest, sceneId);
        if (!scene) {
          return NextResponse.json(
            { error: "Scene not found in story." },
            { status: 404 }
          );
        }

        const validChoice =
          choiceId === HIDDEN_TIMEOUT_CHOICE_ID ||
          scene.choices.some((c) => c.id === choiceId);
        if (!validChoice) {
          return NextResponse.json(
            { error: "Choice not found in scene." },
            { status: 404 }
          );
        }

        const { data: statRows, error: rpcErr } = await adminClient.rpc(
          "increment_choice_stat",
          {
            p_story_id: storyId,
            p_scene_id: sceneId,
            p_option_id: choiceId,
          }
        );

        if (!rpcErr && Array.isArray(statRows)) {
          const overrides: Record<string, number> = {};
          for (const row of statRows as Array<{
            option_id: string;
            pick_count: number | string;
          }>) {
            overrides[row.option_id] = Number(row.pick_count) || 0;
          }

          const { totalVotes, crowd } = computeCrowdBreakdown(
            scene,
            choiceId,
            overrides,
            false
          );

          const response: ChoiceApiResponse = {
            storyId,
            sceneId,
            selectedChoiceId: choiceId,
            timedOut,
            totalVotes,
            crowd,
            source: "supabase",
          };
          return NextResponse.json(response, { status: 200 });
        }
      }
    } catch {
      // Gracefully fall back to mock stats below
    }
  }

  // Mock fallback mode (local asset-backed stories with zero-API-cost play)
  const mockStory = localStory ?? MOCK_STORY;
  const mockScene = getSceneById(mockStory, sceneId);
  if (!mockScene) {
    return NextResponse.json(
      { error: "Unknown sceneId for mock story." },
      { status: 404 }
    );
  }

  const validMockChoice =
    choiceId === HIDDEN_TIMEOUT_CHOICE_ID ||
    mockScene.choices.some((c) => c.id === choiceId);
  if (!validMockChoice) {
    return NextResponse.json(
      { error: "Unknown choiceId for mock scene." },
      { status: 404 }
    );
  }

  const clickedKey = getMockKey(mockStory.id, sceneId, choiceId);
  mockVoteRegistry.set(clickedKey, (mockVoteRegistry.get(clickedKey) ?? 0) + 1);

  const overrides: Record<string, number> = {};
  for (const choice of mockScene.choices) {
    const key = getMockKey(mockStory.id, sceneId, choice.id);
    overrides[choice.id] =
      choice.crowdSeedCount + (mockVoteRegistry.get(key) ?? 0);
  }

  if (choiceId === HIDDEN_TIMEOUT_CHOICE_ID || timedOut) {
    const timeoutKey = getMockKey(
      mockStory.id,
      sceneId,
      HIDDEN_TIMEOUT_CHOICE_ID
    );
    overrides[HIDDEN_TIMEOUT_CHOICE_ID] =
      (mockScene.timeoutOutcome.crowdSeedCount ?? 120) +
      (mockVoteRegistry.get(timeoutKey) ?? 0);
  }

  const { totalVotes, crowd } = computeCrowdBreakdown(
    mockScene,
    choiceId,
    overrides,
    false
  );

  const response: ChoiceApiResponse = {
    storyId: storyId || mockStory.id,
    sceneId,
    selectedChoiceId: choiceId,
    timedOut,
    totalVotes,
    crowd,
    source: "mock",
  };

  return NextResponse.json(response, { status: 200 });
}
