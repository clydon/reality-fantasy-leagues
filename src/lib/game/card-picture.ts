import type { Race } from "@/lib/sports/race";
import type { AskedNight, AskedNights } from "./asked-nights";
import type { BingoNight, GameView, LineupWeek, TableRow } from "./game-view";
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
//   lineup  a team you choose from each episode: who played and who sat, what each made; under a cap or an auction, what each cost
//   match   head to head: the last match, both sides of it, and everyone's run of them
//   won     ranked by episodes won: whose each one was
//   track   first to a number: everyone on one track to it
//   asked   questions: right or wrong an episode, whom they said where it was a person; the bot's row; a pot, and who took it
//   bank    bets: what each episode's did, and what was on them
//   cards   bingo: a card an episode, its squares and its lines
//   calls   a season call, locked and still open: whom each of you named, and whether they're still in
//   race    points, wins or episodes won: everyone's line, what any of them opens to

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
/** Someone on a team one episode, and what they made in it (a captain's already multiplied: `times`). */
export interface PicPerson {
  id: string;
  points: number;
  times?: number;
}
/** One episode of a lineup: who counted and who didn't; `left`: what the best of them would have made on top. */
export interface PicWeek {
  played: PicPerson[];
  sat: PicPerson[];
  total: number;
  left: number;
  times: number;
}
/** One episode of head to head for a seat: `against` a seat's row or a side's name; null, the middle score (`median`). */
export interface PicMatch {
  r: "W" | "L" | "T";
  us: number;
  them: number | null;
  against: string | null;
  median: boolean;
}
export interface PicBet {
  net: number;
  staked: number;
}
interface Base {
  /** The episodes it has played, oldest first: step i is after the i-th of them, 0 before any. */
  steps: number[];
  /** You first, then by place; on a cut, where a place means little, by name with the computer players after the people. */
  seats: PicSeat[];
  /** A rule laid over any kind of game, never the secret before it's out: what bounties have brought each of them (in their total), and a
   *  secret role as everyone knows it. Absent in a game with neither. */
  over?: { bounty: By<number> | null; secret: { name: string; count: number; out: { playerId: string; points: number }[] | null } | null };
}
type By<T> = Record<string, T>;
export type Picture =
  | (Base & { kind: "cut"; /** What the blade falls on, as the engine counts it (sequence/index.js cutsAfter): the points since the last cut where one comes every so many episodes, else the total. */ points: By<(number | null)[]>; out: By<number | null> })
  | (Base & { kind: "worth"; start: number; worth: By<number[]>; /** Yours, and each one's price after each episode. */ held: { id: string; price: (number | null)[] }[] })
  | (Base & { kind: "cats"; rates: string[]; better: By<"higher" | "lower">; weeks: PicCat[][] })
  | (Base & { kind: "picks"; lives: number | null; /** Lives left after each episode, where there are any. */ left: By<(number | null)[]>; picks: By<(PicPick | null)[]> })
  | (Base & { kind: "team"; team: By<string[]>; totals: By<number[]>; /** The earlier they leave the better: gone is what you want. */ reverse: boolean })
  | (Base & Weekly & { kind: "lineup" })
  | (Base & Weekly & { kind: "match"; matches: By<(PicMatch | null)[]>; bracket: PicRound[] | null })
  | (Base & Weekly & { kind: "won"; won: By<boolean[]> })
  | (Base & Weekly & { kind: "track"; to: number; totals: By<number[]> })
  | (Base & { kind: "asked"; /** What a night is measured by: right or wrong; how many right; points alone (a ranking, a trivia round); what a pick scored. */ by: "right" | "count" | "points" | "pick"; nights: By<(AskedNight | null)[]>; bot: (AskedNight | null)[] | null; pot: (NonNullable<AskedNights["pot"]>[number] | null)[] | null; /** A right answer isn't simply a point, so what each night brought is written. */ vary: boolean; most: number })
  | (Base & { kind: "bank"; start: number; bets: By<(PicBet | null)[]>; totals: By<number[]> })
  | (Base & { kind: "cards"; cards: By<(BingoNight | null)[]> })
  | (Base & { kind: "calls"; ask: string; named: By<string[]> })
  | (Base & { kind: "lives"; of: number; nights: { saved: boolean; /** Whom most of you said, where it was a person. */ said: string | null }[] })
  | (Base & { kind: "race"; unit: RaceUnit; /** The finish a race is run to. */ to: number | null; floor: number; low: number; /** The start first. */ totals: By<number[]> });
