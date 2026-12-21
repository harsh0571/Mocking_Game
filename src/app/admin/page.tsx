import Link from "next/link";
import {
  ArrowLeft,
  Cpu,
  Database,
  ImageIcon,
  Mic,
  Terminal,
  Wrench,
} from "lucide-react";

const PIPELINE_STAGES = [
  {
    title: "Script Generation",
    provider: "Azure AI Foundry · gpt-5.4-mini",
    status: "Phase 2 Standby",
    detail:
      "Drafts 3-scene Foldback JSON bundles with sabotage tags, roast punchlines, and autopsy diagnoses.",
    icon: Cpu,
    accent: "text-amber-400",
  },
  {
    title: "Voice Narration",
    provider: "Azure Speech SDK · en-US-Ava:DragonHDLatestNeural",
    status: "Phase 2 Standby",
    detail:
      "Synthesizes smug Dragon HD narrator clips per scene and per roast branch into Supabase Storage.",
    icon: Mic,
    accent: "text-rose-400",
  },
  {
    title: "Scene Artwork",
    provider: "Azure FLUX.2-flex · 1280×768",
    status: "Phase 2 Standby",
    detail:
      "Generates noir editorial illustrations for each scene header and uploads assets to public storage.",
    icon: ImageIcon,
    accent: "text-sky-400",
  },
  {
    title: "Queue & Publishing",
    provider: "Supabase PostgreSQL · generation_jobs",
    status: "Schema Ready",
    detail:
      "Migration 001_initial_schema.sql defines stories, choice_stats, player_runs, and generation_jobs.",
    icon: Database,
    accent: "text-emerald-400",
  },
];

export default function AdminStudioPage() {
  return (
    <div className="ambient-noir-bg min-h-screen">
      <header className="border-b border-zinc-800/70 bg-[#070709]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
            <Wrench className="h-3 w-3" />
            Phase 2 Shell
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-3">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-zinc-500">
            Offline Story Factory Console
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Admin Studio
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            This studio shell is reserved for Phase 2 orchestration of the
            Python worker in <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200">/factory</code>.
            Configure Azure and Supabase credentials in <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200">.env.local</code>{" "}
            from <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200">.env.example</code> when ready to connect live generation jobs.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {PIPELINE_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.title}
                className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5"
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 ${stage.accent}`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <h2 className="font-display text-base font-bold text-white">
                        {stage.title}
                      </h2>
                      <p className="font-mono text-[11px] text-zinc-500">
                        {stage.provider}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                    {stage.status}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-zinc-400">
                  {stage.detail}
                </p>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-6">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-zinc-300">
            <Terminal className="h-4 w-4 text-emerald-400" />
            Reserved Phase 2 Endpoints & Tables
          </div>
          <div className="space-y-2 font-mono text-xs text-zinc-400">
            <p>• POST /api/admin/jobs — Enqueue daily story generation job (Phase 2)</p>
            <p>• GET  /api/stories/today — Live DB lookup with mock fallback (Active)</p>
            <p>• POST /api/stories/[id]/choice — Crowd telemetry & vote RPC (Active)</p>
            <p>• SQL  supabase/migrations/001_initial_schema.sql — Ready to push</p>
          </div>
        </div>
      </main>
    </div>
  );
}
