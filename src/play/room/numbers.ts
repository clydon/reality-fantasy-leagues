// The numbers behind a game, for whoever wants them (docs/PLAN-guests.md, "Numbers"; the user, 2026-12-25: "we need to please the data lover even in party
// modes"). Two things and no request a tap: one small file a game, made ahead of it from every final of the season (scripts/play/numbers.js), and the plays
// this phone's reached. What isn't in either isn't said. Pure, but for `numbersOf`.
import { BASE } from "../base";
import type { Asked } from "../alone";
import type { PointCall } from "../../lib/sports/call-points";
import { quickOf } from "../../lib/sports/quick";
import type { Play, Stats } from "../../lib/sports/sport";
import type { Side } from "../../new/sports/live-strip";
import type { Facts } from "../facts";
import { linesOf } from "../espn";

/** Something this season, and in the last five. */
export type Both = [season: number | null, five: number | null];
export interface TeamNumbers {
  games: number;
  /** Of its drives, how many in a hundred end in points; and of the other side's, how many it stops. */
  score: Both;
  stop: Both;
  /** Points a game. */
  pts: Both;
  /** How hard it is to score on from each position: 1 is the hardest of 32. */
  vs: Partial<Record<string, number>>;
  season: { yards: number | null; downs: number | null; third: number | null; red: number | null; lost: number | null; had: number | null };
}
export interface ManNumbers {
  t: string;
  pos: string;
  games: number;
  /** Fantasy points a game, and each of his last five with whom it was against, the newest last. */
  avg: number | null;
  five: [n: number, against: string][];
  /** A game this season and over the last five, of each thing he does. */
  each: Partial<Record<string, Both>>;
  home: number | null;
  away: number | null;
  in: number | null;
  vs: number | null;
  first: number | null;
  second: number | null;
}
export interface Numbers {
  v: 2;
  event: string;
  /** The last final in it. */
  through: number;
  teams: Record<string, TeamNumbers>;
  men: Record<string, ManNumbers>;
}

const had = new Map<string, Promise<Numbers | null>>();
/** A game's file, or null where it hasn't one (a game played back, one nobody made it for). A script beside the page's own, not a request:
 *  it may ask our site for nothing else. The day's in its address, since a file there's kept for good. */
export function numbersFor(event: string): Promise<Numbers | null> {
  const get = (name: string) => import(`${BASE}_/n-${name}.js?${new Date().toISOString().slice(0, 10)}`);
  const p =
    had.get(event) ??
    // Which there are, first: a game without one isn't asked for.
    (get("all") as Promise<{ default: string[] }>)
      .then((all) => (all.default.includes(event) ? (get(event) as Promise<{ default: Numbers }>) : null))
      .then(
        (m) => (m?.default?.v === 2 && m.default.event === event ? m.default : null),
        () => null
      );
  had.set(event, p);
  return p;
}

// ---- the game so far ----

