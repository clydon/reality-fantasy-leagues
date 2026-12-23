// A sport's categories game as its page shows it (lane 6 of the game-type plan, S4: the `categories` module, docs/design-round/
// l6-p12-s4-shape.md): each category's value for every seat, never only the count of categories won. Head to head by categories
// (rank.by 'categories' or 'matchups'): each week's game, a category a row, each side's value and who took it (the engine's walk,
// MatchupLogic.run: sequence/categories.js categoryMatchups' `cats`). Roto (rank.by 'roto'): each seat's total in each category and
// the roto points it earned there (RotoLogic.table). Read off the viewer's copy, so nothing past their mark. Pure but for the engine.
import { rateShown } from "@/lib/stats/table";
import StateLogic from "../game/state-logic.js";
import type { LeagueState } from "../game/types";
import type { GlanceCats } from "./game-glance";

export interface CategoryCell {
  stat: string;
  a: number | null;
  b: number | null;
  /** Who took it: a side, or null for a tie. */
  won: "a" | "b" | null;
}

export interface CategoriesView {
  by: "categories" | "matchups" | "roto";
  /** The categories in the game's order, and which way each is better ("lower": ERA, WHIP, turnovers). */
  stats: string[];
  better: Record<string, "higher" | "lower">;
  /** The categories that are rates (worked out from parts: FG%, ERA), said as ".456" or "2.31", never added. */
  rates: string[];
  /** Head to head: every week's games with their categories (a: the first seat, b: the second, null with `median` when one played
   *  everyone else's middle), the playoffs' too (`round`). */
  weeks?: { episode: number; a: string; b: string | null; median: boolean; round: number | null; cats: CategoryCell[] }[];
  /** Head to head: the week in progress as it stands (lane 6 part 42: its games' lines so far, MatchupLogic.weekSoFar), the same
   *  shape as a week played; absent without one. Nothing counts from it: the week is decided once its last game is final. */
  now?: { episode: number; a: string; b: string | null; median: boolean; cats: CategoryCell[] }[];
  /** Head to head: the season's last week of play when no playoffs follow it (lane 6 part 45: the final week's stake, seasonStake). */
  lastWeek?: number;
  /** Head to head: that last week when it's next and not begun (lane 6 part 63), and who plays whom in it. */
  ahead?: { episode: number; pairs: { a: string; b: string | null }[] };
  /** Roto: each seat's total in each category and the points it earned there, best total first. */
  roto?: { playerId: string; total: number; points: Record<string, number>; values: Record<string, number | null> }[];
  /** Roto: each seat's points as they stood after each week played (RotoLogic.byEpisode), what its season's graph plots. */
  rotoBy?: { episode: number; totals: Record<string, number> }[];
}

/** Roto as a seat's reveal says it (lane 6 part 61: eighteen faces, each "0"): its place in each category, and before that week. */
export function rotoPlaces(now: CategoriesView | null, was: CategoriesView | null, playerId: string): { stat: string; place: number; was: number | null; of: number }[] {
  const placeIn = (v: CategoriesView | null, stat: string) => {
    const mine = v?.roto?.find((r) => r.playerId === playerId)?.points[stat];
    return mine === undefined ? null : 1 + v!.roto!.filter((r) => r.points[stat] > mine).length;
  };
  return (now?.stats ?? []).flatMap((stat) => {
    const place = placeIn(now, stat);
    return place === null ? [] : [{ stat, place, was: placeIn(was, stat), of: now!.roto!.length }];
  });
}

type Cats = { by: "categories" | "matchups" | "roto"; categories: string[] };
type Walk = { weeks: { number: number; games: { a: string; b: string | null; bPoints: number | null; cats?: CategoryCell[] | null }[] }[]; rounds: { number: number; played: boolean; games: { a: string | null; b: string | null; cats?: CategoryCell[] }[] }[] };

