import type { Race } from "@/lib/sports/race";
import type { GameView, TableRow } from "./game-view";
import { nightKind } from "./game-plays";
import { raceFloor, runningTotals } from "./won-story";

// A game's season as one picture, for its card (docs/PLAN-play.md slice 1; docs/design-round/play-shape.md, "the real card"): what its
// rules do to people, an episode at a time. Read from the game's own view and its facts, never a kind's name, so a game mixed from two
// kinds gets its picture without anyone drawing it; and at any step back to its first episode, so tonight's change can play after a
// reveal and a whole season on Play. Nothing in it that isn't in the view, which stops at the viewer's mark. Null where no picture says
// more than the card does: not started, or nothing has happened yet. Pure: tests/card-picture.test.js; src/new/show/card-picture.tsx
// draws it.
//
//   cut     people go: everyone's points towards the next cut, the blade on the lowest
//   worth   a market: everyone's worth, and whom you hold at today's price
//   cats    a sport by categories: a pull between two people, a stat a row
//   picks   a pick an episode, standing or fallen
//   team    a team you draft once: who has gone, what it has made
//   lives   the couch together: its lives, and each night kept or lost
//   race    points, wins or episodes won: everyone's line

export interface PicSeat {
  /** Their row in the game, and whose face it is. */
  playerId: string;
  id: string;
  name: string;
  you: boolean;
  bot: boolean;
  place: number;
}
/** One night of a pool: who, and what came of it (`stood` it stands; `fell` it cost a life or the run; `saved` a mulligan forgave it).
 *  Two picks that night: the one it turned on. */
export interface PicPick {
  id: string | null;
  state: "stood" | "fell" | "saved";
}
export interface PicCat {
  stat: string;
  /** Yours (the first seat's, for someone watching) and theirs. */
  a: number | null;
  b: number | null;
  won: "a" | "b" | null;
}
interface Base {
  /** The episodes it has played, oldest first: step i is after the i-th of them, 0 before any. */
  steps: number[];
  /** You first, then by place; on a cut, where a place means little, by name with the computer players after the people. */
  seats: PicSeat[];
}
type By<T> = Record<string, T>;
export type Picture =
  | (Base & { kind: "cut"; /** What the blade falls on, as the engine counts it (sequence/index.js cutsAfter): the points since the last cut where one comes every so many episodes, else the total. */ points: By<(number | null)[]>; out: By<number | null> })
  | (Base & { kind: "worth"; start: number; worth: By<number[]>; /** Yours, and each one's price after each episode. */ held: { id: string; price: (number | null)[] }[] })
  | (Base & { kind: "cats"; rates: string[]; better: By<"higher" | "lower">; weeks: PicCat[][] })
  | (Base & { kind: "picks"; lives: number | null; /** Lives left after each episode, where there are any. */ left: By<(number | null)[]>; picks: By<(PicPick | null)[]> })
  | (Base & { kind: "team"; team: By<string[]>; totals: By<number[]> })
  | (Base & { kind: "lives"; of: number; nights: { saved: boolean; /** Whom most of you said, where it was a person. */ said: string | null }[] })
  | (Base & { kind: "race"; unit: RaceUnit; /** The finish a race is run to. */ to: number | null; floor: number; low: number; /** The start first. */ totals: By<number[]> });
export type RaceUnit = "Points" | "Bank" | "Wins" | "Won";
export type PictureOf<K extends Picture["kind"]> = Extract<Picture, { kind: K }>;

