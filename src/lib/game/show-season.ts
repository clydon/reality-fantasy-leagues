// One of our games over a season, for All season on a show's Games tab (docs/design-round/show-games-tab-spec.md, 8): everybody's number after each episode,
// and who had the best of each. Out of the game's own read, cut at the reader's episode; its lines are the ones its page's graph draws (card-picture.ts
// racePicture), but for a run of picks, whose page counts something else. A line that wouldn't end on the number the table has isn't drawn. Pure
// (tests/show-season.test.js); src/new/show/us/season.tsx draws it.
import type { GameView } from "./game-view";
import { pictureOf, racePicture } from "./card-picture";
import { glanceOf, type GPerson } from "./glance";
import { nightAt, usIn, type Night } from "./show-us";

export interface UsLine {
  /** A person of ours. */
  id: string;
  /** Their number after each episode. */
  at: number[];
}
export interface UsSeason {
  /** What the lines count, said over them. */
  what: string;
  episodes: number[];
  /** What everybody's given before the first episode, where that's something: a bank, lives, a market's budget. */
  start: number | null;
  lines: UsLine[];
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
/** Every night of somebody's in a pool, as its table counts it: right, or wrong (one they never picked too); null for one that's neither. */
const marks = (g: GameView, playerId: string): (boolean | null)[] => g.plays.episodes.filter((n) => n <= g.through).map((n) => g.plays.rows[playerId]?.find((s) => s.episode === n)?.pick?.correct ?? null);

/** Everybody's line in one of our games; null where a season of it isn't one (one episode, a game in stages, one all of you play together) or its nights
 *  don't come to the table's own number. */
export function seasonOf(g: GameView): UsSeason | null {
  const episodes = g.plays.episodes.filter((n) => n <= g.through);
  if (g.coop || g.plays.kind === "staged" || episodes.length < 2) return null;
  const gl = glanceOf(g, { watcher: true });
  const us = usIn(g);
  const field = new Map(gl.field.map((f) => [f.playerId, f]));
  const make = (what: string, start: number | null, of: (playerId: string) => number[] | undefined, end: (f: GPerson) => number | null): UsSeason | null => {
    const lines = us.map((r) => ({ id: r.userId!, at: of(r.playerId) ?? [], f: field.get(r.playerId)! }));
    if (!lines.length || lines.some((l) => l.at.length !== episodes.length || end(l.f) === null || !near(l.at[l.at.length - 1], end(l.f)!))) return null;
    return { what, episodes, start, lines: lines.map(({ id, at }) => ({ id, at })) };
  };
  if (gl.design.last === "night" || gl.design.value === "streak") {
    const of = g.page.facts.lives ?? null;
    // Lives go down from what everybody had; a run is the longest so far.
    if (of !== null) return make("Lives left", of, (id) => marks(g, id).reduce<number[]>((out, x) => [...out, Math.max(0, (out.at(-1) ?? of) - Number(x === false))], []), (f) => f.lives);
    return make("Longest run of right picks", null, (id) => ((run, best) => marks(g, id).map((x) => (best = Math.max(best, (run = x === null ? run : x ? run + 1 : 0)))))(0, 0), (f) => f.value);
  }
  const worth = pictureOf(g);
  if (worth?.kind === "worth") return make("What it’s worth", worth.start, (id) => worth.steps.flatMap((n, i) => (episodes.includes(n) ? [worth.worth[id][i]] : [])), (f) => f.value);
  const race = racePicture(g);
  if (race?.kind !== "race") return null;
  const what = { Points: "Points, added up", Bank: "What’s in the bank", Wins: "Wins, added up", Won: "Episodes won, added up" }[race.unit];
  return make(what, race.unit === "Bank" ? race.floor : null, (id) => race.totals[id]?.slice(1, episodes.length + 1), (f) => f.value);
}

/** Each episode of a game so far, and who had the best of it. */
export const wonNights = (g: GameView): { n: number; who: string[] }[] => ((design) => g.plays.episodes.filter((n) => n <= g.through).map((n) => ({ n, who: bestOfNight(g, n, design) })))(glanceOf(g, { watcher: true }).design);
/** Who had the best of an episode in a game: more than one of us where they're level, nobody where you all are. `design`: the game's own, where many are
 *  asked for. */
export function bestOfNight(g: GameView, n: number, design = glanceOf(g, { watcher: true }).design): string[] {
  const nights = usIn(g).flatMap((r) => ((x) => (x ? [{ id: r.userId!, x }] : []))(nightAt(g, design, r.playerId, n)));
  const worth = (x: Night) => (x.mark ? Number(x.mark === "right") : x.text === "Won" ? 1e9 : x.text === "Tied" ? 1 : Number(x.text.replace("−", "-").replace(/[+$,]/g, "")) || 0);
  const top = Math.max(...nights.map(({ x }) => worth(x)));
  const best = nights.filter(({ x }) => worth(x) === top);
  return best.length && best.length < nights.length ? best.map((b) => b.id) : [];
}
