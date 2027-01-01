import type { Spec } from "@/lib/game/start-gallery/index.js";
import { sportOf } from "./index";
import { needCounts, needPositions, needsOf, statGameOf, statGames, type StatGame } from "./your-way";

// A sport's game, one team's players or both teams', what counts, and a captain, each as a change to the game itself. For the controls of them wherever a game's set up or changed
// (src/new/start/pick-from.tsx, what-counts.tsx). Pure: tests/game-ways.test.js.

type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === "object" && !Array.isArray(v) ? (v as Loose) : {});
const whereOf = (s: Spec) => obj(obj(s.pool).where);
const pointsOf = (s: Spec) => obj(obj(s.score).points) as Record<string, number>;

/** A game that picks players: a draft or a pick of them. */
export const picksPlayers = (s: Spec): boolean => ["draft", "pick"].includes(String(obj(s.get).by));

// ---------- whose players ----------

/** The one team it's picked from; null: both, or everybody there is. */
export const onlyTeam = (s: Spec): string | null => ((t) => (Array.isArray(t) && t.length === 1 ? String(t[0]) : null))(whereOf(s).teams);
/** It picked from these teams alone; null: from everybody. */
export function fromTeams(s: Spec, ids: string[] | null): Spec {
  const { teams: _was, ...where } = whereOf(s);
  void _was;
  const next = ids ? { ...where, teams: ids } : where;
  return { ...s, pool: { ...(s.pool ? obj(s.pool) : { of: "cast" }), where: Object.keys(next).length ? next : null } } as Spec;
}

// ---------- what counts ----------

export type CountsBy = "fantasy" | StatGame["id"];
/** Whether what counts can be put to one stat: a team's players, scored by what they do. */
export const countsStats = (s: Spec, league: string): boolean => obj(s.score).by === "stats" && !Array.isArray(obj(s.score).categories) && statGames(sportOf(league)).length > 0;
export const countsBy = (s: Spec, league: string): CountsBy => statGameOf(sportOf(league), pointsOf(s))?.id ?? "fantasy";
/** The one a quarterback adds ("Passing touchdowns too"), and whether it's on. */
export function countsToo(s: Spec, league: string): { key: string; label: string; on: boolean } | null {
  const also = statGameOf(sportOf(league), pointsOf(s))?.also;
  return also ? { ...also, on: Number(pointsOf(s)[also.key]) > 0 } : null;
}
export const withToo = (s: Spec, key: string, on: boolean): Spec => ({ ...s, score: { ...obj(s.score), points: { ...pointsOf(s), [key]: on ? 1 : 0 } } }) as Spec;
/** Most touchdowns, most yards, or fantasy points again (the way it came: `points`). A place for a position that can't score that way goes with it. */
export function countsAs(s: Spec, league: string, by: CountsBy, points: Record<string, number>): Spec {
  const to = by === "fantasy" ? points : (statGames(sportOf(league)).find((g) => g.id === by)?.points ?? points);
  return fitPlaces({ ...s, score: { ...obj(s.score), points: { ...to } } } as Spec, league);
}

// ---------- a captain ----------

/** What a captain's points are times, 0 for none; null: this game has no use for one, or can't have one (it's named for the whole of it, and this one's lineup locks a game at a time). A sport's of
 *  game-spec's canCaptain, which is too big to come with these controls (tests/game-ways.test.js holds the two to one answer). */
export function captainTimes(s: Spec): number | null {
  const [count, score] = [obj(s.count), obj(s.score)];
  if (s.closes === "game" || obj(s.get).by !== "draft" || score.by !== "stats" || Array.isArray(score.categories) || !(count.all === true || typeof count.start === "number" || typeof count.best === "number")) return null;
  return Number(obj(score.captain).times) || 0;
}
/** At this many times, or none, as game-spec's own does it: switched on, nobody's captain twice in a row; one that's on keeps what else it had. */
export function withCaptain(s: Spec, times: number): Spec {
  const { captain, ...score } = obj(s.score);
  return { ...s, score: times ? { ...score, captain: { ...(captain === undefined ? { rest: true } : obj(captain)), times } } : score } as Spec;
}

/** With no place for a position that can't score this way (a defense, in most touchdowns): who's drafted is what's left of them, and the bench as it was. */
function fitPlaces(s: Spec, league: string): Spec {
  const { needs, ...get } = obj(s.get);
  const was = needCounts(needs);
  if (!was) return s;
  const offered = needPositions(sportOf(league), pointsOf(s));
  const now = Object.fromEntries(Object.entries(was).filter(([k]) => offered.some((p) => p.value === k)));
  const start = Object.values(now).reduce((t, n) => t + n, 0);
  if (start === Object.values(was).reduce((t, n) => t + n, 0)) return s;
  if (!start) return { ...s, get, count: { all: true } } as Spec;
  const count = obj(s.count);
  const bench = typeof count.start === "number" && Array.isArray(count.slots) ? Math.max(0, (Number(get.each) || 0) - count.start) : 0;
  const kept = needsOf(now, offered) as { n: number; value?: string; values?: string[]; label?: string }[];
  const slots = kept.map((n) => ({ label: n.label ?? n.value, of: "position", values: n.values ?? [n.value], n: n.n }));
  return { ...s, get: { ...get, needs: kept, each: start + bench }, count: bench ? { start, slots } : s.count } as Spec;
}

// ---------- bids ----------

/** Whether a sport's team can be bid for: one by position (its lineup has places), in the leagues the bidding was made for (new/show/auction-sport.tsx). A show's always can. */
export const canBid = (s: Spec, league: string): boolean => ["football", "basketball", "baseball", "hockey"].includes(league.split("/")[0]) && Array.isArray((s.count as { slots?: unknown[] } | null)?.slots);