export interface TeamToday {
  yards: number;
  downs: number;
  third: [made: number, of: number];
  red: [scored: number, of: number];
  lost: number;
  /** Seconds. */
  had: number;
  drives: number;
  scored: number;
  pts: number;
}
const SNAP = /^(rush|catch|incomplete|sack|scramble|interception|fumble|touchdown|spike|kneel)/;
const clockOf = (p: Play) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : null))(/^(\d+):(\d\d)/.exec(p.clock ?? ""));
const elapsed = (p: Play) => ((c) => (c == null ? null : (p.period - 1) * 900 + 900 - c))(clockOf(p));
/** Each side's game as far as these plays go. */
export function todayOf(plays: Play[], sides: Side[]): Record<string, TeamToday> {
  const out: Record<string, TeamToday> = Object.fromEntries(sides.map((s) => [s.id, { yards: 0, downs: 0, third: [0, 0], red: [0, 0], lost: 0, had: 0, drives: 0, scored: 0, pts: plays.at(-1)?.score[s.id] ?? 0 }]));
  const spot = (p: Play | undefined) => (p?.spot?.sport === "football" ? p.spot : null);
  // The field's one line, the home side's goal at 0: how far somebody has to go is from their own end of it.
  const home = sides.find((s) => s.home)?.id;
  const toGo = (s: { yardLine: number | null }, team: string) => (s.yardLine == null ? 50 : team === home ? 100 - s.yardLine : s.yardLine);
  const units = new Map<string, Play[]>();
  plays.forEach((p, i) => {
    if (!p.team || !out[p.team]) return;
    const us = out[p.team];
    const line = Object.values(p.deltas ?? {}).reduce<Stats>((n, d) => (Object.entries(d).forEach(([k, v]) => (n[k] = (n[k] ?? 0) + v)), n), {});
    us.yards += (line.PYDS ?? 0) + (line.RYDS ?? 0) - (line.SACKYDS ?? 0);
    // A kick that's dropped is dropped by the side it was kicked to.
    const [them, kicked] = [out[sides.find((s) => s.id !== p.team)!.id], /kick|punt/.test(p.kind)];
    us.lost += (line.INT ?? 0) + (kicked ? 0 : (line.FUML ?? 0));
    if (kicked) them.lost += line.FUML ?? 0;
    if (p.unit && !/kickoff/.test(p.kind)) units.set(p.unit, [...(units.get(p.unit) ?? []), p]);
    const [was, is] = [spot(plays[i - 1]), spot(p)];
    const before = plays[i - 1];
    const up = (p.score[p.team] ?? 0) - (before?.score[p.team] ?? 0);
    if (was?.ball !== p.team || was.down == null) return;
    const made = up >= 6 || (is?.ball === p.team && is.down === 1 && was.distance != null && toGo(was, p.team) - toGo(is, p.team) >= Math.min(was.distance, toGo(was, p.team)));
    // Their flag gives a side one as well as its own legs do.
    const flag = p.spot?.sport === "football" ? p.spot.flag : null;
    if (/no-play|penalty/.test(p.kind) ? !!flag && flag.team !== p.team && is?.ball === p.team && is.down === 1 && !(was.down === 1 && toGo(was, p.team) - toGo(is, p.team) < (was.distance ?? 10)) : made) us.downs++;
    if (was.down === 3 && !/timeout|no-play|penalty|warning|^end/.test(p.kind)) us.third = [us.third[0] + Number(made), us.third[1] + 1];
  });
  for (const ps of units.values()) {
    const of = ps.find((p) => SNAP.test(p.kind))?.team;
    if (!of || !out[of]) continue;
    const us = out[of];
    const [a, b] = [plays.indexOf(ps[0]), plays.indexOf(ps[ps.length - 1])];
    const scored = (plays[b].score[of] ?? 0) > (plays[a - 1]?.score[of] ?? 0);
    const next = plays.slice(b + 1).find((p) => p.unit && p.unit !== ps[0].unit);
    const over = !!next || b < plays.length - 1;
    if (over || scored) us.drives++, (us.scored += Number(scored));
    if (ps.some((p) => ((s) => s?.ball === of && s.down != null && toGo(s, of) <= 20)(spot(p)))) us.red = [us.red[0] + Number((plays[b].score[of] ?? 0) - (plays[a - 1]?.score[of] ?? 0) >= 6), us.red[1] + 1];
    const [from, to] = [elapsed(plays[a - 1] ?? plays[a]) ?? elapsed(plays[a]), elapsed(next ?? plays[b]) ?? elapsed(plays[b])];
    if (from != null && to != null) us.had += Math.max(0, to - from);
  }
  return out;
}

// ---- behind a question ----

