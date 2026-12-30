/**
 * Strict TypeScript interfaces for the Foldback Story JSON format
 * and game-stage runtime state.
 */

export type GamePhase =
  | "INTRO"
  | "NARRATING"
  | "DECIDING"
  | "ROASTING"
  | "TRANSITIONING"
  | "AUTOPSY_CARD";

export type FlawKey = "cowardly" | "reckless" | "chaotic" | "paralyzed";

export interface FlawProfile {
  cowardly: number;
  reckless: number;
  chaotic: number;
  paralyzed: number;
}

export const HIDDEN_TIMEOUT_CHOICE_ID = "HIDDEN_TIMEOUT" as const;

export type SceneSabotageType =
  | "none"
  | "dodge_button"
  | "shrink_timer"
  | "fake_edit"
  | "button_swap"
  | "fake_confirm";

export type UiSabotage = SceneSabotageType;

export type NarratorPersona =
  | "GTA_UNHINGED"
  | "LAMAR_PILEON"
  | "VEEP_CYNICAL"
  | "GLADOS_DEADPAN";

export type VocalDelivery =
  | "COLD_DEADPAN"
  | "LOUD_FAST_RANT"
  | "EXHAUSTED_SIGH"
  | "MOCKING_UPBEAT"
  | "WHISPER_THREAT";

export type SabotageType =
  | "none"
  | "fleeing"        // Dodges cursor once or twice before submitting
  | "guilt-swap"     // Label mutates on hover into brutally honest subtext
  | "tremble"        // Violently shakes under panic glow
  | "shrinking"      // Shrinks slightly each time hovered
  | "fake-disabled"  // Pretends to lock for ~1.1s before unlocking
  | "bait-glitch";   // Looks suspiciously safe/calm while subtly glitching

export type PlayerArchetype =
  | "coward"
  | "narcissist"
  | "chaos"
  | "martyr"
  | "schemer";

export type SfxKey =
  | "record_scratch"
  | "exasperated_sigh"
  | "crowd_boo"
  | "dramatic_sting";

export type StoryStatusValue =
  | "DRAFT"
  | "LIVE"
  | "ARCHIVED"
  | "draft"
  | "scheduled"
  | "published"
  | "archived";

export type StoryDifficulty = "mild" | "sharp" | "brutal";

export type BrutalityTier = "16_SHARP" | "18_RAW";

export type NarratorMood =
  | "smug"
  | "alarmed"
  | "disappointed"
  | "manic"
  | "clinical";

export interface PsychologicalTraits {
  ego: number;
  panic: number;
  delusion: number;
  morality: number;
  survival: number;
}

export interface SabotageConfig {
  type: SabotageType;
  /** Optional mutated text shown on hover for `guilt-swap` */
  hoverLabel?: string;
  /** Optional taunt shown when triggered (e.g., cursor dodge or fake lock) */
  tauntText?: string;
  /** Maximum dodges before the button gives up and accepts the click */
  maxDodges?: number;
}

export interface StoryChoice {
  id: string;
  label: string;
  subtext: string;
  archetype: PlayerArchetype;
  /** Primary flaw bucket incremented in player's local flaw_profile */
  flaw: FlawKey;
  /** Canonical Phase 2 Story Factory alias for flaw */
  flaw_tag?: FlawKey;
  /** Optional sound effect cue from Story Factory */
  sfx?: SfxKey;
  /** Optional fine-grained flaw deltas applied on selection */
  flaw_delta?: Partial<FlawProfile>;
  sabotage: SabotageConfig;
  traits: Partial<PsychologicalTraits>;
  /** Snappy cynical roast delivered immediately after picking this choice */
  roastTitle: string;
  roastResponse: string;
  /** Optional 2-beat roast fields from Master Upgrade compiler */
  roast_setup?: string;
  roast_punchline?: string;
  vocal_delivery?: VocalDelivery;
  /** Foldback narrative bridge leading cleanly into the next scene */
  consequenceSnippet: string;
  /** Optional Phase 2 Dragon HD voice clip URL for the roast response */
  roastAudioUrl?: string | null;
  /** Optional Dragon HD emotion style applied when speaking this roast */
  voiceEmotion?: string | null;
  /** Seed count used when Supabase has no live rows yet */
  crowdSeedCount: number;
  /** Foldback pointer — next scene ID or null if this scene ends the run */
  nextSceneId: string | null;
}

