// Types for draft-pushes.js (plain CommonJS so the hourly job can require it under bare node).
import type { Pool } from "pg";
import type { LeagueState } from "../game/types";
import type { PushMessage } from "./push-core";

export interface DraftLeague {
  id: string;
  name: string;
  seasonId: string | null;
  /** A sport's: one made for a single game says what it is and its matchup (draftOn). */
  sport?: boolean;
}
/** A sport's draft for one game, by its name's two parts; null for a season's, which has a name of its own. */
export function draftOn(name: string): { what: string; game: string } | null;
/** Who hears that a draft is open, and what each is told. */
export function openedMessages(state: LeagueState, league: DraftLeague): { playerId: string; message: PushMessage }[];
/** Tells them, once each; how many heard. */
export function sendOpened(pool: Pool, state: LeagueState, league: DraftLeague, opts?: { skip?: (playerId: string, userId: string) => boolean; dry?: boolean; log?: (line: string) => void }): Promise<number>;
/** "Couch Cup · pick 2 of 5": a draft's turn in its game. */
export function draftPickLine(game: string, pick: number | null, of: number | null | undefined): string;