export interface Behind {
  /** What each of its two sides is, in its answers' own order. */
  a: { label: string; side?: Side };
  b: { label: string; side?: Side };
  /** What, for each of the two, and which is the better one. */
  /** What both columns count, where it's one thing: over the middle. */
  of?: string;
  rows: [what: string, a: string, b: string, best: 0 | 1 | null][];
}
const YARDS: Record<string, string> = { PYDS: "passing yards", RYDS: "rushing yards", RECYDS: "receiving yards", REC: "catches", CMP: "completions", RATT: "carries" };
const better = (a: number | null | undefined, b: number | null | undefined): 0 | 1 | null => (a == null || b == null || a === b ? null : a > b ? 0 : 1);
const pc = (n: number | null | undefined) => (n == null ? null : `${n}%`);
const one = (n: number | null | undefined) => (n == null ? null : String(Math.round(n * 10) / 10));
type Row = [what: string, a: string | null, b: string | null, best: 0 | 1 | null];
/** What there is to know about an open question, this season, lately and today: a column an answer. Null where there's nothing honest to put. */
export function behindOf(a: Asked, n: Numbers, facts: Facts, plays: Play[]): Behind | null {
  const [away, home] = facts.sides;
  const [w, today] = [a.q.make.part?.asks, todayOf(plays, facts.sides)];
  const done = (x: Omit<Behind, "rows">, rows: Row[]): Behind | null => ((full) => (full.length ? { ...x, rows: full } : null))(rows.filter((r): r is Behind["rows"][number] => r[1] != null && r[2] != null));
  const [N, T] = [(s: Side) => n.teams[s.id], (s: Side) => today[s.id]];
  // A quick one: only where it's whether a side scores, or which does first. How often a drive gets to midfield, or starts with a throw, isn't in the file.
  const quick = quickOf(w);
  if (quick && quick.sport.about(quick.a) !== "score") return null;
  if (a.q.kind === "football-how") return null;
  // One team's next drive, or whether they score again: how often they do, against how often this side stops one.
  if (a.q.team && (w?.kind === "scores" || quick) && !a.q.people.length) {
    const us = facts.sides.find((s) => s.id === a.q.team);
    const them = facts.sides.find((s) => s !== us);
    if (!us || !them || !N(us) || !N(them)) return null;
    const [u, t] = [N(us), N(them)];
    const { drives, scored } = T(us);
    return done({ a: { label: "They score", side: us }, b: { label: "They’re stopped", side: them } }, [
      ["This season", pc(u.score[0]), pc(t.stop[0]), better(u.score[0], t.stop[0])],
      ["Last five", pc(u.score[1]), pc(t.stop[1]), better(u.score[1], t.stop[1])],
      ["Today", drives ? `${scored} of ${drives}` : null, drives ? `${drives - scored} of ${drives}` : null, better(scored, drives - scored)],
    ]);
  }
  // Two people: what each makes of it a game.
  if (a.q.people.length === 2 && w?.kind === "more" && w.stat && YARDS[w.stat]) {
    const [x, y] = a.q.people.map((id) => n.men[id]?.each[w.stat!]);
    const line = linesOf({ plays });
    const [i, j] = a.q.people.map((id) => line[id]?.[w.stat!] ?? 0);
    const who = a.q.people.map((id, k) => ({ label: w.of[k]?.name ?? "", side: facts.sides.find((s) => s.id === (facts.people[id]?.team ?? n.men[id]?.t)) }));
    return done({ a: who[0], b: who[1] }, [
      ["A game", one(x?.[0]), one(y?.[0]), better(x?.[0], y?.[0])],
      ["Last five", one(x?.[1]), one(y?.[1]), better(x?.[1], y?.[1])],
      ["Today", String(i), String(j), better(i, j)],
    ]);
  }
  // One person to a number: him, beside how the other side does against somebody who plays there.
  if (a.q.people.length === 1 && w?.kind === "total" && w.stat && YARDS[w.stat]) {
    const id = a.q.people[0];
    const m = n.men[id];
    const each = m?.each[w.stat];
    const him = facts.sides.find((s) => s.id === (facts.people[id]?.team ?? m?.t));
    const them = facts.sides.find((s) => s !== him);
    if (!m || !each || !him || !them) return null;
    const got = linesOf({ plays })[id]?.[w.stat] ?? 0;
    return done({ a: { label: "Has", side: him }, b: { label: "Needs" } }, [
      ["Today", String(got), String(w.to), null],
      ["A game", one(each[0]), String(w.to), null],
      ["Last five", one(each[1]), String(w.to), null],
    ]);
  }
  // Both teams' points, who scores next, who outscores whom: the two of them side by side.
  if (!a.q.people.length) {
    if (!N(away) || !N(home)) return null;
    const points = w?.kind === "total";
    const rate = !points && w?.kind !== "outscores";
    const get = (s: Side, k: 0 | 1) => (rate ? N(s).score[k] : N(s).pts[k]);
    const say = rate ? pc : one;
    return done({ of: rate ? "Drives that score" : "Points a game", a: { label: "", side: away }, b: { label: "", side: home } }, [
      ["This season", say(get(away, 0)), say(get(home, 0)), better(get(away, 0), get(home, 0))],
      ["Last five", say(get(away, 1)), say(get(home, 1)), better(get(away, 1), get(home, 1))],
      rate ? ["Today", T(away).drives ? `${T(away).scored} of ${T(away).drives}` : null, T(home).drives ? `${T(home).scored} of ${T(home).drives}` : null, null] : ["Today", String(T(away).pts), String(T(home).pts), better(T(away).pts, T(home).pts)],
    ]);
  }
  return null;
}

// ---- your night ----

export interface KindRow {
  name: string;
  right: number;
  of: number;
  /** Everybody else's, in a hundred; null where nobody else has answered one. */
  them: number | null;
}
const KIND = (a: Asked) => ((w, quick = quickOf(w)) => (quick ? { score: "Who scores?", player: "Does he get there?", drive: quick.sport.breaks ? "What happens next?" : "What do they do with it?" }[quick.sport.about(quick.a)] : w?.kind === "more" ? "Who has more?" : w?.kind === "total" ? (w.of ? "Does he get there?" : "How many points?") : !w || w.kind === "outscores" ? "Who scores?" : "Will they score?"))(a.q.make.part?.asks);
/** Right so far, and by what was asked, beside everybody else. The computers aren't anybody. */
export function byKind(calls: PointCall[], asked: Asked[]): { all: KindRow; kinds: KindRow[] } {
  const rows = new Map<string, { right: number; of: number; r: number; n: number }>();
  calls.forEach((c, i) => {
    if (!c.right || c.off) return;
    for (const k of ["", KIND(asked[i])]) {
      const x = rows.get(k) ?? { right: 0, of: 0, r: 0, n: 0 };
      for (const a of c.answers) {
        const ok = c.right.includes(a.answer);
        if (a.you) (x.of++, (x.right += Number(ok)));
        else if (!a.who.startsWith("bot:")) (x.n++, (x.r += Number(ok)));
      }
      rows.set(k, x);
    }
  });
  const row = (name: string, x = { right: 0, of: 0, r: 0, n: 0 }): KindRow => ({ name, right: x.right, of: x.of, them: x.n ? Math.round((x.r / x.n) * 100) : null });
  return { all: row("Right so far", rows.get("")), kinds: [...rows].filter(([k, x]) => k && x.of).map(([k, x]) => row(k, x)).sort((a, b) => b.of - a.of) };
}
