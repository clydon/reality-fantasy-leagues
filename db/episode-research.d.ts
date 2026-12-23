// Types for the part of episode-research.js the Next app calls -- same arrangement as
// wiki-sync.d.ts: the implementation stays plain CommonJS so the CLI can require it under bare
// `node`, and TypeScript sees it through this file.
//
// The season-scoped entry points are what the admin research routes import; the league-scoped paste
// ones are what a commissioner's episode research route imports. researchEpisode (league-scoped, with
// a paid search) is CLI surface only.
import type { Pool } from "pg";
import type { BetAnswer, DecisionStageResult, EpisodeResearch, EpisodeResearchProvenance, ResearchAnswer, ResearchCoverage } from "@/lib/game/types";

export interface EpisodeResearchOptions {
  /** Research it again even if this episode already has a row. */
  force?: boolean;
  /** Research and report, write nothing. */
  dry?: boolean;
  /** "anthropic" | "gemini" | "grok". Defaults to RESEARCH_PROVIDER, then anthropic. */
  provider?: string;
  /** Overrides the provider's default model. */
  model?: string;
}

/** The Claude models the admin UI may pick for research, cheapest first. */
export const RESEARCH_MODELS: string[];

/** What one episode's research produced, as the admin route reshapes it for the UI. */
export interface EpisodeResearchRun {
  showId: string;
  showSlug: string;
  showName: string;
  season: number;
  seasonId: string | null;
  episodeNumber: number;
  /** Where the list of people came from: the season's staged cast, or a league's own roster. */
  castFrom: "season" | "league";
  castNames: string[];
  terms: Record<string, string>;
  /** True when an existing row was reused -- no search, no model call, nothing charged. */
  cached: boolean;
  payload: EpisodeResearch;
  provenance: EpisodeResearchProvenance;
  /** The answers, deduplicated and with contradictions cleaned up. */
  entries: EpisodeResearch["castaways"];
  /** Non-fatal complaints a reviewer should see (unsourced claims, contradictions, strangers). */
  problems: string[];
  fatal: string[];
  counts: { castaways: number; unknowns: number; lowConfidence: number; sourced: number };
  /** What this run staged as season decisions for admin review. */
  decisions: DecisionStageResult;
}

/**
 * Research one episode of one catalogued season: asks a web-searching model a fixed checklist about
 * every castaway in the season's staged cast still in the game, validates coverage, and caches the answers in
 * `episode_research`. Throws if the season has no staged cast (there would be nobody to ask about),
 * if the provider has no credentials, or if the answer comes back missing people.
 */
export function researchSeasonEpisode(
  pool: Pool,
  showSlug: string,
  season: number,
  episodeNumber: number,
  opts?: EpisodeResearchOptions
): Promise<EpisodeResearchRun>;

/**
 * Read-only: assembles the same system+user instructions researchSeasonEpisode sends itself, joined
 * into one paste-able message, for an admin to run in their own web-searching AI chat instead of
 * paying for this app's search call. No model call, nothing written.
 */
export function buildPasteImportPrompt(
  pool: Pool,
  showSlug: string,
  season: number,
  episodeNumber: number,
  /** structured: kept for callers; the prompt always asks for the checklist as JSON (schema + a pre-filled skeleton). */
  opts?: { structured?: boolean }
): Promise<{ prompt: string; castCount: number; betCount: number; questions: number }>;

/**
 * The manual counterpart to researchSeasonEpisode: fits whatever free-text notes the admin pastes back
 * to the checklist schema with one cheap, non-search model call, then validates and stages it exactly
 * like a searched run. `opts.model` picks the structuring model (RESEARCH_MODELS); `force`/`provider`
 * don't apply here. `opts.structured` parses the notes as the checklist's JSON directly -- no model
 * call, no cost -- and throws (never falls back to the paid call) if they aren't. Throws if the notes
 * don't cover the cast.
 */
/** An answer that reads fine and couldn't tell anything about anybody: no answer, so never filed. */
export function isBlankAnswer(text: unknown): boolean;
export function researchFromPaste(
  pool: Pool,
  showSlug: string,
  season: number,
  episodeNumber: number,
  notes: string,
  /** Always read as JSON, never by a paid model (`model` and `structured` are ignored); one that isn't JSON is refused.
   *  merge/fill: folded into the stored answers field by field (an episode answered before); checkEpisode: refused with code
   *  "EPISODE_MISMATCH" when it reads like another episode's (as researchFromPasteForLeague); via: who pasted ("bot"). */
  opts?: { model?: string; dry?: boolean; structured?: boolean; merge?: boolean; fill?: boolean; checkEpisode?: boolean; via?: string; embed?: boolean }
): Promise<EpisodeResearchRun & { id: string | null; format: unknown; submitted: EpisodeResearch }>;