/** A game with a team to play each episode: every seat's weeks, null for one they weren't in. Empty in a game with none. */
export interface Weekly {
  weeks: By<(PicWeek | null)[]>;
  /** Their team now, for whoever isn't in the last week's: gone home, or just joined. */
  team: By<string[]>;
  /** Whom they count: those who start, the best of all of them, or the picks they made. */
  how: "start" | "best" | "pick";
  /** What each cost, of how much each of them had; `now`: a cap's prices move, so what they'd cost today. */
  money: { of: number; now: boolean; price: By<number> } | null;
}
export interface PicRound {
  round: number;
  played: boolean;
  games: { a: string | null; b: string | null; aPoints: number | null; bPoints: number | null; winner: string | null }[];
}
export type RaceUnit = "Points" | "Bank" | "Wins" | "Won";
export type PictureOf<K extends Picture["kind"]> = Extract<Picture, { kind: K }>;

/** The game's picture, or null where it has none to show yet. */
export function pictureOf(g: GameView): Picture | null {
  const p = familyOf(g);
  const { roles, bounty } = g.page.facts;
  if (!p || (!roles && !bounty)) return p;
  const moved = g.twists?.bounty;
  return { ...p, over: { bounty: moved && Object.values(moved).some(Boolean) ? Object.fromEntries(p.seats.map((s) => [s.playerId, moved[s.playerId] ?? 0])) : null, secret: roles ? { ...roles, out: g.roles?.holders ?? null } : null } };
}

