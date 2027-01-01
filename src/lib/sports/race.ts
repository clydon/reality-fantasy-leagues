// The season graph's numbers (lane 6 part 2; the user, 2026-12-20: "having some faded lines of other players ... could help the user
// track there strength and compare at the same time"): each person's running total, a point a step, from only what the viewer has
// seen, and where each line's end label sits so no two collide. Pure: src/new/sports/race-chart.tsx and tests/sports-race.test.js.
import type { SlateGame, SlatePerson } from "./slate-standings";
import { weekFor, type CategoriesView } from "./categories-view";

export interface RaceLine {
  id: string;
  name: string;
  you: boolean;
  /** The running total after each step, starting at 0 before the first. */
  totals: number[];
}

export interface Race {
  /** One label a step after the start ("Bills", "Wk 3"). */
  steps: string[];
  lines: RaceLine[];
}

/** A week's Pick'em game by game: the finals the viewer has seen, in the order given (start order), a point each right pick. A game
 *  still open, live or hidden is not a step; a tie or a game called off is a step nobody scores on. */
export function pickemRace(people: SlatePerson[], games: SlateGame[], label: (id: string) => string): Race {
  const done = games.filter((g) => g.result !== null);
  return {
    steps: done.map((g) => label(g.id)),
    lines: people.map((p) => {
      let t = 0;
      return { id: p.id, name: p.name, you: p.you, totals: [0, ...done.map((g) => (t += g.result !== "void" && p.picks[g.id] === g.result ? 1 : 0))] };
    }),
  };
}

/** A season by its weeks (a running total each counted week, as the game page's season grid counts them): `byWeek[id]` holds each
 *  week's total so far (totalsByEpisode's shape), only through the weeks the viewer has shown. */
export function seasonRace(people: { id: string; name: string; you: boolean }[], byWeek: Record<string, number[]>, label: (week: number) => string): Race {
  const n = Math.max(0, ...people.map((p) => byWeek[p.id]?.length ?? 0));
  return {
    steps: Array.from({ length: n }, (_, i) => label(i + 1)),
    lines: people.map((p) => ({ id: p.id, name: p.name, you: p.you, totals: [0, ...Array.from({ length: n }, (_, i) => byWeek[p.id]?.[i] ?? byWeek[p.id]?.at(-1) ?? 0)] })),
  };
}

/** The ids at the top at the end (a tie leads together); none before anyone scores. */
export function leadersOf(race: Race): Set<string> {
  const ends = race.lines.map((l) => l.totals.at(-1) ?? 0);
  const top = Math.max(0, ...ends);
  return new Set(top > 0 ? race.lines.filter((l, i) => ends[i] === top).map((l) => l.id) : []);
}

/** End labels set apart: each wants its line's end `y` (px, top down); every two at least `gap` apart, within [lo, hi], the order kept
 *  and each as near its line as the room allows. Lines that end level share one label slot only when `stack` says so: the caller
 *  groups them first. Returns each label's y in the order given. */
export function spreadLabels(want: number[], gap: number, lo: number, hi: number): number[] {
  const order = want.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const ys = order.map((o) => Math.min(hi, Math.max(lo, o.y)));
  // Down: each at least `gap` below the one above.
  for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] + gap);
  // Then back up from the floor, if the run went past it.
  if (ys.length && ys[ys.length - 1] > hi) {
    ys[ys.length - 1] = hi;
    for (let k = ys.length - 2; k >= 0; k--) ys[k] = Math.min(ys[k], ys[k + 1] - gap);
  }
  // A cluster pushed apart sits centred on what it wanted (never all below): shift each run of touching labels by its mean error.
  let start = 0;
  for (let k = 1; k <= ys.length; k++) {
    if (k < ys.length && ys[k] - ys[k - 1] <= gap + 0.01) continue;
    const run = order.slice(start, k);
    const err = run.reduce((s, o, j) => s + (ys[start + j] - Math.min(hi, Math.max(lo, o.y))), 0) / run.length;
    const up = Math.min(err, ys[start] - lo);
    const down = Math.min(-err, hi - ys[k - 1]);
    const shift = err > 0 ? -Math.max(0, up) : Math.max(0, down);
    for (let j = start; j < k; j++) ys[j] += shift;
    start = k;
  }
  // A run centred up may now touch the one above it: apart again, the floor kept.
  for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] + gap);
  for (let k = ys.length - 1; k >= 0 && ys[k] > hi; k--) ys[k] = k === ys.length - 1 ? hi : Math.min(ys[k], ys[k + 1] - gap);
  const out = new Array<number>(want.length);
  order.forEach((o, k) => (out[o.i] = ys[k]));
  return out;
}

/**
 * What a season's race plots: what decides its winner (the user's rule, memory "points graph shows points"; lane 6 part 46, the main
 * session: Ann's line led a categories season Bo won). Head to head ranked by its record: wins ("points" when the data lover asks for
 * points for, its tie-break); ranked by categories: categories won (a tie a half, as its record counts); roto: roto points; won by
 * weeks won (lane 6 part 50, the gallery's Weekly high score): weeks won; else points.
 */
