"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  FileWarning,
  Gauge,
  Loader2,
  RotateCcw,
  Share2,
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
  playerName?: string;
  isReplayMode?: boolean;
  officialRunLocked?: boolean;
  onReplay: () => void;
  onChaosReplay?: () => void;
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
  playerName,
  isReplayMode = false,
  officialRunLocked = false,
  onReplay,
  onChaosReplay,
}: AutopsyCardProps) {
  const [shared, setShared] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const cleanName = (playerName ?? "").trim();

  // Pick the most humiliating decision: timeout first, otherwise rarest crowd %
  const worstDecision =
    decisions.length > 0
      ? [...decisions].sort((a, b) => {
          if (a.timedOut !== b.timedOut) return a.timedOut ? -1 : 1;
          return a.crowdPercentage - b.crowdPercentage;
        })[0]
      : null;

  const worstCallBadge = worstDecision
    ? worstDecision.timedOut
      ? `Only ${worstDecision.crowdPercentage}% froze this hard`
      : `Only ${worstDecision.crowdPercentage}% panicked this hard`
    : null;

  const handleDownloadPng = async () => {
    if (!cardRef.current || downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#FDFBF7",
      });
      const link = document.createElement("a");
      link.download = `autopsy-${story.slug}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setDownloadError("Could not export PNG — try taking a screenshot.");
    } finally {
      setDownloading(false);
    }
  };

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

  const handleShareChallenge = async () => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/play/${story.slug}`
        : `/play/${story.slug}`;
    const taunt = `I survived "${story.title}" on AUTOPSY with ${totalTimeouts} timeouts and got diagnosed as "${diagnosis.diagnosisTitle}" (${avgSec}s avg). Think you can do better? ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(taunt);
      setShared(true);
      window.setTimeout(() => setShared(false), 2400);
    } catch {
      setShared(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      {/* =================================================================
          GROUP-CHAT-SIZED EXPORTABLE PNG CARD
          Strictly scoped so WhatsApp / Instagram Story shares stay compact!
      ================================================================= */}
      <article
        ref={cardRef}
        className="nb-card-lg relative overflow-hidden rounded-3xl bg-[#FDFBF7]"
      >
        {/* Header Band */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 border-b-[3px] border-[#111111] px-5 py-3.5 sm:px-6 ${dominantMeta.headerBg}`}
        >
          <div className="flex items-center gap-2.5">
            <span className="nb-pill flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#111111]">
              <Skull className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]/80">
                {story.title}
              </p>
              <p className="font-mono text-[11px] font-extrabold text-[#111111]">
                {caseNumber}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isReplayMode ? (
              <span className="nb-pill rounded-full bg-[#C4B5FD] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
                Replay Mode
              </span>
            ) : officialRunLocked ? (
              <span className="nb-pill rounded-full bg-[#4ADE80] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
                Official Run
              </span>
            ) : null}
            <span className="nb-pill rounded-full bg-white px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
              {diagnosis.flaw}
            </span>
          </div>
        </div>

        {/* Compact Summary Body */}
        <div className="space-y-4 p-5 sm:p-6">
          {/* Ending Artwork */}
          {diagnosis.ending_image_url && (
            <div className="nb-panel overflow-hidden rounded-2xl bg-[#111111]">
              <img
                src={diagnosis.ending_image_url}
                alt={diagnosis.diagnosisTitle}
                crossOrigin="anonymous"
                className="aspect-[5/3] max-h-52 w-full object-contain"
              />
            </div>
          )}

          {/* Diagnosis Title & Tagline */}
          <div className="relative space-y-1.5 pr-0 sm:pr-28">
            <div className="nb-pill pointer-events-none absolute top-0 right-0 hidden rotate-6 rounded-full bg-[#FFD93D] px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-[#111111] sm:block">
              DIAGNOSED
            </div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252]">
              {cleanName
                ? `Official Subject Diagnosis · ${cleanName}`
                : "Official Subject Diagnosis"}
            </p>
            <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#111111] sm:text-3xl">
              {diagnosis.diagnosisTitle}
            </h2>
            <p className="text-sm font-semibold text-[#3F3F46]">
              {diagnosis.subtitle}
            </p>
          </div>

          {/* Worst Choice Spotlight */}
          {worstDecision && worstCallBadge && (
            <div className="nb-panel flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#FFE4EA] px-4 py-3">
              <div className="min-w-0 space-y-0.5">
                <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#FF5C77] px-2.5 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#111111]">
                  Worst Choice · Scene {worstDecision.sceneNumber}
                </span>
                <p className="text-sm font-extrabold text-[#111111]">
                  “{worstDecision.choiceLabel}”
                </p>
              </div>
              <span className="nb-pill shrink-0 rounded-full bg-[#FFD93D] px-3 py-1 font-mono text-[10px] font-extrabold text-[#111111]">
                {worstCallBadge}
              </span>
            </div>
          )}

          {/* 3 Compact Stat Boxes */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="nb-panel rounded-2xl bg-[#FFF3B8] p-3 text-center">
              <Clock
                className="mx-auto mb-1 h-4 w-4 text-[#111111]"
                strokeWidth={2.5}
              />
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#111111] sm:text-xl">
                {avgSec}s
              </p>
              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#404040]">
                Avg Decision
              </p>
            </div>

            <div className="nb-panel rounded-2xl bg-[#FFE4EA] p-3 text-center">
              <TimerOff
                className="mx-auto mb-1 h-4 w-4 text-[#111111]"
                strokeWidth={2.5}
              />
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#111111] sm:text-xl">
                {totalTimeouts}/{decisions.length}
              </p>
              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#404040]">
                Timeouts
              </p>
            </div>

            <div className="nb-panel rounded-2xl bg-[#DCFCE7] p-3 text-center">
              <Gauge
                className="mx-auto mb-1 h-4 w-4 text-[#111111]"
                strokeWidth={2.5}
              />
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#111111] sm:text-xl">
                {narratorPatience}
              </p>
              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#404040]">
                Patience Left
              </p>
            </div>
          </div>

          {/* Compact Fatal Flaw + Prescription Box */}
          <div className="nb-panel grid gap-3 rounded-2xl bg-[#FFF6E9] p-4 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#B91C1C]">
                <FileWarning className="h-3.5 w-3.5" strokeWidth={2.5} />
                Fatal Flaw
              </p>
              <p className="mt-1 text-xs font-bold leading-relaxed text-[#111111]">
                {diagnosis.fatalFlaw}
              </p>
            </div>

            <div className="border-t-[2px] border-[#111111]/15 pt-3 sm:border-t-0 sm:border-l-[2px] sm:pt-0 sm:pl-3">
              <p className="flex items-center gap-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} />
                Prescription
              </p>
              <p className="mt-1 text-xs font-medium leading-relaxed text-[#27272A]">
                {diagnosis.prescription}
              </p>
            </div>
          </div>
        </div>

        {/* Subtle Shareable Card Footer */}
        <div className="border-t-[2.5px] border-[#111111] bg-[#111111] px-5 py-2 text-center">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFD93D]">
            AUTOPSY · Daily Roast Game
          </p>
        </div>
      </article>

      {downloadError && (
        <p className="nb-panel rounded-2xl bg-[#FFE4EA] px-4 py-2 text-center text-xs font-bold text-[#9F1239]">
          {downloadError}
        </p>
      )}

      {/* Primary Action Bar (clean, deduplicated CTAs) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-[#111111] hover:bg-[#FFD93D]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          Story Library
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            disabled={downloading}
            className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-[#FFD93D] px-4 py-3 text-sm font-extrabold text-[#111111] hover:bg-[#FFE36E] disabled:opacity-60"
          >
            {downloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" strokeWidth={2.5} />
                Download Card (PNG)
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleShareChallenge()}
            className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-[#4ADE80] px-4 py-3 text-sm font-extrabold text-[#111111] hover:bg-[#6EE7B7]"
          >
            {shared ? (
              <>
                <Check className="h-4 w-4" strokeWidth={2.5} />
                Copied to clipboard!
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" strokeWidth={2.5} />
                Share / Challenge a Friend
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onChaosReplay ?? onReplay}
            className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-[#FF5C77] px-5 py-3 text-sm font-extrabold text-[#111111] hover:bg-[#FF758F]"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
            Chaos Replay
          </button>
        </div>
      </div>

      {/* =================================================================
          WEB-ONLY FULL RUN DETAILS (outside & below exported PNG container)
      ================================================================= */}
      <section className="nb-card space-y-5 rounded-3xl bg-white p-5 sm:p-6">
        <div className="space-y-3">
          <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#111111]">
            Full Flaw Breakdown
          </h3>
          <blockquote
            className={`nb-panel rounded-2xl px-4 py-3 text-sm font-bold italic leading-relaxed text-[#111111] ${dominantMeta.softBg}`}
          >
            “{diagnosis.roastQuote}”
          </blockquote>
          <p className="text-xs font-medium leading-relaxed text-[#3F3F46] sm:text-sm">
            {diagnosis.clinicalSummary}
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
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
                  <div className="h-3 w-full overflow-hidden rounded-full border-[2px] border-[#111111] bg-[#FFF6E9]">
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

        <div className="space-y-3 border-t-[2.5px] border-[#111111]/15 pt-5">
          <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#111111]">
            Scene-by-Scene Evidence Log
          </h3>
          <div className="grid gap-2.5">
            {decisions.map((decision) => {
              const isTimedOut =
                decision.timedOut ||
                decision.choiceId === HIDDEN_TIMEOUT_CHOICE_ID;
              return (
                <div
                  key={decision.sceneId}
                  className={`nb-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                    isTimedOut ? "bg-[#FFE4EA]" : "bg-[#FFF6E9]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252]">
                      Scene {decision.sceneNumber} · {decision.sceneTitle}
                    </p>
                    <p className="truncate text-sm font-bold text-[#111111]">
                      {isTimedOut ? "Froze Solid" : decision.choiceLabel}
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
                        isTimedOut ? "bg-[#FF5C77]" : "bg-[#EDE9FE]"
                      }`}
                    >
                      {isTimedOut ? "Timed Out" : decision.flaw}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
