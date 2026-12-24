import { shown, sortRows, valueOf, type TableChip, type TableCol, type TableRow } from "@/lib/stats/table";
import type { StatDef } from "./sport";

// A league sport's leaders (docs/PLAN-player-stats.md Phase 1.1): what its Players tab and every pick's Stats side show, as data:
// its chips (a category each: Passing, Rushing; Batting, Pitching), each chip's columns in the sport's own stat keys (a count, a
// count a game, a rate from the sport's own rate parts), who's ranked (20 carries; a rate needs 3 games: one lucky game isn't a
// rate), and how the provider's league-wide numbers map onto the sport's keys (ESPN's "by athlete" statistics, read through
// espn.ts and cached in sports_cache: never polled). A sport without leaders has no Players tab numbers (a field's or a card's:
// its places come from its results, not here).

/** A rate's games: a per-game number or a rate over fewer games than this is set apart, never ranked. */
export const RATE_GAMES = 3;

/** Where a sport key's number comes from in the provider's answer: "category.name", several added, or innings as outs. */
export type LeaderField = string | string[] | { from: string; as: "outs" };

export interface SportLeaders {
  /**
   * ESPN's by-athlete statistics: each ask's category (null: the league's default) and where its people's games played are; each
   * sport key's field. A player's game log names its numbers its own way ("tackles.totalTackles", a pair "2-3" under
   * "fieldGoalsMade-fieldGoalAttempts"): `gameLog` says where those differ; the rest are found by the same "category.name", or by
   * the name alone in a log without categories (the NBA's).
   */
  espn: { asks: { category: string | null; games: string }[]; fields: Record<string, LeaderField>; gameLog?: Record<string, string> };
  chips: TableChip[];
  /** The kinds of player its list is looked at by, in a fan's order. */
  by: LookBy[];
  /** The chips its leaders open in, where that isn't the chips' own order. */
  order?: string[];
  /** What a chip's leaders are headed, where its first number's name isn't enough on its own ("Wins": a goalie's). */
  titles?: Record<string, string>;
}

/** A kind of player ("Running backs"): the positions that are one, the chip whose first number is the one that matters for him (his rushing yards a game),
 *  and that number's words beside his position, which says the rest ("88.4 yards a game"): what a row of his says, whatever list he's in. */
export interface LookBy {
  key: string;
  label: string;
  is: string[];
  chip: string;
  say: string;
  /** The same on its own, where his position isn't beside it to say which ("rushing yards a game"). */
  whole?: string;
}

/** A row's kind, from his position; null for one the sport doesn't look at (an offensive lineman has no number of his own). */
export const kindOf = (by: LookBy[], position: string | null | undefined): LookBy | null => by.find((b) => !!position && b.is.includes(position.toUpperCase())) ?? null;

/** A player's own number in words, by his position: "88.4 yards a game", ".301 batting average"; null where the sport has none for him, or he has none yet. */
export function ownWords(by: LookBy[], chips: TableChip[], row: TableRow): string | null {
  const k = kindOf(by, row.sub);
  const col = k && chips.find((c) => c.key === k.chip)?.cols[0];
  const v = col ? valueOf(col, row) : null;
  return col && v !== null && row.games > 0 ? `${shown(col, v)} ${k!.say}` : null;
}

/** A few of a team's best, each once, at a kind of number he's judged by: the sport's first kind, whoever leads it (a center can be their best scorer), then
 *  the best at each of the others at its own position (its rusher, its receiver, its goalie: never a reliever for a starter). A sport of fewer kinds than
 *  `n` has the rest from the first (two scorers and a goalie). */
export function bestOf(by: LookBy[], chips: TableChip[], rows: TableRow[], n = 3): { row: TableRow; chip: TableChip; col: TableCol; value: number }[] {
  const kinds = [...new Set(by.map((b) => b.chip))]
    .flatMap((key, i) => {
      const chip = chips.find((c) => c.key === key);
      const is = new Set(by.filter((b) => b.chip === key).flatMap((b) => b.is));
      const pool = i ? rows.filter((r) => is.has((r.sub ?? "").toUpperCase())) : rows;
      return chip ? [{ chip, top: sortRows(pool, chip, chip.cols[0], { then: chip.cols[1] ?? null }).filter((x) => x.rank !== null && !!x.value), got: [] as { row: TableRow; value: number }[] }] : [];
    })
    .filter((k) => k.top.length)
    .slice(0, n);
  const taken = new Set<string>();
  const take = (k: (typeof kinds)[number], m: number) => {
    for (const x of k.top) {
      if (m <= 0) return;
      if (taken.has(x.row.id)) continue;
      taken.add(x.row.id);
      k.got.push({ row: x.row, value: x.value! });
      m--;
    }
  };
  kinds.forEach((k, i) => take(k, i ? 1 : n - kinds.length + 1));
  // (A kind whose only man was taken gives its place back.)
  if (kinds.length) take(kinds[0], n - taken.size);
  return kinds.flatMap((k) => k.got.map((x) => ({ ...x, chip: k.chip, col: k.chip.cols[0] })));
}

/** A season's lists as the league ranks them: enough of each for the games played so far (its chips' `lead`), so nobody leads the league in batting on 26
 *  hits. For a whole season's table: a stretch has its own few. Early on, when that asks less than a chip's own few, those stand. */
