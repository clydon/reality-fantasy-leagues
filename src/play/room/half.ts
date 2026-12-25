// Trivia at half-time (docs/design-round/halftime-trivia.md): the lobby's questions on the game's own card, with nothing on them but the crown for the
// second half. The room calls a round, keeps its time and who said what (rooms/src/room.ts); it can't read a play. So whether it's half-time is each
// phone's own to say, from the plays its television has got to, and which questions count for the crown is too: the ones that opened before the
// kick-off, by ESPN's own time for it, which is the same time on every phone. Pure.
import { HALF, type Quiz, type Round } from "../../../rooms/src/protocol";
import type { Play } from "../../lib/sports/sport";
import { crownsOf, tableOf, written, type Pool, type Question, type Scored, type Went } from "./trivia";

export interface HalfTime {
  /** The play it ended on, and when; and when the second half kicked off, while there's no such play never. */
  id: string;
  from: number;
  to: number;
  /** The second half's first play, once there is one. */
  kick: string | null;
}
const timeOf = (p: Play | undefined) => (p?.at ? Date.parse(p.at) : NaN);
/** Half-time by these plays; null before it. */
export function halfOf(plays: Play[]): HalfTime | null {
  const i = plays.findIndex((p) => p.kind === "end-of-half" && p.period === 2);
  const from = timeOf(plays[i]);
  if (!Number.isFinite(from)) return null;
  const next = plays.slice(i + 1).find((p) => p.period > 2);
  return { id: plays[i].id, from, to: next ? timeOf(next) || Infinity : Infinity, kick: next?.id ?? null };
}
/** Nothing's happening, whoever's television you ask: the shortest half-time of 2025's 285 games ran thirteen and a half minutes from the play it
 *  ended on, and this is well inside it. */
const STILL_MS = 11 * 60_000;
export const still = (h: HalfTime | null, t: number) => !!h && t >= h.from && t < h.from + STILL_MS;
/** Another round's not worth starting after this. */
const LATE_MS = 12.5 * 60_000;
/** The play a half ends on is stamped later than it was run where a flag or a review held it: by a minute and a half at most (sport.ts holdOutcomes). */
const HELD_MS = 2 * 60_000;
/** Whether a round was called at this half-time. */
export const calledIn = (h: HalfTime, r: Round) => r.t >= h.from - HELD_MS && r.t < h.to;

/** What's in the question's place. `key`: the same graphic, whatever it's come to. */
export type HalfCard =
  | { phase: "title"; key: string; of: number; /** On top of the ones there've been. */ again: boolean; had: string[]; /** With how many, if it was won at half-time. */ right: number | null }
  | { phase: "ask" | "closed" | "told"; key: string; k: number; /** Which of half-time's it is, and of how many. */ n: number; of: number; q: Question; mine: 0 | 1 | null; /** Who's tapped, never what, till it's shut. */ in: string[]; said: Went[]; shut: boolean; /** What's left of its time (ms). */ left: number; table: Scored[] }
  | { phase: "crown"; key: string; crowns: string[]; kept: boolean; table: Scored[]; of: number; rounds: number };
/** Between rounds: whose the crown is, how many more there are to be had, and who'd have them. */
export interface HalfRow {
  crowns: string[];
  /** The only one who's played, and hasn't it: there's nobody to win it off. */
  alone: Scored | null;
  more: number;
  want: string[];
  needs: number;
}
export interface CrownLine {
  key: string;
  /** When it was known here (the room's time). */
  t: number;
  crowns: string[];
  right: number;
  of: number;
  rounds: number;
}
export interface HalfNow {
  /** A round's on here: from its first card to its crown, and the quiet between its questions. */
  on: boolean;
  card: HalfCard | null;
  row: HalfRow | null;
  /** The last round there's been: one line of all of it. */
  line: CrownLine | null;
  /** Whose crown it is: the lobby's best, till a round's been won. */
  crowns: string[];
}

