"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  FileWarning,
  RotateCcw,
  Share2,
  Skull,
  Sparkles,
  TimerOff,
} from "lucide-react";
import type {
  AutopsyProfile,
  FoldbackStory,
  PsychologicalTraits,
  RecordedDecision,
} from "@/types/story";

interface AutopsyCardProps {
  story: FoldbackStory;
  profile: AutopsyProfile;
  traits: PsychologicalTraits;
  decisions: RecordedDecision[];
  onReplay: () => void;
}

const TRAIT_META: Array<{
  key: keyof PsychologicalTraits;
  label: string;
  barClass: string;
}> = [
  { key: "ego", label: "Ego Voltage", barClass: "bg-amber-400" },
  { key: "panic", label: "Panic Index", barClass: "bg-rose-500" },
  { key: "delusion", label: "Founder Delusion", barClass: "bg-violet-400" },
  { key: "morality", label: "Residual Morality", barClass: "bg-sky-400" },
  { key: "survival", label: "Roach Survival", barClass: "bg-emerald-400" },
];

export function AutopsyCard({
  story,
  profile,
  traits,
  decisions,
  onReplay,
}: AutopsyCardProps) {
  const [copied, setCopied] = useState(false);

  const timeoutCount = decisions.filter((d) => d.timedOut).length;
  const averageCrowdAlignment =
    decisions.length > 0
      ? Math.round(
          decisions.reduce((sum, d) => sum + d.crowdPercentage, 0) /
            decisions.length
        )
      : 0;

  const caseNumber = `CASE-${story.episodeNumber.toString().padStart(2, "0")}-${profile.diagnosisCode}`;

  const buildShareText = () =>
    [
      `PSYCHOLOGICAL AUTOPSY // ${story.title}`,
      `Diagnosis: ${profile.diagnosisTitle} (${profile.diagnosisCode})`,
      `"${profile.roastQuote}"`,
      `Crowd Alignment: ${averageCrowdAlignment}% | Timeouts: ${timeoutCount}/${decisions.length}`,
      `Ego ${traits.ego}% · Panic ${traits.panic}% · Delusion ${traits.delusion}% · Morality ${traits.morality}% · Survival ${traits.survival}%`,
      `Fatal Flaw: ${profile.fatalFlaw}`,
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

  const handleShare = async () => {
    const text = buildShareText();
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `My Autopsy: ${profile.diagnosisTitle}`,
          text,
          url: window.location.href,
        });
        return;
      } catch {
        // Fallback to clipboard copy if share sheet dismissed/unavailable
      }
    }
    await handleCopy();
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      {/* Shareable Forensic Dossier Card */}
      <article
        className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-8"
        style={{
          boxShadow: `0 0 0 1px rgba(255,255,255,0.03), 0 24px 80px -20px ${profile.accentColor}30`,
        }}
      >
        {/* Subtle top accent ribbon */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1"
          style={{
            background: `linear-gradient(90deg, transparent, ${profile.accentColor}, transparent)`,
          }}
        />

        {/* Decorative forensic stamp */}
        <div className="pointer-events-none absolute top-6 right-6 hidden rotate-12 rounded-md border-2 border-rose-500/25 px-3 py-1 font-mono text-xs font-bold uppercase tracking-[0.25em] text-rose-500/35 sm:block">
          EXPOSED
        </div>

        {/* Header Meta */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900"
              style={{ color: profile.accentColor }}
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

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 font-mono text-[11px] text-zinc-300">
              {averageCrowdAlignment}% crowd sync
            </span>
            {timeoutCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-950/50 px-2.5 py-1 font-mono text-[11px] text-rose-300">
                <TimerOff className="h-3 w-3" />
                {timeoutCount} choke{timeoutCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>

        {/* Primary Diagnosis */}
        <div className="mb-7 space-y-2">
          <p
            className="font-mono text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: profile.accentColor }}
          >
            Official Subject Classification
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {profile.diagnosisTitle}
          </h2>
          <p className="text-sm text-zinc-400 sm:text-base">
            {profile.subtitle}
          </p>
        </div>

        {/* Highlight Roast Quote */}
        <blockquote
          className="mb-7 rounded-xl border-l-2 bg-zinc-900/70 px-5 py-4 italic text-zinc-200"
          style={{ borderLeftColor: profile.accentColor }}
        >
          “{profile.roastQuote}”
        </blockquote>

        {/* Trait Spectrum + Clinical Notes */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
              Neural Telemetry Breakdown
            </h3>
            <div className="space-y-3">
              {TRAIT_META.map((trait) => {
                const value = traits[trait.key];
                return (
                  <div key={trait.key} className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-zinc-300">{trait.label}</span>
                      <span className="tabular-nums text-zinc-100">
                        {value}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-950">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${trait.barClass}`}
                        style={{ width: `${value}%` }}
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
                {profile.clinicalSummary}
              </p>
            </div>

            <div className="border-t border-zinc-800/80 pt-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-rose-400">
                Fatal Flaw
              </p>
              <p className="mt-1 text-sm font-medium text-zinc-100">
                {profile.fatalFlaw}
              </p>
            </div>

            <div className="border-t border-zinc-800/80 pt-3">
              <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400">
                <Sparkles className="h-3 w-3" />
                Prescription
              </p>
              <p className="mt-1 text-sm text-zinc-300">
                {profile.prescription}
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
            {decisions.map((decision) => (
              <div
                key={decision.sceneId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/70 bg-zinc-900/50 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                    Scene {decision.sceneNumber} · {decision.sceneTitle}
                  </p>
                  <p className="truncate text-sm font-medium text-zinc-100">
                    {decision.timedOut ? "⏱ Timed out — " : ""}
                    {decision.choiceLabel}
                  </p>
                </div>

                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="rounded-md bg-zinc-950 px-2 py-1 text-zinc-300">
                    {decision.crowdPercentage}% crowd
                  </span>
                  <span className="rounded-md border border-zinc-800 px-2 py-1 uppercase text-zinc-400">
                    {decision.archetype}
                  </span>
                </div>
              </div>
            ))}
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
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                Copied Autopsy
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Card
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
          >
            <Share2 className="h-4 w-4" />
            Share
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(244,63,94,0.35)] transition hover:bg-rose-400"
          >
            <RotateCcw className="h-4 w-4" />
            Replay Run
          </button>
        </div>
      </div>
    </div>
  );
}
