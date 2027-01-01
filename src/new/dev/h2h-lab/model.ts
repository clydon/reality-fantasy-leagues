// Head to head as the drawing reads it (docs/design-round/h2h-spec.md): one week of one league, from what a game's own read already has (GameView's table,
// weeks, castWeeks, teams, results and playoffs, trimmed by scripts/dev-test/h2h-world.js), cut to what somebody has seen. Pure, so what it says can be
// tested without a screen. `Match` is what every size of it is drawn from: the page, the reveal's card, a row, the tile and the line on Tonight.
import kept from "./world.json";

export interface Scored {
  id: string;
  points: number;
  why?: string[];
  whyPts?: number[];
}
interface Week {
  episode: number;
  total: number;
  started: Scored[];
  bench: Scored[];
}
export interface World {
  through: number;
  table: { playerId: string; name: string; you: boolean; bot: boolean; weeks: Week[] }[];
  cast: { id: string; name: string; goesBy: string | null; photo: string | null; out: number | null }[];
  castWeeks: { episodes: number[]; points: Record<string, number[]> };
  playoffs: { from: number; rounds: number; teams: number; seeds: string[] | null; bracket: { episode: number; games: { a: string; b: string | null; aPoints: number | null; bPoints: number | null; winner: string | null }[] }[] } | null;
  results: Record<string, { episode: number; r: "W" | "L" | "T"; us: number; them: number; against: string | null; median: boolean }[]>;
  teams: Record<string, Record<string, string[]>>;
}
export type Phase = "before" | "during" | "after";
export interface Rec {
  won: number;
  lost: number;
  tied: number;
}
export interface Person {
  id: string;
  name: string;
  photo: string | null;
  /** Every night they've been in it so far, never one to come. */
  nights: { n: number; p: number }[];
  /** A night of theirs, on average. */
  usual: number;
  points: number | null;
  /** What they got it for, the most first: they add up to `points`. */
  why: { label: string; p: number }[];
}
export interface Side {
  id: string;
  name: string;
  you: boolean;
  bot: boolean;
  rec: Rec;
  place: number;
  /** Everything they've scored before this episode. */
  season: number;
  team: Person[];
  /** Null while who they've started doesn't show. */
  starters: Person[] | null;
  bench: Person[];
  total: number | null;
  notSet: boolean;
  /** At their own pace, and not at this episode yet. */
  waiting: boolean;
}
export interface Match {
  n: number;
  phase: Phase;
  round: string | null;
  a: Side;
  /** Null: nobody to play. */
  b: Side | null;
  /** With nobody to play, the middle of everybody's points is who they play (the app's own way with an odd number), its score once there is one. Null where the
   *  league sits them out, or there's somebody. */
  middle: { total: number | null } | null;
  winner: "a" | "b" | "tie" | null;
  /** Level on points, and given to one of them. */
  level: "a" | "b" | null;
}
export interface Opts {
  /** Who they've started shows from the start (a league where each person is on one team). */
  open?: boolean;
  /** A tie goes to whoever has more points this season. */
  settle?: boolean;
  /** Points times this: room for three figures. */
  times?: number;
  notSet?: string;
  waiting?: string;
  /** Longer names, for the fit. */
  long?: boolean;
}

const LONG: Record<string, string> = { jo: "Alexandria", rose: "Bartholomew", dev: "Christopher", kim: "Evangeline", mo: "Maximiliana" };
export const WORLDS = kept as unknown as Record<"six" | "five" | "bye" | "two" | "short", World>;
const round = (x: number) => Math.round(x * 10) / 10;
export const sum = (l: { points: number | null }[]) => round(l.reduce((t, x) => t + (x.points ?? 0), 0));
export const num = (x: number) => `${x < 0 ? "−" : ""}${Math.abs(round(x)).toLocaleString("en-US")}`;
/** The part of a night somebody partway through has seen, for the drawing: up to the Immunity challenge. */
const EARLY = /reward|exile|journey|belongings|sat out|got an idol/i;

export class League {
  constructor(
    readonly w: World,
    readonly o: Opts = {}
  ) {}
  private x = (p: number) => round(p * (this.o.times ?? 1));
  name = (id: string) => (this.o.long && LONG[id]) || this.w.table.find((r) => r.playerId === id)!.name;
  cast = (id: string) => this.w.cast.find((c) => c.id === id)!;

