import type { Sport } from "./sport";
import { defaultsFor } from "./index";

// A sport's game made your way (round e3x, PLAN-e2e-games.md row 28; the user, 2026-12-12: "lockdown the player pool to just two
// teams. Or even just one team so two patriots fans can essentially have a wr+rb draft for most touchdowns, or most yards"): who you
// pick from, which positions, what scores. Pure, for Start a game's controls (gallery-bold/your-way.tsx), the server's start
// (sports/scope.ts) and the tests. Nothing here is one game's: the stat games and positions come from the sport's own stats and groups.

type Points = Record<string, number>;

/** One stat's game ("Most touchdowns wins"): the stats that make it, a point each, and the one a quarterback adds ("Passing
 *  touchdowns too"), never in the preset: between friends, "most touchdowns" means touchdowns scored. */
export interface StatGame {
  id: "touchdowns" | "yards";
  /** On its segment: "Touchdowns". */
  label: string;
  /** In the sentence: "Most touchdowns wins". */
  most: string;
  points: Points;
  also: { key: string; label: string } | null;
}

/** The stat games a sport offers, by its stats (keys it has), or none. */
export function statGames(sport: Pick<Sport, "stat"> | null): StatGame[] {
  if (!sport) return [];
  const has = (keys: string[]) => keys.filter((k) => !!sport.stat(k));
  const out: StatGame[] = [];
  const td = has(["RTD", "RECTD", "RETTD", "FRTD"]);
  if (td.length) out.push({ id: "touchdowns", label: "Touchdowns", most: "Most touchdowns wins", points: Object.fromEntries(td.map((k) => [k, 1])), also: sport.stat("PTD") ? { key: "PTD", label: "Passing touchdowns too" } : null });
  const yds = has(["RYDS", "RECYDS"]);
  if (yds.length) out.push({ id: "yards", label: "Yards", most: "Most yards wins", points: Object.fromEntries(yds.map((k) => [k, 1])), also: sport.stat("PYDS") ? { key: "PYDS", label: "Passing yards too" } : null });
  return out;
}

const scoring = (p: Points | null | undefined) => Object.entries(p ?? {}).filter(([, v]) => Number(v) !== 0);

/** Which of a sport's ways to score `points` is: a stat game (its stats, with or without its added one), else null (fantasy points,
 *  or the maker's own). */
export function statGameOf(sport: Pick<Sport, "stat"> | null, points: Points | null | undefined): StatGame | null {
  const on = scoring(points);
  for (const g of statGames(sport)) {
    const want = Object.keys(g.points);
    const keys = on.map(([k]) => k).filter((k) => k !== g.also?.key);
    if (keys.length === want.length && want.every((k) => Number(points?.[k]) === 1) && keys.every((k) => want.includes(k))) return g;
  }
  return null;
}

/**
 * The position groups (a sport's PositionGroup keys: "offense", "kicking", "team") whose people can score `points`: each stat that
 * gives points (a positive one: a fumble lost scores nobody) by the stat group it's in, owned by one position group only (returns and
 * fumbles are offense's and defense's both, so they say nothing while offense is in by a stat of its own). A stat several groups own
 * lets them all in when none of them is in by a stat of its own (the NHL live test, 2026-12-21: hockey's skating is forwards' and
 * defense's both, so a draft scoring goals and saves drew from the 4 goalies alone). Null when every group can (nothing to leave out)
 * or none is known.
 */
export function scoringGroups(sport: Pick<Sport, "stat" | "groups"> | null, points: Points | null | undefined): string[] | null {
  if (!sport || !sport.groups?.length) return null;
  const out = new Set<string>();
  const shared: string[][] = [];
  for (const [k, v] of scoring(points)) {
    if (Number(v) <= 0) continue;
    const g = sport.stat(k)?.group;
    const owners = g ? sport.groups.filter((pg) => pg.stats.includes(g)) : [];
    if (owners.length === 1) out.add(owners[0].key);
    else if (owners.length > 1) shared.push(owners.map((o) => o.key));
  }
  const own = new Set(out);
  for (const keys of shared) if (!keys.some((k) => own.has(k))) keys.forEach((k) => out.add(k));
  if (!out.size || out.size === sport.groups.length) return null;
  return sport.groups.map((g) => g.key).filter((k) => out.has(k));
}

/**
 * The positions that can score `points` (round e3x: "Any that score" let in linemen, a long snapper and a punter, whose group is
 * offense or kicking): those a lineup of the sport takes (its defaults' slots and flexes: Yahoo's QB, WR, RB, FB, TE, K, DEF), in a
 * group the points can score. Null when the sport lists no lineup.
 */
