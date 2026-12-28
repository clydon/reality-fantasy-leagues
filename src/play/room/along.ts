// Playing along (docs/PLAN-guests.md, "Playing along"): five small things to be in on beside the questions, each one tap or three before the kickoff. The
// room keeps what everybody picked and when, and never says what came of it (rooms/src/room.ts `pick`): it's worked out here, on every phone, from the same
// plays by the app's own scoring. A pick that reached the room after the first play counts for nobody, whatever its owner's page says. Pure.
import { digitsOf, squaresPays } from "../../lib/game/sequence/squares";
import { statLine } from "../../lib/game/sequence/stats";
import FOOTBALL from "../../lib/sports/defaults/football.json";
import type { Along, Picked } from "../../../rooms/src/protocol";
import { startWord } from "../../lib/sports/make-game";
import type { Stats } from "../../lib/sports/sport";
import type { TeamPage } from "../espn";
import { linesOf } from "../espn";
import type { Facts } from "../facts";
import { football, LEAGUE } from "../sports";

/** What a player does is worth what it's worth in a one-game draft in the app: half a point a catch, and the rest of Yahoo's. */
const TABLE = FOOTBALL.specs.short.spec.score as Parameters<typeof statLine>[0];
/** The score at the end of each quarter pays its square 20 points, and the final 40. */
const PAYS = { grid: 10, pays: [{ at: 1, points: 20 }, { at: 2, points: 20 }, { at: 3, points: 20 }, { at: "final" as const, points: 40 }], empty: "none" as const, unread: "none" as const };
/** Two phones read the book's number at two moments. One that's further off than this isn't tonight's. */
const LINE_OFF = 3;

export const WHAT: Record<Along, { name: string; line: string; how: string }> = {
  few: { name: "Fantasy Pick 3", line: "Fantasy points", how: "Any three. Fantasy points, half PPR" },
  winner: { name: "Who wins", line: "Pick a side", how: "Pick a side" },
  three: { name: "Three picks", line: "Winner, star, total", how: "The winner, the most fantasy points, and the total" },
  td: { name: "Touchdowns", line: "Who’ll score?", how: "Any three. A point for each touchdown they score" },
  squares: { name: "Squares", line: "Pure luck", how: `The numbers are drawn at ${startWord(LEAGUE)}. 20 points a quarter, 40 at the end` },
};

export interface Man {
  id: string;
  name: string;
  side: 0 | 1;
  /** QB, RB, WR, TE. */
  pos: string;
  /** Fantasy points a game this season; null for somebody with too few of them to say. */
  avg: number | null;
  /** Touchdowns they've scored this season. */
  tds: number;
}
const KINDS = new Set(["QB", "RB", "FB", "WR", "TE"]);
/** What a season's page calls each of the table's stats. */
const SEASON: Record<string, string[]> = { PYDS: ["passingYards"], PTD: ["passingTouchdowns"], INT: ["interceptions"], RYDS: ["rushingYards"], RTD: ["rushingTouchdowns"], REC: ["receptions"], RECYDS: ["receivingYards"], RECTD: ["receivingTouchdowns"], FUML: ["passingFumblesLost", "rushingFumblesLost", "receivingFumblesLost"] };
/** Who can be picked, from both teams' own pages this season: whoever throws, runs or catches for them, the most a game first. `out`: ruled out of
 *  tonight's. An average is from the counts on that page, by the same table. */
export function menOf(pages: (TeamPage | null)[], out: ReadonlySet<string> = new Set(), games = 2): Man[] {
  const by = new Map<string, Man & { line: Stats; played: number }>();
  pages.forEach((page, side) => {
    for (const table of ["passing", "rushing", "receiving"])
      for (const l of page?.results?.find((r) => r.name === table)?.leaders ?? []) {
        const id = String(l.athlete?.id ?? "");
        const pos = l.athlete?.position?.abbreviation ?? "";
        const name = l.athlete?.displayName;
        if (!/^\d+$/.test(id) || !name || !KINDS.has(pos) || out.has(id)) continue;
        const stats = new Map(l.statistics?.flatMap((c) => c.stats ?? []).map((s) => [s.name ?? "", s.value]));
        const was = by.get(id) ?? { id, name, side: side as 0 | 1, pos: pos === "FB" ? "RB" : pos, avg: null, tds: 0, line: {}, played: 0 };
        // Each table has its own of them, and what another table said stands.
        for (const [k, names] of Object.entries(SEASON)) for (const n of names) if (Number.isFinite(stats.get(n)) && !(`${n}` in was.line)) (was.line[n] = stats.get(n)!), (was.line[k] = (was.line[k] ?? 0) + stats.get(n)!);
        was.played = Math.max(was.played, stats.get("gamesPlayed") ?? 0);
        by.set(id, was);
      }
  });
  return [...by.values()]
    .map(({ line, played, ...m }) => ({ ...m, tds: (line.RTD ?? 0) + (line.RECTD ?? 0), avg: played >= games ? Math.round((statLine(TABLE, Object.fromEntries(Object.keys(SEASON).map((k) => [k, line[k] ?? 0]))).points / played) * 10) / 10 : null }))
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
}

/** Everybody's fantasy points in the game so far. */
export function fantasyOf(f: Pick<Facts, "plays">): Record<string, number> {
  return Object.fromEntries(Object.entries(linesOf(f)).map(([id, line]) => [id, Math.round(statLine(TABLE, football.full(line)).points * 100) / 100]));
}
/** Touchdowns somebody's scored, whoever threw it. */
export const tdsOf = (line: Stats | undefined): number => ["RTD", "RECTD", "KRTD", "PRTD", "FRTD"].reduce((n, k) => n + (line?.[k] ?? 0), 0);