export interface TimeoutOutcome {
  id: typeof HIDDEN_TIMEOUT_CHOICE_ID;
  fallbackChoiceId: string;
  flaw: FlawKey;
  flaw_delta?: Partial<FlawProfile>;
  crowdSeedCount: number;
  roastTitle: string;
  roastResponse: string;
  roast_setup?: string;
  roast_punchline?: string;
  vocal_delivery?: VocalDelivery;
  consequenceSnippet: string;
  traits: Partial<PsychologicalTraits>;
  roastAudioUrl?: string | null;
  voiceEmotion?: string | null;
}

export interface FlawDiagnosis {
  flaw: FlawKey;
  diagnosisCode: string;
  diagnosisTitle: string;
  subtitle: string;
  clinicalSummary: string;
  fatalFlaw: string;
  prescription: string;
  roastQuote: string;
  accentColor: string;
  /** Optional Phase 2 FLUX.2-flex archetype ending artwork */
  ending_image_url?: string | null;
  /** Optional Phase 2 Azure Speech Dragon HD autopsy verdict clip */
  verdict_audio_url?: string | null;
}

export interface SceneVisualTheme {
  /** Gradient backdrop CSS classes/values used when no FLUX.2-flex image exists */
  gradientFrom: string;
  gradientVia: string;
  gradientTo: string;
  accentHex: string;
  svgMotif: "vault" | "elevator" | "livestream";
  captionTag: string;
}

export interface StoryScene {
  id: string;
  sceneNumber: number;
  title: string;
  location: string;
  timestampLabel: string;
  narratorMood: NarratorMood;
  /** Phase 2 FLUX.2-flex image URL (1280x768) */
  imageUrl?: string | null;
  /** Phase 2 Azure Speech Dragon HD audio URL */
  audioUrl?: string | null;
  /** Canonical Phase 2 narration audio URL (plays during NARRATING) */
  narration_audio_url?: string | null;
  /** Canonical Phase 2 options read-aloud audio URL (plays at start of DECIDING before timer) */
  options_audio_url?: string | null;
  /** Optional Dragon HD emotion style applied when speaking this scene */
  voiceEmotion?: string | null;
  visualTheme: SceneVisualTheme;
  narration: string[];
  prompt: string;
  timerSeconds: number;
  /** Canonical scene countdown override in seconds (defaults to 8) */
  timer_seconds?: number;
  /** Scene-level UI sabotage mechanic applied during DECIDING */
  ui_sabotage?: SceneSabotageType;
  /** Humiliating replacement text injected into Choice B at 4s left for `fake_edit` */
  fake_edit_label?: string;
  /** Sarcastic narrator banner shown when `shrink_timer` cuts the timer to 4s */
  shrink_timer_banner?: string;
  /** Live heckle toast shown at <= 3.0s remaining */
  heckle_toast?: string;
  choices: [StoryChoice, StoryChoice, StoryChoice];
  timeoutOutcome: TimeoutOutcome;
}

export interface AutopsyProfile {
  archetype: PlayerArchetype;
  diagnosisCode: string;
  diagnosisTitle: string;
  subtitle: string;
  clinicalSummary: string;
  fatalFlaw: string;
  prescription: string;
  roastQuote: string;
  accentColor: string;
}

