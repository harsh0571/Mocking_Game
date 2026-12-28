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
const LETTER_COLORS = ["bg-[#FFD93D]", "bg-[#7CC4FF]", "bg-[#C4B5FD]"] as const;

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
    <div className="space-y-2.5" role="group" aria-label="Story choices">
      {choices.map((choice, idx) => {
        const letter = CHOICE_LETTERS[idx] ?? String(idx + 1);
        const defaultLetterBg = LETTER_COLORS[idx] ?? "bg-[#FFD93D]";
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

        const surfaceClass = isFakeEdited
          ? "bg-[#FFE0E6] fake-edit-flash"
          : isBaitGlitch
            ? "bg-[#DCFCE7] hover:bg-[#BBF7D0]"
            : isGuiltSwapped
              ? "bg-[#FFE4EA]"
              : isPanic
                ? "bg-white hover:bg-[#FFE0E6]"
                : "bg-white hover:bg-[#FFF6D6]";

        const badgeClass = isFakeEdited || isPanic
          ? "bg-[#FF5C77]"
          : isBaitGlitch
            ? "bg-[#4ADE80]"
            : defaultLetterBg;

        return (
          <div
            key={choice.id}
            className="relative transition-transform duration-300 ease-out"
            style={{
              transform: isDodged
                ? "translate(28px, -6px)"
                : "translate(0px, 0px)",
            }}
          >
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelect(choice)}
              onMouseEnter={() => handleMouseEnter(choice, idx)}
              onMouseLeave={() => setHoveredId(null)}
              className={`nb-btn group relative flex w-full items-start justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left focus:outline-none focus:ring-4 focus:ring-[#FFD93D] disabled:cursor-not-allowed disabled:opacity-50 sm:gap-4 sm:px-4 sm:py-3 ${surfaceClass} ${
                isTremble ? "choice-tremble" : ""
              } ${isBaitGlitch ? "choice-bait-glitch" : ""}`}
            >
              <div className="flex items-start gap-3 sm:gap-3.5">
                <span
                  className={`nb-pill mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-extrabold text-[#111111] transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 sm:h-8 sm:w-8 sm:text-sm ${badgeClass}`}
                >
                  {letter}
                </span>

                <div className="space-y-1">
                  {isFakeEdited && (
                    <p className="text-xs font-semibold text-[#525252] line-through decoration-[#FF5C77] decoration-2">
                      {choice.label}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-extrabold leading-snug text-[#111111] sm:text-base ${
                        isGuiltSwapped
                          ? "line-through decoration-[#FF5C77] decoration-2"
                          : ""
                      }`}
                    >
                      {displayLabel}
                    </span>

                    {isFakeEdited && (
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#FFD93D] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                        <PenLine className="h-2.5 w-2.5" strokeWidth={2.5} />
                        Edited live
                      </span>
                    )}

                    {!isFakeEdited && isDodged && (
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#FFA62B] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                        <AlertCircle className="h-2.5 w-2.5" strokeWidth={2.5} />
                        Dodged
                      </span>
                    )}

                    {!isFakeEdited && !isDodged && isBaitGlitch && (
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#4ADE80] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                        <Sparkles className="h-2.5 w-2.5" strokeWidth={2.5} />
                        Looks safe
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-2 text-xs font-medium leading-snug text-[#3F3F46] sm:line-clamp-none sm:text-sm sm:leading-relaxed">
                    {isFakeEdited
                      ? "The narrator rewrote your button mid-panic. Own it."
                      : choice.subtext}
                  </p>

                  {isChoiceA && dodgeNoteVisible && isDodged && (
                    <p className="pt-0.5 font-mono text-[11px] font-bold text-[#B45309]">
                      ↳ Nice reflex. Still gotta earn that button.
                    </p>
                  )}
                </div>
              </div>

              <div className="hidden shrink-0 items-center self-center rounded-xl border-[2px] border-[#111111] bg-[#FFF6E9] p-1.5 text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-[#FFD93D] sm:flex">
                <MousePointerClick className="h-4 w-4" strokeWidth={2.5} />
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}
