"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  MousePointerClick,
  PenLine,
  Sparkles,
} from "lucide-react";
import type { SceneSabotageType, StoryChoice } from "@/types/story";

interface ChoiceButtonsProps {
  sceneId: string;
  choices: [StoryChoice, StoryChoice, StoryChoice];
  disabled: boolean;
  isPanic: boolean;
  uiSabotage: SceneSabotageType;
  fakeEditActive: boolean;
  fakeEditLabel?: string;
  onSelect: (choice: StoryChoice) => void;
}

const CHOICE_LETTERS = ["A", "B", "C"] as const;

export function ChoiceButtons({
  sceneId,
  choices,
  disabled,
  isPanic,
  uiSabotage,
  fakeEditActive,
  fakeEditLabel,
  onSelect,
}: ChoiceButtonsProps) {
  // Exact spec: "dodge_button" shifts Choice A smoothly ONCE on first hover
  const [choiceADodged, setChoiceADodged] = useState(false);
  const [dodgeNoteVisible, setDodgeNoteVisible] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    setChoiceADodged(false);
    setDodgeNoteVisible(false);
    setHoveredId(null);
  }, [sceneId]);

  // Keyboard shortcuts: A/B/C or 1/2/3
  useEffect(() => {
    if (disabled) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const idx =
        key === "a" || key === "1"
          ? 0
          : key === "b" || key === "2"
            ? 1
            : key === "c" || key === "3"
              ? 2
              : -1;
      if (idx !== -1 && choices[idx]) {
        event.preventDefault();
        onSelect(choices[idx]);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [disabled, choices, onSelect]);

  const handleMouseEnter = (choice: StoryChoice, idx: number) => {
    if (disabled) return;
    setHoveredId(choice.id);

    // Scene-level sabotage: "dodge_button" smoothly shifts Choice A once
    if (uiSabotage === "dodge_button" && idx === 0 && !choiceADodged) {
      setChoiceADodged(true);
      setDodgeNoteVisible(true);
    }
  };

  return (
    <div className="space-y-2 sm:space-y-3" role="group" aria-label="Story choices">
      {choices.map((choice, idx) => {
        const letter = CHOICE_LETTERS[idx] ?? String(idx + 1);
        const isChoiceA = idx === 0;
        const isChoiceB = idx === 1;

        const isDodged =
          uiSabotage === "dodge_button" && isChoiceA && choiceADodged;
        const isFakeEdited =
          uiSabotage === "fake_edit" &&
          isChoiceB &&
          fakeEditActive &&
          Boolean(fakeEditLabel);

        const isHovered = hoveredId === choice.id;
        const isGuiltSwapped =
          !isFakeEdited &&
          choice.sabotage.type === "guilt-swap" &&
          isHovered &&
          Boolean(choice.sabotage.hoverLabel);

        const displayLabel = isFakeEdited
          ? fakeEditLabel!
          : isGuiltSwapped
            ? choice.sabotage.hoverLabel!
            : choice.label;

        const isTremble = choice.sabotage.type === "tremble";
        const isBaitGlitch = choice.sabotage.type === "bait-glitch";

        const borderClass = isFakeEdited
          ? "border-rose-500/80 bg-rose-950/35 fake-edit-flash"
          : isBaitGlitch
            ? "border-emerald-500/45 bg-emerald-950/20 hover:border-emerald-400 hover:bg-emerald-950/35"
            : isPanic
              ? "border-rose-500/40 bg-zinc-950/90 hover:border-rose-400 hover:bg-zinc-900"
              : "border-zinc-800 bg-zinc-950/85 hover:border-zinc-500 hover:bg-zinc-900/90";

        return (
          <div key={choice.id} className="relative">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelect(choice)}
              onMouseEnter={() => handleMouseEnter(choice, idx)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                transform: isDodged
                  ? "translate(32px, -8px)"
                  : "translate(0px, 0px)",
              }}
              className={`group relative flex w-full items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-300 ease-out focus:outline-none focus:ring-2 focus:ring-[#E11D48]/60 disabled:cursor-not-allowed disabled:opacity-50 sm:gap-4 sm:p-4 ${borderClass} ${
                isTremble ? "choice-tremble" : ""
              } ${isBaitGlitch ? "choice-bait-glitch" : ""}`}
            >
              <div className="flex items-start gap-2.5 sm:gap-3.5">
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border font-mono text-[11px] font-bold transition-colors sm:h-7 sm:w-7 sm:text-xs ${
                    isFakeEdited
                      ? "border-[#E11D48] bg-[#E11D48]/25 text-rose-200"
                      : isPanic
                        ? "border-[#E11D48]/60 bg-[#E11D48]/15 text-rose-300"
                        : "border-zinc-700 bg-zinc-900 text-zinc-200 group-hover:border-zinc-400 group-hover:text-white"
                  }`}
                >
                  {letter}
                </span>

                <div className="space-y-0.5 sm:space-y-1">
                  {isFakeEdited && (
                    <p className="text-[11px] text-zinc-500 line-through decoration-[#E11D48]/80 sm:text-xs">
                      {choice.label}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span
                      className={`text-[13px] font-semibold leading-snug sm:text-base ${
                        isFakeEdited
                          ? "text-rose-200"
                          : isGuiltSwapped
                            ? "text-rose-300 line-through decoration-[#E11D48]/60"
                            : "text-zinc-100"
                      }`}
                    >
                      {displayLabel}
                    </span>

                    {isFakeEdited && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-200">
                        <PenLine className="h-2.5 w-2.5" />
                        Edited live
                      </span>
                    )}

                    {!isFakeEdited && isDodged && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                        <AlertCircle className="h-2.5 w-2.5" />
                        Dodged
                      </span>
                    )}

                    {!isFakeEdited && !isDodged && isBaitGlitch && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        Looks safe
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-1 text-[11px] leading-snug text-zinc-400 sm:line-clamp-none sm:text-sm sm:leading-relaxed">
                    {isFakeEdited
                      ? "The narrator rewrote your button mid-panic. Own it."
                      : choice.subtext}
                  </p>

                  {isChoiceA && dodgeNoteVisible && isDodged && (
                    <p className="pt-0.5 font-mono text-[11px] font-medium text-amber-300">
                      ↳ Nice reflex. Still gotta earn that button.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center self-center text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-200">
                <MousePointerClick className="h-4 w-4" />
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}
