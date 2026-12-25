"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  FastForward,
  Flame,
  Gauge,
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
  consequenceSnippet: string;
  crowdStatBadge: string;
  crowd: CrowdBreakdownItem[];
  totalVotes: number;
  dataSource: "supabase" | "mock";
  nextSceneId: string | null;
}

const PHASES: GamePhase[] = [
  "NARRATING",
  "DECIDING",
  "ROASTING",
  "TRANSITIONING",
  "AUTOPSY_CARD",
];

const DEFAULT_HECKLES = [
  "Tick-tock, Einstein...",
  "Bold strategy: letting the clock embarrass you.",
  "Your frontal lobe just filed a support ticket.",
];

const MOCK_AUTO_ADVANCE_DELAY_MS = 2200;
const TYPEWRITER_CHAR_INTERVAL_MS = 18;
const TRANSITION_DURATION_MS = 850;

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

function playSynthTone(
  ctx: AudioContext | null,
  frequency: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainPeak = 0.045
) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec + 0.02);
  } catch {
    // Audio playback is strictly progressive enhancement
  }
}

function SceneCinemaFrame({
  scene,
  kenBurnsActive,
  subtitleOverlay,
  compactOnMobile = false,
}: {
  scene: StoryScene;
  kenBurnsActive: boolean;
  subtitleOverlay?: React.ReactNode;
  compactOnMobile?: boolean;
}) {
  const { visualTheme, imageUrl, title } = scene;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-t-2xl border-b border-zinc-800/80 bg-[#0B0D12] ${
        compactOnMobile
          ? "h-36 sm:h-auto sm:aspect-video"
          : "aspect-video"
      }`}
      style={{
        background: `radial-gradient(circle at 75% 25%, ${visualTheme.accentHex}2e, transparent 55%), linear-gradient(135deg, ${visualTheme.gradientFrom}, ${visualTheme.gradientVia}, ${visualTheme.gradientTo})`,
      }}
    >
      {/* Ken Burns zooming artwork layer */}
      <div
        key={`${scene.id}-${kenBurnsActive ? "kb" : "still"}`}
        className={`absolute inset-0 ${kenBurnsActive ? "ken-burns-zoom" : ""}`}
      >
        {imageUrl ? (
          // Phase 2 FLUX.2-flex 1280x768 artwork slot
          <img
            src={imageUrl}
            alt={title}
            className="h-full w-full object-cover opacity-90"
          />
        ) : (
          <svg
            className="pointer-events-none h-full w-full opacity-40"
            viewBox="0 0 1280 720"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id={`grid-${scene.id}`}
                width="56"
                height="56"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 56 0 L 0 0 0 56"
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="1280" height="720" fill={`url(#grid-${scene.id})`} />

            {visualTheme.svgMotif === "vault" && (
              <g stroke={visualTheme.accentHex} strokeWidth="2.5">
                <circle cx="880" cy="340" r="240" strokeOpacity="0.45" />
                <circle
                  cx="880"
                  cy="340"
                  r="176"
                  strokeDasharray="12 9"
                  strokeOpacity="0.7"
                />
                <circle cx="880" cy="340" r="72" strokeOpacity="0.85" />
                <line x1="620" y1="340" x2="1140" y2="340" strokeOpacity="0.35" />
                <line x1="880" y1="80" x2="880" y2="600" strokeOpacity="0.35" />
                <rect
                  x="110"
                  y="140"
                  width="300"
                  height="380"
                  rx="20"
                  stroke="rgba(255,255,255,0.14)"
                />
                <line
                  x1="150"
                  y1="200"
                  x2="370"
                  y2="200"
                  stroke={visualTheme.accentHex}
                  strokeOpacity="0.55"
                />
              </g>
            )}

            {visualTheme.svgMotif === "elevator" && (
              <g stroke={visualTheme.accentHex} strokeWidth="2.5">
                <line x1="820" y1="0" x2="820" y2="720" strokeOpacity="0.45" />
                <line x1="1060" y1="0" x2="1060" y2="720" strokeOpacity="0.45" />
                <rect
                  x="800"
                  y="190"
                  width="280"
                  height="300"
                  rx="16"
                  strokeOpacity="0.8"
                />
                <line x1="940" y1="0" x2="940" y2="190" strokeDasharray="8 8" />
                <line
                  x1="820"
                  y1="340"
                  x2="1060"
                  y2="340"
                  strokeOpacity="0.35"
                />
                <path
                  d="M120 560 L540 100 M240 620 L680 160"
                  stroke="rgba(255,255,255,0.08)"
                />
              </g>
            )}

            {visualTheme.svgMotif === "livestream" && (
              <g stroke={visualTheme.accentHex} strokeWidth="2.5">
                <polygon
                  points="910,0 600,720 1220,720"
                  fill={visualTheme.accentHex}
                  fillOpacity="0.06"
                  strokeOpacity="0.4"
                />
                <circle cx="910" cy="300" r="140" strokeDasharray="10 7" />
                <circle cx="910" cy="300" r="210" strokeOpacity="0.3" />
                <circle cx="110" cy="140" r="12" fill="#f43f5e" stroke="none" />
              </g>
            )}
          </svg>
        )}
      </div>

      {/* Cinematic letterbox vignette */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-zinc-950/25 to-black/45" />

      {/* Top HUD Badges */}
      <div className="absolute inset-x-4 top-4 flex flex-wrap items-center justify-between gap-2 sm:inset-x-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-950/75 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-200 backdrop-blur-md">
          <span
            className="h-1.5 w-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: visualTheme.accentHex }}
          />
          {visualTheme.captionTag}
        </span>

        <span className="rounded-full border border-white/10 bg-zinc-950/75 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-300 backdrop-blur-md">
          {scene.timestampLabel}
        </span>
      </div>

      {/* Bottom Title / Typewriter Subtitle Area */}
      <div className="pointer-events-none absolute inset-x-4 bottom-3 sm:inset-x-6 sm:bottom-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-400 sm:text-[11px]">
          Scene {scene.sceneNumber} · {scene.location}
        </p>
        <h2 className="mt-0.5 font-display text-lg font-bold tracking-tight text-white sm:mt-1 sm:text-3xl">
          {title}
        </h2>
        {subtitleOverlay && (
          <div className="hidden sm:block">{subtitleOverlay}</div>
        )}
      </div>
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
  const audioElementRef = useRef<HTMLAudioElement | null>(null);

  // DECIDING sabotage states
  const [fakeEditActive, setFakeEditActive] = useState(false);
  const [heckleToast, setHeckleToast] = useState<string | null>(null);

  const decisionStartRef = useRef<number>(0);
  const transitionTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sessionIdRef = useRef<string>("init");

  useEffect(() => {
    sessionIdRef.current = getOrCreateSessionId();
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const ensureAudioContext = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return null;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }
    return audioCtxRef.current;
  }, [soundEnabled]);

  const stopNarrationAudio = useCallback(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
      audioElementRef.current = null;
    }
  }, []);

  const currentScene = useMemo(
    () => getSceneById(story, currentSceneId) ?? story.scenes[0],
    [story, currentSceneId]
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

  const triggerShake = useCallback(() => {
    setShakeActive(true);
    window.setTimeout(() => setShakeActive(false), 380);
  }, []);

  const handleStartEpisode = useCallback(() => {
    const ctx = ensureAudioContext();
    playSynthTone(ctx, 220, 0.14, "triangle", 0.045);
    setHasStarted(true);
    setPhase("NARRATING");
  }, [ensureAudioContext]);

  const resetGame = useCallback(() => {
    stopNarrationAudio();
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    setFlawProfile(INITIAL_FLAW_PROFILE);
    setNarratorPatience(INITIAL_NARRATOR_PATIENCE);
    setDecisions([]);
    setRoastSnapshot(null);
    setCurrentSceneId(story.entrySceneId);
    setPendingNextSceneId(null);
    setIsPanic(false);
    setFakeEditActive(false);
    setHeckleToast(null);
    setIsSubmitting(false);
    setHasStarted(true);
    setPhase("NARRATING");
  }, [stopNarrationAudio, story.entrySceneId]);

  const beginDecisionWindow = useCallback(() => {
    stopNarrationAudio();
    const ctx = ensureAudioContext();
    playSynthTone(ctx, 330, 0.12, "square", 0.025);
    decisionStartRef.current = performance.now();
    setIsPanic(false);
    setFakeEditActive(false);
    setHeckleToast(null);
    setPhase("DECIDING");
  }, [ensureAudioContext, stopNarrationAudio]);

  // NARRATING effect: waits for Start Episode click so browser autoplay is always safe
  useEffect(() => {
    if (!hasStarted || phase !== "NARRATING") {
      stopNarrationAudio();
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

    if (narrationUrl && soundEnabled) {
      setAudioStatus("playing");
      const audio = new Audio(narrationUrl);
      audioElementRef.current = audio;

      audio.addEventListener("ended", () => {
        audioEnded = true;
        beginDecisionWindow();
      });

      audio.play().catch(() => {
        audioEnded = true;
        setAudioStatus("mock");
        if (typingFinished) {
          scheduleMockAdvance();
        }
      });
    } else {
      setAudioStatus("mock");
    }

    return () => {
      if (typeInterval !== null) window.clearInterval(typeInterval);
      if (autoAdvanceTimer !== null) window.clearTimeout(autoAdvanceTimer);
      stopNarrationAudio();
    };
  }, [
    hasStarted,
    phase,
    currentScene.id,
    currentScene.narration_audio_url,
    currentScene.audioUrl,
    fullNarrationText,
    soundEnabled,
    beginDecisionWindow,
    stopNarrationAudio,
  ]);

  const handlePanicChange = useCallback(
    (nowPanic: boolean) => {
      setIsPanic(nowPanic);
      if (nowPanic) {
        const message =
          currentScene.heckle_toast ??
          DEFAULT_HECKLES[
            (currentScene.sceneNumber - 1) % DEFAULT_HECKLES.length
          ];
        setHeckleToast(message);
      } else {
        setHeckleToast(null);
      }
    },
    [currentScene.heckle_toast, currentScene.sceneNumber]
  );

  const handleFourSecondsLeft = useCallback(() => {
    if (sceneSabotage === "fake_edit") {
      setFakeEditActive(true);
      const ctx = ensureAudioContext();
      playSynthTone(ctx, 290, 0.12, "sawtooth", 0.035);
    }
  }, [ensureAudioContext, sceneSabotage]);

  const commitOutcome = useCallback(
    async (params: {
      choiceId: string;
      selectedLabel: string;
      archetype: RecordedDecision["archetype"];
      flaw: FlawKey;
      flawDelta: Partial<FlawProfile>;
      timedOut: boolean;
      roastTitle: string;
      roastResponse: string;
      consequenceSnippet: string;
      nextSceneId: string | null;
      sabotageType: RecordedDecision["sabotageType"];
    }) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setIsPanic(false);
      setHeckleToast(null);

      const timeTakenMs = params.timedOut
        ? effectiveTimerSeconds * 1000
        : Math.max(0, Math.round(performance.now() - decisionStartRef.current));

      const patienceDrop = params.timedOut
        ? PATIENCE_DROP_TIMEOUT
        : PATIENCE_DROP_NORMAL;

      const ctx = ensureAudioContext();
      if (params.timedOut) {
        playSynthTone(ctx, 130, 0.35, "sawtooth", 0.06);
        triggerShake();
      } else {
        playSynthTone(ctx, 440, 0.09, "triangle", 0.04);
        window.setTimeout(
          () => playSynthTone(ctx, 560, 0.12, "triangle", 0.03),
          70
        );
      }

      let stats = computeCrowdBreakdown(currentScene, params.choiceId);
      let dataSource: "supabase" | "mock" = story.source ?? "mock";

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
      ensureAudioContext,
      isSubmitting,
      story.id,
      story.slug,
      story.source,
      triggerShake,
    ]
  );

  const handleSelectChoice = useCallback(
    (choice: StoryChoice) => {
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
        roastTitle: choice.roastTitle,
        roastResponse: choice.roastResponse,
        consequenceSnippet: choice.consequenceSnippet,
        nextSceneId: choice.nextSceneId,
        sabotageType: choice.sabotage.type,
      });
    },
    [commitOutcome, currentScene, fakeEditActive, sceneSabotage]
  );

  // Trigger 4th Hidden Option: HIDDEN_TIMEOUT at 0.0s
  const handleTimerExpire = useCallback(() => {
    const fallback =
      currentScene.choices.find(
        (c) => c.id === currentScene.timeoutOutcome.fallbackChoiceId
      ) ?? currentScene.choices[0];

    void commitOutcome({
      choiceId: HIDDEN_TIMEOUT_CHOICE_ID,
      selectedLabel: "Froze Solid (HIDDEN_TIMEOUT)",
      archetype: "coward",
      flaw: currentScene.timeoutOutcome.flaw ?? "paralyzed",
      flawDelta: currentScene.timeoutOutcome.flaw_delta ?? { paralyzed: 35 },
      timedOut: true,
      roastTitle: currentScene.timeoutOutcome.roastTitle,
      roastResponse: currentScene.timeoutOutcome.roastResponse,
      consequenceSnippet: currentScene.timeoutOutcome.consequenceSnippet,
      nextSceneId: fallback.nextSceneId,
      sabotageType: "none",
    });
  }, [commitOutcome, currentScene]);

  const handleTickAudio = useCallback(
    (secondsLeft: number) => {
      const ctx = ensureAudioContext();
      if (secondsLeft <= 3) {
        playSynthTone(ctx, 760, 0.08, "square", 0.032);
      } else {
        playSynthTone(ctx, 500, 0.04, "sine", 0.015);
      }
    },
    [ensureAudioContext]
  );

  // Smooth TRANSITIONING crossfade between scenes or into AUTOPSY_CARD
  const beginTransition = useCallback(() => {
    const nextSceneId = roastSnapshot?.nextSceneId ?? null;
    const validNext =
      nextSceneId && getSceneById(story, nextSceneId) ? nextSceneId : null;

    setPendingNextSceneId(validNext);
    setFakeEditActive(false);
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
        const ctx = ensureAudioContext();
        playSynthTone(ctx, 196, 0.25, "triangle", 0.045);
        setPendingNextSceneId(null);
        setPhase("AUTOPSY_CARD");
      }
    }, TRANSITION_DURATION_MS);
  }, [ensureAudioContext, roastSnapshot, story]);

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
  }, [hasStarted, phase, handleStartEpisode, beginDecisionWindow, beginTransition]);

  const patienceColorClass =
    narratorPatience <= 35
      ? "bg-rose-500"
      : narratorPatience <= 65
        ? "bg-amber-400"
        : "bg-emerald-400";

  const visibleNarration = fullNarrationText.slice(0, typedLength);

  return (
    <div
      className={`relative min-h-[100dvh] overflow-x-clip bg-[#0B0D12] pb-6 transition-colors duration-300 sm:pb-16 ${
        isPanic ? "bg-[#E11D48]/10" : ""
      } ${shakeActive ? "stage-shake" : ""}`}
    >
      {/* Top Broadcast Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0B0D12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Library</span>
          </Link>

          {/* Strict 5-State Machine Pill Indicator */}
          <div
            className="hidden items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950/90 p-1 md:flex"
            aria-label={`Game state: ${phase}`}
          >
            {PHASES.map((step) => {
              const isCurrent = step === phase;
              return (
                <span
                  key={step}
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider transition-all ${
                    isCurrent
                      ? step === "DECIDING" && isPanic
                        ? "bg-rose-500 text-white animate-pulse"
                        : "bg-zinc-100 text-zinc-950"
                      : "text-zinc-500"
                  }`}
                >
                  {step}
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Live Narrator Patience Meter */}
            <div
              className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5"
              title="Narrator Patience"
            >
              <Gauge className="h-3.5 w-3.5 text-zinc-400" />
              <div className="h-1.5 w-12 overflow-hidden rounded-full bg-zinc-800 sm:w-16">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${patienceColorClass}`}
                  style={{ width: `${narratorPatience}%` }}
                />
              </div>
              <span className="font-mono text-[10px] font-bold tabular-nums text-zinc-200">
                {narratorPatience}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              title={soundEnabled ? "Mute audio & SFX" : "Enable audio & SFX"}
              aria-label={soundEnabled ? "Mute audio & SFX" : "Enable audio & SFX"}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-zinc-500" />
              )}
            </button>

            <button
              type="button"
              onClick={resetGame}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 font-mono text-[11px] text-zinc-400 transition hover:border-zinc-600 hover:text-white"
              title="Restart story"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-3 pt-3 sm:px-6 sm:pt-8">
        {/* Compact story title + mobile state indicator */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500 sm:text-[11px]">
            EP.{story.episodeNumber.toString().padStart(2, "0")} · {story.title}
          </p>
          <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#F59E0B] md:hidden">
            {!hasStarted ? "READY" : phase}
          </span>
        </div>

        {/* ================================================================
            AUDIO-SAFETY GATE: Single "Start Episode" Click
            Unlocks browser autoplay & timers before entering NARRATING.
        ================================================================ */}
        {!hasStarted && (
          <section className="phase-fade-in overflow-hidden rounded-2xl border border-zinc-800 bg-[#11141C] shadow-2xl">
            <div className="relative">
              <SceneCinemaFrame scene={story.scenes[0]} kenBurnsActive={false} />
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0D12]/65 p-5 text-center backdrop-blur-[2px]">
                <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
                  <Flame className="h-3 w-3" />
                  Audio Ready · No Login Required
                </span>
                <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  {story.title}
                </h1>
                <p className="mt-1.5 max-w-md text-xs text-zinc-300 sm:text-sm">
                  {story.tagline}
                </p>
                <button
                  type="button"
                  onClick={handleStartEpisode}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#E11D48] px-7 py-3 text-sm font-bold text-white shadow-[0_0_32px_rgba(225,29,72,0.5)] transition hover:scale-[1.02] hover:bg-rose-500 active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start Episode
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-zinc-400 sm:px-6 sm:text-[11px]">
              <span>3 Foldback Scenes · 8s Panic Timer</span>
              <span className="text-[#F59E0B]">
                Narrator: {story.narratorPersona}
              </span>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 1: NARRATING (16:9 Ken Burns + Typewriter Subtitles)
        ================================================================ */}
        {hasStarted && phase === "NARRATING" && (
          <section className="phase-fade-in overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl">
            <SceneCinemaFrame
              scene={currentScene}
              kenBurnsActive
              subtitleOverlay={
                <div className="mt-3 max-w-3xl rounded-xl border border-white/10 bg-black/80 px-4 py-3 backdrop-blur-md">
                  <p className="max-h-32 overflow-y-auto text-sm leading-relaxed text-zinc-100 sm:text-base">
                    {visibleNarration}
                    <span
                      className="typewriter-caret ml-0.5 inline-block h-4 w-1.5 align-middle bg-rose-400"
                      aria-hidden="true"
                    />
                  </p>
                </div>
              }
            />

            {/* Mobile subtitle container below frame */}
            <div className="border-b border-zinc-800/80 bg-black/60 px-5 py-4 sm:hidden">
              <p className="text-sm leading-relaxed text-zinc-100">
                {visibleNarration}
                <span
                  className="typewriter-caret ml-0.5 inline-block h-3.5 w-1.5 align-middle bg-rose-400"
                  aria-hidden="true"
                />
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-8 sm:py-5">
              <div className="flex items-center gap-3 font-mono text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[10px] uppercase tracking-wider text-zinc-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                  {audioStatus === "playing"
                    ? "Playing Narration"
                    : narrationComplete
                      ? "Auto-advancing..."
                      : "Subtitle Feed"}
                </span>
                <span className="hidden sm:inline">
                  Scene {currentScene.sceneNumber}/{story.scenes.length} ·{" "}
                  {currentScene.narratorMood}
                </span>
              </div>

              <button
                type="button"
                onClick={beginDecisionWindow}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-100 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-white"
              >
                <FastForward className="h-4 w-4" />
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
            className={`phase-fade-in relative overflow-hidden rounded-2xl border bg-[#11141C] shadow-2xl transition-all duration-300 ${
              isPanic
                ? "border-[#E11D48] shadow-[0_0_50px_rgba(225,29,72,0.28)]"
                : "border-zinc-800"
            }`}
          >
            {heckleToast && (
              <div
                className="heckle-pop absolute right-3 top-3 z-20 flex max-w-[260px] items-center gap-2 rounded-xl border border-[#E11D48]/70 bg-[#E11D48]/95 px-3 py-2 shadow-[0_12px_32px_rgba(225,29,72,0.45)] backdrop-blur-md sm:right-6 sm:top-4 sm:max-w-xs sm:px-3.5 sm:py-2.5"
                role="alert"
              >
                <MessageSquareWarning className="h-3.5 w-3.5 shrink-0 text-white sm:h-4 sm:w-4" />
                <span className="font-mono text-[11px] font-semibold text-white sm:text-xs">
                  {heckleToast}
                </span>
              </div>
            )}

            <SceneCinemaFrame
              scene={currentScene}
              kenBurnsActive={false}
              compactOnMobile
            />

            <div className="space-y-3 p-3.5 sm:space-y-5 sm:p-8">
              {sceneSabotage === "shrink_timer" && (
                <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-3 py-2 text-[11px] text-amber-200 sm:gap-2.5 sm:px-4 sm:py-3 sm:text-sm">
                  <Scissors className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B] sm:h-4 sm:w-4" />
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F59E0B]">
                      Timer Sabotaged · 8s → 4s
                    </span>
                    <p className="mt-0.5 font-medium leading-snug">
                      {currentScene.shrink_timer_banner ??
                        "Narrator override: You don't need 8 seconds to panic poorly. Here's 4."}
                    </p>
                  </div>
                </div>
              )}

              <CountdownBar
                durationSeconds={effectiveTimerSeconds}
                active={phase === "DECIDING" && !isSubmitting}
                wasShrunk={sceneSabotage === "shrink_timer"}
                onExpire={handleTimerExpire}
                onPanicChange={handlePanicChange}
                onFourSecondsLeft={handleFourSecondsLeft}
                onTickAudio={handleTickAudio}
              />

              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:text-[11px]">
                    Make your call · Keys A / B / C
                  </p>
                  {sceneSabotage !== "none" && (
                    <span className="rounded-full border border-zinc-800 bg-[#0B0D12] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#F59E0B] sm:px-2.5 sm:text-[10px]">
                      Hazard: {sceneSabotage.replace("_", " ")}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-base font-bold leading-snug text-white sm:text-2xl">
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
                onSelect={handleSelectChoice}
              />
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 3: ROASTING (Immediate Roast / HIDDEN_TIMEOUT + Stats)
        ================================================================ */}
        {hasStarted && phase === "ROASTING" && roastSnapshot && (
          <section className="phase-fade-in overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl">
            <div className="border-b border-zinc-800/80 bg-zinc-900/50 px-6 py-4 sm:px-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider ${
                    roastSnapshot.timedOut
                      ? "border border-rose-500/50 bg-rose-950/60 text-rose-300"
                      : "border border-amber-500/40 bg-amber-950/40 text-amber-300"
                  }`}
                >
                  {roastSnapshot.timedOut ? (
                    <>
                      <TimerOff className="h-3.5 w-3.5" />
                      4th Hidden Option · {HIDDEN_TIMEOUT_CHOICE_ID}
                    </>
                  ) : (
                    <>
                      <Flame className="h-3.5 w-3.5" />
                      Narrator Roast
                    </>
                  )}
                </span>

                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-bold ${
                      roastSnapshot.timedOut
                        ? "border-rose-500/40 bg-rose-950/50 text-rose-300"
                        : "border-amber-500/30 bg-amber-950/30 text-amber-300"
                    }`}
                  >
                    Patience {roastSnapshot.patienceDelta}
                  </span>
                  <span className="text-zinc-400 tabular-nums">
                    {(roastSnapshot.timeTakenMs / 1000).toFixed(2)}s
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-6 p-6 sm:p-8">
              <div className="space-y-3">
                <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {roastSnapshot.roastTitle}
                </h2>
                <p className="text-base leading-relaxed text-zinc-200 sm:text-lg">
                  {roastSnapshot.roastResponse}
                </p>
              </div>

              {/* Witty Crowd Stat Badge */}
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-xl border border-sky-500/35 bg-sky-950/25 px-3.5 py-2 text-xs font-semibold text-sky-200 sm:text-sm">
                  <Users className="h-4 w-4 text-sky-400" />
                  {roastSnapshot.crowdStatBadge}
                </span>

                <span className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs font-semibold uppercase text-zinc-200">
                  Flaw + {roastSnapshot.flaw}
                </span>
              </div>

              {/* Crowd Comparison Panel */}
              <div className="space-y-3 rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
                    Crowd Verdict ({roastSnapshot.totalVotes.toLocaleString()} runs)
                  </h3>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    {roastSnapshot.dataSource === "supabase"
                      ? "Live Supabase"
                      : "Simulated Crowd"}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {roastSnapshot.crowd.map((item) => (
                    <div key={item.choiceId} className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <span
                          className={`truncate ${
                            item.isSelected
                              ? "font-semibold text-white"
                              : "text-zinc-400"
                          }`}
                        >
                          {item.isSelected ? "▸ " : ""}
                          {item.label}
                        </span>
                        <span className="shrink-0 font-mono font-bold tabular-nums text-zinc-200">
                          {item.percentage}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-950">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ease-out ${
                            item.isSelected
                              ? item.choiceId === HIDDEN_TIMEOUT_CHOICE_ID
                                ? "bg-rose-500"
                                : "bg-gradient-to-r from-rose-500 to-amber-400"
                              : "bg-zinc-700"
                          }`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Foldback Consequence Bridge */}
              <div className="rounded-xl border-l-2 border-zinc-600 bg-zinc-900/35 px-4 py-3 text-sm italic text-zinc-300">
                {roastSnapshot.consequenceSnippet}
              </div>

              <div className="flex justify-end border-t border-zinc-800/80 pt-4">
                <button
                  type="button"
                  onClick={beginTransition}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(244,63,94,0.35)] transition hover:bg-rose-400"
                >
                  {roastSnapshot.nextSceneId
                    ? "Next Scene"
                    : "View Psychological Autopsy"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 4: TRANSITIONING (Smooth Crossfade to Next Scene)
        ================================================================ */}
        {hasStarted && phase === "TRANSITIONING" && (
          <section className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
            <div className="scene-crossfade space-y-2 px-6 text-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-rose-400">
                {nextTransitionScene
                  ? `Entering Scene ${nextTransitionScene.sceneNumber}`
                  : "Sealing Evidence File"}
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
                {nextTransitionScene
                  ? nextTransitionScene.title
                  : "Compiling Psychological Autopsy..."}
              </h2>
              <p className="font-mono text-xs text-zinc-500">
                {nextTransitionScene
                  ? nextTransitionScene.location
                  : `Narrator patience remaining: ${narratorPatience}/100`}
              </p>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 5: AUTOPSY_CARD (Dark-Mode Shareable Dossier)
        ================================================================ */}
        {hasStarted && phase === "AUTOPSY_CARD" && (
          <div className="phase-fade-in">
            <AutopsyCard
              story={story}
              diagnosis={autopsyResult.diagnosis}
              flawProfile={flawProfile}
              narratorPatience={narratorPatience}
              averageDecisionTimeMs={autopsyResult.averageDecisionTimeMs}
              totalTimeouts={autopsyResult.totalTimeouts}
              decisions={decisions}
              onReplay={resetGame}
            />
          </div>
        )}
      </main>
    </div>
  );
}
