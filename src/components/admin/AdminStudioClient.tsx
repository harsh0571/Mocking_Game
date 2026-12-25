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
import type { GenerationJobRow, StoryRow } from "@/types/story";

interface AdminStudioClientProps {
  initialConfigured: boolean;
  initialAuthenticated: boolean;
}

type AdminStoryItem = Omit<StoryRow, "story_manifest">;

interface ActiveJobStatus {
  job_id: string;
  status: string;
  stage: string;
  story_id?: string | null;
  slug?: string | null;
  cost_usd?: number;
  error_log?: string | null;
}

function normalizeStatusBadge(status: string): { label: string; className: string } {
  const upper = status.toUpperCase();
  if (upper === "LIVE" || upper === "PUBLISHED") {
    return {
      label: "LIVE",
      className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    };
  }
  if (upper === "ARCHIVED") {
    return {
      label: "ARCHIVED",
      className: "border-zinc-700 bg-zinc-900 text-zinc-400",
    };
  }
  return {
    label: "DRAFT",
    className: "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]",
  };
}

function jobStatusBadge(status: string): string {
  const upper = status.toUpperCase();
  if (upper === "COMPLETED" || upper === "SUCCEEDED") {
    return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  }
  if (upper === "FAILED") {
    return "border-[#E11D48]/50 bg-[#E11D48]/15 text-rose-300";
  }
  return "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]";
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

  // Poll active generation job status every 2.5s until terminal state
  useEffect(() => {
    if (!activeJob) return;
    const upper = activeJob.status.toUpperCase();
    if (upper === "COMPLETED" || upper === "FAILED" || upper === "SUCCEEDED") {
      return;
    }

    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/admin/jobs/${activeJob.job_id}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const next = (await res.json()) as ActiveJobStatus;
        setActiveJob(next);
        const nextUpper = next.status.toUpperCase();
        if (nextUpper === "COMPLETED" || nextUpper === "FAILED" || nextUpper === "SUCCEEDED") {
          setGenerating(false);
          void fetchDashboard();
        }
      } catch {
        // Retry on next tick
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
        body: JSON.stringify({ premise: premise.trim(), dry_run: dryRun }),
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
    <div className="ambient-noir-bg min-h-screen bg-[#0B0D12]">
      <header className="border-b border-zinc-800/70 bg-[#0B0D12]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F59E0B]">
              <Flame className="h-3 w-3" />
              Phase 2 Admin Studio
            </span>
            {authenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {!authenticated ? (
          <section className="mx-auto max-w-md rounded-2xl border border-zinc-800 bg-[#11141C] p-6 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/10 text-[#E11D48]">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  Admin Studio Locked
                </h1>
                <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Protected by ADMIN_SECRET
                </p>
              </div>
            </div>

            {!configured && (
              <div className="mb-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-amber-200">
                Set <code className="font-mono font-bold">ADMIN_SECRET</code> in your{" "}
                <code className="font-mono">.env.local</code> file and restart the
                Next.js server to unlock Admin Studio.
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password"
                  className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400"
                >
                  Admin Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter ADMIN_SECRET"
                  className="w-full rounded-xl border border-zinc-800 bg-[#0B0D12] px-4 py-3 text-sm text-white placeholder-zinc-600 focus:border-[#E11D48] focus:outline-none focus:ring-2 focus:ring-[#E11D48]/30"
                  required
                />
              </div>

              {authError && (
                <p className="text-xs font-medium text-rose-400">{authError}</p>
              )}

              <button
                type="submit"
                disabled={authLoading || !configured}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-4 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(225,29,72,0.35)] transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                Unlock Studio
              </button>
            </form>
          </section>
        ) : (
          <div className="space-y-10">
            {/* Title */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.22em] text-zinc-500">
                  Azure Story Factory · Supabase Control Room
                </p>
                <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Admin Studio
                </h1>
              </div>

              <button
                type="button"
                onClick={() => void fetchDashboard()}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#11141C] px-4 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>

            {/* Generate Story Form */}
            <section className="rounded-2xl border border-zinc-800 bg-[#11141C] p-6 shadow-xl">
              <div className="mb-4 flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-[#F59E0B]" />
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Generate New Episode
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Triggers <code className="font-mono text-zinc-300">POST /generate</code>{" "}
                    on the Python Story Factory (6 scenes + 4 endings · 10 WebP · 34 MP3).
                  </p>
                </div>
              </div>

              <form onSubmit={handleGenerate} className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    value={premise}
                    onChange={(e) => setPremise(e.target.value)}
                    placeholder='e.g. "Survive a haunted IKEA after closing"'
                    className="flex-1 rounded-xl border border-zinc-800 bg-[#0B0D12] px-4 py-3 text-sm text-white placeholder-zinc-600 focus:border-[#E11D48] focus:outline-none focus:ring-2 focus:ring-[#E11D48]/30"
                  />

                  <button
                    type="submit"
                    disabled={generating}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-6 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(225,29,72,0.35)] transition hover:bg-rose-500 disabled:opacity-50"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Rocket className="h-4 w-4" />
                    )}
                    Generate Draft
                  </button>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
                  <input
                    type="checkbox"
                    checked={dryRun}
                    onChange={(e) => setDryRun(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-[#E11D48]"
                  />
                  Dry-run mode (placeholder WebP/MP3 — zero Azure billing)
                </label>

                {genError && (
                  <div className="rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/10 px-4 py-3 text-xs text-rose-200">
                    {genError}
                  </div>
                )}

                {activeJob && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#0B0D12] px-4 py-3">
                    <div className="flex items-center gap-2.5 text-xs">
                      {activeJob.status.toUpperCase() === "COMPLETED" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : activeJob.status.toUpperCase() === "FAILED" ? (
                        <XCircle className="h-4 w-4 text-[#E11D48]" />
                      ) : (
                        <Loader2 className="h-4 w-4 animate-spin text-[#F59E0B]" />
                      )}
                      <div>
                        <p className="font-mono font-semibold text-zinc-200">
                          Job {activeJob.job_id.slice(0, 8)} ·{" "}
                          {activeJob.status.toUpperCase()}
                        </p>
                        <p className="text-zinc-400">
                          {activeJob.error_log || activeJob.stage}
                        </p>
                      </div>
                    </div>

                    {activeJob.slug && (
                      <Link
                        href={`/play/${activeJob.slug}?preview=true`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-500"
                      >
                        Preview Draft
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                )}
              </form>
            </section>

            {/* Stories Drafts & Library List */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                <h2 className="font-display text-xl font-bold text-white">
                  Drafts & Story Library
                </h2>
                <span className="font-mono text-xs text-zinc-500">
                  {stories.length} rows
                </span>
              </div>

              {!supabaseConfigured && (
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-xs text-amber-200">
                  Supabase credentials are not configured yet. Add{" "}
                  <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
                  <code className="font-mono">.env.local</code>, then apply{" "}
                  <code className="font-mono">001_initial_schema.sql</code> and{" "}
                  <code className="font-mono">002_storage_bucket.sql</code>.
                </div>
              )}

              {listError && (
                <div className="rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/10 px-4 py-3 text-xs text-rose-200">
                  {listError}
                </div>
              )}

              {stories.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800/70 bg-[#11141C]/60 p-8 text-center text-sm text-zinc-400">
                  No stories in Supabase yet. Run{" "}
                  <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200">
                    python factory/pipeline.py --premise &quot;Survive a haunted IKEA&quot;
                  </code>{" "}
                  or use the Generate form above.
                </div>
              ) : (
                <div className="grid gap-3">
                  {stories.map((story) => {
                    const badge = normalizeStatusBadge(story.status);
                    const isLive = badge.label === "LIVE";
                    const busy = mutatingId === story.id;

                    return (
                      <div
                        key={story.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-[#11141C] p-4"
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          {story.thumbnail_url ? (
                            <img
                              src={story.thumbnail_url}
                              alt={story.title}
                              className="h-14 w-24 shrink-0 rounded-lg border border-zinc-800 object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-[#0B0D12] font-mono text-[10px] text-zinc-600">
                              NO ART
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                              <span className="truncate font-display text-base font-bold text-white">
                                {story.title}
                              </span>
                            </div>
                            <p className="truncate text-xs text-zinc-400">
                              {story.premise}
                            </p>
                            <p className="font-mono text-[10px] text-zinc-500">
                              /{story.slug} · {story.play_count} plays
                              {story.publish_date ? ` · ${story.publish_date}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/play/${story.slug}?preview=true`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                          >
                            Preview
                            <ExternalLink className="h-3 w-3" />
                          </Link>

                          {!isLive && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handlePublish(story.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                            >
                              {busy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Rocket className="h-3 w-3" />
                              )}
                              Publish Today
                            </button>
                          )}

                          {badge.label !== "ARCHIVED" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleArchive(story.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200 disabled:opacity-50"
                              title="Archive story"
                            >
                              <Archive className="h-3.5 w-3.5" />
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
              <div className="flex items-center gap-2 border-b border-zinc-800/80 pb-3">
                <Terminal className="h-4 w-4 text-zinc-400" />
                <h2 className="font-display text-xl font-bold text-white">
                  Recent Factory Jobs
                </h2>
              </div>

              {jobs.length === 0 ? (
                <p className="text-xs text-zinc-500">No generation jobs logged yet.</p>
              ) : (
                <div className="space-y-2">
                  {jobs.map((job) => (
                    <div
                      key={job.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#11141C] px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-100">
                          {job.seed_prompt}
                        </p>
                        {job.error_log && (
                          <p className="truncate font-mono text-[11px] text-rose-400">
                            {job.error_log}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 font-mono">
                        <span className="text-zinc-400">
                          ${Number(job.cost_usd || 0).toFixed(4)}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${jobStatusBadge(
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
