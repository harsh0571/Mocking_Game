"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  FileWarning,
  Gauge,
  RotateCcw,
  Skull,
  Sparkles,
  TimerOff,
} from "lucide-react";
import {
  HIDDEN_TIMEOUT_CHOICE_ID,
  type FlawDiagnosis,
  type FlawKey,
  type FlawProfile,
  type FoldbackStory,
  type RecordedDecision,
} from "@/types/story";

interface AutopsyCardProps {
  story: FoldbackStory;
  diagnosis: FlawDiagnosis;
  flawProfile: FlawProfile;
  narratorPatience: number;
  averageDecisionTimeMs: number;
  totalTimeouts: number;
  decisions: RecordedDecision[];
  onReplay: () => void;
}

const FLAW_META: Array<{
  key: FlawKey;
  label: string;
  barClass: string;
  headerBg: string;
  softBg: string;
}> = [
  {
    key: "cowardly",
    label: "Cowardly",
    barClass: "bg-[#4ADE80]",
    headerBg: "bg-[#4ADE80]",
    softBg: "bg-[#DCFCE7]",
  },
  {
    key: "reckless",
    label: "Reckless",
    barClass: "bg-[#FFA62B]",
    headerBg: "bg-[#FFD93D]",
    softBg: "bg-[#FFF3B8]",
  },
  {
    key: "chaotic",
    label: "Chaotic",
    barClass: "bg-[#FF5C77]",
    headerBg: "bg-[#FF5C77]",
    softBg: "bg-[#FFE4EA]",
  },
  {
    key: "paralyzed",
    label: "Paralyzed",
    barClass: "bg-[#C4B5FD]",
    headerBg: "bg-[#C4B5FD]",
    softBg: "bg-[#EDE9FE]",
  },
];

