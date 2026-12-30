"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  FastForward,
  Flame,
  MessageSquareWarning,
  Play,
  RotateCcw,
  Scissors,
  TimerOff,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AutopsyCard } from "@/components/game/AutopsyCard";
import { ChoiceButtons } from "@/components/game/ChoiceButtons";
import { CountdownBar } from "@/components/game/CountdownBar";
import { NarratorHUD } from "@/components/game/NarratorHUD";
import { NarratorRobot } from "@/components/game/NarratorRobot";
import { useAssetPreloader } from "@/hooks/useAssetPreloader";
import { audioEngine } from "@/lib/audioEngine";
import {
  isEpisodeOfficiallyCompleted,
  recordOfficialCompletion,
} from "@/lib/playerStorage";
import {
  calculateFlawDiagnosis,
  computeCrowdBreakdown,
  formatCrowdStatBadge,
  getSceneById,
  INITIAL_FLAW_PROFILE,
  INITIAL_NARRATOR_PATIENCE,
  mergeFlawProfile,
  PATIENCE_DROP_NORMAL,
  PATIENCE_DROP_TIMEOUT,
} from "@/lib/mockStory";
import {
  HIDDEN_TIMEOUT_CHOICE_ID,
  type ChoiceApiResponse,
  type CrowdBreakdownItem,
  type FlawKey,
  type FlawProfile,
  type FoldbackStory,
  type GamePhase,
  type RecordedDecision,
  type SceneSabotageType,
  type StoryChoice,
  type StoryScene,
} from "@/types/story";

interface GameStageProps {
  story: FoldbackStory;
}

interface RoastSnapshot {
  choiceId: string;
  selectedLabel: string;
  flaw: FlawKey;
  timedOut: boolean;
  timeTakenMs: number;
  patienceDelta: number;
  roastTitle: string;
  roastResponse: string;
  roastSetup?: string | null;
  roastPunchline?: string | null;
  vocalDelivery?: string | null;
  roastAudioUrl?: string | null;
  voiceEmotion?: string | null;
  consequenceSnippet: string;
  crowdStatBadge: string;
  crowd: CrowdBreakdownItem[];
  totalVotes: number;
  dataSource: "supabase" | "mock";
  nextSceneId: string | null;
}

const DEFAULT_HECKLES = [
  "Tick-tock, Einstein...",
  "Hands shaking already? Just click something.",
  "Your brain really buffered right in front of everybody.",
];

const INTERRUPT_TOASTS = [
  "Oh, cutting me off? Bold.",
  "Didn't even let me finish, huh?",
  "Impatient AND wrong.",
  "Fine, speedrun straight to your L.",
  "Rude. Hope you like this roast.",
];

function splitPunchline(text: string): { setup: string; punchline: string } {
  const trimmed = text.trim();
  if (!trimmed) return { setup: "", punchline: "" };
  const matches = trimmed.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
  if (!matches || matches.length <= 1) {
    return { setup: "", punchline: trimmed };
  }
  const last = matches[matches.length - 1].trim();
  const rest = matches.slice(0, -1).join("").trim();
  return { setup: rest, punchline: last };
}

const MOCK_AUTO_ADVANCE_DELAY_MS = 1400;
const TYPEWRITER_CHAR_INTERVAL_MS = 18;
const TRANSITION_DURATION_MS = 850;

const MOTIF_BG: Record<StoryScene["visualTheme"]["svgMotif"], string> = {
  vault: "#FFD93D",
  elevator: "#7CC4FF",
  livestream: "#C4B5FD",
};

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr-session";
  const key = "roast_game_session_id";
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const generated =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  window.sessionStorage.setItem(key, generated);
  return generated;
}

function SceneCinemaFrame({
  scene,
  kenBurnsActive,
  compactOnMobile = false,
  heightClass,
  hideBottomText = false,
  hideTopBadges = false,
  showFullImage = false,
}: {
  scene: StoryScene;
  kenBurnsActive: boolean;
  compactOnMobile?: boolean;
  heightClass?: string;
  hideBottomText?: boolean;
  hideTopBadges?: boolean;
  showFullImage?: boolean;
}) {
  const { visualTheme, imageUrl, title } = scene;
  const bgHex = MOTIF_BG[visualTheme.svgMotif] ?? "#FFD93D";

  return (
    <div
      className={`relative w-full overflow-hidden border-b-[3px] border-[#111111] ${
        showFullImage
          ? "flex items-center justify-center aspect-[5/3] max-h-[45vh]"
          : heightClass
            ? heightClass
            : compactOnMobile
              ? "h-32 sm:h-36"
              : "aspect-video"
      }`}
      style={{ backgroundColor: showFullImage && imageUrl ? "#111111" : bgHex }}
    >
      {/* Artwork layer — complete uncropped fit when narrating */}
      <div
        key={`${scene.id}-${kenBurnsActive && !showFullImage ? "kb" : "still"}`}
        className={`absolute inset-0 flex items-center justify-center ${
          kenBurnsActive && !showFullImage ? "ken-burns-zoom" : ""
        }`}
      >
        {imageUrl ? (
          // Phase 2 FLUX.2-flex 1280x768 artwork slot
          <img
            src={imageUrl}
            alt={title}
            className={
              showFullImage
                ? "h-full w-full object-contain"
                : "h-full w-full object-cover"
            }
          />
        ) : (
          <svg
            className="pointer-events-none h-full w-full"
            viewBox="0 0 1280 720"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id={`dots-${scene.id}`}
                width="36"
                height="36"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="18" cy="18" r="2.2" fill="rgba(17,17,17,0.14)" />
              </pattern>
            </defs>
            <rect width="1280" height="720" fill={`url(#dots-${scene.id})`} />

            {visualTheme.svgMotif === "vault" && (
              <g>
                <circle cx="145" cy="150" r="88" fill="#7CC4FF" stroke="#111111" strokeWidth="6" />
                <rect
                  x="170"
                  y="390"
                  width="130"
                  height="130"
                  rx="36"
                  transform="rotate(-14 235 455)"
                  fill="#4ADE80"
                  stroke="#111111"
                  strokeWidth="6"
                />
                <circle cx="1160" cy="560" r="92" fill="#C4B5FD" stroke="#111111" strokeWidth="6" />

                {/* Big playful vault */}
                <rect
                  x="670"
                  y="110"
                  width="420"
                  height="430"
                  rx="72"
                  fill="#FFFFFF"
                  stroke="#111111"
                  strokeWidth="8"
                />
                <circle cx="880" cy="325" r="150" fill="#FF5C77" stroke="#111111" strokeWidth="8" />
                <circle
                  cx="880"
                  cy="325"
                  r="102"
                  fill="#FFD93D"
                  stroke="#111111"
                  strokeWidth="7"
                  strokeDasharray="24 18"
                />
                <circle cx="880" cy="325" r="38" fill="#FFFFFF" stroke="#111111" strokeWidth="7" />
                <line x1="880" y1="228" x2="880" y2="286" stroke="#111111" strokeWidth="9" strokeLinecap="round" />
                <line x1="880" y1="364" x2="880" y2="422" stroke="#111111" strokeWidth="9" strokeLinecap="round" />
                <line x1="783" y1="325" x2="841" y2="325" stroke="#111111" strokeWidth="9" strokeLinecap="round" />
                <line x1="919" y1="325" x2="977" y2="325" stroke="#111111" strokeWidth="9" strokeLinecap="round" />
                {/* Key badge */}
                <rect x="1030" y="160" width="90" height="44" rx="22" fill="#FFA62B" stroke="#111111" strokeWidth="6" />
              </g>
            )}

            {visualTheme.svgMotif === "elevator" && (
              <g>
                <rect x="0" y="0" width="1280" height="720" fill="#7CC4FF" opacity="0.25" />
                <circle cx="150" cy="180" r="80" fill="#FFD93D" stroke="#111111" strokeWidth="6" />
                <circle cx="1150" cy="190" r="64" fill="#FF5C77" stroke="#111111" strokeWidth="6" />
                <rect x="750" y="0" width="28" height="720" fill="#FFFFFF" stroke="#111111" strokeWidth="6" />
                <rect x="1030" y="0" width="28" height="720" fill="#FFFFFF" stroke="#111111" strokeWidth="6" />
                <rect x="896" y="0" width="14" height="210" fill="#111111" />
                {/* Elevator car */}
                <rect
                  x="706"
                  y="180"
                  width="396"
                  height="340"
                  rx="48"
                  fill="#FFA62B"
                  stroke="#111111"
                  strokeWidth="8"
                />
                <rect x="746" y="220" width="150" height="260" rx="28" fill="#FFFFFF" stroke="#111111" strokeWidth="6" />
                <rect x="912" y="220" width="150" height="260" rx="28" fill="#FFFFFF" stroke="#111111" strokeWidth="6" />
                <rect x="820" y="128" width="168" height="44" rx="22" fill="#4ADE80" stroke="#111111" strokeWidth="6" />
                {/* Floor stripes */}
                <rect x="140" y="380" width="320" height="64" rx="32" fill="#C4B5FD" stroke="#111111" strokeWidth="6" />
              </g>
            )}

            {visualTheme.svgMotif === "livestream" && (
              <g>
                <polygon
                  points="910,0 560,720 1260,720"
                  fill="#FFD93D"
                  stroke="#111111"
                  strokeWidth="6"
                />
                <circle cx="910" cy="300" r="145" fill="#FFFFFF" stroke="#111111" strokeWidth="8" />
                <circle cx="910" cy="300" r="88" fill="#FF5C77" stroke="#111111" strokeWidth="8" />
                <circle cx="910" cy="300" r="36" fill="#111111" />
                <circle cx="882" cy="272" r="14" fill="#FFFFFF" />
                {/* Floating hearts / reactions */}
                <circle cx="190" cy="210" r="56" fill="#4ADE80" stroke="#111111" strokeWidth="6" />
                <rect
                  x="240"
                  y="350"
                  width="150"
                  height="74"
                  rx="37"
                  transform="rotate(-8 315 387)"
                  fill="#7CC4FF"
                  stroke="#111111"
                  strokeWidth="6"
                />
                <rect x="108" y="120" width="150" height="50" rx="25" fill="#FF5C77" stroke="#111111" strokeWidth="6" />
                <circle cx="138" cy="145" r="10" fill="#FFFFFF" />
              </g>
            )}
          </svg>
        )}
      </div>

      {/* Top HUD Badges */}
      {!hideTopBadges && (
        <div className="absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-2 sm:inset-x-5 sm:top-4">
          <span className="nb-pill inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111] sm:text-[11px]">
            <span
              className="h-2.5 w-2.5 rounded-full border border-[#111111] animate-pulse"
              style={{ backgroundColor: "#FF5C77" }}
            />
            {visualTheme.captionTag}
          </span>

          <span className="nb-pill rounded-full bg-[#111111] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FFD93D] sm:text-[11px]">
            {scene.timestampLabel}
          </span>
        </div>
      )}

      {/* Bottom Title Area */}
      {!hideBottomText && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 sm:inset-x-5 sm:bottom-4">
          <div className="inline-flex flex-col items-start gap-1.5">
            <span className="nb-pill rounded-full bg-[#111111] px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white sm:text-[11px]">
              Scene {scene.sceneNumber} · {scene.location}
            </span>
            <h2 className="nb-pill rounded-2xl bg-white px-3.5 py-1.5 font-display text-lg font-extrabold tracking-tight text-[#111111] sm:px-4 sm:py-1.5 sm:text-2xl">
              {title}
            </h2>
          </div>
        </div>
      )}
    </div>
  );
}