function familyOf(g: GameView): Picture | null {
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
  const facts = g.page.facts;
  const at = <T extends { episode: number }>(xs: T[] | undefined) => steps.map((n) => xs?.find((x) => x.episode === n) ?? null);

  // A lineup, a team whose best count, or a night's picks: its people an episode. A whole team that always counts has nobody to leave out.
  const how: Weekly["how"] = g.plays.blocks.includes("picks") ? "pick" : facts.start != null ? "start" : "best";
  // Slots and a group's points have rules of their own about who could have played, so only a plain bench is priced. (A captain's points are in as they counted: whoever sat
  // against the lowest who played, as a person's page and the season's "Left on the bench" say it.)
  const plain = how === "start" && !g.slotPlan && facts.closes !== "game";
  const weekly: Weekly = {
    how,
    weeks: each((r) => at(r.weeks).map((w) => w && weekOf(w, plain ? facts.start : null))),
    team: each((r) => r.team),
    money: g.costs ? { of: g.costs.cap, now: true, price: g.costs.price } : g.prices ? { of: g.prices.budget, now: false, price: Object.fromEntries(Object.entries(g.prices.paid).map(([id, x]) => [id, x.price])) } : null,
  };
  const chooses = rows.some((r) => r.weeks.length) && (how !== "best" || (facts.best != null && facts.best < (facts.each ?? 0)));

  // Season calls before any of them has paid: whom each named, still open.
  if (g.asked?.once && !Object.values(g.asked.seats).some((xs) => xs.length)) {
    const { ask, named } = g.asked.once;
    return { kind: "calls", steps, seats, ask, named: each((r) => named[r.playerId] ?? []) };
  }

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

  if (g.plays.kind === "result" && rows.length > 1) {
    const matches = each((r) =>
      steps.map((n): PicMatch | null => {
        const x = square(r, n)?.result;
        return x ? { r: x.r, us: x.us, them: x.them, against: x.against, median: x.median } : null;
      })
    );
    if (Object.values(matches).some((xs) => xs.some(Boolean))) {
      // A pool played head to head: that night's pick is its team, and a point is it standing.
      const picked = (r: TableRow) =>
        steps.map((n): PicWeek | null => {
          const x = r.picks.find((k) => k.episode === n);
          return x?.castawayId && x.correct !== null ? { played: [{ id: x.castawayId, points: x.correct ? 1 : 0 }], sat: [], total: x.correct ? 1 : 0, left: 0, times: 1 } : null;
        });
      const po = g.matchups?.playoffs;
      const bracket = po?.seeds?.length ? po.bracket.map((x, i): PicRound => ({ round: i + 1, played: x.played, games: x.games.map((k) => ({ a: k.a, b: k.b, aPoints: k.aPoints, bPoints: k.bPoints, winner: k.winner })) })) : null;
      return { kind: "match", steps, seats, ...weekly, ...(rows.some((r) => r.weeks.length) ? {} : { how: "pick" as const, weeks: each(picked) }), matches, bracket: bracket?.length ? bracket : null };
    }
  }
  if (g.plays.kind === "won" && rows.length > 1) {
    const won = each((r) => steps.map((n) => !!square(r, n)?.won));
    if (Object.values(won).some((xs) => xs.some(Boolean))) return { kind: "won", steps, seats, ...weekly, won };
  }

  if (g.asked) {
    const seen = g.asked.seats;
    if (facts.bank != null) {
      const bets = each((r) => at(seen[r.playerId]).map((x): PicBet | null => (x ? { net: x.got, staked: x.staked ?? 0 } : null)));
      const run = each((r) => {
        let t = facts.bank!;
        return bets[r.playerId].map((x) => (t = Math.round((t + (x?.net ?? 0)) * 100) / 100));
      });
      if (Object.values(bets).some((xs) => xs.some(Boolean))) return { kind: "bank", steps, seats, start: facts.bank, bets, totals: run };
    } else {
      const nights = each((r) => at(seen[r.playerId]));
      const all = Object.values(nights).flat().filter((x): x is AskedNight => !!x);
      if (all.length) return { kind: "asked", steps, seats, by: all.some((x) => x.of > 1) ? "count" : all.every((x) => !x.who) && g.page.questions.some((q) => ["confidence", "trivia", "order", "chips"].includes(q.control)) ? "points" : "right", nights, bot: g.asked.bot?.length ? at(g.asked.bot) : null, pot: g.asked.pot?.length ? at(g.asked.pot) : null, vary: all.some((x) => x.got !== 0 && x.got !== 1), most: Math.max(1, ...all.map((x) => x.got)) };
    }
  }
  // Calls are counted outside the game (Weekly Calls): how many each of them got right.
  if (g.plays.blocks.includes("calls") && !g.asked) {
    const nights = each((r) => steps.map((n): AskedNight | null => ((x) => (x?.points == null ? null : { episode: n, right: x.points, of: Math.max(2, x.points), got: x.points }))(square(r, n))));
    const most = Math.max(0, ...Object.values(nights).flat().map((x) => x?.right ?? 0));
    if (most > 0) return { kind: "asked", steps, seats, by: "count", nights, bot: null, pot: null, vary: false, most };
  }
  if (g.cards && Object.values(g.cards).some((xs) => xs.length)) return { kind: "cards", steps, seats, cards: each((r) => at(g.cards![r.playerId])) };

  if (g.plays.kind === "race" && g.plays.target != null && rows.length > 1 && rows.some((r) => r.total !== 0)) {
    const run = runningTotals(g, steps);
    return { kind: "track", steps, seats, ...weekly, to: g.plays.target, totals: run?.totals ?? each((r) => steps.map((n) => square(r, n)?.total ?? 0)) };
  }
  // One pick a night is a strip of them; a team is who played and who sat.
  if (how === "pick" && facts.each === 1 && rows.some((r) => r.weeks.length)) {
    const nights = each((r) => at(r.weeks).map((w): AskedNight | null => (w?.started[0] ? { episode: w.episode, right: Number(w.total > 0), of: 1, got: w.total, who: w.started[0].id } : null)));
    return { kind: "asked", steps, seats, by: "pick", nights, bot: null, pot: null, vary: true, most: Math.max(1, ...Object.values(nights).flat().map((x) => x?.got ?? 0)) };
  }
  if (chooses || (weekly.money && rows.some((r) => r.weeks.length))) return { kind: "lineup", steps, seats, ...weekly };

  // A team drafted once and kept: nobody chooses who plays, so the team is the story.
  if (g.page.main === "team" && g.page.facts.start == null && rows.some((r) => r.team.length)) {
    const run = runningTotals(g, steps);
    return {
      kind: "team",
      steps,
      seats,
      team: each((r) => r.team),
      totals: run?.totals ?? each((r) => steps.map((n, i) => (i === steps.length - 1 ? r.total : (square(r, n)?.total ?? 0)))),
      reverse: !!facts.reverse,
    };
  }
  return racePicture(g);
}