  /** What each of them had by the end of Episode `through`. */
  standings(through: number): Pick<Side, "id" | "name" | "you" | "bot" | "rec" | "place" | "season">[] {
    const last = this.w.playoffs ? this.w.playoffs.from - 1 : Infinity;
    const rows = this.w.table.map((r) => {
      const rec = { won: 0, lost: 0, tied: 0 };
      for (const g of this.w.results[r.playerId] ?? []) {
        if (g.episode > Math.min(through, last)) continue;
        const to = g.r === "T" && this.o.settle && g.against ? this.better(r.playerId, g.against, g.episode) : null;
        if (g.r === "W" || to === r.playerId) rec.won++;
        else if (g.r === "L" || to) rec.lost++;
        else rec.tied++;
      }
      return { id: r.playerId, name: this.name(r.playerId), you: r.you, bot: r.bot, rec, season: this.season(r.playerId, Math.min(through, last)), place: 0 };
    });
    rows.sort((a, b) => b.rec.won + b.rec.tied / 2 - (a.rec.won + a.rec.tied / 2) || b.season - a.season);
    rows.forEach((r, i) => (r.place = i + 1));
    return rows;
  }
  season = (id: string, through: number) => round(this.w.table.find((r) => r.playerId === id)!.weeks.filter((k) => k.episode <= through).reduce((t, k) => t + this.x(k.total), 0));
  /** Who had more points going into an episode; null while they're level on those too. */
  better(a: string, b: string, n: number): string | null {
    const [x, y] = [this.season(a, n - 1), this.season(b, n - 1)];
    return x === y ? null : x > y ? a : b;
  }

  person(id: string, before: number, s?: Scored, early = false): Person {
    const c = this.cast(id);
    const nights = this.w.castWeeks.episodes.flatMap((n, i) => (n < before && (c.out === null || n <= c.out) ? [{ n, p: this.x(this.w.castWeeks.points[id]?.[i] ?? 0) }] : []));
    const items = (s?.why ?? []).map((label, i) => ({ label, p: s!.whyPts?.[i] ?? 0 })).filter((x) => !early || EARLY.test(x.label));
    return {
      id,
      name: c.goesBy ?? c.name.split(" ")[0],
      photo: c.photo,
      nights,
      usual: nights.length ? round(nights.reduce((t, x) => t + x.p, 0) / nights.length) : 0,
      points: s ? this.x(early ? items.reduce((t, x) => t + x.p, 0) : s.points) : null,
      why: [...items].sort((p, q) => Math.abs(q.p) - Math.abs(p.p)).map((i) => ({ label: i.label, p: this.x(i.p) })),
    };
  }

  /** Everybody somebody has for an episode: who they started and sat in it, so whoever came in for somebody who's gone is there before it as after it. */
  teamAt(n: number, id: string): string[] {
    const wk = this.w.table.find((x) => x.playerId === id)!.weeks.find((k) => k.episode === n);
    return (wk ? [...wk.started, ...wk.bench].map((s) => s.id) : (this.w.teams[n]?.[id] ?? [])).filter((x) => (this.cast(x).out ?? 99) >= n);
  }

  /** The pairs of an episode, yours first. */
  pairs(n: number): [string, string | null][] {
    const me = this.w.table.find((r) => r.you)!.playerId;
    const po = this.w.playoffs?.bracket.find((r) => r.episode === n);
    if (po) return po.games.map((g) => [g.a, g.b] as [string, string | null]).sort((p, q) => Number(q.includes(me)) - Number(p.includes(me))).map(([a, b]) => (b === me ? [b, a] : [a, b]));
    const done = new Set<string>();
    const ids = [me, ...this.w.table.map((r) => r.playerId).filter((x) => x !== me)];
    return ids.flatMap((id) => {
      const g = (this.w.results[id] ?? []).find((x) => x.episode === n);
      if (done.has(id)) return [];
      // (No game of theirs that episode: they sit it out.)
      if (!g) return [[id, null] as [string, string | null]];
      done.add(id);
      if (g.against) done.add(g.against);
      return [[id, g.against] as [string, string | null]];
    });
  }

  match(n: number, a: string, b: string | null, phase: Phase): Match {
    // Somebody not at the episode yet: it's a lead, on nobody's record.
    const waits = !!this.o.waiting && [a, b].includes(this.o.waiting);
    const rows = this.standings(phase === "after" && !waits ? n : n - 1);
    const side = (id: string): Side => {
      const r = rows.find((x) => x.id === id)!;
      const wk = this.w.table.find((x) => x.playerId === id)!.weeks.find((k) => k.episode === n);
      const seen = phase !== "before";
      const of = (l: Scored[]) => l.map((s) => this.person(s.id, n, seen ? s : undefined, phase === "during"));
      const team = this.teamAt(n, id).map((x) => this.person(x, n));
      const starts = wk?.started ?? [];
      const shows = seen || r.you || !!this.o.open;
      const starters = shows ? of(starts) : null;
      return { ...r, team, starters, bench: shows ? (seen ? of(wk?.bench ?? []) : team.filter((p) => !starts.some((s) => s.id === p.id))) : [], total: seen ? sum(starters!) : null, notSet: this.o.notSet === id, waiting: this.o.waiting === id };
    };
    const [A, B] = [side(a), b ? side(b) : null];
    const g = this.w.results[a]?.find((x) => x.episode === n);
    const middle = !B && g?.median ? { total: phase === "after" ? this.x(g.them) : null } : null;
    const [us, them] = [A.total, B ? B.total : (middle?.total ?? null)];
    const gap = us !== null && them !== null ? us - them : null;
    const po = this.w.playoffs?.bracket.find((r) => r.episode === n)?.games.find((g) => g.a === a || g.b === a);
    const to = gap === 0 && B && phase === "after" && !waits ? (po?.winner ?? (this.o.settle ? this.better(a, B.id, n) : null)) : null;
    const level = to ? (to === a ? "a" : "b") : null;
    const left = this.w.playoffs ? this.w.playoffs.from + this.w.playoffs.rounds - 1 - n : 9;
    return { n, phase, round: this.w.playoffs && n >= this.w.playoffs.from ? (left === 0 ? "Final" : left === 1 ? "Semifinal" : "Playoffs") : null, a: A, b: B, middle, winner: gap === null || phase !== "after" || waits ? null : gap > 0 ? "a" : gap < 0 ? "b" : (level ?? "tie"), level };
  }
  me = () => this.w.table.find((r) => r.you)!.playerId;
}