export function GameStage({ story }: GameStageProps) {
  // Audio-safety autoplay gate: single "Start Episode" click unlocks audio & timers
  const [hasStarted, setHasStarted] = useState(false);

  // Strict 5-state machine: NARRATING -> DECIDING -> ROASTING -> TRANSITIONING -> AUTOPSY_CARD
  const [phase, setPhase] = useState<GamePhase>("NARRATING");
  const [currentSceneId, setCurrentSceneId] = useState(story.entrySceneId);
  const [pendingNextSceneId, setPendingNextSceneId] = useState<string | null>(
    null
  );

  // Player psychological telemetry
  const [flawProfile, setFlawProfile] =
    useState<FlawProfile>(INITIAL_FLAW_PROFILE);
  const [narratorPatience, setNarratorPatience] = useState(
    INITIAL_NARRATOR_PATIENCE
  );
  const [decisions, setDecisions] = useState<RecordedDecision[]>([]);

  const [roastSnapshot, setRoastSnapshot] = useState<RoastSnapshot | null>(null);
  const [isPanic, setIsPanic] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [shakeActive, setShakeActive] = useState(false);

  // NARRATING state
  const [typedLength, setTypedLength] = useState(0);
  const [narrationComplete, setNarrationComplete] = useState(false);
  const [audioStatus, setAudioStatus] = useState<"idle" | "playing" | "mock">(
    "idle"
  );
  const [isReadingOptions, setIsReadingOptions] = useState(false);
  const [isSpeakingRoast, setIsSpeakingRoast] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [isReplayMode, setIsReplayMode] = useState(false);
  const [officialRunLocked, setOfficialRunLocked] = useState(false);
  const [buttonSwapActive, setButtonSwapActive] = useState(false);
  const [muteTrapped, setMuteTrapped] = useState(false);
  const [narratorToast, setNarratorToast] = useState<{
    text: string;
    tone: "interrupt" | "mute_trap" | "swap";
  } | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const audioOwnerRef = useRef<
    "NARRATING" | "OPTIONS" | "ROASTING" | "VERDICT" | null
  >(null);
  const soundEnabledRef = useRef(true);
  soundEnabledRef.current = soundEnabled;
  const toastTimerRef = useRef<number | null>(null);
  const muteTrapTimerRef = useRef<number | null>(null);
  const muteTrapTriggeredRef = useRef(false);
  const hasRecordedCompletionRef = useRef(false);

  // DECIDING sabotage states
  const [fakeEditActive, setFakeEditActive] = useState(false);
  const [heckleToast, setHeckleToast] = useState<string | null>(null);

  const decisionStartRef = useRef<number>(0);
  const transitionTimerRef = useRef<number | null>(null);
  const sessionIdRef = useRef<string>("init");

  useEffect(() => {
    sessionIdRef.current = getOrCreateSessionId();
    const alreadyDone = isEpisodeOfficiallyCompleted(story.slug);
    setIsReplayMode(alreadyDone);
    setOfficialRunLocked(alreadyDone);
    try {
      const savedName = window.sessionStorage.getItem("roast_game_player_name");
      if (savedName) setPlayerName(savedName);
    } catch {
      // sessionStorage optional
    }
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (muteTrapTimerRef.current !== null) {
        window.clearTimeout(muteTrapTimerRef.current);
      }
      audioEngine.stopAmbientBed();
    };
  }, [story.slug]);

  const showNarratorToast = useCallback(
    (text: string, tone: "interrupt" | "mute_trap" | "swap", durationMs = 2400) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setNarratorToast({ text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setNarratorToast(null);
        toastTimerRef.current = null;
      }, durationMs);
    },
    []
  );

  const stopNarrationAudio = useCallback(
    (onlyIfOwner?: "NARRATING" | "OPTIONS" | "ROASTING" | "VERDICT") => {
      if (onlyIfOwner && audioOwnerRef.current !== onlyIfOwner) {
        return;
      }
      if (audioElementRef.current) {
        audioElementRef.current.onended = null;
        audioElementRef.current.onerror = null;
        audioElementRef.current.pause();
        audioElementRef.current.currentTime = 0;
        audioElementRef.current = null;
      }
      audioOwnerRef.current = null;
      setIsSpeakingRoast(false);
    },
    []
  );

  const currentScene = useMemo(
    () => getSceneById(story, currentSceneId) ?? story.scenes[0],
    [story, currentSceneId]
  );

  const { getCachedAudio } = useAssetPreloader({
    story,
    currentScene,
    phase,
    enabled: hasStarted,
  });

  const playAudioClip = useCallback(
    (
      url: string | null | undefined,
      options?: {
        owner?: "NARRATING" | "OPTIONS" | "ROASTING" | "VERDICT";
        onStart?: () => void;
        onEnd?: () => void;
        onFallback?: () => void;
      }
    ) => {
      stopNarrationAudio();
      if (!url || !soundEnabledRef.current) {
        options?.onFallback?.();
        return null;
      }
      const cached = getCachedAudio(url);
      const audio =
        cached && cached.paused
          ? cached
          : new Audio(url);
      try {
        audio.currentTime = 0;
      } catch {
        // Seek optional before metadata loads
      }
      audioElementRef.current = audio;
      audioOwnerRef.current = options?.owner ?? null;
      audioEngine.attachAudioAnalyser(audio, url);
      audio.onended = () => {
        if (audioElementRef.current === audio) {
          audioElementRef.current = null;
          audioOwnerRef.current = null;
        }
        options?.onEnd?.();
      };
      audio.onerror = () => {
        if (audioElementRef.current === audio) {
          audioElementRef.current = null;
          audioOwnerRef.current = null;
        }
        options?.onFallback?.();
      };
      options?.onStart?.();
      audio.play().catch(() => {
        if (audioElementRef.current === audio) {
          audioElementRef.current = null;
          audioOwnerRef.current = null;
        }
        options?.onFallback?.();
      });
      return audio;
    },
    [getCachedAudio, stopNarrationAudio]
  );

  const nextTransitionScene = useMemo(
    () =>
      pendingNextSceneId ? getSceneById(story, pendingNextSceneId) ?? null : null,
    [story, pendingNextSceneId]
  );

  const fullNarrationText = useMemo(
    () => currentScene.narration.join(" "),
    [currentScene]
  );

  const sceneSabotage: SceneSabotageType = currentScene.ui_sabotage ?? "none";

  const baseTimerSeconds =
    currentScene.timer_seconds ?? currentScene.timerSeconds ?? 8;
  const effectiveTimerSeconds =
    sceneSabotage === "shrink_timer" ? 4 : baseTimerSeconds;

  const autopsyResult = useMemo(
    () => calculateFlawDiagnosis(flawProfile, decisions),
    [flawProfile, decisions]
  );

  const hydratedDiagnosis = useMemo(() => {
    const base = autopsyResult.diagnosis;
    return (
      story.flawDiagnoses?.[base.flaw] ?? {
        ...base,
        verdict_audio_url: null,
        ending_image_url: null,
      }
    );
  }, [autopsyResult.diagnosis, story.flawDiagnoses]);

  // Stop any active narration/roast/verdict audio on unmount
  useEffect(() => {
    return () => {
      stopNarrationAudio();
    };
  }, [stopNarrationAudio]);

  const triggerShake = useCallback(() => {
    setShakeActive(true);
    window.setTimeout(() => setShakeActive(false), 380);
  }, []);

  const cleanPlayerName = playerName.trim();

  // Short merged setup line shown inside Scene 1 (no separate bloated INTRO screen)
  const sceneOneSetup = useMemo(() => {
    const base = (story.tagline || story.synopsis || "").trim();
    if (!base) return "";
    return cleanPlayerName ? `${cleanPlayerName} — ${base}` : base;
  }, [cleanPlayerName, story.synopsis, story.tagline]);

  const handleStartEpisode = useCallback(() => {
    try {
      if (cleanPlayerName) {
        window.sessionStorage.setItem("roast_game_player_name", cleanPlayerName);
      } else {
        window.sessionStorage.removeItem("roast_game_player_name");
      }
    } catch {
      // sessionStorage optional
    }
    audioEngine.setMuted(!soundEnabledRef.current);
    audioEngine.unlock();
    audioEngine.startAmbientBed();
    audioEngine.playStartChime();
    hasRecordedCompletionRef.current = false;
    muteTrapTriggeredRef.current = false;
    setMuteTrapped(false);
    setCurrentSceneId(story.entrySceneId);
    setHasStarted(true);
    setPhase("NARRATING");
  }, [cleanPlayerName, story.entrySceneId]);

  const resetGame = useCallback(
    (forceReplay?: boolean) => {
      stopNarrationAudio();
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      if (muteTrapTimerRef.current !== null) {
        window.clearTimeout(muteTrapTimerRef.current);
        muteTrapTimerRef.current = null;
      }
      const alreadyDone = isEpisodeOfficiallyCompleted(story.slug);
      setIsReplayMode(forceReplay ?? alreadyDone);
      setOfficialRunLocked(alreadyDone);
      hasRecordedCompletionRef.current = false;
      muteTrapTriggeredRef.current = false;
      setMuteTrapped(false);
      setFlawProfile(INITIAL_FLAW_PROFILE);
      setNarratorPatience(INITIAL_NARRATOR_PATIENCE);
      setDecisions([]);
      setRoastSnapshot(null);
      setCurrentSceneId(story.entrySceneId);
      setPendingNextSceneId(null);
      setIsPanic(false);
      setIsReadingOptions(false);
      setFakeEditActive(false);
      setButtonSwapActive(false);
      setHeckleToast(null);
      setNarratorToast(null);
      setIsSubmitting(false);
      setHasStarted(true);
      audioEngine.startAmbientBed();
      setPhase("NARRATING");
    },
    [stopNarrationAudio, story.entrySceneId, story.slug]
  );

  const handleToggleMute = useCallback(() => {
    if (
      soundEnabled &&
      phase === "ROASTING" &&
      !muteTrapTriggeredRef.current
    ) {
      muteTrapTriggeredRef.current = true;
      setMuteTrapped(true);
      audioEngine.playMuteTrapBuzz();
      showNarratorToast(
        "Nice try. You're going to sit here and listen to what you did.",
        "mute_trap",
        2800
      );
      if (muteTrapTimerRef.current !== null) {
        window.clearTimeout(muteTrapTimerRef.current);
      }
      muteTrapTimerRef.current = window.setTimeout(() => {
        setMuteTrapped(false);
        muteTrapTimerRef.current = null;
      }, 1500);
      return;
    }
    setMuteTrapped(false);
    setSoundEnabled((prev) => !prev);
  }, [phase, showNarratorToast, soundEnabled]);

  // Sync mute state cleanly with Web Audio ambient bed & stop active clips
  useEffect(() => {
    audioEngine.setMuted(!soundEnabled);
    if (!soundEnabled) {
      stopNarrationAudio();
      if (isReadingOptions) {
        decisionStartRef.current = performance.now();
        setIsReadingOptions(false);
      }
    }
  }, [soundEnabled, stopNarrationAudio, isReadingOptions]);

  // Duck ambient bed slightly whenever narrator voice is speaking
  const isAnyVoicePlaying =
    soundEnabled &&
    ((phase === "NARRATING" && audioStatus === "playing") ||
      (phase === "DECIDING" && isReadingOptions) ||
      (phase === "ROASTING" && isSpeakingRoast));

  useEffect(() => {
    audioEngine.setAmbientDuck(isAnyVoicePlaying);
  }, [isAnyVoicePlaying]);

  const startDecisionCountdown = useCallback(() => {
    stopNarrationAudio();
    decisionStartRef.current = performance.now();
    setIsReadingOptions(false);
  }, [stopNarrationAudio]);

  const beginDecisionWindow = useCallback(() => {
    stopNarrationAudio();
    audioEngine.playDecisionBell();
    setIsPanic(false);
    setIsReadingOptions(false);
    setFakeEditActive(false);
    setButtonSwapActive(false);
    setHeckleToast(null);

    const optionsAudioUrl = currentScene.options_audio_url ?? null;
    if (optionsAudioUrl && soundEnabledRef.current) {
      // Beat 2: Narrate the prompt & options aloud — buttons STAY clickable to interrupt!
      setIsReadingOptions(true);
      decisionStartRef.current = performance.now();
      setPhase("DECIDING");
      playAudioClip(optionsAudioUrl, {
        owner: "OPTIONS",
        onEnd: () => {
          decisionStartRef.current = performance.now();
          setIsReadingOptions(false);
        },
        onFallback: () => {
          decisionStartRef.current = performance.now();
          setIsReadingOptions(false);
        },
      });
    } else {
      decisionStartRef.current = performance.now();
      setIsReadingOptions(false);
      setPhase("DECIDING");
    }
  }, [currentScene.options_audio_url, playAudioClip, stopNarrationAudio]);

  // NARRATING effect: waits for Start Episode click so browser autoplay is always safe
  useEffect(() => {
    if (!hasStarted || phase !== "NARRATING") {
      stopNarrationAudio("NARRATING");
      return;
    }

    setTypedLength(0);
    setNarrationComplete(false);

    const narrationUrl =
      currentScene.narration_audio_url ?? currentScene.audioUrl ?? null;

    let autoAdvanceTimer: number | null = null;
    let typeInterval: number | null = null;
    let audioEnded = false;
    let typingFinished = false;

    const scheduleMockAdvance = () => {
      if (autoAdvanceTimer !== null) return;
      autoAdvanceTimer = window.setTimeout(() => {
        beginDecisionWindow();
      }, MOCK_AUTO_ADVANCE_DELAY_MS);
    };

    typeInterval = window.setInterval(() => {
      setTypedLength((prev) => {
        if (prev >= fullNarrationText.length) {
          if (typeInterval !== null) {
            window.clearInterval(typeInterval);
            typeInterval = null;
          }
          typingFinished = true;
          setNarrationComplete(true);
          if (!narrationUrl || audioEnded) {
            scheduleMockAdvance();
          }
          return fullNarrationText.length;
        }
        return Math.min(fullNarrationText.length, prev + 2);
      });
    }, TYPEWRITER_CHAR_INTERVAL_MS);

    if (narrationUrl && soundEnabledRef.current) {
      playAudioClip(narrationUrl, {
        owner: "NARRATING",
        onStart: () => setAudioStatus("playing"),
        onEnd: () => {
          audioEnded = true;
          beginDecisionWindow();
        },
        onFallback: () => {
          audioEnded = true;
          setAudioStatus("mock");
          if (typingFinished) {
            scheduleMockAdvance();
          }
        },
      });
    } else {
      setAudioStatus("mock");
    }

    return () => {
      if (typeInterval !== null) window.clearInterval(typeInterval);
      if (autoAdvanceTimer !== null) window.clearTimeout(autoAdvanceTimer);
      stopNarrationAudio("NARRATING");
    };
  }, [
    hasStarted,
    phase,
    currentScene.id,
    currentScene.narration_audio_url,
    currentScene.audioUrl,
    fullNarrationText,
    beginDecisionWindow,
    playAudioClip,
    stopNarrationAudio,
  ]);

  const handlePanicChange = useCallback(
    (nowPanic: boolean) => {
      setIsPanic(nowPanic);
      if (nowPanic) {
        const base =
          currentScene.heckle_toast ??
          DEFAULT_HECKLES[
            (currentScene.sceneNumber - 1) % DEFAULT_HECKLES.length
          ];
        setHeckleToast(cleanPlayerName ? `${cleanPlayerName} — ${base}` : base);
      } else {
        setHeckleToast(null);
      }
    },
    [cleanPlayerName, currentScene.heckle_toast, currentScene.sceneNumber]
  );

  const handleFourSecondsLeft = useCallback(() => {
    if (sceneSabotage === "fake_edit") {
      setFakeEditActive(true);
      audioEngine.playFakeEditZap();
    } else if (sceneSabotage === "button_swap") {
      setButtonSwapActive(true);
      audioEngine.playButtonSwapWhoosh();
      showNarratorToast("Oops — moved the buttons. Good luck.", "swap", 1900);
    }
  }, [sceneSabotage, showNarratorToast]);

  const commitOutcome = useCallback(
    async (params: {
      choiceId: string;
      selectedLabel: string;
      archetype: RecordedDecision["archetype"];
      flaw: FlawKey;
      flawDelta: Partial<FlawProfile>;
      timedOut: boolean;
      interruptedRead?: boolean;
      roastTitle: string;
      roastResponse: string;
      roastSetup?: string | null;
      roastPunchline?: string | null;
      vocalDelivery?: string | null;
      roastAudioUrl?: string | null;
      voiceEmotion?: string | null;
      consequenceSnippet: string;
      nextSceneId: string | null;
      sabotageType: RecordedDecision["sabotageType"];
    }) => {
      if (isSubmitting) return;
      stopNarrationAudio();
      setIsReadingOptions(false);
      setIsSubmitting(true);
      setIsPanic(false);
      setHeckleToast(null);

      // Play interrupt SFX or standard choice/timeout audio immediately inside gesture
      if (params.timedOut) {
        audioEngine.playTimeoutBuzzer();
        triggerShake();
      } else if (params.interruptedRead) {
        audioEngine.playInterruptSfx();
      } else {
        audioEngine.playChoiceConfirm();
      }

      // Start roast voice immediately inside the click/timeout gesture (0ms lag via preloader cache)
      if (params.roastAudioUrl && soundEnabledRef.current) {
        playAudioClip(params.roastAudioUrl, {
          owner: "ROASTING",
          onStart: () => setIsSpeakingRoast(true),
          onEnd: () => setIsSpeakingRoast(false),
          onFallback: () => setIsSpeakingRoast(false),
        });
      }

      const timeTakenMs = params.timedOut
        ? effectiveTimerSeconds * 1000
        : params.interruptedRead
          ? Math.max(250, Math.round(performance.now() - decisionStartRef.current))
          : Math.max(0, Math.round(performance.now() - decisionStartRef.current));

      const patienceDrop = params.timedOut
        ? PATIENCE_DROP_TIMEOUT
        : PATIENCE_DROP_NORMAL;

      let stats = computeCrowdBreakdown(currentScene, params.choiceId);
      let dataSource: "supabase" | "mock" = story.source ?? "mock";

      // Only Official Runs write to Supabase choice_stats; Chaos Replay keeps live data clean
      if (!isReplayMode) {
        try {
          const res = await fetch(`/api/stories/${story.id}/choice`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sceneId: currentScene.id,
              choiceId: params.choiceId,
              sessionId: sessionIdRef.current,
              timedOut: params.timedOut,
              elapsedMs: timeTakenMs,
              time_taken_ms: timeTakenMs,
              storySlug: story.slug,
            }),
          });

          if (res.ok) {
            const data = (await res.json()) as ChoiceApiResponse;
            stats = {
              totalVotes: data.totalVotes,
              crowd: data.crowd,
            };
            dataSource = data.source;
          }
        } catch {
          // Fallback stats computed above
        }
      }

      const selectedStat = stats.crowd.find(
        (item) => item.choiceId === params.choiceId
      );
      const selectedPct = selectedStat?.percentage ?? 0;

      const crowdStatBadge = formatCrowdStatBadge(
        selectedPct,
        params.flaw,
        params.timedOut
      );

      const newDecision: RecordedDecision = {
        sceneId: currentScene.id,
        sceneNumber: currentScene.sceneNumber,
        sceneTitle: currentScene.title,
        choiceId: params.choiceId,
        choiceLabel: params.selectedLabel,
        archetype: params.archetype,
        flaw: params.flaw,
        timedOut: params.timedOut,
        elapsedMs: timeTakenMs,
        time_taken_ms: timeTakenMs,
        patienceDelta: -patienceDrop,
        roastTitle: params.roastTitle,
        crowdPercentage: selectedPct,
        sabotageType: params.sabotageType,
      };

      setFlawProfile((prev) => mergeFlawProfile(prev, params.flawDelta));
      setNarratorPatience((prev) => Math.max(0, prev - patienceDrop));
      setDecisions((prev) => [...prev, newDecision]);
      setRoastSnapshot({
        choiceId: params.choiceId,
        selectedLabel: params.selectedLabel,
        flaw: params.flaw,
        timedOut: params.timedOut,
        timeTakenMs,
        patienceDelta: -patienceDrop,
        roastTitle: params.roastTitle,
        roastResponse: params.roastResponse,
        roastSetup: params.roastSetup ?? null,
        roastPunchline: params.roastPunchline ?? null,
        vocalDelivery: params.vocalDelivery ?? null,
        roastAudioUrl: params.roastAudioUrl ?? null,
        voiceEmotion: params.voiceEmotion ?? null,
        consequenceSnippet: params.consequenceSnippet,
        crowdStatBadge,
        crowd: stats.crowd,
        totalVotes: stats.totalVotes,
        dataSource,
        nextSceneId: params.nextSceneId,
      });
      setPhase("ROASTING");
      setIsSubmitting(false);
    },
    [
      currentScene,
      effectiveTimerSeconds,
      isReplayMode,
      isSubmitting,
      playAudioClip,
      stopNarrationAudio,
      story.id,
      story.slug,
      story.source,
      triggerShake,
    ]
  );

  const handleSelectChoice = useCallback(
    (choice: StoryChoice) => {
      const interruptedRead = isReadingOptions;
      if (interruptedRead) {
        const line =
          INTERRUPT_TOASTS[
            Math.floor(Math.random() * INTERRUPT_TOASTS.length)
          ];
        showNarratorToast(line, "interrupt", 2500);
      }

      const wasFakeEdited =
        fakeEditActive &&
        sceneSabotage === "fake_edit" &&
        choice.id === currentScene.choices[1].id &&
        Boolean(currentScene.fake_edit_label);

      void commitOutcome({
        choiceId: choice.id,
        selectedLabel: wasFakeEdited
          ? currentScene.fake_edit_label!
          : choice.label,
        archetype: choice.archetype,
        flaw: choice.flaw,
        flawDelta: choice.flaw_delta ?? { [choice.flaw]: 25 },
        timedOut: false,
        interruptedRead,
        roastTitle: choice.roastTitle,
        roastResponse: choice.roastResponse,
        roastSetup: choice.roast_setup ?? null,
        roastPunchline: choice.roast_punchline ?? null,
        vocalDelivery: choice.vocal_delivery ?? null,
        roastAudioUrl: choice.roastAudioUrl ?? null,
        voiceEmotion: choice.voiceEmotion ?? null,
        consequenceSnippet: choice.consequenceSnippet,
        nextSceneId: choice.nextSceneId,
        sabotageType: choice.sabotage.type,
      });
    },
    [
      commitOutcome,
      currentScene,
      fakeEditActive,
      isReadingOptions,
      sceneSabotage,
      showNarratorToast,
    ]
  );

  // Trigger 4th Hidden Option: HIDDEN_TIMEOUT at 0.0s
  const handleTimerExpire = useCallback(() => {
    const fallback =
      currentScene.choices.find(
        (c) => c.id === currentScene.timeoutOutcome.fallbackChoiceId
      ) ?? currentScene.choices[0];

    void commitOutcome({
      choiceId: HIDDEN_TIMEOUT_CHOICE_ID,
      selectedLabel: "Froze Solid",
      archetype: "coward",
      flaw: currentScene.timeoutOutcome.flaw ?? "paralyzed",
      flawDelta: currentScene.timeoutOutcome.flaw_delta ?? { paralyzed: 35 },
      timedOut: true,
      roastTitle: currentScene.timeoutOutcome.roastTitle,
      roastResponse: currentScene.timeoutOutcome.roastResponse,
      roastSetup: currentScene.timeoutOutcome.roast_setup ?? null,
      roastPunchline: currentScene.timeoutOutcome.roast_punchline ?? null,
      vocalDelivery: currentScene.timeoutOutcome.vocal_delivery ?? "EXHAUSTED_SIGH",
      roastAudioUrl: currentScene.timeoutOutcome.roastAudioUrl ?? null,
      voiceEmotion: currentScene.timeoutOutcome.voiceEmotion ?? "disappointed",
      consequenceSnippet: currentScene.timeoutOutcome.consequenceSnippet,
      nextSceneId: fallback.nextSceneId,
      sabotageType: "none",
    });
  }, [commitOutcome, currentScene]);

  const handleTickAudio = useCallback((secondsLeft: number) => {
    audioEngine.playCountdownTick(secondsLeft);
  }, []);

  // Smooth TRANSITIONING crossfade between scenes or into AUTOPSY_CARD
  const beginTransition = useCallback(() => {
    stopNarrationAudio();
    setIsReadingOptions(false);
    const nextSceneId = roastSnapshot?.nextSceneId ?? null;
    const validNext =
      nextSceneId && getSceneById(story, nextSceneId) ? nextSceneId : null;

    setPendingNextSceneId(validNext);
    setFakeEditActive(false);
    setButtonSwapActive(false);
    setHeckleToast(null);
    setPhase("TRANSITIONING");

    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }

    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      if (validNext) {
        setCurrentSceneId(validNext);
        setRoastSnapshot(null);
        setPendingNextSceneId(null);
        setPhase("NARRATING");
      } else {
        audioEngine.playVerdictChord();
        audioEngine.stopAmbientBed();
        setPendingNextSceneId(null);
        setPhase("AUTOPSY_CARD");
      }
    }, TRANSITION_DURATION_MS);
  }, [roastSnapshot, stopNarrationAudio, story]);

  // Lock Official Run + daily streak + diagnosis stamp on FIRST completion
  useEffect(() => {
    if (!hasStarted || phase !== "AUTOPSY_CARD") return;
    if (hasRecordedCompletionRef.current) return;
    hasRecordedCompletionRef.current = true;

    if (!isReplayMode) {
      const { lockedNow } = recordOfficialCompletion({
        storyId: story.id,
        slug: story.slug,
        title: story.title,
        diagnosisFlaw: hydratedDiagnosis.flaw,
        diagnosisTitle: hydratedDiagnosis.diagnosisTitle,
        diagnosisCode: hydratedDiagnosis.diagnosisCode,
        avgDecisionTimeMs: autopsyResult.averageDecisionTimeMs,
        timeoutsCount: autopsyResult.totalTimeouts,
        narratorPatience,
      });
      if (lockedNow) {
        setOfficialRunLocked(true);
      }
    }
  }, [
    autopsyResult.averageDecisionTimeMs,
    autopsyResult.totalTimeouts,
    hasStarted,
    hydratedDiagnosis.diagnosisCode,
    hydratedDiagnosis.diagnosisTitle,
    hydratedDiagnosis.flaw,
    isReplayMode,
    narratorPatience,
    phase,
    story.id,
    story.slug,
    story.title,
  ]);

  // Play the current story's ending verdict voice once AUTOPSY_CARD renders
  useEffect(() => {
    if (!hasStarted || phase !== "AUTOPSY_CARD") return;
    const verdictUrl = hydratedDiagnosis.verdict_audio_url ?? null;
    if (verdictUrl && soundEnabled) {
      playAudioClip(verdictUrl, { owner: "VERDICT" });
    }
    return () => {
      stopNarrationAudio("VERDICT");
    };
  }, [
    hasStarted,
    phase,
    hydratedDiagnosis.verdict_audio_url,
    soundEnabled,
    playAudioClip,
    stopNarrationAudio,
  ]);

  // Keyboard advance for NARRATING / ROASTING
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target as HTMLElement | null;
      if (target && ["BUTTON", "A", "INPUT", "TEXTAREA"].includes(target.tagName)) {
        return;
      }
      if (!hasStarted) {
        event.preventDefault();
        handleStartEpisode();
      } else if (phase === "NARRATING") {
        event.preventDefault();
        beginDecisionWindow();
      } else if (phase === "ROASTING") {
        event.preventDefault();
        beginTransition();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    hasStarted,
    phase,
    handleStartEpisode,
    beginDecisionWindow,
    beginTransition,
  ]);

  const visibleNarration = fullNarrationText.slice(0, typedLength);
  const roastParts = roastSnapshot
    ? roastSnapshot.roastSetup && roastSnapshot.roastPunchline
      ? {
          setup: roastSnapshot.roastSetup,
          punchline: roastSnapshot.roastPunchline,
        }
      : splitPunchline(roastSnapshot.roastResponse)
    : { setup: "", punchline: "" };

  return (
    <div
      className={`relative min-h-[100dvh] overflow-x-clip pb-8 transition-colors duration-300 sm:pb-16 ${
        isPanic ? "nb-canvas-panic" : "nb-canvas"
      } ${shakeActive ? "animate-shake" : ""}`}
    >
      {/* Crimson viewport vignette pulse during last 3 seconds */}
      {isPanic && phase === "DECIDING" && (
        <div
          className="panic-vignette pointer-events-none fixed inset-0 z-20"
          aria-hidden="true"
        />
      )}

      {/* Floating Narrator Toast (Click-to-Interrupt / Mute Trap / Button Swap) */}
      {narratorToast && (
        <div
          className="toast-pop fixed bottom-5 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
          role="alert"
        >
          <div
            className={`nb-card-sm flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-[#111111] ${
              narratorToast.tone === "mute_trap"
                ? "bg-[#FF5C77]"
                : narratorToast.tone === "swap"
                  ? "bg-[#C4B5FD]"
                  : "bg-[#FFD93D]"
            }`}
          >
            <MessageSquareWarning
              className="h-4 w-4 shrink-0 text-[#111111]"
              strokeWidth={2.5}
            />
            <span className="font-mono text-xs font-extrabold leading-snug">
              {narratorToast.text}
            </span>
          </div>
        </div>
      )}

      {/* Top Broadcast Bar — distraction-free consumer gameplay HUD */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#111111] bg-[#FFFDF7]">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <Link
            href="/"
            className="nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#111111] hover:bg-[#FFD93D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.5} />
            <span className="hidden sm:inline">Library</span>
          </Link>

          {/* Clean Scene Progress Indicator with Neo-Brutalist Dots */}
          <div
            className="flex items-center gap-2.5 rounded-full border-[2.5px] border-[#111111] bg-[#FFF6E9] px-3.5 py-1.5"
            aria-label={
              phase === "AUTOPSY_CARD"
                ? "Run complete"
                : `Scene ${currentScene.sceneNumber} of ${story.scenes.length}`
            }
          >
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111] sm:text-[11px]">
              {phase === "AUTOPSY_CARD"
                ? "Autopsy"
                : `Scene ${currentScene.sceneNumber} / ${story.scenes.length}`}
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {story.scenes.map((scene) => {
                const isDone =
                  phase === "AUTOPSY_CARD" ||
                  scene.sceneNumber < currentScene.sceneNumber;
                const isCurrent =
                  hasStarted &&
                  phase !== "AUTOPSY_CARD" &&
                  scene.sceneNumber === currentScene.sceneNumber;
                return (
                  <span
                    key={scene.id}
                    className={`h-2.5 w-2.5 rounded-full border-[2px] border-[#111111] transition-all duration-300 ${
                      isDone
                        ? "bg-[#4ADE80]"
                        : isCurrent
                          ? isPanic
                            ? "scale-125 bg-[#FF5C77] animate-pulse"
                            : "scale-125 bg-[#FFD93D]"
                          : "bg-white"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
              className={`nb-btn-sm inline-flex h-8 w-8 items-center justify-center rounded-full text-[#111111] ${
                muteTrapped
                  ? "bg-[#FF5C77] animate-shake"
                  : "bg-white hover:bg-[#7CC4FF]"
              }`}
              title={
                muteTrapped
                  ? "Wait a second — face the roast!"
                  : soundEnabled
                    ? "Mute audio & SFX"
                    : "Enable audio & SFX"
              }
              aria-label={soundEnabled ? "Mute audio & SFX" : "Enable audio & SFX"}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" strokeWidth={2.5} />
              ) : (
                <VolumeX className="h-4 w-4 text-[#71717A]" strokeWidth={2.5} />
              )}
            </button>

            <button
              type="button"
              onClick={() => resetGame()}
              className="nb-btn-sm inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#111111] hover:bg-[#FFD93D]"
              title="Restart story"
              aria-label="Restart story"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-3 pt-3 sm:px-6 sm:pt-5">
        {/* Compact story title + replay/mobile state indicator */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="nb-pill rounded-full bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111] sm:text-[11px]">
              EP.{story.episodeNumber.toString().padStart(2, "0")} · {story.title}
            </span>
            {(story.personaLabel || story.narrator_persona_id) && (
              <span className="nb-pill rounded-full bg-[#FFD93D] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
                {story.personaLabel ??
                  story.narrator_persona_id?.replace("_", " ")}
              </span>
            )}
            {isReplayMode && (
              <span
                className="nb-pill rounded-full bg-[#C4B5FD] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111]"
                title="Chaos Replay active — crowd stats won't be polluted"
              >
                Replay Mode
              </span>
            )}
          </div>
        </div>

        {/* ================================================================
            AUDIO-SAFETY GATE: Single "Start Episode" Click
            Unlocks browser autoplay & timers before entering NARRATING.
        ================================================================ */}
        {!hasStarted && (
          <section className="phase-fade-in nb-card-lg overflow-hidden rounded-3xl bg-white">
            <div className="relative">
              <SceneCinemaFrame
                scene={story.scenes[0]}
                kenBurnsActive={false}
                heightClass="h-44 sm:h-64 md:h-auto md:aspect-video"
                hideBottomText
                hideTopBadges
              />
              <div className="hidden md:flex md:absolute md:inset-0 md:items-center md:justify-center md:bg-[#111111]/15 md:p-6">
                <div className="nb-card flex max-w-md flex-col items-center rounded-3xl bg-[#FFFDF7] p-7 text-center">
                  <span className="nb-pill mb-3 inline-flex -rotate-1 items-center gap-1.5 rounded-full bg-[#4ADE80] px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                    <Flame className="h-3.5 w-3.5" strokeWidth={2.5} />
                    Audio Ready · Instant Play
                  </span>
                  <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[#111111] lg:text-4xl">
                    {story.title}
                  </h1>
                  <p className="mt-2 text-sm font-medium leading-relaxed text-[#3F3F46] lg:text-base">
                    {story.tagline}
                  </p>
                  <div className="mt-4 w-full max-w-xs">
                    <label htmlFor="player-name-desktop" className="sr-only">
                      Your first name (optional)
                    </label>
                    <input
                      id="player-name-desktop"
                      type="text"
                      maxLength={24}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Your name (optional, for personal roasts)"
                      className="nb-input w-full rounded-xl px-3.5 py-2 text-center text-xs font-bold placeholder-[#71717A]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleStartEpisode}
                    className="nb-btn mt-4 inline-flex items-center gap-2.5 rounded-2xl bg-[#FF5C77] px-7 py-3.5 text-base font-extrabold text-[#111111] hover:bg-[#FF758F]"
                  >
                    <Play className="h-4 w-4 fill-[#111111]" strokeWidth={2} />
                    Start Episode
                  </button>
                </div>
              </div>
            </div>

            {/* Clean stacked card on mobile & narrow tablets so HUD never overlaps */}
            <div className="flex flex-col items-center bg-[#FFFDF7] px-5 py-6 text-center md:hidden">
              <span className="nb-pill mb-3 inline-flex -rotate-1 items-center gap-1.5 rounded-full bg-[#4ADE80] px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                <Flame className="h-3.5 w-3.5" strokeWidth={2.5} />
                Audio Ready · Instant Play
              </span>
              <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#111111] sm:text-3xl">
                {story.title}
              </h1>
              <p className="mt-2 max-w-md text-sm font-medium leading-relaxed text-[#3F3F46]">
                {story.tagline}
              </p>
              <div className="mt-4 w-full max-w-xs">
                <label htmlFor="player-name-mobile" className="sr-only">
                  Your first name (optional)
                </label>
                <input
                  id="player-name-mobile"
                  type="text"
                  maxLength={24}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Your name (optional, for personal roasts)"
                  className="nb-input w-full rounded-xl px-3.5 py-2 text-center text-xs font-bold placeholder-[#71717A]"
                />
              </div>
              <button
                type="button"
                onClick={handleStartEpisode}
                className="nb-btn mt-4 inline-flex items-center gap-2.5 rounded-2xl bg-[#FF5C77] px-7 py-3.5 text-base font-extrabold text-[#111111] hover:bg-[#FF758F]"
              >
                <Play className="h-4 w-4 fill-[#111111]" strokeWidth={2} />
                Start Episode
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-[#111111] bg-[#FFF6E9] px-5 py-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111] sm:px-6">
              <span>{story.scenes.length} Scenes · 8s Panic Timer</span>
              <span className="nb-pill rounded-full bg-[#FFD93D] px-3 py-0.5 text-[10px]">
                Narrator: {story.narratorPersona}
              </span>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 1: NARRATING (Merged short setup on Scene 1 + art + transcript)
        ================================================================ */}
        {hasStarted && phase === "NARRATING" && (
          <section className="phase-fade-in nb-card-lg overflow-hidden rounded-3xl bg-white">
            {/* Crisp Neo-Brutalist header strip ABOVE the image so artwork is 100% unobstructed */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-[#111111] bg-[#FFD93D] px-4 py-3 sm:px-6">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="nb-pill rounded-full bg-[#111111] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white sm:text-[11px]">
                  Scene {currentScene.sceneNumber}/{story.scenes.length}
                </span>
                <h2 className="truncate font-display text-lg font-extrabold tracking-tight text-[#111111] sm:text-xl">
                  {currentScene.title}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="nb-pill hidden rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111] sm:inline-flex">
                  {currentScene.location}
                </span>
                <span className="nb-pill rounded-full bg-[#111111] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FFD93D]">
                  {currentScene.timestampLabel}
                </span>
              </div>
            </div>

            {/* Complete, uncropped scene image (exact 1280x768 5:3 ratio, zero overlays) */}
            <SceneCinemaFrame
              scene={currentScene}
              kenBurnsActive={false}
              showFullImage
              hideTopBadges
              hideBottomText
            />

            {/* Clean full-width transcript box below frame — zero clipping on any viewport */}
            <div className="space-y-3 border-b-[3px] border-[#111111] bg-[#FFF6E9] px-5 py-3.5 sm:px-6 sm:py-4">
              <NarratorHUD
                patience={narratorPatience}
                isSpeaking={audioStatus === "playing"}
                muted={!soundEnabled}
                emotion={currentScene.voiceEmotion ?? currentScene.narratorMood}
                audioElementRef={audioElementRef}
                statusLabel={
                  audioStatus === "playing"
                    ? "Narrating Scene"
                    : narrationComplete
                      ? "Ready to Panic"
                      : "Live Transcript"
                }
              />

              {currentScene.sceneNumber === 1 && sceneOneSetup && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border-[2px] border-[#111111] bg-[#EDE9FE] px-3 py-1.5">
                  <span className="rounded-full border-[1.5px] border-[#111111] bg-[#C4B5FD] px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#111111]">
                    Setup
                  </span>
                  <p className="text-xs font-extrabold leading-snug text-[#111111] sm:text-sm">
                    {sceneOneSetup}
                  </p>
                </div>
              )}

              <p className="min-h-[3rem] text-sm font-semibold leading-relaxed text-[#111111] sm:text-base">
                {visibleNarration}
                <span
                  className="typewriter-caret ml-1 inline-block h-4 w-2 rounded-sm bg-[#FF5C77] align-middle"
                  aria-hidden="true"
                />
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="nb-pill inline-flex items-center gap-2 rounded-full bg-[#FFD93D] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                  <span className="h-2 w-2 rounded-full bg-[#111111] animate-pulse" />
                  {audioStatus === "playing"
                    ? "Narrating Scene"
                    : narrationComplete
                      ? "Auto-advancing..."
                      : "Live Transcript"}
                </span>
                <span className="hidden rounded-full border-[1.5px] border-[#111111] bg-[#EDE9FE] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111] sm:inline-flex">
                  {currentScene.voiceEmotion || currentScene.narratorMood}
                </span>
              </div>

              <button
                type="button"
                onClick={beginDecisionWindow}
                className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-[#4ADE80] px-6 py-2.5 text-sm font-extrabold text-[#111111] hover:bg-[#6EE7B7]"
              >
                <FastForward className="h-4 w-4" strokeWidth={2.5} />
                {narrationComplete ? "Continue" : "Skip / Continue"}
              </button>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 2: DECIDING (Countdown + Heckle Toast + UI Sabotage)
            Mobile-first compact layout fits frame + timer + 3 choices without scroll.
        ================================================================ */}
        {hasStarted && phase === "DECIDING" && (
          <section
            className={`phase-fade-in nb-card-lg relative overflow-hidden rounded-3xl transition-colors duration-200 ${
              isPanic ? "bg-[#FFF0F3]" : "bg-white"
            }`}
          >
            {heckleToast && (
              <div
                className="heckle-pop nb-card-sm absolute right-3 top-3 z-20 flex max-w-[260px] items-center gap-2 rounded-2xl bg-[#FFD93D] px-3.5 py-2.5 sm:right-5 sm:top-4 sm:max-w-xs"
                role="alert"
              >
                <MessageSquareWarning
                  className="h-4 w-4 shrink-0 text-[#111111]"
                  strokeWidth={2.5}
                />
                <span className="font-mono text-[11px] font-bold leading-snug text-[#111111] sm:text-xs">
                  {heckleToast}
                </span>
              </div>
            )}

            <SceneCinemaFrame
              scene={currentScene}
              kenBurnsActive={false}
              compactOnMobile
              hideTopBadges
            />

            <div className="space-y-3 p-4 sm:space-y-4 sm:p-6">
              {sceneSabotage === "shrink_timer" && (
                <div className="nb-panel flex items-start gap-2.5 rounded-2xl bg-[#FFA62B] px-3.5 py-2.5 text-xs text-[#111111] sm:px-4 sm:py-3 sm:text-sm">
                  <Scissors
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]"
                    strokeWidth={2.5}
                  />
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider sm:text-[11px]">
                      Timer Sabotaged · 8s → 4s
                    </span>
                    <p className="mt-0.5 font-bold leading-snug">
                      {currentScene.shrink_timer_banner ??
                        "Narrator override: You don't need 8 seconds to panic poorly. Here's 4."}
                    </p>
                  </div>
                </div>
              )}

              <CountdownBar
                durationSeconds={effectiveTimerSeconds}
                active={
                  phase === "DECIDING" && !isSubmitting && !isReadingOptions
                }
                wasShrunk={sceneSabotage === "shrink_timer"}
                isWaitingForAudio={isReadingOptions}
                onExpire={handleTimerExpire}
                onPanicChange={handlePanicChange}
                onFourSecondsLeft={handleFourSecondsLeft}
                onTickAudio={handleTickAudio}
              />

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <NarratorRobot
                      size="sm"
                      patience={narratorPatience}
                      isSpeaking={isReadingOptions}
                      muted={!soundEnabled}
                      emotion={
                        isPanic
                          ? "unhinged"
                          : currentScene.voiceEmotion ?? currentScene.narratorMood
                      }
                      audioElementRef={audioElementRef}
                    />
                    {!isReadingOptions && (
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252] sm:text-[11px]">
                        Make your call · Keys A / B / C
                      </p>
                    )}
                  </div>
                  {isReadingOptions && (
                    <button
                      type="button"
                      onClick={startDecisionCountdown}
                      className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#7CC4FF] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111] hover:bg-[#93D0FF]"
                    >
                      <FastForward className="h-2.5 w-2.5" strokeWidth={2.5} />
                      Skip Read
                    </button>
                  )}
                </div>
                <h3 className="font-display text-lg font-extrabold leading-snug text-[#111111] sm:text-2xl">
                  {currentScene.prompt}
                </h3>
              </div>

              <ChoiceButtons
                sceneId={currentScene.id}
                choices={currentScene.choices}
                disabled={isSubmitting}
                isPanic={isPanic}
                uiSabotage={sceneSabotage}
                fakeEditActive={fakeEditActive}
                fakeEditLabel={currentScene.fake_edit_label}
                buttonSwapActive={buttonSwapActive}
                onSelect={handleSelectChoice}
                onFakeConfirmShown={() => audioEngine.playMuteTrapBuzz()}
              />
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 3: ROASTING (Immediate Roast / HIDDEN_TIMEOUT + Stats)
        ================================================================ */}
        {hasStarted && phase === "ROASTING" && roastSnapshot && (
          <section className="phase-fade-in nb-card-lg overflow-hidden rounded-3xl bg-white">
            <div
              className={`border-b-[3px] border-[#111111] px-5 py-3 sm:px-6 ${
                roastSnapshot.timedOut ? "bg-[#FF5C77]" : "bg-[#FFD93D]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="nb-pill inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                  {roastSnapshot.timedOut ? (
                    <>
                      <TimerOff className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Froze Solid · Timed Out
                    </>
                  ) : (
                    <>
                      <Flame className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Narrator Roast
                    </>
                  )}
                </span>

                <div className="flex items-center gap-2 font-mono text-xs font-bold">
                  {roastSnapshot.roastAudioUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!soundEnabled) return;
                        playAudioClip(roastSnapshot.roastAudioUrl, {
                          onStart: () => setIsSpeakingRoast(true),
                          onEnd: () => setIsSpeakingRoast(false),
                          onFallback: () => setIsSpeakingRoast(false),
                        });
                      }}
                      className="nb-pill inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] uppercase text-[#111111] hover:bg-[#7CC4FF]"
                      title="Replay roast voice"
                    >
                      <Volume2
                        className={`h-3 w-3 ${isSpeakingRoast ? "animate-pulse" : ""}`}
                        strokeWidth={2.5}
                      />
                      {isSpeakingRoast ? "Speaking" : "Replay"}
                    </button>
                  )}
                  <span className="nb-pill rounded-full bg-[#111111] px-3 py-1 text-white">
                    Patience {roastSnapshot.patienceDelta}
                  </span>
                  <span className="nb-pill rounded-full bg-white px-2.5 py-1 tabular-nums text-[#111111]">
                    {(roastSnapshot.timeTakenMs / 1000).toFixed(2)}s
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 p-3.5 sm:p-4">
              <NarratorHUD
                patience={narratorPatience}
                isSpeaking={isSpeakingRoast}
                muted={!soundEnabled}
                emotion={roastSnapshot.voiceEmotion ?? currentScene.narratorMood}
                delivery={roastSnapshot.vocalDelivery}
                timedOut={roastSnapshot.timedOut}
                audioElementRef={audioElementRef}
                statusLabel={
                  isSpeakingRoast
                    ? "Delivering Roast"
                    : roastSnapshot.timedOut
                      ? "Disappointed Silence"
                      : "Judging You"
                }
              />

              <div className="space-y-1">
                {cleanPlayerName && (
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
                    Direct hit on {cleanPlayerName} · Own that click
                  </p>
                )}
                <h2 className="font-display text-xl font-extrabold leading-tight tracking-tight text-[#111111] sm:text-2xl">
                  {roastSnapshot.roastTitle}
                </h2>
                {/* Silent-mode subtitles: bold final punchline with crisp fade-in */}
                <p
                  key={`${currentScene.id}-${roastSnapshot.choiceId}`}
                  className="text-sm leading-snug text-[#27272A] sm:text-[15px]"
                >
                  {roastParts.setup && (
                    <span className="font-medium">{roastParts.setup} </span>
                  )}
                  <span className="punchline-fade-in inline font-extrabold text-[#111111]">
                    {roastParts.punchline}
                  </span>
                </p>
              </div>

              {/* Witty Crowd Stat Badge */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="nb-pill inline-flex items-center gap-1.5 rounded-full bg-[#7CC4FF] px-3.5 py-1 text-xs font-bold text-[#111111]">
                  <Users className="h-3.5 w-3.5" strokeWidth={2.5} />
                  {roastSnapshot.crowdStatBadge}
                </span>

                <span className="nb-pill rounded-full bg-[#C4B5FD] px-3 py-1 font-mono text-[11px] font-bold uppercase text-[#111111]">
                  Flaw + {roastSnapshot.flaw}
                </span>
              </div>

              {/* Inline Crowd % Reveal overlaid on the 3 locked choice buttons */}
              <div className="nb-panel rounded-2xl bg-[#FFF6E9] p-2.5 sm:p-3">
                <ChoiceButtons
                  sceneId={currentScene.id}
                  choices={currentScene.choices}
                  disabled
                  isPanic={false}
                  uiSabotage="none"
                  fakeEditActive={false}
                  mode="roasting"
                  crowdReveal={{
                    items: roastSnapshot.crowd,
                    selectedChoiceId: roastSnapshot.choiceId,
                    timedOut: roastSnapshot.timedOut,
                    totalVotes: roastSnapshot.totalVotes,
                    dataSource: roastSnapshot.dataSource,
                  }}
                  onSelect={() => {}}
                />
              </div>

              {/* Consequence bridge & Next CTA aligned compactly above the 800px fold */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                <div className="nb-panel min-w-0 flex-1 rounded-2xl bg-[#FFF3B8] px-3.5 py-2 text-xs font-semibold italic text-[#111111] sm:text-sm">
                  “{roastSnapshot.consequenceSnippet}”
                </div>
                <button
                  type="button"
                  onClick={beginTransition}
                  className="nb-btn inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#FF5C77] px-5 py-2.5 text-sm font-extrabold text-[#111111] hover:bg-[#FF758F]"
                >
                  {roastSnapshot.nextSceneId
                    ? "Next Scene"
                    : "View Psychological Autopsy"}
                  <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 4: TRANSITIONING (Smooth Crossfade to Next Scene)
        ================================================================ */}
        {hasStarted && phase === "TRANSITIONING" && (
          <section className="nb-card-lg flex aspect-video w-full items-center justify-center overflow-hidden rounded-3xl bg-[#FFD93D]">
            <div className="scene-crossfade space-y-3 px-6 text-center">
              <span className="nb-pill inline-block rounded-full bg-[#111111] px-4 py-1 font-mono text-xs font-bold uppercase tracking-wider text-[#FFD93D]">
                {nextTransitionScene
                  ? `Entering Scene ${nextTransitionScene.sceneNumber}`
                  : "Sealing Evidence File"}
              </span>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#111111] sm:text-5xl">
                {nextTransitionScene
                  ? nextTransitionScene.title
                  : "Compiling Autopsy..."}
              </h2>
              <p className="font-mono text-xs font-bold text-[#27272A]">
                {nextTransitionScene
                  ? nextTransitionScene.location
                  : `Narrator patience remaining: ${narratorPatience}/100`}
              </p>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 5: AUTOPSY_CARD (Shareable Neo-Brutalist Dossier)
        ================================================================ */}
        {hasStarted && phase === "AUTOPSY_CARD" && (
          <div className="phase-fade-in">
            <AutopsyCard
              story={story}
              diagnosis={hydratedDiagnosis}
              flawProfile={flawProfile}
              narratorPatience={narratorPatience}
              averageDecisionTimeMs={autopsyResult.averageDecisionTimeMs}
              totalTimeouts={autopsyResult.totalTimeouts}
              decisions={decisions}
              playerName={cleanPlayerName}
              isReplayMode={isReplayMode}
              officialRunLocked={officialRunLocked}
              onReplay={() => resetGame(false)}
              onChaosReplay={() => resetGame(true)}
            />
          </div>
        )}
      </main>
    </div>
  );
}