export function seasonBar(chips: TableChip[], rows: Pick<TableRow, "games">[]): TableChip[] {
  const most = rows.reduce((m, r) => Math.max(m, r.games), 0);
  return chips.map((c) => (c.lead && most ? { ...c, bar: { of: c.lead.of, n: Math.floor(c.lead.a * most) } } : c));
}

type Defs = StatDef[];

const defOf = (defs: Defs, key: string): StatDef => {
  const d = defs.find((s) => s.key === key);
  if (!d) throw new Error(`leaders: no stat ${key}`);
  return d;
};

/** A count, over the season. */
export function total(defs: Defs, key: string, short?: string): TableCol {
  const d = defOf(defs, key);
  return { id: key, short: short ?? d.short, label: d.label, of: { [key]: 1 }, better: d.better, digits: 0 };
}

/** A count (or several added) a game: "Touchdowns a game". */
export function perGame(defs: Defs, of: Record<string, number> | string, o: { short?: string; label?: string } = {}): TableCol {
  const keys = typeof of === "string" ? { [of]: 1 } : of;
  const first = defOf(defs, Object.keys(keys)[0]);
  const id = `${Object.keys(keys).join("+")}/G`;
  return { id, short: o.short ?? `${first.short}/G`, label: o.label ?? `${first.label} a game`, of: keys, per: "game", better: first.better, digits: 1, min: RATE_GAMES };
}

/** A rate from the sport's own parts (yards a carry, a batting average, an ERA). */
export function rateCol(defs: Defs, key: string, o: { short?: string; digits?: number; min?: number } = {}): TableCol {
  const d = defOf(defs, key);
  if (!d.parts) throw new Error(`leaders: ${key} isn't a rate`);
  // Said as the sport's own source says (StatDef `shows`: FG% "40.9%", AVG ".300"); another rate (ERA) as its digits say.
  return { id: key, short: o.short ?? d.short, label: d.label, of: d.parts.top, per: d.parts.bottom, better: d.better, digits: o.digits ?? 1, ...(d.shows ? { shows: d.shows } : {}), ...(o.min ? { min: o.min } : {}) };
}

/** The games a row's counted over, as a column ("GP"). */
export const GAMES: TableCol = { id: "GP", short: "GP", label: "Games played", of: { GP: 1 }, better: "higher", digits: 0 };

/** Two columns are the same number: the same keys, weights and divisor (a pick's lead column found in a chip). */
export function sameCol(a: Pick<TableCol, "of" | "per">, b: Pick<TableCol, "of" | "per">): boolean {
  const eq = (x: Record<string, number>, y: Record<string, number>) => {
    const kx = Object.keys(x).filter((k) => x[k]);
    const ky = Object.keys(y).filter((k) => y[k]);
    return kx.length === ky.length && kx.every((k) => x[k] === y[k]);
  };
  if (!eq(a.of, b.of)) return false;
  if (!a.per || !b.per) return !a.per && !b.per;
  if (a.per === "game" || b.per === "game") return a.per === b.per;
  return eq(a.per, b.per);
}

/**
 * The chip a pick's lead column belongs in: the chip that has it (selected as it is), else the chip sharing most of its keys,
 * with the lead column put first (the table opens on the question's stat, R3); else a chip of its own.
 */
export function chipsFor(chips: TableChip[], lead: TableCol | null): { chips: TableChip[]; chip: string | null; col: string | null } {
  if (!lead) return { chips, chip: chips[0]?.key ?? null, col: chips[0]?.cols[0]?.id ?? null };
  const has = chips.find((c) => c.cols.some((x) => sameCol(x, lead)));
  if (has) return { chips, chip: has.key, col: has.cols.find((x) => sameCol(x, lead))!.id };
  const keys = Object.keys(lead.of);
  const score = (c: TableChip) => c.cols.reduce((n, x) => n + Object.keys(x.of).filter((k) => keys.includes(k)).length, 0);
  const best = [...chips].sort((a, b) => score(b) - score(a))[0];
  if (!best || !score(best)) {
    const own: TableChip = { key: "pick", label: lead.label, cols: [lead, GAMES] };
    return { chips: [own, ...chips], chip: own.key, col: lead.id };
  }
  const put = { ...best, cols: [lead, ...best.cols.filter((x) => x.id !== lead.id)] };
  return { chips: chips.map((c) => (c.key === best.key ? put : c)), chip: put.key, col: lead.id };
}

/**
 * The backups at a position one man plays (Sport.oneStarts: a goalie, a quarterback): in under a third of the games his team's most
 * used player has been in. His points a game are a starter's for the few he started, so a list ranked by them led with a goalie of 6
 * games, who most likely sits (lane 6 part 59): ranked after everyone else, his number still said.
 */
export function backupsOf(oneStarts: string[], people: { id: string; team: string | null; position: string | null; games: number }[]): Set<string> {
  const most = new Map<string, number>();
  for (const p of people) if (p.team) most.set(p.team, Math.max(most.get(p.team) ?? 0, p.games));
  return new Set(people.filter((p) => p.position && oneStarts.includes(p.position) && p.team && p.games * 3 < most.get(p.team)!).map((p) => p.id));
}