/** The one of theirs to watch out for: whoever's had the biggest night of those they have and you don't (yours cancel out). Null with nothing to go on. */
export function threat(m: Match): Person | null {
  if (!m.b) return null;
  const mine = new Set(m.a.team.map((p) => p.id));
  const best = (p: Person) => Math.max(...p.nights.map((x) => x.p), 0);
  const [top] = m.b.team.filter((p) => !mine.has(p.id) && best(p) > 0).sort((p, q) => best(q) - best(p) || q.usual - p.usual);
  return top ?? null;
}

export interface Lines {
  /** Read across: theirs beside yours, best first; the widest gap for whoever won it is `turn`. */
  pairs: { a: Person | null; b: Person | null }[];
  turn: number | null;
  /** Started by both: level, whatever they did. */
  both: Person[];
}
export function lines(m: Match): Lines {
  const [a, b] = [m.a.starters ?? [], m.b?.starters ?? []];
  const both = a.filter((p) => b.some((q) => q.id === p.id));
  const own = (l: Person[]) => l.filter((p) => !both.some((q) => q.id === p.id)).sort((p, q) => (q.points ?? 0) - (p.points ?? 0));
  const [x, y] = [own(a), own(b)];
  const pairs = Array.from({ length: Math.max(x.length, y.length) }, (_, i) => ({ a: x[i] ?? null, b: y[i] ?? null }));
  const sign = m.winner === "a" ? 1 : m.winner === "b" ? -1 : 0;
  const gaps = pairs.map((p) => sign * ((p.a?.points ?? 0) - (p.b?.points ?? 0)));
  const turn = sign && !m.level && pairs.length ? gaps.indexOf(Math.max(...gaps)) : null;
  if (turn) pairs.unshift(...pairs.splice(turn, 1));
  return { pairs, turn: turn === null ? null : 0, both };
}

/** Whoever sat on a loser's bench and would have won it, had they started in place of the lowest who did. */
export function missed(m: Match, s: Side): string | null {
  const them = s === m.a ? m.b : m.a;
  if (!them || !s.starters?.length || m.winner === null || m.winner === (s === m.a ? "a" : "b")) return null;
  const top = [...s.bench].sort((p, q) => (q.points ?? 0) - (p.points ?? 0))[0];
  return top && s.total! - Math.min(...s.starters.map((p) => p.points ?? 0)) + (top.points ?? 0) > them.total! ? top.id : null;
}

/** How it went, in words that are the same wherever it's said. */
export function said(m: Match): string {
  if (m.middle && m.a.total !== null && m.middle.total !== null) return `${m.a.you ? "You" : m.a.name} ${m.winner === "a" ? "beat" : m.winner === "b" ? "lost to" : "tied"} the middle score${m.winner === "tie" ? "" : ` by ${num(Math.abs(m.a.total - m.middle.total))}`}`;
  if (!m.b && !m.middle && m.a.total !== null) return `${m.a.you ? "You" : m.a.name} scored ${num(m.a.total)}`;
  if (!m.b || m.a.total === null || m.b.total === null) return "";
  const gap = num(Math.abs(m.a.total - m.b.total));
  const who = (s: Side) => (s.you ? "You" : s.name);
  const obj = (s: Side) => (s.you ? "you" : s.name);
  if (m.phase === "during" || m.a.waiting || m.b.waiting) return m.a.total === m.b.total ? "Level so far" : ((s) => `${who(s)} ${s.you ? "lead" : "leads"} by ${gap} so far`)(m.a.total > m.b.total ? m.a : m.b);
  if (m.winner === "tie") return `${who(m.a)} and ${m.b.name} tied`;
  const [w, l] = m.winner === "a" ? [m.a, m.b] : [m.b, m.a];
  return m.level ? `${who(w)} ${w.you ? "win" : "wins"} the tie` : `${who(w)} beat ${obj(l)} by ${gap}`;
}
