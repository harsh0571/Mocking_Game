/**
 * Strict TypeScript interfaces for the Foldback Story JSON format
 * and game-stage runtime state.
 */

export type GamePhase =
  | "INTRO"
  | "PLAYING"
  | "DECIDING"
  | "ROASTING"
  | "AUTOPSY";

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

export type StoryDifficulty = "mild" | "sharp" | "brutal";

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
  sabotage: SabotageConfig;
  traits: Partial<PsychologicalTraits>;
  /** Snappy cynical roast delivered immediately after picking this choice */
  roastTitle: string;
  roastResponse: string;
  /** Foldback narrative bridge leading cleanly into the next scene */
  consequenceSnippet: string;
  /** Optional Phase 2 Dragon HD voice clip URL for the roast response */
  roastAudioUrl?: string | null;
  /** Seed count used when Supabase has no live rows yet */
  crowdSeedCount: number;
  /** Foldback pointer — next scene ID or null if this scene ends the run */
  nextSceneId: string | null;
}

export interface TimeoutOutcome {
  fallbackChoiceId: string;
  roastTitle: string;
  roastResponse: string;
  consequenceSnippet: string;
  traits: Partial<PsychologicalTraits>;
  roastAudioUrl?: string | null;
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
  visualTheme: SceneVisualTheme;
  narration: string[];
  prompt: string;
  timerSeconds: number;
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
  publishDate: string;
  status: "draft" | "scheduled" | "published" | "archived";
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
  timedOut: boolean;
  elapsedMs: number;
  roastTitle: string;
  crowdPercentage: number;
  sabotageType: SabotageType;
}

/** Supabase row shapes matching 001_initial_schema.sql */
export interface StoryRow {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  synopsis: string;
  publish_date: string | null;
  status: "draft" | "scheduled" | "published" | "archived";
  is_featured: boolean;
  difficulty: StoryDifficulty;
  estimated_seconds: number;
  cover_image_url: string | null;
  content_json: FoldbackStory;
  schema_version: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export interface ChoiceStatRow {
  id: number;
  story_id: string;
  scene_id: string;
  choice_id: string;
  vote_count: number;
  timeout_count: number;
  updated_at: string;
}

export interface PlayerRunRow {
  id: string;
  story_id: string;
  session_id: string;
  choices_json: RecordedDecision[];
  autopsy_archetype: PlayerArchetype | null;
  traits_json: Partial<PsychologicalTraits>;
  completed: boolean;
  started_at: string;
  completed_at: string | null;
}

export interface GenerationJobRow {
  id: string;
  story_id: string | null;
  target_date: string | null;
  job_type: "full_story" | "script" | "audio" | "artwork" | "republish";
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  provider_meta: Record<string, unknown>;
  prompt_payload: Record<string, unknown>;
  error_message: string | null;
  attempts: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string;
}