/** The game's picture, or null where it has none to show yet. */
export function pictureOf(g: GameView): Picture | null {
  if (g.drafting || g.solo === "public" || !g.table.length) return null;
  const steps = g.plays.episodes;
  const seat = (r: TableRow): PicSeat => ({ playerId: r.playerId, id: r.userId ?? r.playerId, name: r.name, you: r.you, bot: !!r.bot, place: r.place });
  const rows = [...g.table].sort((a, b) => Number(b.you) - Number(a.you) || a.place - b.place || a.name.localeCompare(b.name));
  const seats = rows.map(seat);
  const square = (r: TableRow, n: number) => g.plays.rows[r.playerId]?.find((x) => x.episode === n);
  const each = <T>(f: (r: TableRow) => T): By<T> => Object.fromEntries(rows.map((r) => [r.playerId, f(r)]));

  if (g.coop?.nights?.length) {
    const nights = [...g.coop.nights].sort((a, b) => a.episode - b.episode);
    // Whom most of them said; the first of them where it's level.
    const said = (xs: { answer: unknown }[]) => {
      const ids = xs.map((x) => x.answer).filter((x): x is string => typeof x === "string" && g.cast.some((c) => c.id === x));
      const n = (id: string) => ids.filter((y) => y === id).length;
      return [...ids].sort((a, b) => n(b) - n(a))[0] ?? null;
    };
    return { kind: "lives", steps: nights.map((n) => n.episode), seats, of: g.coop.of, nights: nights.map((n) => ({ saved: n.saved, said: said(n.answers) })) };
  }

  if (g.categories?.weeks?.length && rows.length > 1) {
    const me = rows[0].playerId;
    const mine = g.categories.weeks.filter((w) => !w.median && w.b != null && (w.a === me || w.b === me)).sort((a, b) => a.episode - b.episode);
    const last = mine.at(-1);
    const them = last && rows.find((r) => r.playerId === (last.a === me ? last.b : last.a));
    if (!them) return null;
    const turned = (c: PicCat): PicCat => ({ stat: c.stat, a: c.b, b: c.a, won: c.won === "a" ? "b" : c.won === "b" ? "a" : null });
    return { kind: "cats", steps: mine.map((w) => w.episode), seats: [rows[0], them].map(seat), rates: g.categories.rates, better: g.categories.better, weeks: mine.map((w) => (w.a === me ? w.cats : w.cats.map(turned))) };
  }

  const w = g.season?.worth;
  if (w?.episodes.length) {
    const you = rows.find((r) => r.you);
    return {
      kind: "worth",
      steps: w.episodes,
      seats,
      start: w.start ?? g.prices?.budget ?? 0,
      worth: each((r) => w.seats[r.playerId] ?? w.episodes.map(() => 0)),
      held: (you?.team ?? []).map((id) => ({ id, price: w.episodes.map((_, i) => w.prices[id]?.[i] ?? null) })),
    };
  }

  if (!steps.length) return null;

  if (g.page.facts.cut && rows.length > 1) {
    const out = each((r) => r.outAt ?? null);
    const every = g.page.facts.cut.every;
    const start = g.from ?? steps[0];
    // The first episode counted towards the cut that episode `n` is on the way to.
    const since = (n: number) => (every ? n - ((n - start) % every) : -Infinity);
    const points = each((r) =>
      steps.map((n) => {
        const sq = square(r, n);
        if (!sq || sq.points == null) return null;
        return every ? Math.round(steps.filter((k) => k >= since(n) && k <= n).reduce((t, k) => t + (square(r, k)?.points ?? 0), 0) * 100) / 100 : sq.total;
      })
    );
    return { kind: "cut", steps, seats: [...seats].sort((a, b) => Number(b.you) - Number(a.you) || Number(a.bot) - Number(b.bot) || a.name.localeCompare(b.name)), points, out };
  }

  if (g.plays.kind === "pick") {
    const picks = each((r) =>
      steps.map((n): PicPick | null => {
        const p = r.picks.find((x) => x.episode === n);
        const kind = p ? nightKind({ ...p, id: p.castawayId }) : null;
        return !p || !kind || kind === "skipped" ? null : { id: p.correct !== false && p.second?.correct === false && !p.second.void ? p.second.id : p.castawayId, state: kind === "stayed" ? "stood" : kind === "forgiven" ? "saved" : "fell" };
      })
    );
    if (!Object.values(picks).some((xs) => xs.some(Boolean))) return null;
    const lives = g.page.facts.lives ?? null;
    return { kind: "picks", steps, seats, lives, left: each((r) => steps.map((n) => (lives == null ? null : (r.picks.filter((p) => p.episode <= n && p.lives != null).at(-1)?.lives ?? lives)))), picks };
  }

  // A team drafted once and kept: nobody chooses who plays, so the team is the story.
  if (g.page.main === "team" && g.page.facts.start == null && rows.some((r) => r.team.length)) {
    const run = runningTotals(g, steps);
    return { kind: "team", steps, seats, team: each((r) => r.team), totals: run?.totals ?? each((r) => steps.map((n, i) => (i === steps.length - 1 ? r.total : (square(r, n)?.total ?? 0)))) };
  }

  if (rows.length < 2) return null;
  const race = (unit: RaceUnit, totals: By<number[]>, floor = 0): Picture | null => {
    const all = Object.values(totals).flat();
    return all.every((x) => x === floor) ? null : { kind: "race", steps, seats, unit, to: g.plays.kind === "race" ? g.plays.target : null, floor, low: raceFloor(all, floor), totals: each((r) => [floor, ...totals[r.playerId]]) };
  };
  const count = (won: (r: TableRow, n: number) => number) =>
    each((r) => {
      let t = 0;
      return steps.map((n) => (t += won(r, n)));
    });
  if (g.plays.kind === "result") return race("Wins", count((r, n) => ({ W: 1, T: 0.5, L: 0 })[square(r, n)?.result?.r ?? "L"]));
  if (g.plays.kind === "won") return race("Won", count((r, n) => Number(!!square(r, n)?.won)));
  if (g.plays.kind === "staged") return null;
  const run = runningTotals(g, steps);
  return run ? race(g.page.facts.bank != null ? "Bank" : "Points", run.totals, run.floor) : null;
}

/** Its lines as the race graph takes them (lib/sports/race.ts), through step `i`. */
export function raceOf(p: PictureOf<"race"> | PictureOf<"worth">, i: number, ep: (n: number) => string): Race {
  const totals = (s: PicSeat) => (p.kind === "worth" ? [p.start, ...p.worth[s.playerId]] : p.totals[s.playerId]);
  return { steps: p.steps.slice(0, i).map(ep), lines: p.seats.map((s) => ({ id: s.id, name: s.you ? "You" : s.name.split(" ")[0], you: s.you, totals: totals(s).slice(0, i + 1) })) };
}

/** Whether it says more, opened, than the closed card does: a cut's numbers are the standings' own, everyone's team is on their row there, and
 *  so are the couch's nights. */
export const hasRest = (p: Picture): boolean => p.kind === "race" || p.kind === "worth" || p.kind === "cats" || (p.kind === "picks" && p.seats.length > 1);
/** Whether the whole of it fits a closed card where games are few: past four people it's a list, for the opened one. */
export const fitsClosed = (p: Picture): boolean => p.kind === "cut" || p.kind === "lives" || p.kind === "worth" || ((p.kind === "picks" || p.kind === "team") && p.seats.length <= 4);

/** Whether it has a low form, one band about the height of the card's row of faces: the closed card's, in a list of many games. */
export const hasLow = (p: Picture): boolean => p.kind === "cut" || p.kind === "lives" || (p.kind === "worth" && p.held.length > 0) || (p.kind === "picks" && p.seats[0].you);