export function scoringPositions(sport: Pick<Sport, "stat" | "groups" | "positions"> & { id?: string } | null, points: Points | null | undefined): string[] | null {
  if (!sport?.id) return null;
  const slots = defaultsFor(sport.id)?.slots;
  if (!slots?.lineup?.length) return null;
  const groups = scoringGroups(sport, points);
  const takes = new Set([...slots.lineup.flatMap((s) => s.takes), ...(slots.flex?.list ?? []).flatMap((f) => f.takes)]);
  const out = sport.positions.filter((p) => takes.has(p.key) && (!groups || groups.includes(p.group))).map((p) => p.key);
  return out.length ? out : null;
}

/** A position a draft can ask for: one of the sport's (`value` its roster abbreviation), or a flex that takes several (`takes`: the
 *  sport's defaults' slots.flex, round e3x: "RB/WR flex", "RB/WR/TE flex"). */
export interface NeedPosition {
  value: string;
  label: string;
  takes?: string[];
}

/** The positions a draft can ask for, each with its word, by the sport (a roster's own abbreviations, as season_cast.role keeps
 *  them and CompositionLogic reads a sport's `position`): those whose group can score `points`, the sport's fantasy order, its
 *  flexes after the positions they take (the user, 2026-12-12: "the flex position in football, RB/WR and sometimes RB/WR/TE"). */
export function needPositions(sport: Pick<Sport, "stat" | "groups" | "positions"> & { id?: string } | null, points: Points | null | undefined): NeedPosition[] {
  if (!sport) return [];
  const groups = scoringGroups(sport, points);
  const ok = (key: string) => {
    const p = sport.positions.find((x) => x.key === key);
    return !!p && (!groups || groups.includes(p.group));
  };
  // The fantasy positions, in the order the apps list them; a sport without them (none yet but football) offers none.
  const ORDER = ["QB", "RB", "WR", "TE", "PK", "DEF"];
  const one = ORDER.filter(ok).map((v) => {
    const p = sport.positions.find((x) => x.key === v)!;
    return { value: p.key, label: p.key === "PK" ? "Kicker" : p.key === "DEF" ? "Defense" : p.label };
  });
  if (!one.length) return [];
  // A flex that takes two or more of the positions offered here (a fullback it takes counts, but isn't named in its label).
  const named = new Set(one.map((p) => p.value));
  const flexes = (sport.id ? defaultsFor(sport.id)?.slots.flex?.list ?? [] : [])
    .map((f) => ({ ...f, takes: f.takes.filter(ok) }))
    .filter((f) => f.takes.filter((t) => named.has(t)).length >= 2)
    .map((f) => ({ value: f.slot, label: `${[...f.takes.filter((t) => named.has(t))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).join("/")} flex`, takes: f.takes }));
  const at = one.findIndex((p) => p.value === "PK" || p.value === "DEF");
  return at < 0 ? [...one, ...flexes] : [...one.slice(0, at), ...flexes, ...one.slice(at)];
}

/** A draft's position needs ({ of: "position", value, n }), as counts by position; null when it has none. */
export function needCounts(needs: unknown): Record<string, number> | null {
  if (!Array.isArray(needs)) return null;
  const out: Record<string, number> = {};
  for (const n of needs) if (n && typeof n === "object" && (n as { of?: unknown }).of === "position") out[String((n as { value?: unknown; label?: unknown }).value ?? (n as { label?: unknown }).label)] = Number((n as { n: unknown }).n) || 0;
  return Object.keys(out).length ? out : null;
}

/** Counts by position as needs, every zero left out, in the order offered; a flex as the values it takes, named by its slot. */
export function needsOf(counts: Record<string, number>, offered: NeedPosition[]): ({ of: "position"; value: string; n: number } | { of: "position"; label: string; values: string[]; n: number })[] {
  return offered
    .filter((p) => (counts[p.value] ?? 0) > 0)
    .map((p) => (p.takes ? { of: "position" as const, label: p.value, values: [...p.takes], n: counts[p.value] } : { of: "position" as const, value: p.value, n: counts[p.value] }));
}

const WORD: Record<string, [string, string]> = {
  QB: ["a quarterback", "quarterbacks"],
  RB: ["a running back", "running backs"],
  WR: ["a receiver", "receivers"],
  TE: ["a tight end", "tight ends"],
  PK: ["a kicker", "kickers"],
  DEF: ["a defense", "defenses"],
  "W/R": ["a flex (a back or a receiver)", "flexes (backs or receivers)"],
  "W/R/T": ["a flex (a back, a receiver or a tight end)", "flexes (backs, receivers or tight ends)"],
};
const NUM = ["", "one", "two", "three", "four", "five", "six"];
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] ?? "");

/** The positions said: "a receiver and a running back", "a quarterback, two receivers and a defense". */
export function positionWords(counts: Record<string, number>, order: string[]): string {
  return list(order.filter((v) => (counts[v] ?? 0) > 0).map((v) => (counts[v] === 1 ? WORD[v]?.[0] ?? `a ${v}` : `${NUM[counts[v]] ?? counts[v]} ${WORD[v]?.[1] ?? `${v}s`}`)));
}
