// Types for formats/rulebook-scores.js: the What scores question, its answer, and the review.
import type { BlocksProblem, RulebookBlocks } from "./rulebook-schema";

export interface Rung {
  id: string;
  points: number;
  test: string;
}
/** The ladder, top rung first. */
export const LADDER: Rung[];
/** How often a moment comes up across a season: what a moment on earned or above gains on top of its rung. */
export const RARITY: { id: string; bump: number; test: string; zero?: boolean }[];
/** The least a rung is worth for rarity to count. */
export const RARITY_FROM: number;
/** In a shared league the rarity step counts this many times over. */
export const SHARED_RARITY: number;
/** How often each moment really happened: of the episodes with results it was looked for in, the ones it happened in (db/rulebooks.js momentCounts). */
/** `people`: how many times somebody did it, on a show with a secret role; `hidden`: of those, how many had the role by then. */
export type MomentCounts = Record<string, { episodes: number; times: number; people?: number; hidden?: number }>;
/** What each moment brings with it (moment id -> the ids it brings), from the rulebook's structure. */
export function chainsOf(blocks: RulebookBlocks): Map<string, Set<string>>;
export const PER_UNIT: { id: "perUnit"; min: number; max: number };
export const KNOWN: ["pastSeasons", "thisSeason"];

export interface ScoresRow {
  id: string;
  label: string;
  before: number;
  /** What it's worth now, in words ("3 (5 when shared)"). */
  beforeWord: string;
  after: number;
  /** The shared league's half (the rarity step counted SHARED_RARITY times over): the same as `after` when it doesn't differ. */
  afterShared: number;
  /** The rung it stands on, or null when the answer didn't score it. */
  rung: string | null;
  /** How often it comes up (null for perUnit, or when not scored). */
  rarity: string | null;
  why: string;
  changed: boolean;
  /** Added by hand and worth nothing: the review proposes dropping it (accepted: taken out; declined: kept as it is). */
  drop: boolean;
  /** Priced as an outcome: the rung's total, of which `after` is this moment's share on top of what it brings (`includes`). */
  outcome?: number;
  includes?: string[];
}
export interface ScoresAdded {
  id: string;
  label: string;
  points: number;
  pointsShared: number;
  rung: string;
  rarity: string | null;
  why: string;
  /** The show's own repertoire (never a spoiler), or this season's. */
  known: "pastSeasons" | "thisSeason";
  /** The first episode of the season it could happen in. */
  firstEpisode: number;
  counted: string;
  answeredBy: string;
  during: { segment: string } | { twist: string } | null;
}
export interface ScoresReview {
  /** The blocks with the points and added moments applied (never what's held). */
  blocks: RulebookBlocks;
  rows: ScoresRow[];
  added: ScoresAdded[];
  /** Adds left out, and why (a repeat, a name, no rung). */
  skipped: { label: string; why: string }[];
  /** Ids of this season's added moments past the reader's mark: kept open, never shown. */
  held: string[];
  problems: BlocksProblem[];
  warnings: BlocksProblem[];
  leftOut: string[];
  lines: string[];
  changes: number;
}

export function buildScoresPrompt(opts: { show: string; season?: string; airing?: boolean; aired?: number; episodeCount?: number | null; blocks: RulebookBlocks }): string;
export function parseScoresAnswer(answer: string): Record<string, unknown>;
/** `mark`: where the reader is (0, null or Infinity: nothing held); `settled`: ids used or put away, left out. */
export function reviewScores(answer: unknown, blocks: RulebookBlocks, opts?: { castNames?: string[]; mark?: number | null; episodeCount?: number | null; settled?: Record<string, string>; counts?: MomentCounts | null; /** As it was priced before 2026-12-30, or by a release of that day (moment-worth.js ERAS). */ asWas?: boolean | string; /** How many points a step was where the answer was asked for (scale.js). */ unitsIn?: number }): ScoresReview;
/** The review's changes with `declined` ids (moments or added moments) left out, applied to `blocks`. */
export function pickScores(blocks: RulebookBlocks, review: Pick<ScoresReview, "rows" | "added" | "blocks">, declined?: string[]): RulebookBlocks;
