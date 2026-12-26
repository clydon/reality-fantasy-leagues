// Types for remind-moves.js (plain CommonJS so a unit test can require it under bare node).
import type { PushMessage } from "./push-core";

/** A move still open for someone, as due-moves.ts lists it: in which game, and what to do. */
export interface OpenMove {
  leagueId: string;
  leagueName: string;
  text: string;
  episode?: number;
  /** The action item's kind (lineup, pick, prediction...), for the push's link to its tab. */
  kind?: string;
  /** It locks only as they watch (their own pace), so the airing isn't its lock. */
  ownPace?: boolean;
  /** Behind: the episode to watch before it's theirs to make. */
  after?: number;
  /** Behind, their own week locked, and this one still open from there: the game's page has it. */
  page?: boolean;
}

/** The Your moves sheet's tab per move kind. */
export const TAB: Record<string, string>;
/** A season's short word for an episode from shows.episode_term ("Week" → "Wk", none → "Ep"). */
export function shortEp(term: string | null | undefined): string;
/** "in about 3 hours". */
export function whenText(airAt: Date, now: Date): string;
/** One person's push, or null when they have nothing open. */
export function remindMessage(
  moves: OpenMove[],
  season: { id: string; label: string; ep?: string; tz?: string | null },
  next: { number: number; airAt: string | null; /** Its own start, where its moves close before it's out. */ out?: string | null } | null,
  byName: string | null,
  now?: Date,
  /** What they did: "sent a reminder" unless said (a friend's Nudge: "nudged you"). */
  verb?: string,
  /** The reader's own time zone (else the season's): "by 8 PM tonight" is theirs. */
  tz?: string | null
): PushMessage | null;