export type RaceMeasure = "wins" | "points" | "categories" | "roto" | "weeks";
export function raceMeasure(o: { h2h: boolean; by?: CategoriesView["by"] | null; points?: boolean; weeks?: boolean }): RaceMeasure {
  if (o.by === "categories") return "categories";
  if (o.by === "roto") return "roto";
  if (o.weeks) return "weeks";
  return o.h2h && !o.points ? "wins" : "points";
}

/** A race's caption and unit in its measure's words ("Categories won, week by week", "Roto points"). */
export function raceWords(m: RaceMeasure, per: string, alone: boolean): { caption: string; unit: string } {
  const unit = m === "wins" ? "Wins" : m === "categories" ? "Categories won" : m === "roto" ? "Roto points" : m === "weeks" ? `${per.charAt(0).toUpperCase()}${per.slice(1)}s won` : alone ? "Your points" : "Points";
  return { caption: `${unit}, ${per} by ${per}`, unit: unit === "Your points" ? "Points" : unit };
}

/** A season's race from a game view's rows (game-plays.ts squares, only the weeks the viewer has seen), in its measure (raceMeasure):
 *  running wins where the game is head to head by its record (a tie a half, as its standings count), running categories won where
 *  it's ranked by categories (`cats`, the game's categories), running weeks (a show's episodes) won where the game is won by them (its
 *  squares carry `won`: a sport's and a show's alike, the main session's one rule), else running points (each square's `total`, else its points added). Null
 *  with fewer than two weeks seen. Labels: the first week, every 4th, and the last ("Wk 1", "Wk 5", "Wk 9"; a tour's by its
 *  tournaments, `names`). */
export function seasonRaceOf(o: {
  episodes: number[];
  rows: Record<string, { episode: number; points: number | null; total: number | null; result?: { r: "W" | "L" | "T" }; /** A game still to settle: on nobody's record yet, so not here either. */ waiting?: boolean; won?: boolean }[]>;
  table: { playerId: string; userId: string | null; name: string }[];
  you: string | null;
  /** Head to head by points for, not wins (the data lover's tie-break: the graph's Wins | Points switch). */
  points?: boolean;
  /** The show's names for its episodes (show-words.ts epName's): a tour's tournament by its tag ("TOUR", "Cedar Ridge"), else "Wk 3". */
  names?: Record<number, { tag: string }> | null;
  /** The game's categories (game-view's `categories`), for a game ranked by them. */
  cats?: CategoriesView | null;
}): { race: Race; labels: (string | null)[]; h2h: boolean; top: number | undefined; measure: RaceMeasure } | null {
  const eps = o.episodes;
  if (eps.length < 2 || !o.table.length) return null;
  const h2h = Object.values(o.rows).some((sq) => sq.some((x) => x.result));
  const won = Object.values(o.rows).some((sq) => sq.some((x) => x.won !== undefined));
  const measure = raceMeasure({ h2h, by: o.cats?.by ?? null, points: o.points, weeks: won });
  const wins = measure === "wins";
  const people = o.table.map((r) => ({ id: r.userId ?? r.playerId, name: o.you === r.playerId ? "You" : r.name.split(" ")[0], you: o.you === r.playerId }));
  const byWeek: Record<string, number[]> = {};
  o.table.forEach((r, k) => {
    let run = 0;
    byWeek[people[k].id] = eps.map((ep) => {
      const sq = o.rows[r.playerId]?.find((x) => x.episode === ep);
      const cw = measure === "categories" && o.cats ? weekFor(o.cats, r.playerId, ep) : null;
      const roto = measure === "roto" ? o.cats?.rotoBy?.find((x) => x.episode === ep)?.totals[r.playerId] : undefined;
      if (roto !== undefined) run = roto;
      else if (measure === "categories") run += cw ? cw.won + cw.tied / 2 : 0;
      else if (wins) run += sq?.result && !sq.waiting ? (sq.result.r === "W" ? 1 : sq.result.r === "T" ? 0.5 : 0) : 0;
      else if (measure === "weeks") run += sq?.won ? 1 : 0;
      else if (h2h) run += sq?.points ?? 0;
      else run = sq?.total ?? run + (sq?.points ?? 0);
      return run;
    });
  });
  const n = eps.length;
  const step = (ep: number) => o.names?.[ep]?.tag ?? `Wk ${ep}`;
  return {
    race: seasonRace(people, byWeek, (i) => step(eps[i - 1])),
    labels: eps.map((ep, i) => (i === 0 || i === n - 1 || (i % 4 === 0 && n - 1 - i >= 3) ? step(ep) : null)),
    h2h,
    top: wins || measure === "weeks" ? n : undefined,
    measure,
  };
}

/** What a race's steps are, for its caption ("Points, week by week"): a tour's tournaments or a series' races by the show's word
 *  (lane 6 part 25: a golf season isn't weeks), else weeks. */
export function raceStep(episode: string | null | undefined): string {
  return episode === "Tournament" || episode === "Race" || episode === "Event" ? episode.toLowerCase() : "week";
}
