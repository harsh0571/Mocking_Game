/**
 * Zero-login localStorage persistence for:
 * - Official Run locking vs. Chaos Replay (prevents polluting Supabase crowd stats)
 * - Daily streak tracking (streak_count, last_played_date)
 * - Shame Passport (collected flaw diagnosis stamps & total timeouts suffered)
 */

import type { FlawKey } from "@/types/story";

const STORAGE_KEY = "autopsy_player_passport_v1";
export const PASSPORT_UPDATED_EVENT = "autopsy:passport-updated";

export interface DiagnosisStamp {
  flaw: FlawKey;
  count: number;
  lastEarnedAt: string;
  lastDiagnosisTitle: string;
  lastEpisodeTitle: string;
}

export interface OfficialRunRecord {
  storyId: string;
  slug: string;
  title: string;
  completedAt: string;
  diagnosisFlaw: FlawKey;
  diagnosisTitle: string;
  diagnosisCode: string;
  avgDecisionTimeMs: number;
  timeoutsCount: number;
  narratorPatience: number;
}

export interface PlayerPassportState {
  streak_count: number;
  last_played_date: string | null; // local YYYY-MM-DD
  total_autopsies: number;
  total_timeouts: number;
  collected_stamps: Partial<Record<FlawKey, DiagnosisStamp>>;
  official_runs: Record<string, OfficialRunRecord>; // keyed by story.slug
}

export const EMPTY_PASSPORT: PlayerPassportState = {
  streak_count: 0,
  last_played_date: null,
  total_autopsies: 0,
  total_timeouts: 0,
  collected_stamps: {},
  official_runs: {},
};

function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function daysBetweenDateKeys(prevKey: string, nextKey: string): number {
  const [py, pm, pd] = prevKey.split("-").map(Number);
  const [ny, nm, nd] = nextKey.split("-").map(Number);
  if (!py || !pm || !pd || !ny || !nm || !nd) return -1;
  const prevUtc = Date.UTC(py, pm - 1, pd);
  const nextUtc = Date.UTC(ny, nm - 1, nd);
  return Math.round((nextUtc - prevUtc) / 86_400_000);
}

export function readPassport(): PlayerPassportState {
  if (typeof window === "undefined") return EMPTY_PASSPORT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PASSPORT;
    const parsed = JSON.parse(raw) as Partial<PlayerPassportState>;
    return {
      streak_count:
        typeof parsed.streak_count === "number" && parsed.streak_count >= 0
          ? parsed.streak_count
          : 0,
      last_played_date:
        typeof parsed.last_played_date === "string"
          ? parsed.last_played_date
          : null,
      total_autopsies:
        typeof parsed.total_autopsies === "number" &&
        parsed.total_autopsies >= 0
          ? parsed.total_autopsies
          : 0,
      total_timeouts:
        typeof parsed.total_timeouts === "number" && parsed.total_timeouts >= 0
          ? parsed.total_timeouts
          : 0,
      collected_stamps:
        parsed.collected_stamps && typeof parsed.collected_stamps === "object"
          ? parsed.collected_stamps
          : {},
      official_runs:
        parsed.official_runs && typeof parsed.official_runs === "object"
          ? parsed.official_runs
          : {},
    };
  } catch {
    return EMPTY_PASSPORT;
  }
}

function writePassport(state: PlayerPassportState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(PASSPORT_UPDATED_EVENT));
  } catch {
    // Storage quota or private mode
  }
}

export function getOfficialRun(slug: string): OfficialRunRecord | null {
  const passport = readPassport();
  return passport.official_runs[slug] ?? null;
}

export function isEpisodeOfficiallyCompleted(slug: string): boolean {
  return Boolean(getOfficialRun(slug));
}

export function getDisplayStreak(passport: PlayerPassportState): number {
  if (!passport.last_played_date || passport.streak_count <= 0) return 0;
  const todayKey = getLocalDateKey();
  const diff = daysBetweenDateKeys(passport.last_played_date, todayKey);
  if (diff === 0 || diff === 1) return passport.streak_count;
  return 0;
}

/**
 * Records the player's FIRST official completion of an episode.
 * Updates streak, total autopsies, total timeouts, and diagnosis stamp.
 * Returns { passport, lockedNow } — if already completed officially, leaves state untouched.
 */
export function recordOfficialCompletion(input: {
  storyId: string;
  slug: string;
  title: string;
  diagnosisFlaw: FlawKey;
  diagnosisTitle: string;
  diagnosisCode: string;
  avgDecisionTimeMs: number;
  timeoutsCount: number;
  narratorPatience: number;
}): { passport: PlayerPassportState; lockedNow: boolean } {
  const current = readPassport();
  if (current.official_runs[input.slug]) {
    return { passport: current, lockedNow: false };
  }

  const todayKey = getLocalDateKey();
  const nowIso = new Date().toISOString();

  let nextStreak = 1;
  if (current.last_played_date) {
    const diff = daysBetweenDateKeys(current.last_played_date, todayKey);
    if (diff === 0) {
      nextStreak = Math.max(1, current.streak_count);
    } else if (diff === 1) {
      nextStreak = current.streak_count + 1;
    } else {
      nextStreak = 1;
    }
  }

  const prevStamp = current.collected_stamps[input.diagnosisFlaw];
  const nextStamp: DiagnosisStamp = {
    flaw: input.diagnosisFlaw,
    count: (prevStamp?.count ?? 0) + 1,
    lastEarnedAt: nowIso,
    lastDiagnosisTitle: input.diagnosisTitle,
    lastEpisodeTitle: input.title,
  };

  const nextState: PlayerPassportState = {
    streak_count: nextStreak,
    last_played_date: todayKey,
    total_autopsies: current.total_autopsies + 1,
    total_timeouts: current.total_timeouts + input.timeoutsCount,
    collected_stamps: {
      ...current.collected_stamps,
      [input.diagnosisFlaw]: nextStamp,
    },
    official_runs: {
      ...current.official_runs,
      [input.slug]: {
        storyId: input.storyId,
        slug: input.slug,
        title: input.title,
        completedAt: nowIso,
        diagnosisFlaw: input.diagnosisFlaw,
        diagnosisTitle: input.diagnosisTitle,
        diagnosisCode: input.diagnosisCode,
        avgDecisionTimeMs: input.avgDecisionTimeMs,
        timeoutsCount: input.timeoutsCount,
        narratorPatience: input.narratorPatience,
      },
    },
  };

  writePassport(nextState);
  return { passport: nextState, lockedNow: true };
}
