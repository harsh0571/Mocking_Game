"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Mic,
  Play,
  RotateCcw,
  ShieldAlert,
  TimerOff,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AutopsyCard } from "@/components/game/AutopsyCard";
import { ChoiceButtons } from "@/components/game/ChoiceButtons";
import { CountdownBar } from "@/components/game/CountdownBar";
import {
  calculateAutopsyProfile,
  computeCrowdBreakdown,
  getSceneById,
  INITIAL_TRAITS,
  mergeTraits,
} from "@/lib/mockStory";
import type {
  ChoiceApiResponse,
  CrowdBreakdownItem,
  FoldbackStory,
  GamePhase,
  PsychologicalTraits,
  RecordedDecision,
  StoryChoice,
  StoryScene,
} from "@/types/story";

interface GameStageProps {
  story: FoldbackStory;
}

interface RoastSnapshot {
  selectedChoice: StoryChoice;
  timedOut: boolean;
  roastTitle: string;
  roastResponse: string;
  consequenceSnippet: string;
  traitDelta: Partial<PsychologicalTraits>;
  crowd: CrowdBreakdownItem[];
  totalVotes: number;
  dataSource: "supabase" | "mock";
}

const PHASES: GamePhase[] = [
  "INTRO",
  "PLAYING",
  "DECIDING",
  "ROASTING",
  "AUTOPSY",
];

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

function SceneVisualBackdrop({ scene }: { scene: StoryScene }) {
  const { visualTheme, imageUrl, title } = scene;

  return (
    <div
      className="relative h-52 w-full overflow-hidden rounded-t-2xl border-b border-zinc-800/80 sm:h-64"
      style={{
        background: `radial-gradient(circle at 75% 25%, ${visualTheme.accentHex}2a, transparent 55%), linear-gradient(135deg, ${visualTheme.gradientFrom}, ${visualTheme.gradientVia}, ${visualTheme.gradientTo})`,
      }}
    >
      {imageUrl ? (
        // Phase 2 FLUX.2-flex 1280x768 artwork slot
        <img
          src={imageUrl}
          alt={title}
          className="h-full w-full object-cover opacity-85"
        />
      ) : (
        /* Bespoke architectural SVG scene motifs for Phase 1 zero-API mode */
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
          viewBox="0 0 1280 512"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id={`grid-${scene.id}`}
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="1280" height="512" fill={`url(#grid-${scene.id})`} />

          {visualTheme.svgMotif === "vault" && (
            <g stroke={visualTheme.accentHex} strokeWidth="2">
              <circle cx="960" cy="256" r="190" strokeOpacity="0.45" />
              <circle
                cx="960"
                cy="256"
                r="142"
                strokeDasharray="10 8"
                strokeOpacity="0.65"
              />
              <circle cx="960" cy="256" r="56" strokeOpacity="0.8" />
              <line x1="770" y1="256" x2="1150" y2="256" strokeOpacity="0.35" />
              <line x1="960" y1="66" x2="960" y2="446" strokeOpacity="0.35" />
              <rect
                x="88"
                y="120"
                width="240"
                height="280"
                rx="16"
                stroke="rgba(255,255,255,0.14)"
              />
              <line
                x1="120"
                y1="170"
                x2="296"
                y2="170"
                stroke={visualTheme.accentHex}
                strokeOpacity="0.5"
              />
            </g>
          )}

          {visualTheme.svgMotif === "elevator" && (
            <g stroke={visualTheme.accentHex} strokeWidth="2">
              <line x1="880" y1="0" x2="880" y2="512" strokeOpacity="0.45" />
              <line x1="1060" y1="0" x2="1060" y2="512" strokeOpacity="0.45" />
              <rect
                x="860"
                y="150"
                width="220"
                height="230"
                rx="12"
                strokeOpacity="0.8"
              />
              <line x1="970" y1="0" x2="970" y2="150" strokeDasharray="6 6" />
              <line
                x1="880"
                y1="265"
                x2="1060"
                y2="265"
                strokeOpacity="0.35"
              />
              <path
                d="M120 420 L480 80 M240 460 L600 120"
                stroke="rgba(255,255,255,0.08)"
              />
            </g>
          )}

          {visualTheme.svgMotif === "livestream" && (
            <g stroke={visualTheme.accentHex} strokeWidth="2">
              <polygon
                points="960,20 710,512 1210,512"
                fill={visualTheme.accentHex}
                fillOpacity="0.06"
                strokeOpacity="0.35"
              />
              <circle cx="960" cy="240" r="110" strokeDasharray="8 6" />
              <circle cx="960" cy="240" r="165" strokeOpacity="0.3" />
              <rect
                x="80"
                y="108"
                width="22"
                height="22"
                rx="11"
                fill="#f43f5e"
                stroke="none"
              />
            </g>
          )}
        </svg>
      )}

      {/* Vignette & scanline overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/35 to-transparent" />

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

      {/* Bottom Scene Title */}
      <div className="absolute inset-x-4 bottom-4 sm:inset-x-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400">
          Scene {scene.sceneNumber} · {scene.location}
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {scene.title}
        </h2>
      </div>
    </div>
  );
}

