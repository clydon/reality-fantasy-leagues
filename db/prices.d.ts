// Types for db/prices.js: a rulebook's moments priced again, never over a number somebody chose.
import type { Pool, PoolClient } from "pg";
import type { GameFormat } from "@/lib/game/formats/index";
import type { MomentCounts } from "@/lib/game/formats/rulebook-scores";
import type { Points, RulebookAliases, RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import type { Rulebook } from "./rulebooks";

type Db = Pool | PoolClient;
type Table = RulebookBlocks["points"] | null;
/** `steps`: what's handed over is from before 5.67, its numbers in steps (formats/scale.js). */
type Steps = { steps?: boolean };

/** How often each of a season's moments has happened, over its own episodes with results and the show's earlier seasons'. */
export function momentCounts(db: Db, seasonId: string | null): Promise<MomentCounts>;
/** Every What scores answer the rulebook was given, or one it was made from had been by then, the oldest first. `unitsIn`: how many points a step was where it was asked for. */
export function answersFor(db: Db, rulebook: Pick<Rulebook, "id" | "parentKind" | "parentId">): Promise<{ answer: string; at: Date; unitsIn: number }[]>;
/** The list as it was before the app priced it again by itself, and every table of numbers it's had since. */
export function beforeOurs(db: Db, rulebook: { id: string; blocks: RulebookBlocks }): Promise<{ blocks: RulebookBlocks; gave: NonNullable<RulebookBlocks["points"]>[] }>;
/** The list with its new prices, always in points. */
export function repriced(
  blocks: RulebookBlocks,
  answers: (string | { answer: string; at?: Date; unitsIn?: number })[],
  counts: MomentCounts,
  opts?: Steps
): { blocks: RulebookBlocks; moved: { id: string; label: string; before: Points; after: Points }[]; kept: { id: string; label: string; points: Points }[] };
/** Whether a game's own points have a number somebody chose. */
export function gamesOwn(own: Record<string, number> | null | undefined, blocks: RulebookBlocks, was: Table | Table[], formats: GameFormat[], opts?: Steps): boolean;
/** Every number the app itself has ever put in a game for each moment. */
export function givenBy(blocks: RulebookBlocks, was: Table | Table[], formats: GameFormat[], opts?: Steps): Map<string, Set<number>>;
/** A game's own points somebody chose, from steps to points. `given`: givenBy's; `aliases`: what its list calls its moments. */
export function gameInPoints(own: Record<string, number>, blocks: RulebookBlocks, given: Map<string, Set<number>>, aliases?: RulebookAliases | null): Record<string, number>;
