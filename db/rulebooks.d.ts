// Types for db/rulebooks.js (plain CommonJS so the bare-node scripts can use it).
import type { Pool, PoolClient } from "pg";
import type { FormatData, GameFormat } from "@/lib/game/formats/index";
import type { BlocksProblem, RulebookAliases, RulebookBlocks, RulebookKind } from "@/lib/game/formats/rulebook-schema";
import type { LeagueRulebook } from "@/lib/game/types";

/** A pool, or a client inside a transaction (withLeagueLock hands one in). */
type Db = Pool | PoolClient;
/** The part of a league's settings its rules are cached in. */
type RuleSettings = {
  showId?: string | null;
  wikiSeason?: number | string | null;
  showFormat?: string | null;
  showFormatData?: FormatData | null;
  leagueRulesetData?: FormatData | null;
  rulebook?: LeagueRulebook;
};

export type RulebookReader = "survivor" | "traitors" | "challenge" | "research" | "league";

export interface Rulebook {
  id: string;
  name: string;
  kind: RulebookKind;
  ownerKind: "library" | "season" | "league";
  seasonId: string | null;
  leagueId: string | null;
  isTemplate: boolean;
  status: "draft" | "in_force" | "archived";
  parentKind: "none" | "rulebook" | "builtin" | "show_format" | "league_ruleset" | "library";
  parentId: string | null;
  parentVersion: number | null;
  reader: RulebookReader;
  blocks: RulebookBlocks;
  compiled: FormatData | null;
  compiledSource: "blocks" | "legacy";
  base: FormatData | null;
  aliases: RulebookAliases;
  phaseStarts: Record<string, number>;
  provenance: { from?: string; id?: string | null; version?: number; editedAt?: string; [k: string]: unknown };
  version: number;
  /** How many points a step is where its numbers are written (formats/scale.js): 1 until it's put in points. */
  pointsScale?: number;
  visibility: "private" | "shared";
  /** approved: the built-ins', the backfill's and templates'; a player-made one is unreviewed, then checked (another couch) or
   *  reviewed (the desk took it over), step 10 part 3. */
  reviewStatus: "unreviewed" | "checked" | "reviewed" | "approved";
  createdBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type RulebookSummary = Pick<
  Rulebook,
  "id" | "name" | "kind" | "isTemplate" | "status" | "parentKind" | "parentId" | "reader" | "version" | "reviewStatus" | "compiledSource" | "updatedAt"
>;
export type RulebookFields = Partial<Omit<Rulebook, "id" | "version" | "createdAt" | "updatedAt">>;
export type LeagueRef = { id: string; name: string; slug: string };
export type Refused = { refused: BlocksProblem[] };
export type Ensured = { row: Rulebook; change: "created" | "updated" | "unchanged" };
export type RulebookSource = { kind: "builtin" | "show_format"; id: string; data: FormatData; version: number | null; fellBack: boolean };
export type SyncResult = {
  written: boolean;
  removed?: boolean;
  id?: string;
  version?: number;
  source?: "own" | "season";
  reason?: string;
  mismatch?: string;
};

export function rulebooksOn(db: Db): Promise<boolean>;
/** The flag, or the season's own switch (show_seasons.rulebook_live). */
export function seasonLive(db: Db, seasonId: string | null): Promise<boolean>;

export interface RulebookEdit {
  id: string;
  kind: "show_changed" | "fix" | "league";
  fromEpisode: number;
  ops: import("@/lib/game/formats/rulebook-patch").RulebookOp[];
  summary: string | null;
  source: string;
  createdBy: string | null;
  at: string;
}
/** In-force show-changed edits, by the episode they start. */
export function inForceEdits(db: Db, id: string): Promise<RulebookEdit[]>;
/** From which episode a season's rules bring back people who've left: 1 from the start, a change's own where the show sprang it, null where they never do. */
export function comebackFrom(db: Db, seasonId: string): Promise<number | null>;
export function compileChain(row: Rulebook, blocks: RulebookBlocks, edits: RulebookEdit[], phaseStarts: Record<string, number>): { data: FormatData | null; problems: string[]; warnings: string[] };
/** Saves the base blocks (and phase starts), compiling with every in-force edit; the version moves on. */
export function saveChain(db: Db, id: string, opts?: { blocks?: RulebookBlocks; phaseStarts?: Record<string, number>; userId?: string | null }): Promise<{ rulebook: Rulebook; warnings: string[] } | Refused | null>;
export function setRulebooksOn(db: Db, on: boolean): Promise<void>;
export function sameData(a: unknown, b: unknown): boolean;
export function legacyBase(settings: RuleSettings | null | undefined): { data: FormatData; reader: RulebookReader };
export function readerOf(format: GameFormat): RulebookReader;

export function getRulebook(db: Db, id: string): Promise<Rulebook | null>;
export function listLibrary(db: Db, opts?: { templatesOnly?: boolean }): Promise<RulebookSummary[]>;
export function seasonRulebook(db: Db, seasonId: string): Promise<Rulebook | null>;
export function seasonIdOf(db: Db, settings: RuleSettings | null | undefined): Promise<string | null>;
export function rulebookForLeague(db: Db, opts: { leagueId?: string | null; settings: RuleSettings; season?: string | null }): Promise<Rulebook | null>;
export function createRulebook(db: Db, fields: RulebookFields & Pick<Rulebook, "name" | "ownerKind" | "blocks">): Promise<Rulebook>;
export function copyRulebook(
  db: Db,
  fromId: string,
  opts: { ownerKind: Rulebook["ownerKind"]; seasonId?: string | null; leagueId?: string | null; userId?: string | null; name?: string; status?: Rulebook["status"] }
): Promise<Rulebook | null>;
export function saveBlocks(db: Db, id: string, blocks: RulebookBlocks, userId?: string | null): Promise<{ rulebook: Rulebook; warnings: string[] } | Refused | null>;
export function setPhaseStart(db: Db, id: string, phaseId: string, episode: number | null): Promise<{ rulebook: Rulebook } | Refused | null>;
export function leaguesUsing(db: Db, id: string): Promise<{ following: LeagueRef[]; ownCopies: LeagueRef[] } | null>;
export function lineage(
  db: Db,
  id: string
): Promise<{
  parents: { id: string; name: string; ownerKind: Rulebook["ownerKind"]; version: number }[];
  origin: { kind: string; id: string | null } | null;
  seasons: number;
  ownCopies: number;
  following: number;
} | null>;
export function compiledFor(db: Db, id: string): Promise<{ id: string; version: number; data: FormatData; reader: RulebookReader } | null>;
export function seasonRulebookFormat(db: Db, seasonId: string | null, opts?: { formatId?: string | null; on?: boolean }): Promise<GameFormat | null>;
/** What asks a season's research: its rulebook's format when it asks by it, and the rulebook research records (or null). */
export function seasonResearchRulebook(
  db: Db,
  seasonId: string | null,
  opts?: { formatId?: string | null; on?: boolean }
): Promise<{ format: GameFormat | null; rulebook: { id: string; version: number } | null }>;

export function sourceFor(db: Db, formatId: string | null | undefined): Promise<RulebookSource>;
export function ensureTemplate(db: Db, source: RulebookSource): Promise<Ensured>;
/** A format's rules as a frozen (legacy) rulebook's columns: how every season was made before S2, which test fixtures rebuild. */
export function legacyFields(source: RulebookSource): Record<string, unknown>;
/** Whether a season's rulebook is its format's rules as they stand: frozen equal to it, or a standing-alone built-in's blocks compiled. */
export function isFormatsRules(row: Rulebook, today: GameFormat): boolean;
/** What a built-in's blocks compile to as a season's rulebook, or null for a format whose blocks don't stand alone. */
export function builtInBlocksCompile(formatId: string, phaseStarts?: Record<string, number>): FormatData | null;
export function ensureLibraryEntry(db: Db, entry: { id: string; show: string; blocks: RulebookBlocks; compiled: FormatData; researched?: unknown; leftOut?: string[] }): Promise<Ensured>;
export function knownPhaseStarts(db: Db, seasonId: string, blocks: RulebookBlocks): Promise<Record<string, number>>;
/** Where each phase not set to an episode may have begun, by the season so far; a phase nothing points to yet is left out. */
export function phaseCues(
  db: Db,
  seasonId: string,
  blocks: RulebookBlocks
): Promise<Record<string, { episode: number; by: "research" | "results" | "left"; left?: number }>>;
/** Something of it has aired, or it has an answer or a result: it keeps the rules it was made with. */
export function seasonStarted(db: Db, seasonId: string): Promise<boolean>;
/** A rulebook of a season that hasn't started, compiled again from its own blocks and changes; null when nothing's different. */
export function freshRules(db: Db, row: Rulebook | null, opts?: { base?: FormatData | null }): Promise<Rulebook | null>;
/** Every season that hasn't started brought up to its show's rules as they are now, and the games on one. */
export function freshenUnstarted(db: Pool): Promise<{ seasons: number; games: number }>;
export function ensureSeasonRulebook(db: Db, seasonId: string): Promise<(Ensured & { source: RulebookSource }) | null>;
/** The rulebook id a made show's stored format came from ("" when it doesn't say), or null for any other format. */
export function madeFormat(db: Db, formatId: string | null | undefined): Promise<string | null>;
export function ensureLeagueRulebook(
  db: Db,
  leagueId: string,
  settings: RuleSettings,
  opts?: { parent?: Rulebook | null }
): Promise<{ row: Rulebook | null; change: "created" | "updated" | "unchanged" | "archived" }>;
export function syncLeagueRulebook(db: Db, leagueId: string, settings: RuleSettings, opts?: { on?: boolean }): Promise<SyncResult>;
/** Settings Round 3b (A17): records the moments a league's rulebook gained, from the episode its rule says; the ids recorded. */
export function recordAddedMoments(db: Db, seasonId: string | null, settings: RuleSettings, before: string[]): Promise<string[]>;
export function momentIdsOf(rulebook: { data: unknown; reader: string }): string[] | null;
/** A show's first season here counts what it gains from the start; any later one from the next episode. */
export function defaultNewMoments(db: Db, seasonId: string | null): Promise<"start" | "next">;
export function syncLeagueRow(pool: Pool, leagueId: string, opts?: { on?: boolean }): Promise<(SyncResult & { saved: boolean }) | null>;
export function refreshShowRulebooks(db: Db, slug: string): Promise<number>;
/** The couch's own copy (Make it ours) this league plays by, or null. */
export function oursOf(db: Db, leagueId: string): Promise<Rulebook | null>;
/** On a story, the results its people aren't counted by any more, "<season>|<moment>" each; and the condition that leaves them where they stand in a query of season_decisions. */
export function goneResults(db: Db, seasonId?: string | null): Promise<string[]>;
export function stillCounted(alias: string, param: number): string;