export function GameStage({ story }: GameStageProps) {
  const [phase, setPhase] = useState<GamePhase>("INTRO");
  const [currentSceneId, setCurrentSceneId] = useState(story.entrySceneId);
  const [traits, setTraits] = useState<PsychologicalTraits>(INITIAL_TRAITS);
  const [decisions, setDecisions] = useState<RecordedDecision[]>([]);
  const [roastSnapshot, setRoastSnapshot] = useState<RoastSnapshot | null>(null);
  const [isPanic, setIsPanic] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [shakeActive, setShakeActive] = useState(false);

  const decisionStartRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sessionIdRef = useRef<string>("init");

  useEffect(() => {
    sessionIdRef.current = getOrCreateSessionId();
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

  const currentScene = useMemo(
    () => getSceneById(story, currentSceneId) ?? story.scenes[0],
    [story, currentSceneId]
  );

  const autopsyProfile = useMemo(
    () => calculateAutopsyProfile(story, decisions, traits),
    [story, decisions, traits]
  );

  const triggerShake = useCallback(() => {
    setShakeActive(true);
    window.setTimeout(() => setShakeActive(false), 380);
  }, []);

  const startStory = useCallback(() => {
    const ctx = ensureAudioContext();
    playSynthTone(ctx, 220, 0.14, "triangle", 0.04);
    setTraits(INITIAL_TRAITS);
    setDecisions([]);
    setRoastSnapshot(null);
    setCurrentSceneId(story.entrySceneId);
    setIsPanic(false);
    setPhase("PLAYING");
  }, [ensureAudioContext, story.entrySceneId]);

  const beginDecisionWindow = useCallback(() => {
    const ctx = ensureAudioContext();
    playSynthTone(ctx, 330, 0.12, "square", 0.025);
    decisionStartRef.current = performance.now();
    setIsPanic(false);
    setPhase("DECIDING");
  }, [ensureAudioContext]);

  const submitChoice = useCallback(
    async (choice: StoryChoice, timedOut: boolean) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setIsPanic(false);

      const elapsedMs = timedOut
        ? currentScene.timerSeconds * 1000
        : Math.max(0, Math.round(performance.now() - decisionStartRef.current));

      const ctx = ensureAudioContext();
      if (timedOut) {
        playSynthTone(ctx, 130, 0.35, "sawtooth", 0.06);
        triggerShake();
      } else {
        playSynthTone(ctx, 440, 0.09, "triangle", 0.04);
        window.setTimeout(
          () => playSynthTone(ctx, 560, 0.12, "triangle", 0.03),
          70
        );
      }

      const traitDelta = timedOut
        ? currentScene.timeoutOutcome.traits
        : choice.traits;
      const roastTitle = timedOut
        ? currentScene.timeoutOutcome.roastTitle
        : choice.roastTitle;
      const roastResponse = timedOut
        ? currentScene.timeoutOutcome.roastResponse
        : choice.roastResponse;
      const consequenceSnippet = timedOut
        ? currentScene.timeoutOutcome.consequenceSnippet
        : choice.consequenceSnippet;

      // Fallback local crowd stats in case the network call fails
      let fallbackStats = computeCrowdBreakdown(currentScene, choice.id);
      let dataSource: "supabase" | "mock" = story.source ?? "mock";

      try {
        const res = await fetch(`/api/stories/${story.id}/choice`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sceneId: currentScene.id,
            choiceId: choice.id,
            sessionId: sessionIdRef.current,
            timedOut,
            elapsedMs,
            storySlug: story.slug,
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as ChoiceApiResponse;
          fallbackStats = {
            totalVotes: data.totalVotes,
            crowd: data.crowd,
          };
          dataSource = data.source;
        }
      } catch {
        // Offline / local fallback already computed above
      }

      const selectedStat = fallbackStats.crowd.find(
        (item) => item.choiceId === choice.id
      );

      const newDecision: RecordedDecision = {
        sceneId: currentScene.id,
        sceneNumber: currentScene.sceneNumber,
        sceneTitle: currentScene.title,
        choiceId: choice.id,
        choiceLabel: choice.label,
        archetype: choice.archetype,
        timedOut,
        elapsedMs,
        roastTitle,
        crowdPercentage: selectedStat?.percentage ?? 0,
        sabotageType: choice.sabotage.type,
      };

      setTraits((prev) => mergeTraits(prev, traitDelta));
      setDecisions((prev) => [...prev, newDecision]);
      setRoastSnapshot({
        selectedChoice: choice,
        timedOut,
        roastTitle,
        roastResponse,
        consequenceSnippet,
        traitDelta,
        crowd: fallbackStats.crowd,
        totalVotes: fallbackStats.totalVotes,
        dataSource,
      });
      setPhase("ROASTING");
      setIsSubmitting(false);
    },
    [currentScene, ensureAudioContext, isSubmitting, story.id, story.slug, story.source, triggerShake]
  );

  const handleSelectChoice = useCallback(
    (choice: StoryChoice) => {
      void submitChoice(choice, false);
    },
    [submitChoice]
  );

  const handleTimerExpire = useCallback(() => {
    const fallback =
      currentScene.choices.find(
        (c) => c.id === currentScene.timeoutOutcome.fallbackChoiceId
      ) ?? currentScene.choices[0];
    void submitChoice(fallback, true);
  }, [currentScene, submitChoice]);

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

  const advanceAfterRoast = useCallback(() => {
    const nextSceneId = roastSnapshot?.selectedChoice.nextSceneId ?? null;
    if (nextSceneId && getSceneById(story, nextSceneId)) {
      setCurrentSceneId(nextSceneId);
      setRoastSnapshot(null);
      setPhase("PLAYING");
      return;
    }
    const ctx = ensureAudioContext();
    playSynthTone(ctx, 196, 0.25, "triangle", 0.045);
    setPhase("AUTOPSY");
  }, [ensureAudioContext, roastSnapshot, story]);

  // Convenient keyboard advance for INTRO / PLAYING / ROASTING
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target as HTMLElement | null;
      if (target && ["BUTTON", "A", "INPUT", "TEXTAREA"].includes(target.tagName)) {
        return;
      }
      if (phase === "INTRO") {
        event.preventDefault();
        startStory();
      } else if (phase === "PLAYING") {
        event.preventDefault();
        beginDecisionWindow();
      } else if (phase === "ROASTING") {
        event.preventDefault();
        advanceAfterRoast();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, startStory, beginDecisionWindow, advanceAfterRoast]);

  const formatDelta = (val: number | undefined) => {
    if (!val) return null;
    return val > 0 ? `+${val}` : `${val}`;
  };

  return (
    <div
      className={`relative min-h-screen overflow-x-clip pb-16 transition-colors duration-300 ${
        isPanic ? "bg-rose-950/20" : ""
      } ${shakeActive ? "stage-shake" : ""}`}
    >
      {/* Top Broadcast Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#070709]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Library</span>
          </Link>

          {/* Live 5-State Machine Pill Indicator */}
          <div
            className="hidden items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950/90 p-1 sm:flex"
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              title={soundEnabled ? "Mute panic SFX" : "Enable panic SFX"}
              aria-label={soundEnabled ? "Mute panic SFX" : "Enable panic SFX"}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-zinc-500" />
              )}
            </button>

            {phase !== "INTRO" && (
              <button
                type="button"
                onClick={startStory}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 font-mono text-[11px] text-zinc-400 transition hover:border-zinc-600 hover:text-white"
                title="Restart story"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-8 sm:px-6 sm:pt-12">
        {/* Mobile state indicator */}
        <div className="mb-4 flex items-center justify-between sm:hidden">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            STATE: <strong className="text-zinc-200">{phase}</strong>
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            EP.{story.episodeNumber.toString().padStart(2, "0")}
          </span>
        </div>

        {/* ================================================================
            STATE 1: INTRO
        ================================================================ */}
        {phase === "INTRO" && (
          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl">
            <SceneVisualBackdrop scene={story.scenes[0]} />

            <div className="space-y-6 p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                  <Flame className="h-3.5 w-3.5" />
                  Today&apos;s Dispatch · {story.difficulty}
                </span>
                <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 font-mono text-[11px] text-zinc-400">
                  {story.scenes.length} Foldback Scenes · 8s Panic Timer
                </span>
                <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 font-mono text-[11px] uppercase text-zinc-400">
                  {story.source === "supabase" ? "Live DB" : "Mock Bundle"}
                </span>
              </div>

              <div className="space-y-3">
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
                  {story.title}
                </h1>
                <p className="text-base font-medium text-rose-300/90 sm:text-lg">
                  {story.tagline}
                </p>
                <p className="max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                  {story.synopsis}
                </p>
              </div>

              {story.contentWarning && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-950/15 px-4 py-3 text-xs text-amber-200/90">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{story.contentWarning}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/80 pt-5">
                <div className="flex items-center gap-2.5 font-mono text-xs text-zinc-400">
                  <Mic className="h-4 w-4 text-zinc-500" />
                  <span>
                    Narrator:{" "}
                    <strong className="text-zinc-200">
                      {story.narratorPersona}
                    </strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={startStory}
                  className="inline-flex items-center gap-2.5 rounded-xl bg-rose-500 px-6 py-3.5 text-sm font-bold text-white shadow-[0_0_32px_rgba(244,63,94,0.4)] transition hover:scale-[1.01] hover:bg-rose-400 active:scale-[0.99]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Enter the Panic Room
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 2: PLAYING (Scene Setup & Narration Beat)
        ================================================================ */}
        {phase === "PLAYING" && (
          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl">
            <SceneVisualBackdrop scene={currentScene} />

            <div className="space-y-6 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-zinc-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Mood: {currentScene.narratorMood}
                </div>

                <span className="font-mono text-xs text-zinc-500">
                  Scene {currentScene.sceneNumber} of {story.scenes.length}
                </span>
              </div>

              {/* Narration paragraphs */}
              <div className="space-y-4 border-l-2 border-zinc-800 pl-5">
                {currentScene.narration.map((line, i) => (
                  <p
                    key={i}
                    className={`leading-relaxed ${
                      i === currentScene.narration.length - 1
                        ? "text-base font-medium text-zinc-100 sm:text-lg"
                        : "text-sm text-zinc-300 sm:text-base"
                    }`}
                  >
                    {line}
                  </p>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/80 pt-5">
                <p className="font-mono text-xs text-zinc-500">
                  Timer starts once you reveal choices ({currentScene.timerSeconds}s panic window).
                </p>

                <button
                  type="button"
                  onClick={beginDecisionWindow}
                  className="inline-flex items-center gap-2 rounded-xl bg-zinc-100 px-6 py-3 text-sm font-bold text-zinc-950 transition hover:bg-white"
                >
                  Reveal 3 Choices
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 3: DECIDING (8-Second Panic Timer + Sabotage Choices)
        ================================================================ */}
        {phase === "DECIDING" && (
          <section
            className={`overflow-hidden rounded-2xl border bg-zinc-950/95 shadow-2xl transition-all duration-300 ${
              isPanic
                ? "border-rose-500/80 shadow-[0_0_50px_rgba(244,63,94,0.22)]"
                : "border-zinc-800"
            }`}
          >
            <SceneVisualBackdrop scene={currentScene} />

            <div className="space-y-5 p-6 sm:p-8">
              <CountdownBar
                durationSeconds={currentScene.timerSeconds}
                active={phase === "DECIDING" && !isSubmitting}
                onExpire={handleTimerExpire}
                onPanicChange={setIsPanic}
                onTickAudio={handleTickAudio}
              />

              <div className="space-y-1.5">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                  Make your call · Keys 1 / 2 / 3
                </p>
                <h3 className="font-display text-xl font-bold text-white sm:text-2xl">
                  {currentScene.prompt}
                </h3>
              </div>

              <ChoiceButtons
                sceneId={currentScene.id}
                choices={currentScene.choices}
                disabled={isSubmitting}
                isPanic={isPanic}
                onSelect={handleSelectChoice}
              />
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 4: ROASTING (Immediate Roast + Crowd Percentages)
        ================================================================ */}
        {phase === "ROASTING" && roastSnapshot && (
          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 shadow-2xl">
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
                      Timer Expired · Auto-Shamed
                    </>
                  ) : (
                    <>
                      <Flame className="h-3.5 w-3.5" />
                      Narrator Roast
                    </>
                  )}
                </span>

                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Picked: {roastSnapshot.selectedChoice.archetype}
                </span>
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

              {/* Trait Delta Chips */}
              <div className="flex flex-wrap gap-2">
                {(
                  Object.entries(roastSnapshot.traitDelta) as Array<
                    [keyof PsychologicalTraits, number | undefined]
                  >
                ).map(([trait, raw]) => {
                  const formatted = formatDelta(raw);
                  if (!formatted) return null;
                  const positive = (raw ?? 0) > 0;
                  return (
                    <span
                      key={trait}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold uppercase ${
                        positive
                          ? "border-zinc-700 bg-zinc-900 text-zinc-100"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400"
                      }`}
                    >
                      {trait} {formatted}
                    </span>
                  );
                })}
              </div>

              {/* Crowd Comparison Panel */}
              <div className="space-y-3 rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-300">
                    <Users className="h-3.5 w-3.5 text-sky-400" />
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
                              ? "bg-gradient-to-r from-rose-500 to-amber-400"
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
                  onClick={advanceAfterRoast}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(244,63,94,0.35)] transition hover:bg-rose-400"
                >
                  {roastSnapshot.selectedChoice.nextSceneId
                    ? `Continue to Scene ${currentScene.sceneNumber + 1}`
                    : "Seal Psychological Autopsy"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            STATE 5: AUTOPSY (Shareable End-of-Run Card)
        ================================================================ */}
        {phase === "AUTOPSY" && (
          <AutopsyCard
            story={story}
            profile={autopsyProfile}
            traits={traits}
            decisions={decisions}
            onReplay={startStory}
          />
        )}
      </main>
    </div>
  );
}