export function AutopsyCard({
  story,
  diagnosis,
  flawProfile,
  narratorPatience,
  averageDecisionTimeMs,
  totalTimeouts,
  decisions,
  onReplay,
}: AutopsyCardProps) {
  const [copied, setCopied] = useState(false);

  const avgSec = (averageDecisionTimeMs / 1000).toFixed(2);
  const maxFlawScore = Math.max(
    1,
    flawProfile.cowardly,
    flawProfile.reckless,
    flawProfile.chaotic,
    flawProfile.paralyzed
  );

  const dominantMeta =
    FLAW_META.find((item) => item.key === diagnosis.flaw) ?? FLAW_META[2];

  const caseNumber = `CASE-${story.episodeNumber.toString().padStart(2, "0")}-${diagnosis.diagnosisCode}`;

  const buildShareText = () =>
    [
      `PSYCHOLOGICAL AUTOPSY // ${story.title}`,
      `Diagnosis: ${diagnosis.diagnosisTitle} (${diagnosis.flaw.toUpperCase()})`,
      `"${diagnosis.roastQuote}"`,
      `Avg Decision Time: ${avgSec}s | Timeouts: ${totalTimeouts}/${decisions.length} | Narrator Patience: ${narratorPatience}/100`,
      `Flaw Profile: Cowardly ${flawProfile.cowardly} · Reckless ${flawProfile.reckless} · Chaotic ${flawProfile.chaotic} · Paralyzed ${flawProfile.paralyzed}`,
      `Fatal Flaw: ${diagnosis.fatalFlaw}`,
    ].join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      {/* Shareable Neo-Brutalist Psychological Autopsy Card */}
      <article className="nb-card-lg relative overflow-hidden rounded-3xl bg-white">
        {/* Punchy color-coded header band */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[#111111] px-5 py-4 sm:px-8 ${dominantMeta.headerBg}`}
        >
          <div className="flex items-center gap-3">
            <span className="nb-pill flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#111111]">
              <Skull className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]/80 sm:text-[11px]">
                Psychological Autopsy · {story.title}
              </p>
              <p className="font-mono text-xs font-extrabold text-[#111111]">
                {caseNumber}
              </p>
            </div>
          </div>

          <span className="nb-pill rounded-full bg-white px-3.5 py-1 font-mono text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
            Dominant: {diagnosis.flaw}
          </span>
        </div>

        <div className="relative space-y-6 p-5 sm:p-8">
          {/* Playful rotated stamp sticker */}
          <div className="nb-pill pointer-events-none absolute top-6 right-6 hidden rotate-6 rounded-full bg-[#FFD93D] px-3.5 py-1 font-mono text-xs font-extrabold uppercase tracking-widest text-[#111111] sm:block">
            DIAGNOSED
          </div>

          {/* Optional FLUX.2-flex Archetype Ending Artwork */}
        {diagnosis.ending_image_url && (
          <div className="mb-6 overflow-hidden rounded-xl border border-zinc-800/80 bg-[#0B0D12]">
            <img
              src={diagnosis.ending_image_url}
              alt={diagnosis.diagnosisTitle}
              className="aspect-[16/9] w-full object-cover opacity-90"
            />
          </div>
        )}

        {/* Sarcastic Diagnosis Title */}
          <div className="space-y-2 pr-0 sm:pr-32">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#525252]">
              Official Subject Diagnosis
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[#111111] sm:text-4xl">
              {diagnosis.diagnosisTitle}
            </h2>
            <p className="text-sm font-medium text-[#3F3F46] sm:text-base">
              {diagnosis.subtitle}
            </p>
          </div>

          {/* Roast Quote */}
          <blockquote
            className={`nb-panel rounded-2xl px-5 py-4 text-base font-bold italic leading-relaxed text-[#111111] ${dominantMeta.softBg}`}
          >
            “{diagnosis.roastQuote}”
          </blockquote>

          {/* Core Autopsy Stats Row */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="nb-panel rounded-2xl bg-[#FFF3B8] p-3.5 text-center sm:p-4">
              <Clock
                className="mx-auto mb-1.5 h-5 w-5 text-[#111111]"
                strokeWidth={2.5}
              />
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#111111] sm:text-2xl">
                {avgSec}s
              </p>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#404040]">
                Avg Decision
              </p>
            </div>

            <div className="nb-panel rounded-2xl bg-[#FFE4EA] p-3.5 text-center sm:p-4">
              <TimerOff
                className="mx-auto mb-1.5 h-5 w-5 text-[#111111]"
                strokeWidth={2.5}
              />
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#111111] sm:text-2xl">
                {totalTimeouts}/{decisions.length}
              </p>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#404040]">
                Timeouts
              </p>
            </div>

            <div className="nb-panel rounded-2xl bg-[#DCFCE7] p-3.5 text-center sm:p-4">
              <Gauge
                className="mx-auto mb-1.5 h-5 w-5 text-[#111111]"
                strokeWidth={2.5}
              />
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#111111] sm:text-2xl">
                {narratorPatience}
              </p>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#404040]">
                Patience Left
              </p>
            </div>
          </div>

          {/* Flaw Profile + Clinical Notes */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="nb-panel space-y-4 rounded-2xl bg-[#FFF6E9] p-4 sm:p-5">
              <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                Flaw Profile Breakdown
              </h3>
              <div className="space-y-3">
                {FLAW_META.map((item) => {
                  const value = flawProfile[item.key];
                  const widthPct = Math.round((value / maxFlawScore) * 100);
                  const isDominant = item.key === diagnosis.flaw;
                  return (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span
                          className={
                            isDominant
                              ? "font-extrabold text-[#111111]"
                              : "font-semibold text-[#525252]"
                          }
                        >
                          {item.label}
                          {isDominant ? " ★" : ""}
                        </span>
                        <span className="font-bold tabular-nums text-[#111111]">
                          {value} pts
                        </span>
                      </div>
                      <div className="h-3.5 w-full overflow-hidden rounded-full border-[2px] border-[#111111] bg-white">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ease-out ${item.barClass}`}
                          style={{ width: `${value === 0 ? 5 : widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="nb-panel space-y-4 rounded-2xl bg-[#FFF6E9] p-4 sm:p-5">
              <div>
                <h3 className="mb-1.5 flex items-center gap-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                  <FileWarning className="h-4 w-4" strokeWidth={2.5} />
                  Clinical Findings
                </h3>
                <p className="text-sm font-medium leading-relaxed text-[#27272A]">
                  {diagnosis.clinicalSummary}
                </p>
              </div>

              <div className="border-t-[2px] border-[#111111]/15 pt-3">
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#B91C1C]">
                  Fatal Flaw
                </p>
                <p className="mt-1 text-sm font-bold text-[#111111]">
                  {diagnosis.fatalFlaw}
                </p>
              </div>

              <div className="border-t-[2px] border-[#111111]/15 pt-3">
                <p className="flex items-center gap-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Prescription
                </p>
                <p className="mt-1 text-sm font-medium text-[#27272A]">
                  {diagnosis.prescription}
                </p>
              </div>
            </div>
          </div>

          {/* Decision Transcript */}
          <div className="space-y-3 border-t-[2.5px] border-[#111111]/15 pt-5">
            <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#111111]">
              Scene-by-Scene Evidence Log
            </h3>
            <div className="grid gap-3">
              {decisions.map((decision) => {
                const isHiddenTimeout =
                  decision.choiceId === HIDDEN_TIMEOUT_CHOICE_ID;
                return (
                  <div
                    key={decision.sceneId}
                    className={`nb-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                      isHiddenTimeout ? "bg-[#FFE4EA]" : "bg-white"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252]">
                        Scene {decision.sceneNumber} · {decision.sceneTitle}
                      </p>
                      <p className="truncate text-sm font-bold text-[#111111]">
                        {decision.choiceLabel}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
                      <span className="rounded-full border-[2px] border-[#111111] bg-[#FFF3B8] px-2.5 py-0.5 tabular-nums text-[#111111]">
                        {(decision.time_taken_ms / 1000).toFixed(2)}s
                      </span>
                      <span className="rounded-full border-[2px] border-[#111111] bg-[#DDF0FF] px-2.5 py-0.5 text-[#111111]">
                        {decision.crowdPercentage}% crowd
                      </span>
                      <span
                        className={`rounded-full border-[2px] border-[#111111] px-2.5 py-0.5 uppercase text-[#111111] ${
                          isHiddenTimeout ? "bg-[#FF5C77]" : "bg-[#EDE9FE]"
                        }`}
                      >
                        {decision.flaw}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </article>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-[#111111] hover:bg-[#FFD93D]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          Story Library
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-[#7CC4FF] px-5 py-3 text-sm font-extrabold text-[#111111] hover:bg-[#93D0FF]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" strokeWidth={2.5} />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" strokeWidth={2.5} />
                Copy Result
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-[#FF5C77] px-6 py-3 text-sm font-extrabold text-[#111111] hover:bg-[#FF758F]"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