interface Sums {
  sig: string;
  lobby: string[];
  /** The rounds called at half-time, each with everybody's answers up to its end: most right over the whole of it wears the crown, once two of them
   *  have played. */
  rounds: { r: Round; table: Scored[]; crowns: string[]; alone: Scored | null; of: number; /** Somebody answered one of its own. */ played: boolean }[];
}
export class Half {
  private sums: Sums | null = null;
  /** The last one that came up here while it counted, as far as anybody knew: it's told, whatever's been heard of since. */
  private up = -1;
  private of: [Quiz | null, Pool | null] = [null, null];
  /** Everything that only changes with the room's word or a play, worked out once for each. */
  private read(quiz: Quiz, pool: Pool, h: HalfTime | null, out: string[]): Sums {
    const sig = `${h?.from}:${h?.to}:${out.join()}`;
    if (this.sums?.sig === sig && this.of[0] === quiz && this.of[1] === pool) return this.sums;
    const rights = quiz.ids.map((id) => written(id, pool)?.right ?? null);
    const all = quiz.rounds ?? [];
    const only = (f: (k: number) => boolean): Quiz["said"] => Object.fromEntries(Object.entries(quiz.said).flatMap(([k, xs]) => (f(Number(k)) ? [[k, xs.filter((x) => !out.includes(x[0]))]] : [])));
    const lobby = crownsOf(tableOf(only((k) => k < (all[0]?.k ?? Infinity)), rights));
    // Two phones that say so in the middle of a drive have a round of their own, and it's nobody else's.
    const mine = h ? all.filter((r) => calledIn(h, r)) : [];
    const counts = (k: number) => rights[k] != null && ((t) => t != null && t < h!.to)(quiz.at?.[k]);
    const rounds = mine.map((r, i) => {
      const end = mine[i + 1]?.k ?? Infinity;
      const said = only((k) => k >= mine[0].k && k < end && counts(k));
      const table = tableOf(said, rights);
      // (Whoever's been taken out since had played.)
      const two = new Set(Object.keys(said).flatMap((k) => quiz.said[Number(k)].map((x) => x[0]))).size > 1;
      return { r, table, crowns: two ? crownsOf(table) : [], alone: two ? null : (table[0] ?? null), of: Object.keys(said).length, played: Object.entries(said).some(([k, xs]) => Number(k) >= r.k && xs.length > 0) };
    });
    this.of = [quiz, pool];
    return (this.sums = { sig, lobby, rounds });
  }

  /** As it stands on this phone. `h`: half-time as its television has it, but for `to`, the kick-off as ESPN has it, which is only for what counts. `at`:
   *  the room's time. `on`: the host has it on, and there's a line to the room. `more`: how many another round would be. `kickedAt`: when the second
   *  half reached this screen. `out`: who's been taken out, and wears nothing. */
  now(o: { quiz: Quiz | null; pool: Pool | null; h: HalfTime | null; out: string[]; at: number; on: boolean; more: number; kickedAt: number; tap: { k: number; a: 0 | 1 } | null }): HalfNow {
    const { quiz, pool, at, h } = o;
    const out: HalfNow = { on: false, card: null, row: null, line: null, crowns: [] };
    if (!quiz || !pool) return out;
    const s = this.read(quiz, pool, h, o.out);
    out.crowns = s.lobby;
    const over = !!h?.kick;
    let before = out.crowns;
    let rounds = 0;
    for (const x of s.rounds) {
      const t = Math.min(x.r.over ?? Infinity, over ? o.kickedAt : Infinity);
      if (at < t) break;
      before = out.crowns;
      if (!x.played) continue;
      rounds++;
      if (!x.crowns.length) continue;
      out.crowns = x.crowns;
      out.line = { key: `r${x.r.k}`, t, crowns: x.crowns, right: x.table[0].right, of: x.of, rounds };
    }
    const x = s.rounds.at(-1);
    if (!h || over || !o.on || !x) return out;
    const { r, table } = x;
    const first = s.rounds[0].r.k;
    const asked = (phase: "ask" | "closed" | "told", q: Question): HalfCard => ({ phase, key: `q${quiz.k}`, k: quiz.k, n: quiz.k - first + 1, of: r.k + r.of - first, q, mine: o.tap?.k === quiz.k ? o.tap.a : null, in: quiz.in, said: quiz.shut == null ? [] : (quiz.said[quiz.k] ?? []), shut: quiz.shut != null || at >= quiz.closes, left: Math.max(0, quiz.closes - at), table });
    out.on = r.over == null || at < r.over + HALF.crown;
    // One that opened once the second half had kicked off counts for nobody, so it's not asked where the television hasn't got there yet either.
    if ((quiz.at?.[quiz.k] ?? 0) < h.to) this.up = quiz.k;
    const q = quiz.k >= r.k && quiz.k === this.up ? written(quiz.ids[quiz.k] ?? "", pool, true) : null;
    if (quiz.k < r.k) {
      if (at < r.t + HALF.title + 1_500) out.card = { phase: "title", key: `t${r.k}`, of: r.of, again: rounds > 0, had: out.crowns, right: out.line?.right ?? null };
    } else if (quiz.shut == null) {
      // The room says when it's shut; one that's gone quiet doesn't leave it up for good.
      if (q && at < quiz.closes + 3_000) out.card = asked("ask", q);
    } else {
      const said = quiz.said[quiz.k] ?? [];
      const into = at - quiz.shut - (said.length ? HALF.closed : 0);
      if (q && into < HALF.told) out.card = asked(into < 0 ? "closed" : "told", q);
      else if (r.over != null && at >= r.over) {
        if (x.crowns.length && x.played && at < r.over + HALF.crown) out.card = { phase: "crown", key: `c${r.k}`, crowns: x.crowns, kept: before.join() === x.crowns.join(), table, of: x.of, rounds };
        else if (at < h.from + LATE_MS && o.more) out.row = { crowns: out.crowns, alone: x.alone && !out.crowns.includes(x.alone.id) ? x.alone : null, more: o.more, want: quiz.want?.who ?? [], needs: quiz.want?.needs ?? 2 };
      }
    }
    return out;
  }
}
