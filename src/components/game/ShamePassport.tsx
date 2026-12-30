"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Flame,
  Lock,
  Skull,
  TimerOff,
  X,
} from "lucide-react";
import {
  EMPTY_PASSPORT,
  getDisplayStreak,
  PASSPORT_UPDATED_EVENT,
  readPassport,
  type PlayerPassportState,
} from "@/lib/playerStorage";
import type { FlawKey } from "@/types/story";

const STAMP_META: Array<{
  flaw: FlawKey;
  label: string;
  code: string;
  bg: string;
  rotate: string;
}> = [
  {
    flaw: "cowardly",
    label: "Cowardly",
    code: "C-404",
    bg: "bg-[#4ADE80]",
    rotate: "-rotate-2",
  },
  {
    flaw: "reckless",
    label: "Reckless",
    code: "R-911",
    bg: "bg-[#FFD93D]",
    rotate: "rotate-2",
  },
  {
    flaw: "chaotic",
    label: "Chaotic",
    code: "X-13",
    bg: "bg-[#FF5C77]",
    rotate: "-rotate-1",
  },
  {
    flaw: "paralyzed",
    label: "Paralyzed",
    code: "P-000",
    bg: "bg-[#C4B5FD]",
    rotate: "rotate-2",
  },
];

interface ShamePassportProps {
  compact?: boolean;
}

export function ShamePassport({ compact = false }: ShamePassportProps) {
  const [passport, setPassport] = useState<PlayerPassportState>(EMPTY_PASSPORT);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => setPassport(readPassport());
    sync();
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PASSPORT_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const activeStreak = getDisplayStreak(passport);
  const officialRuns = Object.values(passport.official_runs).sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );
  const earnedStampsCount = STAMP_META.filter(
    (s) => Boolean(passport.collected_stamps[s.flaw])
  ).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-[#FFF3B8] font-mono font-bold text-[#111111] hover:bg-[#FFD93D] ${
          compact
            ? "px-2.5 py-1.5 text-[10px] sm:px-3 sm:text-[11px]"
            : "px-3 py-1.5 text-[11px]"
        }`}
        title="Open Shame Passport"
        aria-label={`Shame Passport: ${activeStreak} day streak, ${passport.total_autopsies} autopsies`}
      >
        <Flame className="h-3.5 w-3.5 text-[#FF5C77]" strokeWidth={2.5} />
        <span className="tabular-nums">
          {compact ? (
            <>
              {activeStreak}d · {passport.total_autopsies}
            </>
          ) : (
            <>
              {activeStreak}d Streak · {passport.total_autopsies}{" "}
              {passport.total_autopsies === 1 ? "Autopsy" : "Autopsies"}
            </>
          )}
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/55 p-4 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="shame-passport-title"
        >
          <div
            className="phase-fade-in nb-card-lg relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#FFFDF7]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-[3px] border-[#111111] bg-[#FFD93D] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="nb-pill flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#111111]">
                  <Award className="h-5 w-5" strokeWidth={2.5} />
                </span>
                <div>
                  <h2
                    id="shame-passport-title"
                    className="font-display text-xl font-extrabold leading-none text-[#111111]"
                  >
                    Shame Passport
                  </h2>
                  <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]/75">
                    Zero-Login Record · Stored Locally
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="nb-btn-sm flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#111111] hover:bg-[#FF5C77]"
                aria-label="Close Shame Passport"
              >
                <X className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              {/* Top Stats Strip */}
              <div className="grid grid-cols-3 gap-3">
                <div className="nb-panel rounded-2xl bg-[#FFF3B8] p-3 text-center">
                  <Flame
                    className="mx-auto mb-1 h-4 w-4 text-[#FF5C77]"
                    strokeWidth={2.5}
                  />
                  <p className="font-mono text-xl font-extrabold tabular-nums text-[#111111]">
                    {activeStreak}d
                  </p>
                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#525252]">
                    Daily Streak
                  </p>
                </div>

                <div className="nb-panel rounded-2xl bg-[#DCFCE7] p-3 text-center">
                  <Skull
                    className="mx-auto mb-1 h-4 w-4 text-[#111111]"
                    strokeWidth={2.5}
                  />
                  <p className="font-mono text-xl font-extrabold tabular-nums text-[#111111]">
                    {passport.total_autopsies}
                  </p>
                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#525252]">
                    Autopsies
                  </p>
                </div>

                <div className="nb-panel rounded-2xl bg-[#FFE4EA] p-3 text-center">
                  <TimerOff
                    className="mx-auto mb-1 h-4 w-4 text-[#111111]"
                    strokeWidth={2.5}
                  />
                  <p className="font-mono text-xl font-extrabold tabular-nums text-[#111111]">
                    {passport.total_timeouts}
                  </p>
                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#525252]">
                    Timeouts
                  </p>
                </div>
              </div>

              {/* Collectible Diagnosis Stamps */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                    Diagnosis Stamps
                  </h3>
                  <span className="nb-pill rounded-full bg-[#C4B5FD] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#111111]">
                    {earnedStampsCount}/4 Collected
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {STAMP_META.map((meta) => {
                    const earned = passport.collected_stamps[meta.flaw];
                    if (earned) {
                      return (
                        <div
                          key={meta.flaw}
                          className={`nb-panel rounded-2xl p-3 ${meta.bg} ${meta.rotate}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="rounded-full border-[1.5px] border-[#111111] bg-white px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#111111]">
                              {meta.code}
                            </span>
                            <span className="font-mono text-[10px] font-extrabold text-[#111111]">
                              ×{earned.count}
                            </span>
                          </div>
                          <p className="mt-2 font-display text-base font-extrabold leading-tight text-[#111111]">
                            {meta.label}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug text-[#111111]/85">
                            “{earned.lastDiagnosisTitle}”
                          </p>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={meta.flaw}
                        className="flex flex-col justify-between rounded-2xl border-[2.5px] border-dashed border-[#111111]/35 bg-[#F4F4F5] p-3 text-[#71717A]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[9px] font-bold uppercase">
                            {meta.code}
                          </span>
                          <Lock className="h-3.5 w-3.5" strokeWidth={2.5} />
                        </div>
                        <p className="mt-2 font-display text-base font-extrabold text-[#525252]">
                          {meta.label}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] font-semibold">
                          Unstamped — earn it
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Official Completed Runs */}
              <div className="space-y-2.5">
                <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                  Locked Official Runs
                </h3>
                {officialRuns.length === 0 ? (
                  <p className="nb-panel rounded-2xl bg-[#FFF6E9] px-4 py-3 text-xs font-semibold text-[#525252]">
                    No official runs locked yet. Finish your first episode to
                    start your streak and lock your diagnosis.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {officialRuns.map((run) => (
                      <Link
                        key={run.slug}
                        href={`/play/${run.slug}`}
                        onClick={() => setOpen(false)}
                        className="nb-btn-sm flex items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-2.5 hover:bg-[#FFF6D6]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-[#111111]">
                            {run.title}
                          </p>
                          <p className="truncate font-mono text-[10px] font-bold text-[#525252]">
                            {run.diagnosisTitle} ·{" "}
                            {(run.avgDecisionTimeMs / 1000).toFixed(2)}s avg ·{" "}
                            {run.timeoutsCount} timeout
                            {run.timeoutsCount === 1 ? "" : "s"}
                          </p>
                        </div>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-[#111111]"
                          strokeWidth={2.5}
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
