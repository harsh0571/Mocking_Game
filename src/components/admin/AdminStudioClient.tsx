"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Flame,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Rocket,
  Sparkles,
  Terminal,
  XCircle,
} from "lucide-react";
import type {
  BrutalityTier,
  GenerationJobRow,
  NarratorPersona,
  StoryRow,
} from "@/types/story";

interface AdminStudioClientProps {
  initialConfigured: boolean;
  initialAuthenticated: boolean;
}

const PERSONA_OPTIONS: Array<{
  id: NarratorPersona;
  label: string;
  badge: string;
}> = [
  { id: "GTA_UNHINGED", label: "GTA Unhinged", badge: "GTA UNHINGED" },
  { id: "LAMAR_PILEON", label: "Lamar Pile-On", badge: "LAMAR PILE-ON" },
  { id: "VEEP_CYNICAL", label: "Veep Cynical", badge: "VEEP CYNICAL" },
  { id: "GLADOS_DEADPAN", label: "GLaDOS Deadpan", badge: "GLADOS DEADPAN" },
];

type AdminStoryItem = Omit<StoryRow, "story_manifest"> & {
  brutality_tier?: BrutalityTier | null;
  voiceLabel?: string | null;
  narrator_persona_id?: NarratorPersona | null;
  personaLabel?: string | null;
};

interface ActiveJobStatus {
  job_id: string;
  status: string;
  stage: string;
  story_id?: string | null;
  slug?: string | null;
  brutality_tier?: BrutalityTier | null;
  persona?: NarratorPersona | null;
  saved_to?: "supabase" | "local" | null;
  local_dir?: string | null;
  cost_usd?: number;
  error_log?: string | null;
}

function normalizeStatusBadge(status: string): { label: string; className: string } {
  const upper = status.toUpperCase();
  if (upper === "LIVE" || upper === "PUBLISHED") {
    return {
      label: "LIVE",
      className: "bg-[#4ADE80] text-[#111111]",
    };
  }
  if (upper === "ARCHIVED") {
    return {
      label: "ARCHIVED",
      className: "bg-[#E4E4E7] text-[#3F3F46]",
    };
  }
  return {
    label: "DRAFT",
    className: "bg-[#FFD93D] text-[#111111]",
  };
}

function jobStatusBadge(status: string): string {
  const upper = status.toUpperCase();
  if (upper === "COMPLETED" || upper === "SUCCEEDED") {
    return "bg-[#4ADE80] text-[#111111]";
  }
  if (upper === "FAILED") {
    return "bg-[#FF5C77] text-[#111111]";
  }
  return "bg-[#FFD93D] text-[#111111]";
}

