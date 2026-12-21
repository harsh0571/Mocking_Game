import { NextResponse } from "next/server";
import {
  computeCrowdBreakdown,
  getSceneById,
  MOCK_STORY,
} from "@/lib/mockStory";
import { getSupabaseAdminClient } from "@/lib/supabase";
import type {
  ChoiceApiRequest,
  ChoiceApiResponse,
  StoryRow,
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
  const elapsedMs =
    typeof body.elapsedMs === "number" && Number.isFinite(body.elapsedMs)
      ? Math.max(0, Math.min(60000, Math.round(body.elapsedMs)))
      : 0;

  if (!sceneId || !choiceId) {
    return NextResponse.json(
      { error: "Missing required fields: sceneId and choiceId." },
      { status: 400 }
    );
  }

  const adminClient = getSupabaseAdminClient();

  // Attempt live Supabase persistence when configured with a valid story UUID
  if (adminClient && isUuid(storyId) && storyId !== MOCK_STORY.id) {
    try {
      const { data: storyRow, error: storyErr } = await adminClient
        .from("stories")
        .select("id, content_json")
        .eq("id", storyId)
        .maybeSingle<Pick<StoryRow, "id" | "content_json">>();

      if (!storyErr && storyRow?.content_json) {
        const scene = getSceneById(storyRow.content_json, sceneId);
        if (!scene) {
          return NextResponse.json(
            { error: "Scene not found in story." },
            { status: 404 }
          );
        }

        const validChoice = scene.choices.some((c) => c.id === choiceId);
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
            p_choice_id: choiceId,
            p_timed_out: timedOut,
          }
        );

        // Best-effort append into player_runs telemetry table
        try {
          const { data: existingRun } = await adminClient
            .from("player_runs")
            .select("id, choices_json")
            .eq("story_id", storyId)
            .eq("session_id", sessionId)
            .eq("completed", false)
            .order("started_at", { ascending: false })
            .limit(1)
            .maybeSingle<{ id: string; choices_json: unknown[] }>();

          const entry = {
            sceneId,
            choiceId,
            timedOut,
            elapsedMs,
            recordedAt: new Date().toISOString(),
          };

          if (existingRun) {
            const nextChoices = Array.isArray(existingRun.choices_json)
              ? [...existingRun.choices_json, entry]
              : [entry];
            await adminClient
              .from("player_runs")
              .update({ choices_json: nextChoices })
              .eq("id", existingRun.id);
          } else {
            await adminClient.from("player_runs").insert({
              story_id: storyId,
              session_id: sessionId,
              choices_json: [entry],
            });
          }
        } catch {
          // Non-fatal telemetry error; crowd stats are still returned
        }

        if (!rpcErr && Array.isArray(statRows)) {
          const overrides: Record<string, number> = {};
          for (const row of statRows as Array<{
            choice_id: string;
            vote_count: number | string;
          }>) {
            overrides[row.choice_id] = Number(row.vote_count) || 0;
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

  // Mock fallback mode (Phase 1 zero-API-cost local play)
  const mockScene = getSceneById(MOCK_STORY, sceneId);
  if (!mockScene) {
    return NextResponse.json(
      { error: "Unknown sceneId for mock story." },
      { status: 404 }
    );
  }

  const validMockChoice = mockScene.choices.some((c) => c.id === choiceId);
  if (!validMockChoice) {
    return NextResponse.json(
      { error: "Unknown choiceId for mock scene." },
      { status: 404 }
    );
  }

  const clickedKey = getMockKey(MOCK_STORY.id, sceneId, choiceId);
  mockVoteRegistry.set(clickedKey, (mockVoteRegistry.get(clickedKey) ?? 0) + 1);

  const overrides: Record<string, number> = {};
  for (const choice of mockScene.choices) {
    const key = getMockKey(MOCK_STORY.id, sceneId, choice.id);
    overrides[choice.id] =
      choice.crowdSeedCount + (mockVoteRegistry.get(key) ?? 0);
  }

  const { totalVotes, crowd } = computeCrowdBreakdown(
    mockScene,
    choiceId,
    overrides,
    false
  );

  const response: ChoiceApiResponse = {
    storyId: storyId || MOCK_STORY.id,
    sceneId,
    selectedChoiceId: choiceId,
    timedOut,
    totalVotes,
    crowd,
    source: "mock",
  };

  return NextResponse.json(response, { status: 200 });
}
