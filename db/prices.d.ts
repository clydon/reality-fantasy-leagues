// Types for db/prices.js: a rulebook's moments priced again, never over a number somebody chose.
import type { Pool, PoolClient } from "pg";
import type { GameFormat } from "@/lib/game/formats/index";
import type { MomentCounts } from "@/lib/game/formats/rulebook-scores";
import type { Points, RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import type { Rulebook } from "./rulebooks";

type Db = Pool | PoolClient;

/** How often each of a season's moments has happened, over its own episodes with results and the show's earlier seasons'. */
export function momentCounts(db: Db, seasonId: string | null): Promise<MomentCounts>;
/** Every What scores answer the rulebook was given, or one it was made from had been by then, the oldest first. */
export function answersFor(db: Db, rulebook: Pick<Rulebook, "id" | "parentKind" | "parentId">): Promise<string[]>;
export function repriced(
  blocks: RulebookBlocks,
  answers: string[],
  counts: MomentCounts
): { blocks: RulebookBlocks; moved: { id: string; label: string; before: Points; after: Points }[]; kept: { id: string; label: string; points: Points }[] };
/** Whether a game's own points have a number somebody chose. */
export function gamesOwn(own: Record<string, number> | null | undefined, blocks: RulebookBlocks, was: RulebookBlocks["points"] | null, formats: GameFormat[]): boolean;
