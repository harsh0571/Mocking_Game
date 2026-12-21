"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Lock,
  MousePointerClick,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { StoryChoice } from "@/types/story";

interface ChoiceButtonsProps {
  sceneId: string;
  choices: [StoryChoice, StoryChoice, StoryChoice];
  disabled: boolean;
  isPanic: boolean;
  onSelect: (choice: StoryChoice) => void;
}

interface SabotageState {
  dodges: number;
  offsetX: number;
  offsetY: number;
  shrinkSteps: number;
  unlocked: boolean;
  unlocking: boolean;
  hovered: boolean;
  taunt: string | null;
}

function createInitialSabotageMap(
  choices: [StoryChoice, StoryChoice, StoryChoice]
): Record<string, SabotageState> {
  const map: Record<string, SabotageState> = {};
  for (const choice of choices) {
    map[choice.id] = {
      dodges: 0,
      offsetX: 0,
      offsetY: 0,
      shrinkSteps: 0,
      unlocked: choice.sabotage.type !== "fake-disabled",
      unlocking: false,
      hovered: false,
      taunt: null,
    };
  }
  return map;
}

const DODGE_VECTORS = [
  { x: 24, y: -14 },
  { x: -26, y: 12 },
  { x: 18, y: 16 },
];

export function ChoiceButtons({
  sceneId,
  choices,
  disabled,
  isPanic,
  onSelect,
}: ChoiceButtonsProps) {
  const [sabotageMap, setSabotageMap] = useState<Record<string, SabotageState>>(
    () => createInitialSabotageMap(choices)
  );
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    setSabotageMap(createInitialSabotageMap(choices));
    return () => {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
      timersRef.current = [];
    };
  }, [sceneId, choices]);

  // Keyboard shortcuts: 1 / 2 / 3 for fast panic selection
  useEffect(() => {
    if (disabled) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const idx = ["1", "2", "3"].indexOf(event.key);
      if (idx !== -1 && choices[idx]) {
        event.preventDefault();
        onSelect(choices[idx]);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [disabled, choices, onSelect]);

  const updateChoiceState = (
    choiceId: string,
    updater: (prev: SabotageState) => SabotageState
  ) => {
    setSabotageMap((prev) => {
      const current = prev[choiceId];
      if (!current) return prev;
      return {
        ...prev,
        [choiceId]: updater(current),
      };
    });
  };

  const triggerFakeUnlock = (choice: StoryChoice) => {
    const state = sabotageMap[choice.id];
    if (!state || state.unlocked || state.unlocking) return;

    updateChoiceState(choice.id, (prev) => ({
      ...prev,
      unlocking: true,
      taunt: choice.sabotage.tauntText ?? "Hold on... buffering ethics.",
    }));

    const timer = window.setTimeout(() => {
      updateChoiceState(choice.id, (prev) => ({
        ...prev,
        unlocked: true,
        unlocking: false,
        taunt: "Fine. Unlocked. Good luck.",
      }));
    }, 1050);

    timersRef.current.push(timer);
  };

  const handleMouseEnter = (choice: StoryChoice) => {
    if (disabled) return;
    const state = sabotageMap[choice.id];
    if (!state) return;

    if (choice.sabotage.type === "fleeing") {
      const maxDodges = choice.sabotage.maxDodges ?? 2;
      if (state.dodges < maxDodges) {
        const vector = DODGE_VECTORS[state.dodges % DODGE_VECTORS.length];
        updateChoiceState(choice.id, (prev) => ({
          ...prev,
          dodges: prev.dodges + 1,
          offsetX: vector.x,
          offsetY: vector.y,
          hovered: true,
          taunt: choice.sabotage.tauntText ?? "Nice try. Catch me.",
        }));
        return;
      }
      updateChoiceState(choice.id, (prev) => ({
        ...prev,
        offsetX: 0,
        offsetY: 0,
        hovered: true,
        taunt: "Okay fine, click me.",
      }));
      return;
    }

    if (choice.sabotage.type === "shrinking") {
      updateChoiceState(choice.id, (prev) => ({
        ...prev,
        shrinkSteps: Math.min(3, prev.shrinkSteps + 1),
        hovered: true,
        taunt: choice.sabotage.tauntText ?? "Shrinking under pressure...",
      }));
      return;
    }

    if (choice.sabotage.type === "fake-disabled") {
      updateChoiceState(choice.id, (prev) => ({ ...prev, hovered: true }));
      triggerFakeUnlock(choice);
      return;
    }

    updateChoiceState(choice.id, (prev) => ({
      ...prev,
      hovered: true,
      taunt: choice.sabotage.tauntText ?? null,
    }));
  };

  const handleMouseLeave = (choice: StoryChoice) => {
    updateChoiceState(choice.id, (prev) => ({
      ...prev,
      hovered: false,
      offsetX:
        choice.sabotage.type === "fleeing" &&
        prev.dodges >= (choice.sabotage.maxDodges ?? 2)
          ? 0
          : prev.offsetX,
      offsetY:
        choice.sabotage.type === "fleeing" &&
        prev.dodges >= (choice.sabotage.maxDodges ?? 2)
          ? 0
          : prev.offsetY,
    }));
  };

  const handleClick = (choice: StoryChoice) => {
    if (disabled) return;
    const state = sabotageMap[choice.id];
    if (
      choice.sabotage.type === "fake-disabled" &&
      state &&
      !state.unlocked
    ) {
      triggerFakeUnlock(choice);
      return;
    }
    onSelect(choice);
  };

  return (
    <div className="space-y-3" role="group" aria-label="Story choices">
      {choices.map((choice, idx) => {
        const state = sabotageMap[choice.id] ?? {
          dodges: 0,
          offsetX: 0,
          offsetY: 0,
          shrinkSteps: 0,
          unlocked: true,
          unlocking: false,
          hovered: false,
          taunt: null,
        };

        const isGuiltSwapped =
          choice.sabotage.type === "guilt-swap" &&
          state.hovered &&
          Boolean(choice.sabotage.hoverLabel);
        const isTremble = choice.sabotage.type === "tremble";
        const isBaitGlitch = choice.sabotage.type === "bait-glitch";
        const isLockedPretend =
          choice.sabotage.type === "fake-disabled" && !state.unlocked;
        const scaleValue =
          choice.sabotage.type === "shrinking"
            ? Math.max(0.84, 1 - state.shrinkSteps * 0.05)
            : 1;

        const baseBorder = isBaitGlitch
          ? "border-emerald-500/45 bg-emerald-950/20 hover:border-emerald-400 hover:bg-emerald-950/35"
          : isTremble
            ? "border-rose-500/45 bg-zinc-950/90 hover:border-rose-400 hover:bg-rose-950/25"
            : isPanic
              ? "border-rose-500/35 bg-zinc-950/90 hover:border-rose-400 hover:bg-zinc-900"
              : "border-zinc-800 bg-zinc-950/85 hover:border-zinc-500 hover:bg-zinc-900/90";

        return (
          <div key={choice.id} className="relative">
            <button
              type="button"
              disabled={disabled}
              onClick={() => handleClick(choice)}
              onMouseEnter={() => handleMouseEnter(choice)}
              onMouseLeave={() => handleMouseLeave(choice)}
              onFocus={() => handleMouseEnter(choice)}
              onBlur={() => handleMouseLeave(choice)}
              style={{
                transform: `translate(${state.offsetX}px, ${state.offsetY}px) scale(${scaleValue})`,
              }}
              className={`group relative flex w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-rose-500/60 disabled:cursor-not-allowed disabled:opacity-50 ${baseBorder} ${
                isTremble ? "choice-tremble" : ""
              } ${isBaitGlitch ? "choice-bait-glitch" : ""}`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold transition-colors ${
                    isBaitGlitch
                      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                      : isPanic
                        ? "border-rose-500/50 bg-rose-500/10 text-rose-300"
                        : "border-zinc-700 bg-zinc-900 text-zinc-300 group-hover:border-zinc-500 group-hover:text-white"
                  }`}
                >
                  {idx + 1}
                </span>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-semibold leading-snug sm:text-base ${
                        isGuiltSwapped
                          ? "text-rose-300 line-through decoration-rose-500/60"
                          : "text-zinc-100"
                      }`}
                    >
                      {isGuiltSwapped
                        ? choice.sabotage.hoverLabel
                        : choice.label}
                    </span>

                    {choice.sabotage.type !== "none" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                        {isLockedPretend ? (
                          <Lock className="h-2.5 w-2.5 text-amber-400" />
                        ) : isBaitGlitch ? (
                          <Sparkles className="h-2.5 w-2.5 text-emerald-400" />
                        ) : isTremble ? (
                          <ShieldAlert className="h-2.5 w-2.5 text-rose-400" />
                        ) : (
                          <AlertCircle className="h-2.5 w-2.5 text-amber-400" />
                        )}
                        {choice.sabotage.type.replace("-", " ")}
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
                    {choice.subtext}
                  </p>

                  {state.taunt && (
                    <p className="pt-0.5 font-mono text-[11px] font-medium text-amber-300/95">
                      ↳ {state.taunt}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center self-center text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-200">
                {isLockedPretend ? (
                  <Lock
                    className={`h-4 w-4 ${
                      state.unlocking
                        ? "animate-spin text-amber-400"
                        : "text-zinc-500"
                    }`}
                  />
                ) : (
                  <MousePointerClick className="h-4 w-4" />
                )}
              </div>

              {isLockedPretend && state.unlocking && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-zinc-950/70 backdrop-blur-[2px]">
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-zinc-900 px-3 py-1 font-mono text-xs text-amber-300">
                    <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
                    Verifying moral integrity...
                  </span>
                </div>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