/**
 * A league's research context for one episode: its show, season, cast names (the season's staged cast, else the
 * league's own), terms and format. Throws (with a message fit to show) when the league has no show or season.
 */
export function resolveResearchContext(
  pool: Pool,
  leagueId: string,
  episodeNumber: number
): Promise<{ showId: string; showSlug: string; showName: string; season: number; seasonId: string | null; episodeNumber: number; castNames: string[]; called: Record<string, string>; terms: { castaways: string; castaway: string }; format: { id: string; exitMethods: string[] } }>;

/**
 * The commissioner panel's read: coverage for one episode of the league's season and, unless everyone
 * is settled, the JSON paste prompt narrowed to just who isn't. `again` (once there's research): the
 * prompt asks about everyone, for a second pass that fills gaps. Read-only.
 */
export function leagueResearchStatus(
  pool: Pool,
  leagueId: string,
  episodeNumber: number,
  opts?: { again?: boolean }
): Promise<{
  ctx: { showId: string; showSlug: string; showName: string; season: number; seasonId: string | null; castNames: string[] };
  coverage: ResearchCoverage;
  prompt: string | null;
  betCount: number;
  /** The prompt is the everyone-again one. */
  again: boolean;
}>;

/**
 * researchFromPaste for one league: JSON only, asked only about who the stored answers don't settle,
 * merged into them rather than replacing them, and staged as season decisions. Creates the season's
 * catalog row if the league's season had none. Throws if everyone is already settled -- unless `again`,
 * the answer to the everyone-again prompt, which is filled into the stored answers field by field.
 *
 * Throws an error with `code: "EPISODE_MISMATCH"` (and a message fit to show) when the answer's title,
 * summary or air date read like another episode's, saving nothing; `confirmed` is the commissioner
 * having been asked and saying go ahead.
 */
export function researchFromPasteForLeague(
  pool: Pool,
  leagueId: string,
  episodeNumber: number,
  notes: string,
  opts?: { again?: boolean; confirmed?: boolean }
): Promise<EpisodeResearchRun & { coverage: ResearchCoverage; merged: { disagreements: string[] } | null; id: string | null; format: unknown; submitted: EpisodeResearch }>;

/** One staged result, as stageDecisions takes it. */
export interface ResearchItem {
  episode: number;
  postMerge: boolean;
  kind: "elimination" | "event" | "exiled" | "role" | "group";
  name: string;
  method: string;
  eventType: string;
  juryVotes: number | null;
  units: number | null;
  confidence: "high" | "medium" | "low";
  sources: string[];
}

/** The results one set of answers implies (a run's combined answers, or one submission's own: step 6b). */
export function researchItems(
  pool: Pool,
  seasonId: string,
  run: { showId: string; season: number; episodeNumber: number; format: unknown },
  payload: unknown
): Promise<ResearchItem[]>;

/** What a full answer says nothing of (fact-status.ts Moments): the moments it was asked about at all, and by person those it couldn't tell. */
export function researchSilence(
  run: { castNames: string[]; episodeNumber: number; format: unknown; called?: Record<string, string> },
  payload: unknown,
  people?: string[]
): { asked: string[]; unsure: Record<string, string[]> };

/**
 * Takes the research pasted for one episode back out: the shared stored answers and every staged
 * result only research proposed (decided ones, and ones the wiki also reported, stay). No league changes.
 */
export function clearLeagueResearch(pool: Pool, leagueId: string, episodeNumber: number): Promise<{ cleared: boolean; withdrawn: number }>;

/**
 * The research answer to one side bet, looked up by its wording. `researched` is false when the
 * episode has no research at all; `answer` is null when it has research that didn't settle this bet.
 */
export function storedBetAnswer(
  pool: Pool,
  args: { showId: string; season: number; episodeNumber: number; label: string }
): Promise<{ researched: boolean; researchedAt?: string; answer: BetAnswer | null }>;

/** Re-stages every episode already researched for a season from the stored answers (no search). */
export function stageCachedSeasonResearch(pool: Pool, seasonId: string): Promise<{ episodes: number; inserted: number }>;

export type { ResearchAnswer, ResearchCoverage };

/** One season's episode as research reads it, by show slug and season number (the bot's quick check builds on it). */
export function resolveSeasonResearchContext(
  pool: Pool,
  showSlug: string,
  season: number,
  episodeNumber: number
): Promise<{ showName: string; season: number; episodeNumber: number; castNames: string[]; called: Record<string, string>; terms: { castaways: string; castaway: string }; format: { id: string; exitMethods: string[] } }>;

/** The questions about each person a rulebook's checklist asks (never the name, the sources or the notes). */
export function checklistKeys(format: unknown): string[];
/** An answer about an episode with everything at its "don't know" value, an entry for each person asked about. */
export function pasteSkeleton(ctx: unknown, bets: unknown[]): Record<string, unknown>;
