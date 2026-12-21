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