export function categoriesOf(view: LeagueState): CategoriesView | null {
  let c: Cats | null = null;
  try {
    c = (StateLogic.StatsLogic as unknown as { categories(s: LeagueState): Cats | null }).categories(view);
  } catch {
    c = null;
  }
  if (!c || !Array.isArray(c.categories) || !c.categories.length) return null;
  const defs = ((view as unknown as { statDefs?: Record<string, { better?: "higher" | "lower"; parts?: unknown }> }).statDefs ?? {}) as Record<string, { better?: "higher" | "lower"; parts?: unknown }>;
  const better = Object.fromEntries(c.categories.map((k) => [k, defs[k]?.better === "lower" ? "lower" : "higher"])) as Record<string, "higher" | "lower">;
  const base = { by: c.by, stats: c.categories, better, rates: c.categories.filter((k) => !!defs[k]?.parts) };
  if (c.by === "roto") {
    try {
      const t = StateLogic.RotoLogic.table(view);
      return { ...base, roto: t.rows.map((r) => ({ playerId: r.id, total: r.total, points: r.points, values: { ...(t.totals.get(r.id) ?? {}) } })), rotoBy: StateLogic.RotoLogic.byEpisode(view) };
    } catch {
      return base;
    }
  }
  let walk: Walk | null = null;
  try {
    walk = StateLogic.MatchupLogic.run(view) as unknown as Walk | null;
  } catch {
    walk = null;
  }
  if (!walk) return base;
  const weeks: NonNullable<CategoriesView["weeks"]> = [];
  for (const w of walk.weeks) for (const g of w.games) if (g.cats) weeks.push({ episode: w.number, a: g.a, b: g.b, median: g.b === null && g.bPoints !== null, round: null, cats: g.cats });
  walk.rounds.forEach((rd, k) => {
    if (!rd.played) return;
    for (const g of rd.games) if (g.a && g.b && g.cats) weeks.push({ episode: rd.number, a: g.a, b: g.b, median: false, round: k + 1, cats: g.cats });
  });
  let now: NonNullable<CategoriesView["now"]> = [];
  try {
    const w = (StateLogic.MatchupLogic as unknown as { weekSoFar(s: LeagueState): { number: number; games: { a: string; b: string | null; cats: CategoryCell[] | null }[] } | null }).weekSoFar(view);
    if (w) now = w.games.filter((g) => g.cats).map((g) => ({ episode: w.number, a: g.a, b: g.b, median: g.b === null, cats: g.cats! }));
  } catch {
    now = [];
  }
  // The season's last week (lane 6 part 45), when nothing is played after it: the game's own end (its span's: Start a game sets one,
  // the NFL's Week 17), else its season's once that's known (state.seasonLast). Never the last episode listed: a league's weeks are
  // added as they near (a real NFL league held 17 of its 18), so the latest isn't the last.
  let lastWeek: number | null = null;
  try {
    const M = StateLogic.MatchupLogic as unknown as { lastOf(s: LeagueState): number | null; playoffsFrom(s: LeagueState, p?: unknown): number | null };
    const sl = (view as unknown as { seasonLast?: unknown }).seasonLast;
    if (M.playoffsFrom(view) === null) lastWeek = M.lastOf(view) ?? (Number.isInteger(sl) ? (sl as number) : null);
  } catch {
    lastWeek = null;
  }
  // The last week next and not begun: who plays whom in it, so what it asks of you is said before it starts (part 63).
  let ahead: CategoriesView["ahead"];
  try {
    const M = StateLogic.MatchupLogic as unknown as { pairsAt(s: LeagueState, n: number): { a: string; b: string | null }[] };
    if (lastWeek !== null && !now.length && Math.max(0, ...weeks.map((w) => w.episode)) === lastWeek - 1) ahead = { episode: lastWeek, pairs: M.pairsAt(view, lastWeek) };
  } catch {
    ahead = undefined;
  }
  return { ...base, weeks, ...(now.length ? { now } : {}), ...(lastWeek !== null ? { lastWeek } : {}), ...(ahead?.pairs.length ? { ahead } : {}) };
}

/**
 * What the season's last week asks of you (lane 6 part 45, the grid's final state: "what must happen for you to win"), head to head
 * by categories with nothing after it: the fewest of this week's `n` categories you must take to finish 1st whatever anyone else does
 * (a record's worth its wins and half its ties; your opponent takes every category you don't, everyone else all `n`). `need` 0: you
 * have already; null: no number of them does, and then `slip` is who must do badly for you to finish 1st taking them all (empty: 1st
 * is out of reach). Null before the week's games pair you with anyone.
 */
export function seasonStake(records: { id: string; wins: number; ties: number }[], pairs: { a: string; b: string | null }[], me: string, n: number): { need: number | null; slip: string[] } | null {
  const worth = (r: { wins: number; ties: number }) => r.wins + r.ties / 2;
  const mine = records.find((r) => r.id === me);
  const pair = pairs.find((g) => g.a === me || g.b === me);
  if (!mine || !pair) return null;
  const opp = pair.a === me ? pair.b : pair.a;
  const plays = new Set(pairs.flatMap((g) => [g.a, g.b]).filter((x): x is string => !!x));
  const gain = (r: { id: string }, x: number) => (r.id === opp ? n - x : plays.has(r.id) ? n : 0);
  for (let x = 0; x <= n; x++) if (records.every((r) => r.id === me || worth(mine) + x > worth(r) + gain(r, x))) return { need: x, slip: [] };
  // Not in your hands: taking all `n`, can the rest still fall so you finish 1st? Two who play each other share the week's `n` (one of
  // them gains), the middle's or a bye's anything down to 0. If so, who could still pass you must slip; if not, 1st is out of reach.
  const top = worth(mine) + n;
  const of = new Map(records.map((r) => [r.id, worth(r)]));
  const can = pairs.every((g) => {
    if (g.a === me || g.b === me) return true;
    const a = of.get(g.a) ?? 0;
    if (g.b === null || !of.has(g.b)) return a < top;
    const b = of.get(g.b)!;
    for (let y = 0; y <= n; y++) if (a + y < top && b + n - y < top) return true;
    return false;
  }) && records.every((r) => r.id === me || (plays.has(r.id) && r.id !== opp) || worth(r) < top);
  return { need: null, slip: can ? records.filter((r) => r.id !== me && top <= worth(r) + gain(r, n)).map((r) => r.id) : [] };
}

