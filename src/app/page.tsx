import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Flame,
  Lock,
  Play,
  Skull,
  Sparkles,
  Wrench,
} from "lucide-react";
import { MOCK_STORY, STORY_LIBRARY_CARDS } from "@/lib/mockStory";

export default function HomePage() {
  return (
    <div className="ambient-noir-bg min-h-screen">
      {/* Top Navigation */}
      <header className="border-b border-zinc-800/70 bg-[#0B0D12]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 transition group-hover:bg-rose-500/20">
              <Skull className="h-4 w-4" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-display text-base font-bold tracking-tight text-white">
                AUTOPSY
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-zinc-500">
                Daily Roast Engine
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-3">
            <span className="hidden rounded-full border border-zinc-800 bg-zinc-950/90 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400 sm:inline-flex">
              Phase 1 · Mock Bundle Ready
            </span>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
            >
              <Wrench className="h-3.5 w-3.5 text-zinc-400" />
              Admin Studio
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
        {/* Hero Section */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-7 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-300">
              <Flame className="h-3.5 w-3.5" />
              Episode 01 · Live Now
            </div>

            <div className="space-y-4">
              <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-6xl">
                Eight seconds to decide.
                <br />
                <span className="bg-gradient-to-r from-rose-400 via-amber-300 to-rose-300 bg-clip-text text-transparent">
                  Zero mercy afterward.
                </span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
                A daily interactive roast thriller where the buttons fight back,
                the crowd judges your cowardice, and every run ends with a
                shareable Psychological Autopsy.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href={`/play/${MOCK_STORY.slug}`}
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#E11D48] px-7 py-3.5 text-sm font-bold text-white shadow-[0_0_32px_rgba(225,29,72,0.42)] transition hover:scale-[1.01] hover:bg-rose-500 active:scale-[0.99]"
              >
                <Play className="h-4 w-4 fill-current" />
                Play Today&apos;s Story
              </Link>

              <a
                href="#library"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/90 px-5 py-3.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-900"
              >
                Browse Library
                <ArrowRight className="h-4 w-4 text-zinc-400" />
              </a>
            </div>

            <div className="flex flex-wrap gap-3 pt-2 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/80 px-3 py-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                8s Panic Timer
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/80 px-3 py-1.5">
                <Sparkles className="h-3.5 w-3.5 text-rose-400" />
                UI Sabotage Choices
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/80 px-3 py-1.5">
                <Skull className="h-3.5 w-3.5 text-sky-400" />
                Psychological Autopsy
              </span>
            </div>
          </div>

          {/* Featured Story Spotlight Card */}
          <div className="lg:col-span-5">
            <Link
              href={`/play/${MOCK_STORY.slug}`}
              className="group relative block overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/95 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.7)] transition hover:border-rose-500/50"
            >
              <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-rose-500/15 blur-3xl transition group-hover:bg-rose-500/25" />

              <div className="relative space-y-5">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em]">
                  <span className="text-rose-400">Featured Dispatch</span>
                  <span className="text-zinc-500">{MOCK_STORY.publishDate}</span>
                </div>

                {/* Mini Vault Art Preview */}
                <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-xl border border-zinc-800/80 bg-gradient-to-br from-zinc-900 via-[#241319] to-zinc-950">
                  <svg
                    className="h-full w-full opacity-55 transition duration-500 group-hover:scale-105"
                    viewBox="0 0 420 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="210"
                      cy="90"
                      r="66"
                      stroke="#f43f5e"
                      strokeWidth="1.5"
                      strokeOpacity="0.6"
                    />
                    <circle
                      cx="210"
                      cy="90"
                      r="46"
                      stroke="#f43f5e"
                      strokeWidth="1.5"
                      strokeDasharray="6 6"
                      strokeOpacity="0.85"
                    />
                    <circle
                      cx="210"
                      cy="90"
                      r="18"
                      stroke="#f59e0b"
                      strokeWidth="2"
                    />
                    <line
                      x1="125"
                      y1="90"
                      x2="295"
                      y2="90"
                      stroke="#f43f5e"
                      strokeOpacity="0.3"
                    />
                    <line
                      x1="210"
                      y1="10"
                      x2="210"
                      y2="170"
                      stroke="#f43f5e"
                      strokeOpacity="0.3"
                    />
                  </svg>
                  <span className="absolute bottom-3 left-3 rounded-full border border-white/10 bg-zinc-950/80 px-2.5 py-0.5 font-mono text-[10px] text-zinc-300 backdrop-blur">
                    O₂ AT 38% · LOCKOUT
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-bold text-white transition group-hover:text-rose-200">
                    {MOCK_STORY.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    {MOCK_STORY.tagline}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-zinc-800/80 pt-4 text-xs">
                  <span className="font-mono uppercase text-zinc-500">
                    3 scenes · ~{Math.round(MOCK_STORY.estimatedSeconds / 60)} min
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-rose-400 transition group-hover:translate-x-1">
                    Enter Now
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          </div>
        </section>

        {/* Story Library Grid */}
        <section id="library" className="mt-20 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800/80 pb-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
                Archive & Upcoming Drops
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Story Library
              </h2>
            </div>
            <p className="font-mono text-xs text-zinc-500">
              Powered by Foldback Story JSON v1
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {STORY_LIBRARY_CARDS.map((card) => {
              const isPlayable = card.status === "playable";

              if (isPlayable) {
                return (
                  <Link
                    key={card.id}
                    href={`/play/${card.slug}`}
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 transition hover:border-rose-500/50 hover:bg-zinc-900/70"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em]">
                        <span
                          className="rounded-full border px-2.5 py-0.5 font-semibold"
                          style={{
                            borderColor: `${card.accentHex}55`,
                            color: card.accentHex,
                            backgroundColor: `${card.accentHex}15`,
                          }}
                        >
                          EP.{card.episodeNumber.toString().padStart(2, "0")} · Live
                        </span>
                        <span className="text-zinc-500">{card.difficulty}</span>
                      </div>

                      <div className="space-y-1.5">
                        <h3 className="font-display text-xl font-bold text-white transition group-hover:text-rose-200">
                          {card.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-zinc-400">
                          {card.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-zinc-800/80 pt-3.5 text-xs">
                      <span className="font-mono text-zinc-500">
                        {card.sceneCount} scenes · {card.publishDate}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-zinc-100 group-hover:text-rose-300">
                        Play
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              }

              return (
                <div
                  key={card.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-800/60 bg-zinc-950/45 p-5 opacity-75"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em]">
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-zinc-400">
                        <Lock className="h-2.5 w-2.5" />
                        EP.{card.episodeNumber.toString().padStart(2, "0")} · Queued
                      </span>
                      <span className="text-zinc-600">{card.difficulty}</span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-display text-xl font-bold text-zinc-300">
                        {card.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-zinc-500">
                        {card.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-zinc-800/50 pt-3.5 font-mono text-xs text-zinc-600">
                    <span>Factory Phase 2</span>
                    <span>{card.publishDate}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-800/60 py-8 text-center font-mono text-[11px] text-zinc-500">
        AUTOPSY · Next.js App Router + Supabase Schema + /factory Ready for Phase 2
      </footer>
    </div>
  );
}
