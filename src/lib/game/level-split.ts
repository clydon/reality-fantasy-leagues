import { calledOf } from "./cast-name.js";
import type { Castaway, ScoreRow } from "./types";

// Two level on the number a game shows, one placed above the other (lane 7 part 19; the main session, 2026-12-22): whatever split them is
// said in a few words where the places are shown, on every view; where nothing did they share the place (tableOf's "T3"). The engine
// orders on a key (state-logic.js rankKey) whose first part is the number everyone sees; this names the later part that decided. Pure, and
// no engine in it: the screens read the words.

/** What put a seat above the next one down, level with it: `on` what ("points", "seed"), or `who`, the castaway whose longer
 *  season did it (`still`: they're still on the show). */
export interface Split {
  on: string;
  /** Whoever it put them ahead of, as the viewer calls them ("Jordan", "you"): with three level, "ahead on points" didn't say of whom. */
  over?: string;
  who?: string;
  still?: boolean;
  /** It's something that happened, an award ("Best Podcast settled it"). */
  settles?: true;
}

type Row = Pick<ScoreRow, "lives" | "out" | "roster">;

/** An Outlast's best castaway on a team: the one still in, else the last of them to go. */
function longest(row: Row): { c: Castaway; still: boolean } | null {
  const team = (row.roster ?? []) as Castaway[];
  const still = team.find((c) => c.status === "active");
  if (still) return { c: still, still: true };
  const last = [...team].sort((a, b) => (b.placementOrder ?? 0) - (a.placementOrder ?? 0))[0];
  return last ? { c: last, still: false } : null;
}

/** What split `above` from `below`, the next row down, by their ranking keys; null where the number itself differs, or nothing does. `g`:
 *  the game's spec (StateLogic.gameOf). `named`: what each part after the first is called, where it has a name of its own (a ballot's awards: "ahead of Sam on Best Picture"; how long the picks lasted). */
export function splitOf(g: { score: { by: string }; rank: { by: string; level?: string } }, above: { row: Row; key: number[] }, below: { row: Row; key: number[] }, named?: string[], settles?: true): Split | null {
  const at = above.key.findIndex((v, i) => v !== below.key[i]);
  if (at < 1) return null;
  if (named?.[at - 1]) return { on: named[at - 1], ...(settles && { settles }) };
  if (g.score.by === "stages") return { on: at === above.key.length - 1 ? "points" : "places" };
  if (g.rank.by === "standing") {
    if (g.rank.level === "made" && at === above.key.length - 1) return { on: "what the picks scored" };
    // Still in: points, then lives. Hearts are what's drawn, so points need saying only where the hearts don't show it, and lives never do.
    if (above.key[0] === 1) return at === 1 && above.row.lives != null && above.row.lives <= (below.row.lives ?? 0) ? { on: "points" } : null;
    // Out the same night: points.
    return at === 2 && above.key[0] === 0 ? { on: "points" } : null;
  }
  // The same record: the season's points, then the seed; the playoffs (the first part) say themselves.
  if (g.rank.by === "matchups" || g.rank.by === "categories") return at === 2 ? { on: "points" } : at === 3 ? { on: "seed" } : null;
  // Level on episodes won.
  if (g.rank.by === "weeks") return at >= 2 ? { on: "points" } : null;
  // An Outlast level on points: whose best castaway got furthest.
  if (g.score.by === "place") {
    const best = longest(above.row);
    return best ? { on: "best finish", who: calledOf(best.c), ...(best.still ? { still: true } : {}) } : { on: "best finish" };
  }
  // A pool's streak, a market's worth.
  return { on: "points" };
}

/** Beside the one placed above: "ahead of Sam on points", "Eric lasted longer", "Eric is still in". */
export const aheadWords = (s: Split): string => (s.who ? `${s.who} ${s.still ? "is still in" : "lasted longer"}` : `ahead ${s.over ? `of ${s.over} ` : ""}on ${s.on}`);

/** Why whoever won it did, level with the next one down, as a ballot's own end says it: "Level with Nadia on 5. Best Podcast settled it." */
export const settledWords = (s: Pick<Split, "on">, next: string, total: string): string => `Level with ${next} on ${total}. ${s.on} settled it.`;

/** Yours beside the other's name: "Behind Riley on points", "Ahead of Sam on points", "Level with Riley · Eric lasted longer" (Riley's). */
export const levelWords = (s: Split | null | undefined, name: string, ahead: boolean): string =>
  !s ? `Level with ${name}` : s.who ? `Level with ${name} · ${ahead ? "your" : "their"} ${aheadWords(s)}` : `${ahead ? "Ahead of" : "Behind"} ${name} on ${s.on}`;
