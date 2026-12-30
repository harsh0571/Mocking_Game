import Link from "next/link";
import {
  ArrowRight,
  Flame,
  Lock,
  Play,
  Skull,
  Wrench,
} from "lucide-react";
import { ShamePassport } from "@/components/game/ShamePassport";
import { getLocalFactoryLibraryCards } from "@/lib/localFactoryStories";
import { STORY_LIBRARY_CARDS, VOICE_NOTE_STORY } from "@/lib/mockStory";

export const dynamic = "force-dynamic";

const UPCOMING_TINTS = [
  { bg: "bg-[#FFF1B8]", badge: "bg-[#FFA62B]" },
  { bg: "bg-[#DDF0FF]", badge: "bg-[#7CC4FF]" },
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ admin?: string }>;
}) {
  const { admin } = await searchParams;
  const showAdminButton =
    process.env.NODE_ENV === "development" || admin === "1";

  const localDraftCards = getLocalFactoryLibraryCards();
  const playableCards = STORY_LIBRARY_CARDS.filter((c) => c.status === "playable");
  const upcomingCards = STORY_LIBRARY_CARDS.filter((c) => c.status !== "playable").map(
    (card, i) => ({
      ...card,
      episodeNumber: 5 + localDraftCards.length + i,
    })
  );
  const allLibraryCards = [...playableCards, ...localDraftCards, ...upcomingCards];
  return (
    <div className="min-h-screen">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#111111] bg-[#FFFDF7]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="group flex items-center gap-3">
            <span className="nb-pill flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFD93D] text-[#111111] transition-transform duration-200 group-hover:-rotate-6">
              <Skull className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-display text-xl font-extrabold tracking-tight text-[#111111]">
                AUTOPSY
              </span>
              <span className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#525252]">
                Daily Roast Game
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2.5 sm:gap-3">
            <ShamePassport />
            <span className="nb-pill hidden items-center gap-1.5 rounded-full bg-[#4ADE80] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111] sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#111111] animate-pulse" />
              New Episode Daily
            </span>
            {showAdminButton && (
              <Link
                href="/admin"
                className="nb-btn-sm inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-[#111111] hover:bg-[#FFD93D]"
              >
                <Wrench className="h-3.5 w-3.5" strokeWidth={2.5} />
                Admin Studio
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
        {/* Hero Section */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex -rotate-1 items-center gap-2 rounded-full bg-[#FFD93D] px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#111111] nb-pill">
              <Flame className="h-3.5 w-3.5" strokeWidth={2.5} />
              Episode 04 · Live Now · 18+ Raw
            </div>

            <div className="space-y-4">
              <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-[#111111] sm:text-6xl">
                Eight seconds to decide.
                <br />
                <span className="mt-2 inline-block -rotate-1 rounded-2xl border-[3px] border-[#111111] bg-[#FF5C77] px-3.5 py-1 text-[#111111] shadow-[4px_4px_0_#111111]">
                  Zero mercy afterward.
                </span>
              </h1>
              <p className="max-w-xl text-base font-medium leading-relaxed text-[#2D2D2D] sm:text-lg">
                A snappy daily roast game where the buttons dodge your cursor,
                the crowd judges every panic click, and every run ends with a
                shareable Psychological Autopsy.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                href={`/play/${VOICE_NOTE_STORY.slug}`}
                className="nb-btn inline-flex items-center gap-2.5 rounded-2xl bg-[#FF5C77] px-7 py-4 text-base font-extrabold text-[#111111] hover:bg-[#FF758F]"
              >
                <Play className="h-5 w-5 fill-[#111111]" strokeWidth={2} />
                Play Today&apos;s Story
              </Link>

              <a
                href="#library"
                className="nb-btn inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-4 text-base font-bold text-[#111111] hover:bg-[#FFD93D]"
              >
                Browse Library
                <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
              </a>
            </div>
          </div>

          {/* Featured Story Spotlight Card */}
          <div className="lg:col-span-5">
            <Link
              href={`/play/${VOICE_NOTE_STORY.slug}`}
              className="nb-card-interactive group relative block rounded-3xl bg-white p-5 sm:p-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="nb-pill inline-flex items-center gap-1.5 rounded-full bg-[#FF5C77] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                    Featured Drop · EP.04
                  </span>
                  <span className="font-mono text-xs font-bold text-[#525252]">
                    {VOICE_NOTE_STORY.publishDate}
                  </span>
                </div>

                {/* Featured FLUX.2-flex Scene Art */}
                <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-2xl border-[2.5px] border-[#111111] bg-[#0B0D12]">
                  <img
                    src={
                      VOICE_NOTE_STORY.coverImageUrl ||
                      "/assets/voice-note-cooked-in-the-group-chat/scene-1.webp"
                    }
                    alt={VOICE_NOTE_STORY.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />

                  <span className="nb-pill absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 font-mono text-[11px] font-bold text-[#111111]">
                    11 READ IT · VOICED + ART
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl font-extrabold leading-tight text-[#111111]">
                    {VOICE_NOTE_STORY.title}
                  </h2>
                  <p className="text-sm font-medium leading-relaxed text-[#3F3F46]">
                    {VOICE_NOTE_STORY.tagline}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t-[2.5px] border-[#111111]/15 pt-4 text-sm">
                  <span className="font-mono text-xs font-bold uppercase text-[#525252]">
                    {VOICE_NOTE_STORY.scenes.length} scenes · ~
                    {Math.round(VOICE_NOTE_STORY.estimatedSeconds / 60)} min
                  </span>
                  <span className="nb-pill inline-flex items-center gap-1.5 rounded-full bg-[#4ADE80] px-3.5 py-1.5 text-xs font-extrabold text-[#111111] transition-transform duration-200 group-hover:translate-x-1">
                    Enter Now
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                </div>
              </div>
            </Link>
          </div>
        </section>

        {/* Story Library Grid */}
        <section id="library" className="mt-20 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-[3px] border-[#111111] pb-4">
            <div className="space-y-1">
              <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#525252]">
                Daily Drops & Upcoming Chaos
              </p>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
                Story Library
              </h2>
            </div>
            <span className="nb-pill rounded-full bg-[#C4B5FD] px-3.5 py-1 font-mono text-xs font-bold text-[#111111]">
              {allLibraryCards.length} Episodes
            </span>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {allLibraryCards.map((card, index) => {
              const isPlayable = card.status === "playable";

              if (isPlayable) {
                return (
                  <Link
                    key={card.id}
                    href={`/play/${card.slug}`}
                    className="nb-card-interactive group flex flex-col justify-between rounded-3xl bg-white p-5"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="nb-pill rounded-full bg-[#4ADE80] px-3 py-1 font-mono text-[11px] font-bold uppercase text-[#111111]">
                          EP.{card.episodeNumber.toString().padStart(2, "0")} · Live
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {card.personaLabel ? (
                            <span className="rounded-full border-[1.5px] border-[#111111] bg-[#C4B5FD] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]">
                              {card.personaLabel}
                            </span>
                          ) : null}
                          {card.voiceLabel ? (
                            <span className="rounded-full border-[1.5px] border-[#111111] bg-[#FFD93D] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]">
                              {card.voiceLabel}
                            </span>
                          ) : null}
                          <span className="rounded-full bg-[#FFE4EA] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111]">
                            {card.difficulty}
                          </span>
                        </div>
                      </div>

                      {card.coverImageUrl ? (
                        <div className="relative h-36 overflow-hidden rounded-2xl border-[2.5px] border-[#111111] bg-[#0B0D12]">
                          <img
                            src={card.coverImageUrl}
                            alt={card.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                      ) : null}

                      <div className="space-y-2">
                        <h3 className="font-display text-xl font-extrabold leading-snug text-[#111111]">
                          {card.title}
                        </h3>
                        <p className="text-sm font-medium leading-relaxed text-[#3F3F46]">
                          {card.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t-[2px] border-[#111111]/15 pt-4 text-xs">
                      <span className="font-mono font-bold text-[#525252]">
                        {card.sceneCount} scenes · {card.publishDate}
                      </span>
                      <span className="nb-pill inline-flex items-center gap-1 rounded-full bg-[#FFD93D] px-3 py-1 font-bold text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5">
                        Play
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                    </div>
                  </Link>
                );
              }

              const tint = UPCOMING_TINTS[(index - 1) % UPCOMING_TINTS.length];

              return (
                <div
                  key={card.id}
                  className={`nb-card-sm flex flex-col justify-between rounded-3xl p-5 ${tint.bg}`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`nb-pill inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase text-[#111111] ${tint.badge}`}
                      >
                        <Lock className="h-3 w-3" strokeWidth={2.5} />
                        EP.{card.episodeNumber.toString().padStart(2, "0")} · Soon
                      </span>
                      <span className="font-mono text-[11px] font-bold uppercase text-[#404040]">
                        {card.difficulty}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-display text-xl font-extrabold leading-snug text-[#111111]">
                        {card.title}
                      </h3>
                      <p className="text-sm font-medium leading-relaxed text-[#3F3F46]">
                        {card.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t-[2px] border-[#111111]/15 pt-4 font-mono text-xs font-bold text-[#525252]">
                    <span>Coming soon</span>
                    <span>{card.publishDate}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t-[3px] border-[#111111] bg-[#FFFDF7] py-6 text-center">
        <p className="font-mono text-xs font-bold text-[#525252]">
          AUTOPSY — Play fast. Panic loud. Get roasted daily.
        </p>
      </footer>
    </div>
  );
}