export function AdminStudioClient({
  initialConfigured,
  initialAuthenticated,
}: AdminStudioClientProps) {
  const [configured] = useState(initialConfigured);
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [stories, setStories] = useState<AdminStoryItem[]>([]);
  const [jobs, setJobs] = useState<GenerationJobRow[]>([]);
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(false);

  const [premise, setPremise] = useState("");
  const [brutalityTier, setBrutalityTier] = useState<BrutalityTier>("18_RAW");
  const [persona, setPersona] = useState<NarratorPersona>("GTA_UNHINGED");
  const [dryRun, setDryRun] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<ActiveJobStatus | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await fetch("/api/admin/stories", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = (await res.json()) as {
        supabaseConfigured?: boolean;
        stories?: AdminStoryItem[];
        jobs?: GenerationJobRow[];
        error?: string | null;
      };
      setSupabaseConfigured(Boolean(data.supabaseConfigured));
      setStories(data.stories ?? []);
      setJobs(data.jobs ?? []);
      if (data.error) setListError(data.error);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Failed to load stories.");
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      void fetchDashboard();
    }
  }, [authenticated, fetchDashboard]);

  // Poll active generation job status every 2.5s until terminal state (stop cleanly after repeated errors)
  useEffect(() => {
    if (!activeJob) return;
    const upper = activeJob.status.toUpperCase();
    if (upper === "COMPLETED" || upper === "FAILED" || upper === "SUCCEEDED") {
      return;
    }

    let consecutiveErrors = 0;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/admin/jobs/${activeJob.job_id}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          setAuthenticated(false);
          setGenerating(false);
          return;
        }
        if (!res.ok) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 5) {
            setGenerating(false);
            setActiveJob((prev) =>
              prev
                ? {
                    ...prev,
                    status: "FAILED",
                    stage: "Lost connection to job status",
                    error_log:
                      "Story Factory stopped reporting this job (HTTP " +
                      res.status +
                      "). It may have restarted — check your terminal logs.",
                  }
                : null
            );
          }
          return;
        }
        consecutiveErrors = 0;
        const next = (await res.json()) as ActiveJobStatus;
        setActiveJob(next);
        const nextUpper = next.status.toUpperCase();
        if (nextUpper === "COMPLETED" || nextUpper === "FAILED" || nextUpper === "SUCCEEDED") {
          setGenerating(false);
          void fetchDashboard();
        }
      } catch {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 5) {
          setGenerating(false);
          setActiveJob((prev) =>
            prev
              ? {
                  ...prev,
                  status: "FAILED",
                  stage: "Polling failed",
                  error_log:
                    "Could not reach /api/admin/jobs after multiple retries. Check if Next.js and Story Factory are running.",
                }
              : null
          );
        }
      }
    }, 2500);

    return () => window.clearInterval(timer);
  }, [activeJob, fetchDashboard]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAuthError(data.error || "Authentication failed.");
        return;
      }
      setPassword("");
      setAuthenticated(true);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setStories([]);
    setJobs([]);
  };

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (premise.trim().length < 5) {
      setGenError("Enter a premise of at least 5 characters.");
      return;
    }

    setGenError(null);
    setGenerating(true);
    setActiveJob(null);

    try {
      const res = await fetch("/api/admin/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          premise: premise.trim(),
          brutality_tier: brutalityTier,
          persona,
          dry_run: dryRun,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        job_id?: string;
        status?: string;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.job_id) {
        setGenError(data.error || "Could not start Story Factory job.");
        setGenerating(false);
        return;
      }

      setActiveJob({
        job_id: data.job_id,
        status: data.status || "RUNNING",
        stage: data.message || "Queued for Story Factory worker",
      });
      setPremise("");
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Network error.");
      setGenerating(false);
    }
  };

  const handlePublish = async (id: string) => {
    setMutatingId(id);
    try {
      const res = await fetch(`/api/admin/stories/${id}/publish`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchDashboard();
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setListError(data.error || "Failed to publish story.");
      }
    } finally {
      setMutatingId(null);
    }
  };

  const handleArchive = async (id: string) => {
    setMutatingId(id);
    try {
      const res = await fetch(`/api/admin/stories/${id}/archive`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchDashboard();
      }
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b-[3px] border-[#111111] bg-[#FFFDF7]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#111111] hover:bg-[#FFD93D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.5} />
            Back to Home
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="nb-pill inline-flex items-center gap-1.5 rounded-full bg-[#FFA62B] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111] sm:text-[11px]">
              <Flame className="h-3 w-3" strokeWidth={2.5} />
              Admin Studio
            </span>
            {authenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#111111] hover:bg-[#FFE4EA]"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={2.5} />
                Lock
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {!authenticated ? (
          <section className="nb-card-lg mx-auto max-w-md rounded-3xl bg-white p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-3.5">
              <span className="nb-pill flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFD93D] text-[#111111]">
                <Lock className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-[#111111]">
                  Admin Studio Locked
                </h1>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#525252]">
                  Protected by ADMIN_SECRET
                </p>
              </div>
            </div>

            {!configured && (
              <div className="nb-panel mb-5 rounded-2xl bg-[#FFF3B8] p-3.5 text-xs font-semibold text-[#111111]">
                Set <code className="font-mono font-extrabold">ADMIN_SECRET</code> in your{" "}
                <code className="font-mono">.env.local</code> file and restart the
                Next.js server to unlock Admin Studio.
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password"
                  className="block font-mono text-xs font-bold uppercase tracking-wider text-[#111111]"
                >
                  Admin Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter ADMIN_SECRET"
                  className="nb-input w-full rounded-2xl px-4 py-3 text-sm font-medium placeholder-[#71717A]"
                  required
                />
              </div>

              {authError && (
                <p className="nb-panel rounded-xl bg-[#FFE4EA] px-3 py-2 text-xs font-bold text-[#9F1239]">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading || !configured}
                className="nb-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FF5C77] px-4 py-3.5 text-sm font-extrabold text-[#111111] hover:bg-[#FF758F] disabled:cursor-not-allowed disabled:bg-[#E4E4E7] disabled:text-[#3F3F46] disabled:shadow-[2px_2px_0_#111111]"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" strokeWidth={2.5} />
                )}
                Unlock Studio
              </button>
            </form>
          </section>
        ) : (
          <div className="space-y-10">
            {/* Title */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b-[3px] border-[#111111] pb-5">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#525252]">
                  Story Factory · Control Room
                </p>
                <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
                  Admin Studio
                </h1>
              </div>

              <button
                type="button"
                onClick={() => void fetchDashboard()}
                className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-bold text-[#111111] hover:bg-[#FFD93D]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`}
                  strokeWidth={2.5}
                />
                Refresh
              </button>
            </div>

            {/* Generate Story Form */}
            <section className="nb-card-lg overflow-hidden rounded-3xl bg-white">
              <div className="flex items-center gap-3 border-b-[3px] border-[#111111] bg-[#FFD93D] px-5 py-4 sm:px-6">
                <span className="nb-pill flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#111111]">
                  <Sparkles className="h-5 w-5" strokeWidth={2.5} />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#111111]">
                    Generate New Episode
                  </h2>
                  <p className="text-xs font-semibold text-[#27272A]">
                    Triggers <code className="font-mono font-bold">POST /generate</code>{" "}
                    on the Python Story Factory (6 scenes + 4 endings · 10 WebP · 34 MP3).
                  </p>
                </div>
              </div>

              <form onSubmit={handleGenerate} className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    value={premise}
                    onChange={(e) => setPremise(e.target.value)}
                    placeholder='e.g. "Sent a spicy screenshot to the family group chat"'
                    className="nb-input flex-1 rounded-2xl px-4 py-3 text-sm font-medium placeholder-[#71717A]"
                  />

                  <button
                    type="submit"
                    disabled={generating}
                    className="nb-btn inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF5C77] px-6 py-3 text-sm font-extrabold text-[#111111] hover:bg-[#FF758F] disabled:opacity-50"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Rocket className="h-4 w-4" strokeWidth={2.5} />
                    )}
                    Generate Draft
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Roast brutality tier"
                  >
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#525252]">
                      Roast Tier:
                    </span>
                    <button
                      type="button"
                      onClick={() => setBrutalityTier("16_SHARP")}
                      className={`nb-pill rounded-full px-3.5 py-1.5 font-mono text-xs font-extrabold uppercase transition ${
                        brutalityTier === "16_SHARP"
                          ? "bg-[#FFD93D] text-[#111111]"
                          : "bg-white text-[#525252] hover:bg-[#FFF6E9]"
                      }`}
                    >
                      16+ SHARP
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrutalityTier("18_RAW")}
                      className={`nb-pill rounded-full px-3.5 py-1.5 font-mono text-xs font-extrabold uppercase transition ${
                        brutalityTier === "18_RAW"
                          ? "bg-[#FF5C77] text-[#111111]"
                          : "bg-white text-[#525252] hover:bg-[#FFE4EA]"
                      }`}
                    >
                      18+ RAW
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="narrator-persona"
                      className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#525252]"
                    >
                      Persona:
                    </label>
                    <select
                      id="narrator-persona"
                      value={persona}
                      onChange={(e) => setPersona(e.target.value as NarratorPersona)}
                      className="nb-input rounded-full px-3.5 py-1.5 font-mono text-xs font-extrabold text-[#111111]"
                    >
                      {PERSONA_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#27272A]">
                    <input
                      type="checkbox"
                      checked={dryRun}
                      onChange={(e) => setDryRun(e.target.checked)}
                      className="h-4 w-4 rounded border-2 border-[#111111] accent-[#FF5C77]"
                    />
                    Dry-run mode (placeholder WebP/MP3 — zero Azure billing)
                  </label>
                </div>

                {genError && (
                  <div className="nb-panel rounded-2xl bg-[#FFE4EA] px-4 py-3 text-xs font-bold text-[#9F1239]">
                    {genError}
                  </div>
                )}

                {activeJob && (
                  <div className="nb-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFF6E9] px-4 py-3">
                    <div className="flex items-center gap-2.5 text-xs">
                      {activeJob.status.toUpperCase() === "COMPLETED" ||
                      activeJob.status.toUpperCase() === "SUCCEEDED" ? (
                        <CheckCircle2 className="h-5 w-5 text-[#15803D]" strokeWidth={2.5} />
                      ) : activeJob.status.toUpperCase() === "FAILED" ? (
                        <XCircle className="h-5 w-5 text-[#E11D48]" strokeWidth={2.5} />
                      ) : (
                        <Loader2 className="h-5 w-5 animate-spin text-[#B45309]" />
                      )}
                      <div>
                        <p className="font-mono font-extrabold text-[#111111]">
                          Job {activeJob.job_id.slice(0, 8)} ·{" "}
                          {activeJob.status.toUpperCase()}
                        </p>
                        <p className="font-medium text-[#3F3F46]">
                          {activeJob.error_log || activeJob.stage}
                        </p>
                      </div>
                    </div>

                    {activeJob.slug &&
                    (activeJob.status.toUpperCase() === "COMPLETED" ||
                      activeJob.status.toUpperCase() === "SUCCEEDED") ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {activeJob.brutality_tier && (
                          <span
                            className={`nb-pill rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#111111] ${
                              activeJob.brutality_tier === "18_RAW"
                                ? "bg-[#FF5C77]"
                                : "bg-[#FFD93D]"
                            }`}
                          >
                            {activeJob.brutality_tier === "18_RAW"
                              ? "18+ RAW"
                              : "16+ SHARP"}
                          </span>
                        )}
                        {activeJob.persona && (
                          <span className="nb-pill rounded-full bg-[#C4B5FD] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#111111]">
                            {activeJob.persona.replace("_", " ")}
                          </span>
                        )}
                        {activeJob.saved_to === "local" && (
                          <span className="nb-pill rounded-full bg-[#FFD93D] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#111111]">
                            Local Draft
                          </span>
                        )}
                        <Link
                          href={`/play/${activeJob.slug}?preview=true`}
                          className="nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-[#7CC4FF] px-3.5 py-1.5 text-xs font-bold text-[#111111]"
                        >
                          Play Draft
                          <ExternalLink className="h-3 w-3" strokeWidth={2.5} />
                        </Link>
                      </div>
                    ) : null}
                  </div>
                )}
              </form>
            </section>

            {/* Stories Drafts & Library List */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b-[3px] border-[#111111] pb-3">
                <h2 className="font-display text-2xl font-extrabold text-[#111111]">
                  Drafts & Story Library
                </h2>
                <span className="nb-pill rounded-full bg-[#C4B5FD] px-3 py-0.5 font-mono text-xs font-bold text-[#111111]">
                  {stories.length} rows
                </span>
              </div>

              {!supabaseConfigured && (
                <div className="nb-panel rounded-2xl bg-[#FFF3B8] px-4 py-3 text-xs font-semibold text-[#111111]">
                  Supabase credentials are not configured yet. Add{" "}
                  <code className="font-mono font-bold">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
                  <code className="font-mono font-bold">.env.local</code>, then apply{" "}
                  <code className="font-mono font-bold">001_initial_schema.sql</code> and{" "}
                  <code className="font-mono font-bold">002_storage_bucket.sql</code>.
                </div>
              )}

              {listError && (
                <div className="nb-panel rounded-2xl bg-[#FFE4EA] px-4 py-3 text-xs font-bold text-[#9F1239]">
                  {listError}
                </div>
              )}

              {stories.length === 0 ? (
                <div className="nb-card-sm rounded-3xl bg-white p-8 text-center text-sm font-medium text-[#3F3F46]">
                  No stories in Supabase yet. Run{" "}
                  <code className="rounded-lg border-[1.5px] border-[#111111] bg-[#FFF3B8] px-2 py-0.5 font-mono text-xs font-bold text-[#111111]">
                    python factory/pipeline.py --premise &quot;Sent a spicy screenshot to the family group chat&quot;
                  </code>{" "}
                  or use the Generate form above.
                </div>
              ) : (
                <div className="grid gap-4">
                  {stories.map((story) => {
                    const badge = normalizeStatusBadge(story.status);
                    const isLive = badge.label === "LIVE";
                    const busy = mutatingId === story.id;

                    return (
                      <div
                        key={story.id}
                        className="nb-card-sm flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-4 sm:p-5"
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          {story.thumbnail_url ? (
                            <img
                              src={story.thumbnail_url}
                              alt={story.title}
                              className="h-14 w-24 shrink-0 rounded-2xl border-[2.5px] border-[#111111] object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#111111] bg-[#FFF6E9] font-mono text-[10px] font-bold text-[#525252]">
                              NO ART
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`nb-pill rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                              {(story.voiceLabel || story.brutality_tier) && (
                                <span
                                  className={`rounded-full border-[1.5px] border-[#111111] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111] ${
                                    story.brutality_tier === "18_RAW"
                                      ? "bg-[#FF5C77]"
                                      : "bg-[#FFD93D]"
                                  }`}
                                >
                                  {story.voiceLabel ??
                                    (story.brutality_tier === "18_RAW"
                                      ? "18+ RAW"
                                      : "16+ SHARP")}
                                </span>
                              )}
                              {(story.personaLabel || story.narrator_persona_id) && (
                                <span className="rounded-full border-[1.5px] border-[#111111] bg-[#C4B5FD] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]">
                                  {story.personaLabel ??
                                    story.narrator_persona_id?.replace("_", " ")}
                                </span>
                              )}
                              <span className="truncate font-display text-lg font-extrabold text-[#111111]">
                                {story.title}
                              </span>
                            </div>
                            <p className="truncate text-xs font-medium text-[#3F3F46]">
                              {story.premise}
                            </p>
                            <p className="font-mono text-[11px] font-bold text-[#525252]">
                              /{story.slug} · {story.play_count} plays
                              {story.publish_date ? ` · ${story.publish_date}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <Link
                            href={`/play/${story.slug}?preview=true`}
                            className="nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#111111] hover:bg-[#7CC4FF]"
                          >
                            Preview
                            <ExternalLink className="h-3 w-3" strokeWidth={2.5} />
                          </Link>

                          {!isLive && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handlePublish(story.id)}
                              className="nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-[#4ADE80] px-4 py-1.5 text-xs font-extrabold text-[#111111] disabled:opacity-50"
                            >
                              {busy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Rocket className="h-3 w-3" strokeWidth={2.5} />
                              )}
                              Publish Today
                            </button>
                          )}

                          {badge.label !== "ARCHIVED" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleArchive(story.id)}
                              className="nb-btn-sm inline-flex items-center justify-center rounded-full bg-[#FFF6E9] p-2 text-[#111111] hover:bg-[#FFE4EA] disabled:opacity-50"
                              title="Archive story"
                              aria-label="Archive story"
                            >
                              <Archive className="h-3.5 w-3.5" strokeWidth={2.5} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Generation Jobs */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 border-b-[3px] border-[#111111] pb-3">
                <Terminal className="h-5 w-5 text-[#111111]" strokeWidth={2.5} />
                <h2 className="font-display text-2xl font-extrabold text-[#111111]">
                  Recent Factory Jobs
                </h2>
              </div>

              {jobs.length === 0 ? (
                <p className="text-sm font-medium text-[#525252]">
                  No generation jobs logged yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {jobs.map((job) => (
                    <div
                      key={job.id}
                      className="nb-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#111111]">
                          {job.seed_prompt}
                        </p>
                        {job.error_log && (
                          <p className="truncate font-mono text-[11px] font-semibold text-[#B91C1C]">
                            {job.error_log}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 font-mono font-bold">
                        <span className="text-[#525252]">
                          ${Number(job.cost_usd || 0).toFixed(4)}
                        </span>
                        <span
                          className={`nb-pill rounded-full px-2.5 py-0.5 text-[10px] uppercase ${jobStatusBadge(
                            job.status
                          )}`}
                        >
                          {job.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