export interface FoldbackStory {
  id: string;
  slug: string;
  episodeNumber: number;
  title: string;
  tagline: string;
  synopsis: string;
  /** Optional 3-4 sentence spoken context briefing shown BEFORE Scene 1 */
  intro_context?: string | null;
  /** Optional Dragon HD audio clip reading the pre-episode context briefing */
  intro_audio_url?: string | null;
  /** Roast brutality preset used to generate this story */
  brutality_tier?: BrutalityTier | null;
  /** Display badge label shown on story cards (e.g. "18+ RAW" / "16+ SHARP") */
  voiceLabel?: string | null;
  /** Canonical narrator persona ID (e.g. "GTA_UNHINGED") */
  narrator_persona_id?: NarratorPersona | null;
  /** Compact persona pill badge shown on story cards (e.g. "GTA UNHINGED") */
  personaLabel?: string | null;
  publishDate: string;
  status: StoryStatusValue;
  difficulty: StoryDifficulty;
  estimatedSeconds: number;
  narratorPersona: string;
  narratorVoice: string;
  contentWarning?: string;
  coverImageUrl?: string | null;
  /** Scene ID where the story begins */
  entrySceneId: string;
  /** Ordered Foldback spine of scenes */
  scenes: StoryScene[];
  /** End-of-run diagnosis templates keyed by dominant archetype */
  autopsyProfiles: Record<PlayerArchetype, AutopsyProfile>;
  /** Optional Phase 2 flaw diagnosis profiles hydrated with ending images & verdict audio */
  flawDiagnoses?: Record<FlawKey, FlawDiagnosis>;
  /** Optional Phase 2 archetype ending WebP URLs (1280x768) */
  endingImages?: Partial<Record<FlawKey, string>>;
  /** Metadata indicating whether this story came from Supabase or local mock */
  source?: "supabase" | "mock";
}

export interface CrowdBreakdownItem {
  choiceId: string;
  label: string;
  votes: number;
  percentage: number;
  isSelected: boolean;
}

export interface ChoiceApiRequest {
  sceneId: string;
  choiceId: string;
  sessionId: string;
  timedOut: boolean;
  elapsedMs: number;
  /** Canonical time taken from DECIDING start until choice click */
  time_taken_ms?: number;
  storySlug?: string;
}

export interface ChoiceApiResponse {
  storyId: string;
  sceneId: string;
  selectedChoiceId: string;
  timedOut: boolean;
  totalVotes: number;
  crowd: CrowdBreakdownItem[];
  source: "supabase" | "mock";
}

export interface TodayStoryApiResponse {
  story: FoldbackStory;
  source: "supabase" | "mock";
  fallbackReason?: string;
}

export interface RecordedDecision {
  sceneId: string;
  sceneNumber: number;
  sceneTitle: string;
  choiceId: string;
  choiceLabel: string;
  archetype: PlayerArchetype;
  flaw: FlawKey;
  timedOut: boolean;
  elapsedMs: number;
  time_taken_ms: number;
  patienceDelta: number;
  roastTitle: string;
  crowdPercentage: number;
  sabotageType: SabotageType;
}

/** Supabase row shapes matching 001_initial_schema.sql */
export interface StoryRow {
  id: string;
  slug: string;
  title: string;
  premise: string;
  thumbnail_url: string | null;
  story_manifest: FoldbackStory;
  status: StoryStatusValue;
  publish_date: string | null;
  play_count: number;
  created_at: string;
}

export interface ChoiceStatRow {
  story_id: string;
  scene_id: string;
  option_id: string;
  pick_count: number;
}

export interface PlayerRunRow {
  id: string;
  story_id: string;
  ending_archetype: string | null;
  avg_decision_ms: number | null;
  timeouts_count: number;
  created_at: string;
}

export interface GenerationJobRow {
  id: string;
  seed_prompt: string;
  status:
    | "QUEUED"
    | "RUNNING"
    | "COMPLETED"
    | "FAILED"
    | "CANCELLED"
    | "queued"
    | "running"
    | "succeeded"
    | "failed"
    | "cancelled";
  story_id: string | null;
  error_log: string | null;
  cost_usd: number;
  created_at: string;
}
