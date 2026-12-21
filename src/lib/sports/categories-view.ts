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
  /** Roto: each seat's total in each category and the points it earned there, best total first. */
  roto?: { playerId: string; total: number; points: Record<string, number>; values: Record<string, number | null> }[];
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
      return { ...base, roto: t.rows.map((r) => ({ playerId: r.id, total: r.total, points: r.points, values: { ...(t.totals.get(r.id) ?? {}) } })) };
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
  return { ...base, weeks, ...(now.length ? { now } : {}) };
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
  const records = [...g.table]
    .filter((r) => r.record)
    .sort((a, b) => a.place - b.place)
    .map((r) => ({ name: r.name, place: r.place, wins: r.record!.wins, losses: r.record!.losses, ties: r.record!.ties, you: r.you, champion: r.record!.champion }));
  return { by: v.by, n, week, records, ...(now ? { now } : {}) };
}