/** One episode of a team: `slots`, how many may play where anyone may, to say what the best of them would have made. */
function weekOf(w: LineupWeek, slots: number | null): PicWeek {
  const played = w.started.map((x): PicPerson => ({ id: x.id, points: x.points, ...(w.captain?.id === x.id ? { times: w.captain.times } : {}) }));
  const sat = w.bench.map((x): PicPerson => ({ id: x.id, points: x.points }));
  const best = slots == null ? null : [...played, ...sat].map((x) => x.points).sort((a, b) => b - a).slice(0, Math.max(w.plays ?? slots, played.length));
  const made = played.reduce((t, x) => t + x.points, 0);
  return { played, sat, total: w.total, left: best && sat.length ? Math.max(0, Math.round((best.reduce((t, x) => t + x, 0) - made) * 100) / 100) : 0, times: w.times ?? 1 };
}

/** Everyone's line over the season: a game with no picture of its own, and what most of the others open to. */
export function racePicture(g: GameView): PictureOf<"race"> | null {
  const steps = g.plays.episodes;
  if (g.drafting || g.solo === "public" || !steps.length || g.table.length < 2 || g.coop) return null;
  const rows = [...g.table].sort((a, b) => Number(b.you) - Number(a.you) || a.place - b.place || a.name.localeCompare(b.name));
  const square = (r: TableRow, n: number) => g.plays.rows[r.playerId]?.find((x) => x.episode === n);
  const each = <T>(f: (r: TableRow) => T): By<T> => Object.fromEntries(rows.map((r) => [r.playerId, f(r)]));
  const seats = rows.map((r): PicSeat => ({ playerId: r.playerId, id: r.userId ?? r.playerId, name: r.name, you: r.you, bot: !!r.bot, place: r.place }));
  const race = (unit: RaceUnit, totals: By<number[]>, floor = 0): PictureOf<"race"> | null => {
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

/** What its closed card and its opened one draw. `low`: one band about the height of the card's row of faces, in a list of many games;
 *  `whole`: all of it, where games are few and so are the people in it (past four it's a list, for the opened card); `rest`: what opening
 *  adds to it, where the standings' rows under it don't say it already. */
const mine = (p: Picture) => p.seats[0].you;
const few = (p: Picture) => p.seats.length <= 4;
const FORMS: { [K in Picture["kind"]]: { low: (p: PictureOf<K>) => boolean; whole: (p: PictureOf<K>) => boolean; rest: (p: PictureOf<K>) => boolean } } = {
  cut: { low: () => true, whole: () => true, rest: () => false },
  lives: { low: () => true, whole: () => true, rest: () => false },
  worth: { low: (p) => p.held.length > 0, whole: () => true, rest: () => true },
  cats: { low: () => false, whole: () => false, rest: () => true },
  picks: { low: mine, whole: few, rest: (p) => p.seats.length > 1 },
  team: { low: (p) => p.reverse && mine(p), whole: few, rest: () => false },
  // What each of yours cost and made is the opened card's; a lineup without a price is on its row there.
  lineup: { low: mine, whole: few, rest: (p) => mine(p) && !!p.money },
  match: { low: mine, whole: few, rest: () => true },
  won: { low: () => true, whole: () => true, rest: () => false },
  track: { low: () => true, whole: () => true, rest: () => false },
  asked: { low: (p) => mine(p) || !!p.pot, whole: few, rest: (p) => p.seats.length > 1 },
  bank: { low: mine, whole: mine, rest: () => false },
  cards: { low: mine, whole: few, rest: (p) => p.seats.length > 1 },
  calls: { low: () => true, whole: () => true, rest: () => false },
  race: { low: () => false, whole: () => false, rest: () => true },
};
const form = (p: Picture, k: "low" | "whole" | "rest") => (FORMS[p.kind][k] as (p: Picture) => boolean)(p);
export const hasLow = (p: Picture) => form(p, "low");
export const fitsClosed = (p: Picture) => form(p, "whole");
export const hasRest = (p: Picture) => form(p, "rest");