export interface Row {
  who: string;
  /** What it's come to: fantasy points, touchdowns, how many right, points off the squares. */
  n: number;
  place: number | null;
}
export interface Came {
  g: Along;
  x: string[];
  /** Everybody who's in it, the best first. Before anything's happened nobody has a place. */
  rows: Row[];
  mine: Row | null;
  of: number;
  /** Known for good: the final's in. Till then it's how it's going, and never said as a result. */
  done: boolean;
  /** Each part of mine: a player's points, a pick's how it's going. Null where it isn't known, or is only how it's going. */
  parts: { id: string; n: number | null; right: boolean | null }[];
}
export interface AlongIn {
  picks: Partial<Record<Along, Record<string, Picked>>>;
  seed?: string;
  /** The plays this phone's reached, and whether that's all of them. */
  facts: Facts;
  over: boolean;
  me: string | null;
  /** Played back: nothing on this phone's clock says when it was picked, and the room shut them as it began. */
  back?: boolean;
  /** Taken out, so they aren't in it. */
  out?: ReadonlySet<string>;
}
const placed = (rows: Omit<Row, "place">[]): Row[] => {
  const all = [...rows].sort((a, b) => b.n - a.n || a.who.localeCompare(b.who));
  const level = all.every((r) => r.n === all[0].n);
  return all.map((r) => ({ ...r, place: level ? null : all.findIndex((x) => x.n === r.n) + 1 }));
};

/** What each thing somebody's in on has come to, as this phone's got to. */
export function comeTo(o: AlongIn): Came[] {
  const { facts, over } = o;
  const [away, home] = facts.sides;
  const kick = o.back ? Infinity : Date.parse(facts.plays[0]?.at ?? "") || Infinity;
  const last = facts.plays.at(-1);
  const score = (id: string) => last?.score[id] ?? 0;
  const lines = linesOf(facts);
  const made = fantasyOf(facts);
  const most = Math.max(0, ...Object.values(made));
  const total = score(away.id) + score(home.id);
  const won = score(away.id) === score(home.id) ? null : score(away.id) > score(home.id) ? away.id : home.id;
  const one = (g: Along, x: string[]): { n: number; parts: Came["parts"] } => {
    if (g === "few") return ((p) => ({ n: Math.round(p.reduce((n, y) => n + y.n, 0) * 100) / 100, parts: p.map((y) => ({ ...y, right: null })) }))(x.map((id) => ({ id, n: made[id] ?? 0 })));
    if (g === "td") return ((p) => ({ n: p.reduce((n, y) => n + y.n, 0), parts: p.map((y) => ({ ...y, right: y.n > 0 ? true : over ? false : null })) }))(x.map((id) => ({ id, n: tdsOf(lines[id]) })));
    if (g === "winner") return ((right) => ({ n: right ? 1 : 0, parts: [{ id: x[0], n: null, right }] }))(over ? won === x[0] : null);
    const line = Number(x[3]);
    const [side, star] = [over ? won === x[0] : null, over ? most > 0 && (made[x[1]] ?? 0) === most : null];
    // Over's known as soon as it's past; under, and a push, only at the end.
    const past = total > line ? x[2] === "over" : over ? total < line && x[2] === "under" : null;
    const parts = [{ id: x[0], n: null, right: side }, { id: x[1], n: made[x[1]] ?? 0, right: star }, { id: x[2], n: line, right: past }];
    return { n: parts.filter((p) => p.right).length, parts };
  };
  return (Object.entries(o.picks) as [Along, Record<string, Picked>][]).flatMap(([g, by]): Came[] => {
    const fair = Object.entries(by).filter(([who, p]) => p.t < kick && !o.out?.has(who) && (g !== "three" || facts.total == null || Math.abs(Number(p.x[3]) - facts.total) <= LINE_OFF));
    if (!fair.length) return [];
    if (g === "squares") {
      const holders = Object.fromEntries(fair.map(([who, p]) => [Number(p.x[0]), who]));
      const ends = [1, 2, 3, 4].flatMap((q) => (over || facts.plays.some((p) => p.period > q) || facts.plays.some((p) => p.period === q && /^end/.test(p.kind)) ? [((p) => p?.score ?? {})(facts.plays.filter((p) => p.period <= q).at(-1))] : []));
      const { totals } = squaresPays(PAYS as unknown as Parameters<typeof squaresPays>[0], { status: over ? "final" : "in", sides: [home, away].map((s) => ({ id: s.id, score: score(s.id) })), periods: ends } as unknown as Parameters<typeof squaresPays>[1], { digits: o.seed ? digitsOf(o.seed, 10) : null, holders, regulation: 4 });
      const rows = placed(fair.map(([who]) => ({ who, n: totals[who] ?? 0 })));
      const mine = rows.find((r) => r.who === o.me) ?? null;
      return [{ g, x: mine ? by[mine.who].x : [], rows, mine, of: rows.length, done: over, parts: [] }];
    }
    const all = new Map(fair.map(([who, p]) => [who, one(g, p.x)]));
    const rows = placed([...all].map(([who, x]) => ({ who, n: x.n })));
    const mine = rows.find((r) => r.who === o.me) ?? null;
    return [{ g, x: mine ? by[mine.who].x : [], rows, mine, of: rows.length, done: over, parts: mine ? all.get(mine.who)!.parts : [] }];
  });
}
/** Which numbers a square has, once they're drawn: the home team's down the side, the visitors' along the top. */
export function numbersOf(seed: string, cell: number): { home: number; away: number } {
  const d = digitsOf(seed, 10);
  return { home: d.rows[Math.floor(cell / 10)][0], away: d.cols[cell % 10][0] };
}
