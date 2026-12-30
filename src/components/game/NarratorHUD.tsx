"use client";

import type { RefObject } from "react";
import { Eye, Flame, Smile } from "lucide-react";
import { NarratorRobot } from "@/components/game/NarratorRobot";

interface NarratorHUDProps {
  patience: number;
  isSpeaking: boolean;
  muted?: boolean;
  statusLabel?: string;
  emotion?: string | null;
  delivery?: string | null;
  timedOut?: boolean;
  audioElementRef?: RefObject<HTMLAudioElement | null>;
}

export function NarratorHUD({
  patience,
  isSpeaking,
  muted = false,
  statusLabel,
  emotion,
  delivery,
  timedOut = false,
  audioElementRef,
}: NarratorHUDProps) {
  const mood =
    patience >= 70
      ? {
          label: "Smug",
          bg: "bg-[#4ADE80]",
          bar: "bg-[#4ADE80]",
          Icon: Smile,
          pulse: false,
        }
      : patience >= 35
        ? {
            label: "Squinting",
            bg: "bg-[#FFD93D]",
            bar: "bg-[#FFD93D]",
            Icon: Eye,
            pulse: false,
          }
        : {
            label: "Unhinged",
            bg: "bg-[#FF5C77]",
            bar: "bg-[#FF5C77]",
            Icon: Flame,
            pulse: true,
          };

  const MoodIcon = mood.Icon;
  const activeWave = isSpeaking && !muted;

  return (
    <div
      className="nb-panel flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-white px-3.5 py-2 sm:px-4"
      aria-label={`Narrator mood ${mood.label}, patience ${patience} out of 100`}
    >
      {/* Left: Talking CRT Robot Narrator Head + Status */}
      <div className="flex items-center gap-3">
        <NarratorRobot
          patience={patience}
          isSpeaking={isSpeaking}
          muted={muted}
          emotion={emotion}
          delivery={delivery}
          timedOut={timedOut}
          audioElementRef={audioElementRef}
        />

        <div className="flex flex-col leading-none">
          <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#525252]">
            Narrator Feed
          </span>
          <span className="mt-0.5 font-mono text-[11px] font-extrabold text-[#111111]">
            {muted
              ? "Muted"
              : statusLabel
                ? statusLabel
                : activeWave
                  ? "Speaking Live"
                  : "Watching You"}
          </span>
        </div>
      </div>

      {/* Right: Reactive Patience Meter + Mood Stamp */}
      <div className="flex items-center gap-2">
        <div className="hidden items-center gap-1.5 sm:flex">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252]">
            Patience
          </span>
          <div className="h-3 w-20 overflow-hidden rounded-full border-[2px] border-[#111111] bg-[#F4F4F5]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${mood.bar}`}
              style={{ width: `${Math.max(0, Math.min(100, patience))}%` }}
            />
          </div>
          <span className="w-7 text-right font-mono text-[11px] font-extrabold tabular-nums text-[#111111]">
            {patience}
          </span>
        </div>

        <span
          className={`nb-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111] ${mood.bg} ${
            mood.pulse ? "animate-pulse" : ""
          }`}
        >
          <MoodIcon className="h-3 w-3" strokeWidth={2.5} />
          {mood.label}
        </span>
      </div>
    </div>
  );
}