/** A seat's week in progress as it stands, turned to them (weekFor's shape), or null without one. */
export function nowFor(v: CategoriesView, playerId: string): (NonNullable<ReturnType<typeof weekFor>> & { episode: number }) | null {
  const g = (v.now ?? []).find((x) => x.a === playerId || x.b === playerId);
  if (!g) return null;
  const w = weekFor({ ...v, weeks: [{ ...g, round: null }] }, playerId, g.episode);
  return w ? { ...w, episode: g.episode } : null;
}

/** A seat's latest week played, turned to them (weekFor), or null before any. */
export function latestFor(v: CategoriesView, playerId: string): (NonNullable<ReturnType<typeof weekFor>> & { episode: number }) | null {
  const eps = (v.weeks ?? []).filter((x) => x.a === playerId || x.b === playerId).map((x) => x.episode);
  if (!eps.length) return null;
  const episode = Math.max(...eps);
  const w = weekFor(v, playerId, episode);
  return w ? { ...w, episode } : null;
}

/** One seat's game in a week, turned to them: each category theirs first ("us"), whom they played, and how many they took. */
export function weekFor(v: CategoriesView, playerId: string, episode: number): { against: string | null; median: boolean; cats: { stat: string; us: number | null; them: number | null; won: "us" | "them" | null }[]; won: number; lost: number; tied: number } | null {
  const g = (v.weeks ?? []).find((x) => x.episode === episode && (x.a === playerId || x.b === playerId));
  if (!g) return null;
  const mine = g.a === playerId;
  const cats = g.cats.map((c) => ({ stat: c.stat, us: mine ? c.a : c.b, them: mine ? c.b : c.a, won: c.won === null ? null : (c.won === "a") === mine ? ("us" as const) : ("them" as const) }));
  return { against: mine ? g.b : g.a, median: g.median, cats, won: cats.filter((c) => c.won === "us").length, lost: cats.filter((c) => c.won === "them").length, tied: cats.filter((c) => c.won === null).length };
}

/** A value as the box score says it: a share as its sport says it (StatDef `shows`: FG% "40.9%", AVG ".300"), another rate to two
 *  places ("2.31"), a count whole or to a tenth (a middle). */
export function catValue(v: number | null | undefined, stat: { rate: boolean; shows?: "percent" | "average" }): string {
  if (v == null || !Number.isFinite(v)) return "–";
  // One format a stat, the sport's (lane 6 part 36: never a one-off list of keys here); any other rate to two ("2.31", "0.85").
  if (stat.rate) return rateShown(v, stat.shows, stat.shows === "percent" ? 1 : stat.shows === "average" ? 3 : 2);
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

/** A categories game's glance facts (lane 6 S4; game-glance.ts GlanceCats): how many categories; head to head's latest week of yours and
 *  everyone's record in them, best first (the table's order: by record). Off the view, so nothing past your mark. Home's rows
 *  (results.ts) and the watch along's chip and door (lane 6 part 40) read it. */
export function glanceCats(g: { categories?: CategoriesView; table: { playerId: string; name: string; place: number; you: boolean; record?: { wins: number; losses: number; ties: number; champion?: boolean } | null }[] }): GlanceCats | undefined {
  const v = g.categories;
  if (!v) return undefined;
  const n = v.stats.length;
  if (v.by === "roto") return { by: v.by, n };
  const names = new Map(g.table.map((r) => [r.playerId, r.name]));
  const me = g.table.find((r) => r.you);
  const w = me ? latestFor(v, me.playerId) : null;
  const week = w ? { episode: w.episode, against: w.against ? (names.get(w.against) ?? null) : null, median: w.median, won: w.won, lost: w.lost, tied: w.tied } : null;
  // This week as it stands (lane 6 part 42): its games' lines so far, never guessed; absent once it's decided or before it begins.
  const n0 = me ? nowFor(v, me.playerId) : null;
  const now = n0 ? { episode: n0.episode, against: n0.against ? (names.get(n0.against) ?? null) : null, median: n0.median, won: n0.won, lost: n0.lost, tied: n0.tied } : null;
  // The season's last week, nothing after it (lane 6 part 45): what this week asks of you.
  const last = n0 && v.lastWeek === n0.episode ? (v.now ?? []) : !n0 ? v.ahead?.pairs : undefined;
  const st = last && me ? seasonStake(g.table.filter((r) => r.record).map((r) => ({ id: r.playerId, wins: r.record!.wins, ties: r.record!.ties })), last, me.playerId, n) : undefined;
  const records = [...g.table]
    .filter((r) => r.record)
    .sort((a, b) => a.place - b.place)
    .map((r) => ({ name: r.name, place: r.place, wins: r.record!.wins, losses: r.record!.losses, ties: r.record!.ties, you: r.you, champion: r.record!.champion }));
  const stake = st ? { need: st.need, slip: st.slip.map((id) => names.get(id) ?? id) } : undefined;
  return { by: v.by, n, week, records, ...(now ? { now } : {}), ...(stake ? { stake } : {}) };
}
