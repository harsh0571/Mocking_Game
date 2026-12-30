"use client";

import { useCallback, useEffect, useRef } from "react";
import type { FoldbackStory, GamePhase, StoryScene } from "@/types/story";

interface UseAssetPreloaderOptions {
  story: FoldbackStory;
  currentScene: StoryScene;
  phase: GamePhase;
  enabled: boolean;
}

/**
 * Aggressive asset preloader for 0ms roast & scene transition latency.
 *
 * The moment Scene N enters NARRATING (or INTRO for Scene 1):
 * - Prefetches all 4 roast MP3s for Scene N (A, B, C, HIDDEN_TIMEOUT) + options read-aloud
 * - Prefetches Scene N+1's WebP image + narration MP3 + options MP3
 * - On the final scene, prefetches ending verdict images & MP3s
 */
export function useAssetPreloader({
  story,
  currentScene,
  phase,
  enabled,
}: UseAssetPreloaderOptions) {
  const warmedUrlsRef = useRef<Set<string>>(new Set());
  const audioCacheRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const warmAudio = useCallback((url: string | null | undefined) => {
    if (!url || typeof window === "undefined") return;
    if (warmedUrlsRef.current.has(url)) return;
    warmedUrlsRef.current.add(url);

    // Warm HTTP cache silently
    try {
      void fetch(url, { cache: "force-cache" }).catch(() => {
        // Ignore cross-origin or aborted prefetch
      });
    } catch {
      // Optional
    }

    // Prepare a ready-to-play HTMLAudioElement for instant 0ms playback
    try {
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = url;
      audio.load();
      audioCacheRef.current.set(url, audio);
    } catch {
      // Optional
    }
  }, []);

  const warmImage = useCallback((url: string | null | undefined) => {
    if (!url || typeof window === "undefined") return;
    if (warmedUrlsRef.current.has(url)) return;
    warmedUrlsRef.current.add(url);

    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      imageCacheRef.current.set(url, img);
    } catch {
      // Optional
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (phase !== "INTRO" && phase !== "NARRATING" && phase !== "DECIDING") {
      return;
    }

    // Always warm Scene N's full audio set (options + all 3 choice roasts + HIDDEN_TIMEOUT)
    warmImage(currentScene.imageUrl);
    warmAudio(currentScene.narration_audio_url ?? currentScene.audioUrl);
    warmAudio(currentScene.options_audio_url);
    for (const choice of currentScene.choices) {
      warmAudio(choice.roastAudioUrl);
    }
    warmAudio(currentScene.timeoutOutcome.roastAudioUrl);

    // Warm Scene N+1's WebP image & narration audio (and options audio)
    const nextId =
      currentScene.choices[0]?.nextSceneId ??
      story.scenes[currentScene.sceneNumber]?.id ??
      null;
    const nextScene = nextId
      ? story.scenes.find((s) => s.id === nextId)
      : story.scenes.find((s) => s.sceneNumber === currentScene.sceneNumber + 1);

    if (nextScene) {
      warmImage(nextScene.imageUrl);
      warmAudio(nextScene.narration_audio_url ?? nextScene.audioUrl);
      warmAudio(nextScene.options_audio_url);
    } else if (story.flawDiagnoses) {
      // Final scene — silently warm ending artwork & verdict clips
      Object.values(story.flawDiagnoses).forEach((diag) => {
        warmImage(diag.ending_image_url);
        warmAudio(diag.verdict_audio_url);
      });
    }
  }, [currentScene, enabled, phase, story, warmAudio, warmImage]);

  const getCachedAudio = useCallback((url: string): HTMLAudioElement | null => {
    return audioCacheRef.current.get(url) ?? null;
  }, []);

  // Clean up references only when unmounting the stage
  useEffect(() => {
    const audioMap = audioCacheRef.current;
    const imageMap = imageCacheRef.current;
    const warmedSet = warmedUrlsRef.current;
    return () => {
      audioMap.forEach((audio) => {
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
      });
      audioMap.clear();
      imageMap.clear();
      warmedSet.clear();
    };
  }, []);

  return { getCachedAudio };
}
