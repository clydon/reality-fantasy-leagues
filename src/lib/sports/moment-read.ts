// Lane 6 part 43: who may read a game at their moment behind live on one of its games being played (the watch along on your own
// clock: a categories week so far at your moment), and at what mark. The read cuts the games being played at the moment
// (final.ts gameAt, live-lines.ts `at`), so nothing past where you are is read; this says whose read may count that week at all.
// Pure: season-games.ts momentMark reads the facts, tests/sports-moment-read.test.js the rule.
import type { Play } from "./sport";

export interface MomentFacts {
  /** The season shows this viewer everything for this game (season-games.ts liveFor): their read counts live games already. */
  everything: boolean;
  /** The game is played at its own pace, or the seat is a late joiner's: their mark is the game's own. */
  ownMark: boolean;
  /** The viewer's mark on the season (null: everything). */
  mark: number | null;
  /** The week (episode) of the game they're watching, or null when it isn't one of the season's. */
  episode: number | null;
  /** That week's other games begun that the viewer hasn't shown (sports_shown). */
  unseen: number;
}

/**
 * The mark to read the game at, at the moment (null: everything), or undefined when it may not be read there. Someone shown everything
 * reads as ever. Someone hiding sports scores, only the week after their mark (every week before it seen), with every other game of it
 * begun one they've shown: then through that week. Never at a game's own pace or a late joiner's, nor a week further on.
 */
export function momentMarkOf(f: MomentFacts): number | null | undefined {
  if (f.everything) return null;
  if (f.ownMark || f.mark === null || f.episode === null) return undefined;
  if (f.unseen > 0 || f.mark < f.episode - 1) return undefined;
  return Math.max(f.mark, f.episode);
}

/** A game started longer than this before a moment was over by it (live-lines.ts asks no game later than this either). */
export const OVER_BY_MS = 8 * 3_600_000;

/**
 * How a game kept or being played is told in a read at `at`, a viewer's moment behind live (lane 6 part 58: only games being played
 * were cut, so the moment a game was final live, someone at its 2nd quarter read its whole box score in their week, and one played
 * after their moment too). "pre": it starts after the moment, so it's still to play there. "whole": over by then (kept final before
 * the moment, `finalAt`: when the server saw it final, never before its end; or begun too long before). "cut": it was being played, or
 * may have been, so it's told only as its plays stood then (final.ts gameAt), and nothing of it without them. The watched game itself
 * is cut the same way: its last play reached, it is the final.
 */
export function toldAt(g: { startsAt: number | null; finalAt: number | null }, at: number): "pre" | "whole" | "cut" {
  if (g.startsAt !== null && g.startsAt > at + 5 * 60_000) return "pre";
  if (g.finalAt !== null && g.finalAt <= at) return "whole";
  if (g.startsAt !== null && g.startsAt < at - OVER_BY_MS) return "whole";
  return "cut";
}

/** A game's view as the read above needs it: a team game, a categories game, the weeks it counts. */
export interface ReadView {
  categories?: unknown;
  you?: { team: unknown[]; weeks: { episode: number }[] } | null;
  early?: number | null;
  matchups?: { last: { episode: number } | null } | null;
}

/** Whether a game is read again at your moment behind live on one of its games: a categories game (lane 6 part 43), and a team game
 *  (a lineup, best ball, a draft: lane 6 part 58), whose points are the server's to count. A game of picks, squares and a bank read
 *  their moment on the phone. */
export const readsAtMoment = (v: ReadView): boolean => !!v.categories || !!v.you?.team.length;

/** A read at your moment, or null while it isn't one: not in yet, or, a team game's, one that doesn't count the week you're watching (a
 *  viewer who may not read it there gets the game at their mark: momentMarkOf), so it still waits rather than say last week's. */
export function viewAtMoment<V extends ReadView>(v: V | undefined, episode: number | null): V | null {
  if (!v) return null;
  if (v.categories) return v;
  return episode !== null && (v.early === episode || v.matchups?.last?.episode === episode || !!v.you?.weeks.some((w) => w.episode === episode)) ? v : null;
}

/** The moment (ms) of the last play you've reached at `m` on your own clock (the final's correction aside), else the game's start:
 *  what a read at your moment asks for (lane 6 part 43), so it moves only as a play reaches you. Null with neither. */
export function reachedAt(plays: Pick<Play, "at" | "final">[], m: number, start: number | null): number | null {
  let last: number | null = null;
  for (const p of plays) {
    if (p.final) continue;
    const t = p.at ? Date.parse(p.at) : NaN;
    if (Number.isFinite(t) && t <= m && (last === null || t > last)) last = t;
  }
  return last ?? start;
}

/** Where "Watch from the start" begins (lane 6 part 44): just before the first play, else, on a game begun whose provider has no
 *  plays in yet, its own start (the court then says how it stands: part 41), never "That part of the game hasn't been played yet"
 *  for a game that's on. Null before the start, or with neither. */
export function startMoment(plays: Pick<Play, "at" | "final">[], started: boolean, startsAt: string | number | null | undefined): number | null {
  for (const p of plays) {
    if (p.final) continue;
    const t = p.at ? Date.parse(p.at) : NaN;
    if (Number.isFinite(t)) return t - 1000;
  }
  if (!started || startsAt == null) return null;
  const s = typeof startsAt === "number" ? startsAt : Date.parse(startsAt);
  return Number.isFinite(s) ? s : null;
}
