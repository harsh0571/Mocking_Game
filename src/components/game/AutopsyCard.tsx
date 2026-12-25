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
}> = [
  { key: "cowardly", label: "Cowardly", barClass: "bg-emerald-400" },
  { key: "reckless", label: "Reckless", barClass: "bg-amber-400" },
  { key: "chaotic", label: "Chaotic", barClass: "bg-rose-500" },
  { key: "paralyzed", label: "Paralyzed", barClass: "bg-violet-400" },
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
    <div className="mx-auto w-full max-w-3xl space-y-5">
      {/* Sleek Dark-Mode Psychological Autopsy Card */}
      <article
        className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.7)] sm:p-8"
        style={{
          boxShadow: `0 0 0 1px rgba(255,255,255,0.03), 0 24px 80px -20px ${diagnosis.accentColor}30`,
        }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1"
          style={{
            background: `linear-gradient(90deg, transparent, ${diagnosis.accentColor}, transparent)`,
          }}
        />

        <div className="pointer-events-none absolute top-24 right-7 hidden rotate-12 rounded-md border-2 border-[#E11D48]/30 px-3 py-1 font-mono text-xs font-bold uppercase tracking-[0.25em] text-[#E11D48]/40 sm:block">
          DIAGNOSED
        </div>

        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900"
              style={{ color: diagnosis.accentColor }}
            >
              <Skull className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-zinc-500">
                Psychological Autopsy · {story.title}
              </p>
              <p className="font-mono text-xs font-semibold text-zinc-300">
                {caseNumber}
              </p>
            </div>
          </div>

          <span
            className="rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider"
            style={{
              borderColor: `${diagnosis.accentColor}55`,
              color: diagnosis.accentColor,
              backgroundColor: `${diagnosis.accentColor}15`,
            }}
          >
            Dominant: {diagnosis.flaw}
          </span>
        </div>

        {/* Sarcastic Diagnosis Title */}
        <div className="mb-6 space-y-2">
          <p
            className="font-mono text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: diagnosis.accentColor }}
          >
            Official Subject Diagnosis
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {diagnosis.diagnosisTitle}
          </h2>
          <p className="text-sm text-zinc-400 sm:text-base">
            {diagnosis.subtitle}
          </p>
        </div>

        {/* Roast Quote */}
        <blockquote
          className="mb-6 rounded-xl border-l-2 bg-zinc-900/70 px-5 py-4 italic text-zinc-200"
          style={{ borderLeftColor: diagnosis.accentColor }}
        >
          “{diagnosis.roastQuote}”
        </blockquote>

        {/* Core Autopsy Stats Row */}
        <div className="mb-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/45 p-3.5 text-center">
            <Clock className="mx-auto mb-1.5 h-4 w-4 text-amber-400" />
            <p className="font-mono text-lg font-bold tabular-nums text-white sm:text-xl">
              {avgSec}s
            </p>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Avg Decision
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/45 p-3.5 text-center">
            <TimerOff
              className={`mx-auto mb-1.5 h-4 w-4 ${
                totalTimeouts > 0 ? "text-rose-400" : "text-zinc-500"
              }`}
            />
            <p className="font-mono text-lg font-bold tabular-nums text-white sm:text-xl">
              {totalTimeouts}/{decisions.length}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Timeouts
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/45 p-3.5 text-center">
            <Gauge
              className={`mx-auto mb-1.5 h-4 w-4 ${
                narratorPatience <= 35
                  ? "text-rose-400"
                  : narratorPatience <= 65
                    ? "text-amber-400"
                    : "text-emerald-400"
              }`}
            />
            <p className="font-mono text-lg font-bold tabular-nums text-white sm:text-xl">
              {narratorPatience}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Patience Left
            </p>
          </div>
        </div>

        {/* Flaw Profile + Clinical Notes */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
              Flaw Profile Breakdown
            </h3>
            <div className="space-y-3">
              {FLAW_META.map((item) => {
                const value = flawProfile[item.key];
                const widthPct = Math.round((value / maxFlawScore) * 100);
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span
                        className={
                          item.key === diagnosis.flaw
                            ? "font-bold text-white"
                            : "text-zinc-400"
                        }
                      >
                        {item.label}
                        {item.key === diagnosis.flaw ? " ★" : ""}
                      </span>
                      <span className="tabular-nums text-zinc-200">
                        {value} pts
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-950">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${item.barClass}`}
                        style={{ width: `${value === 0 ? 4 : widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
            <div>
              <h3 className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                <FileWarning className="h-3.5 w-3.5 text-amber-400" />
                Clinical Findings
              </h3>
              <p className="text-sm leading-relaxed text-zinc-300">
                {diagnosis.clinicalSummary}
              </p>
            </div>

            <div className="border-t border-zinc-800/80 pt-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-rose-400">
                Fatal Flaw
              </p>
              <p className="mt-1 text-sm font-medium text-zinc-100">
                {diagnosis.fatalFlaw}
              </p>
            </div>

            <div className="border-t border-zinc-800/80 pt-3">
              <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400">
                <Sparkles className="h-3 w-3" />
                Prescription
              </p>
              <p className="mt-1 text-sm text-zinc-300">
                {diagnosis.prescription}
              </p>
            </div>
          </div>
        </div>

        {/* Decision Transcript */}
        <div className="mt-6 space-y-2.5 border-t border-zinc-800/80 pt-5">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Scene-by-Scene Evidence Log
          </h3>
          <div className="grid gap-2.5">
            {decisions.map((decision) => {
              const isHiddenTimeout =
                decision.choiceId === HIDDEN_TIMEOUT_CHOICE_ID;
              return (
                <div
                  key={decision.sceneId}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    isHiddenTimeout
                      ? "border-rose-500/40 bg-rose-950/20"
                      : "border-zinc-800/70 bg-zinc-900/50"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      Scene {decision.sceneNumber} · {decision.sceneTitle}
                    </p>
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {decision.choiceLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="rounded-md bg-zinc-950 px-2 py-1 text-zinc-400 tabular-nums">
                      {(decision.time_taken_ms / 1000).toFixed(2)}s
                    </span>
                    <span className="rounded-md bg-zinc-950 px-2 py-1 text-zinc-300">
                      {decision.crowdPercentage}% crowd
                    </span>
                    <span
                      className={`rounded-md border px-2 py-1 uppercase ${
                        isHiddenTimeout
                          ? "border-rose-500/40 text-rose-300"
                          : "border-zinc-800 text-zinc-400"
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
      </article>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Story Library
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Result
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_24px_rgba(244,63,94,0.35)] transition hover:bg-rose-400"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
