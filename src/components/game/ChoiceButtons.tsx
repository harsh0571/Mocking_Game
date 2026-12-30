"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  MousePointerClick,
  PenLine,
  Sparkles,
  TimerOff,
} from "lucide-react";
import {
  HIDDEN_TIMEOUT_CHOICE_ID,
  type CrowdBreakdownItem,
  type SceneSabotageType,
  type StoryChoice,
} from "@/types/story";

interface CrowdRevealData {
  items: CrowdBreakdownItem[];
  selectedChoiceId: string;
  timedOut: boolean;
  totalVotes: number;
  dataSource: "supabase" | "mock";
}

interface ChoiceButtonsProps {
  sceneId: string;
  choices: [StoryChoice, StoryChoice, StoryChoice];
  disabled: boolean;
  isPanic: boolean;
  uiSabotage: SceneSabotageType;
  fakeEditActive: boolean;
  fakeEditLabel?: string;
  buttonSwapActive?: boolean;
  mode?: "deciding" | "roasting";
  crowdReveal?: CrowdRevealData | null;
  onSelect: (choice: StoryChoice) => void;
  onFakeConfirmShown?: () => void;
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
  buttonSwapActive = false,
  mode = "deciding",
  crowdReveal = null,
  onSelect,
  onFakeConfirmShown,
}: ChoiceButtonsProps) {
  const isRoastingMode = mode === "roasting" && Boolean(crowdReveal);

  // "dodge_button" shifts Choice A smoothly ONCE on first hover
  const [choiceADodged, setChoiceADodged] = useState(false);
  const [dodgeNoteVisible, setDodgeNoteVisible] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // "fake_confirm" holds the pending cowardly choice while the timer KEEPS TICKING underneath
  const [pendingConfirmChoice, setPendingConfirmChoice] =
    useState<StoryChoice | null>(null);

  // "button_swap" smoothly slides Choice A (0) and Choice C (2) past each other at 4.0s
  const slotRefs = useRef<Array<HTMLDivElement | null>>([null, null, null]);
  const [swapOffsetPx, setSwapOffsetPx] = useState<number>(0);

  useEffect(() => {
    setChoiceADodged(false);
    setDodgeNoteVisible(false);
    setHoveredId(null);
    setPendingConfirmChoice(null);
    setSwapOffsetPx(0);
  }, [sceneId]);

  useLayoutEffect(() => {
    if (uiSabotage === "button_swap" && buttonSwapActive && !isRoastingMode) {
      const first = slotRefs.current[0];
      const third = slotRefs.current[2];
      if (first && third) {
        const delta =
          third.getBoundingClientRect().top - first.getBoundingClientRect().top;
        setSwapOffsetPx(delta > 0 ? delta : 120);
      } else {
        setSwapOffsetPx(120);
      }
    } else if (!buttonSwapActive) {
      setSwapOffsetPx(0);
    }
  }, [buttonSwapActive, isRoastingMode, uiSabotage]);

  const handleChoiceClick = (choice: StoryChoice) => {
    if (disabled || isRoastingMode) return;
    const isCowardly = (choice.flaw_tag ?? choice.flaw) === "cowardly";

    if (
      uiSabotage === "fake_confirm" &&
      isCowardly &&
      !pendingConfirmChoice
    ) {
      setPendingConfirmChoice(choice);
      onFakeConfirmShown?.();
      return;
    }

    setPendingConfirmChoice(null);
    onSelect(choice);
  };

  // Keyboard shortcuts: A/B/C or 1/2/3 (also disabled while fake_confirm modal is open? Allow direct confirm with Enter!)
  useEffect(() => {
    if (disabled || isRoastingMode) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (pendingConfirmChoice) {
        if (event.key === "Enter") {
          event.preventDefault();
          const confirmed = pendingConfirmChoice;
          setPendingConfirmChoice(null);
          onSelect(confirmed);
        } else if (event.key === "Escape") {
          event.preventDefault();
          setPendingConfirmChoice(null);
        }
        return;
      }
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
        handleChoiceClick(choices[idx]);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, isRoastingMode, choices, onSelect, pendingConfirmChoice, uiSabotage]);

  const handleMouseEnter = (choice: StoryChoice, idx: number) => {
    if (disabled || isRoastingMode) return;
    setHoveredId(choice.id);

    if (uiSabotage === "dodge_button" && idx === 0 && !choiceADodged) {
      setChoiceADodged(true);
      setDodgeNoteVisible(true);
    }
  };

  const timeoutStat = crowdReveal?.items.find(
    (item) => item.choiceId === HIDDEN_TIMEOUT_CHOICE_ID
  );

  return (
    <div className="relative space-y-2.5" role="group" aria-label="Story choices">
      {isRoastingMode && crowdReveal && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
          <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
            Crowd Verdict ({crowdReveal.totalVotes.toLocaleString()} runs)
          </span>
          {(crowdReveal.dataSource === "mock" || crowdReveal.totalVotes < 10) && (
            <span className="rounded-full border-[1.5px] border-[#111111] bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]">
              Simulated Crowd
            </span>
          )}
        </div>
      )}

      {choices.map((choice, idx) => {
        const letter = CHOICE_LETTERS[idx] ?? String(idx + 1);
        const defaultLetterBg = LETTER_COLORS[idx] ?? "bg-[#FFD93D]";
        const isChoiceA = idx === 0;
        const isChoiceB = idx === 1;
        const isChoiceC = idx === 2;

        const isDodged =
          !isRoastingMode &&
          uiSabotage === "dodge_button" &&
          isChoiceA &&
          choiceADodged;
        const isSwapped =
          !isRoastingMode &&
          uiSabotage === "button_swap" &&
          buttonSwapActive &&
          (isChoiceA || isChoiceC);
        const isFakeEdited =
          !isRoastingMode &&
          uiSabotage === "fake_edit" &&
          isChoiceB &&
          fakeEditActive &&
          Boolean(fakeEditLabel);

        const isHovered = hoveredId === choice.id;
        const isGuiltSwapped =
          !isRoastingMode &&
          !isFakeEdited &&
          choice.sabotage.type === "guilt-swap" &&
          isHovered &&
          Boolean(choice.sabotage.hoverLabel);

        const displayLabel = isFakeEdited
          ? fakeEditLabel!
          : isGuiltSwapped
            ? choice.sabotage.hoverLabel!
            : choice.label;

        const isTremble = !isRoastingMode && choice.sabotage.type === "tremble";
        const isBaitGlitch =
          !isRoastingMode && choice.sabotage.type === "bait-glitch";

        const stat = isRoastingMode
          ? crowdReveal?.items.find((item) => item.choiceId === choice.id)
          : undefined;
        const isPicked = Boolean(stat?.isSelected);
        const pct = stat?.percentage ?? 0;

        const surfaceClass = isRoastingMode
          ? isPicked
            ? "bg-white ring-2 ring-[#111111]"
            : "bg-[#F4F4F5] opacity-75"
          : isFakeEdited
            ? "bg-[#FFE0E6] fake-edit-flash"
            : isBaitGlitch
              ? "bg-[#DCFCE7] hover:bg-[#BBF7D0]"
              : isGuiltSwapped
                ? "bg-[#FFE4EA]"
                : isPanic
                  ? "bg-white hover:bg-[#FFE0E6]"
                  : "bg-white hover:bg-[#FFF6D6]";

        const badgeClass = isRoastingMode
          ? isPicked
            ? "bg-[#4ADE80]"
            : "bg-[#E4E4E7]"
          : isFakeEdited || isPanic
            ? "bg-[#FF5C77]"
            : isBaitGlitch
              ? "bg-[#4ADE80]"
              : defaultLetterBg;

        const transformValue = isDodged
          ? "translate(28px, -6px)"
          : isSwapped && swapOffsetPx > 0
            ? isChoiceA
              ? `translateY(${swapOffsetPx}px)`
              : `translateY(${-swapOffsetPx}px)`
            : "translate(0px, 0px)";

        return (
          <div
            key={choice.id}
            ref={(el) => {
              slotRefs.current[idx] = el;
            }}
            className={`relative ${
              isSwapped
                ? "z-10 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                : "transition-transform duration-300 ease-out"
            }`}
            style={{ transform: transformValue }}
          >
            <button
              type="button"
              disabled={disabled || isRoastingMode}
              onClick={() => handleChoiceClick(choice)}
              onMouseEnter={() => handleMouseEnter(choice, idx)}
              onMouseLeave={() => setHoveredId(null)}
              className={`nb-btn group relative flex w-full items-start justify-between gap-3 overflow-hidden rounded-2xl text-left focus:outline-none focus:ring-4 focus:ring-[#FFD93D] disabled:cursor-default sm:gap-4 ${
                isRoastingMode
                  ? "px-3 py-2 sm:px-3.5 sm:py-2"
                  : "px-3.5 py-2.5 sm:px-4 sm:py-3"
              } ${surfaceClass} ${
                isTremble ? "choice-tremble" : ""
              } ${isBaitGlitch ? "choice-bait-glitch" : ""}`}
            >
              {/* Inline Crowd % horizontal bar overlay during ROASTING */}
              {isRoastingMode && (
                <div
                  className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-700 ease-out ${
                    isPicked ? "bg-[#4ADE80]/35" : "bg-[#111111]/10"
                  }`}
                  style={{ width: `${Math.max(pct, 4)}%` }}
                  aria-hidden="true"
                />
              )}

              <div className="relative z-10 flex min-w-0 items-start gap-3 sm:gap-3.5">
                <span
                  className={`nb-pill mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-extrabold text-[#111111] transition-transform duration-200 ${
                    !isRoastingMode ? "group-hover:scale-105 group-hover:-rotate-3" : ""
                  } sm:h-8 sm:w-8 sm:text-sm ${badgeClass}`}
                >
                  {letter}
                </span>

                <div className="min-w-0 space-y-1">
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
                      {isPicked ? "★ " : ""}
                      {displayLabel}
                    </span>

                    {isRoastingMode && isPicked && (
                      <span className="nb-pill rounded-full bg-[#FFD93D] px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#111111]">
                        Your Pick
                      </span>
                    )}

                    {isFakeEdited && (
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#FFD93D] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                        <PenLine className="h-2.5 w-2.5" strokeWidth={2.5} />
                        Edited live
                      </span>
                    )}

                    {!isFakeEdited && isSwapped && (
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#C4B5FD] px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#111111]">
                        <ArrowUpDown className="h-2.5 w-2.5" strokeWidth={2.5} />
                        Swapped!
                      </span>
                    )}

                    {!isFakeEdited && !isSwapped && isDodged && (
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#FFA62B] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                        <AlertCircle className="h-2.5 w-2.5" strokeWidth={2.5} />
                        Dodged
                      </span>
                    )}

                    {!isRoastingMode && !isFakeEdited && !isDodged && isBaitGlitch && (
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#4ADE80] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                        <Sparkles className="h-2.5 w-2.5" strokeWidth={2.5} />
                        Looks safe
                      </span>
                    )}
                  </div>

                  {!isRoastingMode && (
                    <p className="line-clamp-2 text-xs font-medium leading-snug text-[#3F3F46] sm:line-clamp-none sm:text-sm sm:leading-relaxed">
                      {isFakeEdited
                        ? "The narrator rewrote your button mid-panic. Own it."
                        : choice.subtext}
                    </p>
                  )}

                  {isChoiceA && dodgeNoteVisible && isDodged && (
                    <p className="pt-0.5 font-mono text-[11px] font-bold text-[#B45309]">
                      ↳ Nice reflex. Still gotta earn that button.
                    </p>
                  )}
                </div>
              </div>

              {isRoastingMode ? (
                <span
                  className={`nb-pill relative z-10 shrink-0 self-center rounded-full px-3 py-1 font-mono text-xs font-extrabold tabular-nums text-[#111111] sm:text-sm ${
                    isPicked ? "bg-[#FFD93D]" : "bg-white"
                  }`}
                >
                  {pct}%
                </span>
              ) : (
                <div className="relative z-10 hidden shrink-0 items-center self-center rounded-xl border-[2px] border-[#111111] bg-[#FFF6E9] p-1.5 text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-[#FFD93D] sm:flex">
                  <MousePointerClick className="h-4 w-4" strokeWidth={2.5} />
                </div>
              )}
            </button>
          </div>
        );
      })}

      {/* 4th Hidden Timeout Row when the player froze */}
      {isRoastingMode && crowdReveal?.timedOut && timeoutStat && (
        <div className="nb-panel relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl bg-[#FFE4EA] px-4 py-2.5">
          <div
            className="pointer-events-none absolute inset-y-0 left-0 bg-[#FF5C77]/35 transition-all duration-700 ease-out"
            style={{ width: `${Math.max(timeoutStat.percentage, 4)}%` }}
            aria-hidden="true"
          />
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="nb-pill flex h-7 w-7 items-center justify-center rounded-xl bg-[#FF5C77] text-[#111111]">
              <TimerOff className="h-3.5 w-3.5" strokeWidth={2.5} />
            </span>
            <span className="text-xs font-extrabold text-[#111111] sm:text-sm">
              ★ {timeoutStat.label}
            </span>
          </div>
          <span className="nb-pill relative z-10 rounded-full bg-[#FF5C77] px-3 py-1 font-mono text-xs font-extrabold tabular-nums text-[#111111]">
            {timeoutStat.percentage}%
          </span>
        </div>
      )}

      {/* "fake_confirm" inline modal — timer keeps ticking underneath! */}
      {!isRoastingMode && pendingConfirmChoice && (
        <div
          className="toast-pop absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-[#111111]/45 p-3 backdrop-blur-[1.5px]"
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm cowardly choice"
        >
          <div className="nb-card w-full max-w-md space-y-3 rounded-2xl bg-[#FFFDF7] p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <span className="nb-pill mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFD93D] text-[#111111]">
                <AlertTriangle className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div>
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#B91C1C]">
                  Timer Still Running · Gut Check
                </p>
                <p className="mt-0.5 font-display text-lg font-extrabold leading-snug text-[#111111]">
                  Are you sure you want to be this pathetic?
                </p>
                <p className="mt-1 text-xs font-semibold text-[#525252]">
                  Attempting: “{pendingConfirmChoice.label}”
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirmChoice(null)}
                className="nb-btn-sm rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#111111] hover:bg-[#FFD93D]"
              >
                No, let me rethink
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = pendingConfirmChoice;
                  setPendingConfirmChoice(null);
                  onSelect(chosen);
                }}
                className="nb-btn-sm rounded-xl bg-[#FF5C77] px-4 py-2 text-xs font-extrabold text-[#111111] hover:bg-[#FF758F]"
              >
                Yes, I&apos;m weak
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
