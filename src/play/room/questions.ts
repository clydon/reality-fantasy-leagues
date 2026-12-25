// A room's questions, as each phone has them (docs/PLAN-guests.md, "How it runs"): worked out here from the plays by the app's own picker, named to
// the room, and checked when the room hands one round. The room can't read a play, so a question it passes on counts here only if this phone's
// own plays could have asked it: somebody's made-up one is never shown. Pure.
//
// Played back, whoever starts it hands the room the whole night's questions with how long the plays between them run (`listOf`), and every phone
// reads where it is from the room's clock alone (`reachedAt`): nobody waits for anybody's phone, and somebody walking in late is where the rest are.
import type { Body, Call, Meta } from "../../../rooms/src/protocol";
import { askable, bestCalls, breakOf, calledIn, promptsOf, SAME_BREAK_MS, SETTLE_MS, FAIR, words, type CallPrompt, type PromptIn } from "../../lib/sports/call-prompt";
import { standingOf } from "../../lib/sports/call-view";
import type { ProjectedPlayer } from "../../lib/sports/projections";
import type { Play } from "../../lib/sports/sport";
import { makeWords } from "../../lib/sports/make-game";
import { inputOf, type Facts } from "../facts";
import { LEAGUE } from "../sports";

export const timeOf = (p: Play | undefined) => (p?.at ? Date.parse(p.at) : NaN);
/** What goes over the wire: a time that never ends isn't one JSON has. */
export const bodyOf = (q: CallPrompt): Body => ({ ...q, until: Number.isFinite(q.until) ? q.until : 0 }) as unknown as Body;
export const promptOf = (b: Body): CallPrompt => ({ ...(b as unknown as CallPrompt), until: (b.until as number) || Infinity });

type First = { at: number; text: string } | null;
const two = (q: CallPrompt) => !!q.odds && Object.keys(q.odds).length === 2;
/** The best there is at a moment, for a night that starts between breaks. */
export function firstOf(facts: Facts, averages: ProjectedPlayer[], plays: Play[], moment: number): CallPrompt | null {
  return bestCalls(inputOf(facts, plays, averages, []), moment, []).find(two) ?? null;
}

/** Whoever it's about, by the name this phone has for them in the game's own list, and in the app's own words: what a question says is on a hundred
 *  screens at once, and nothing in it is anybody's to type. Null while the game hasn't said who they are. */
function named(q: CallPrompt, facts: Facts): boolean | null {
  const [m, p, a] = [q.make, q.make.part, q.make.part?.asks];
  // In the app's own two ways: a break's question shuts at the next play, and one asked between them (the night's first) in two minutes (bestCalls).
  if (!p || ![words(p.to), words(p.to, "in 2 minutes")].some((w) => JSON.stringify(m.words) === JSON.stringify(w))) return false;
  const names = q.people.map((id) => facts.people[id]?.name);
  if (names.some((n) => !n)) return null;
  const said = (x: unknown, i: number) => calledIn(names[i]).some((n) => n === x);
  if (q.kind === "player") return q.people.length === 1 && m.call === "yes" && a?.kind === "total" && a.of === `espn:${q.people[0]}` && said(m.ofName, 0) && Object.keys(q.odds!).sort().join() === "no,yes";
  return q.kind === "pair" && q.people.length === 2 && m.call === "more" && a?.kind === "more" && a.of.length === 2 && a.of.every((x, i) => x.id === `espn:${q.people[i]}` && said(x.name, i) && x.name in q.odds!);
}

/** Whether it's one of the app's at all, whoever passed it on and whatever this phone would have asked: its own words, at fair odds, about people by
 *  the names the game has for them (or people the game hasn't named here yet). */
export function clean(b: Body, facts: Facts): boolean {
  const q = promptOf(b);
  if (!q.odds || Object.keys(q.odds).length !== 2 || Object.values(q.odds).some((n) => n > FAIR * 100 + 1)) return false;
  try {
    if (makeWords(LEAGUE, q.make).sentence !== q.text) return false;
    if (q.people.length) return named(q, facts) !== false;
    const [away, home] = facts.sides.map((s) => s.short);
    return q.make.ofName == null || [away, home, `${away} or ${home}`].includes(q.make.ofName);
  } catch {
    return false;
  }
}

/** Whether this phone's own plays could have asked it: the same words at the same play, about the same people, by a number of its own or near it,
 *  at fair odds. Null while its play hasn't come yet. About somebody whose season this phone doesn't have (their team's page never came: six phones
 *  asked ESPN for it at once from one house, and five were never asked about Stroud, 2026-12-24), there's no number of its own to hold it against:
 *  it stands, if it's at a break and says who they are as the game does. */
export function checked(b: Body, first: boolean, facts: Facts, averages: ProjectedPlayer[], before: First): boolean | null {
  const q = promptOf(b);
  const i = facts.plays.findIndex((p) => p.id === q.id);
  if (i < 0) return null;
  if (!clean(b, facts)) return false;
  try {
    const upTo = facts.plays.slice(0, i + 1);
    const read = (plays: Play[]): PromptIn => inputOf(facts, plays, averages, before ? [before] : []);
    const o = read(upTo);
    const near = (x: CallPrompt) => x.kind === q.kind && x.team === q.team && x.people.join() === q.people.join() && JSON.stringify(shape(x)) === JSON.stringify(shape(q)) && (x.text !== q.text || Object.entries(x.odds ?? {}).every(([k, n]) => Math.abs(n - (q.odds![k] ?? -99)) <= 8));
    const off = Math.abs(q.at - timeOf(facts.plays[i]));
    const own = q.people.length ? named(q, facts) : true;
    if (!own) return own;
    if (!q.people.every((id) => averages.some((a) => a.id === id))) return first ? off < 15 * 60_000 : off <= SAME_BREAK_MS && !!breakOf(facts.plays, i, o.sides);
    if (first) return off < 15 * 60_000 && bestCalls(o, q.at, []).filter(two).some(near);
    // A flag or a review moves its play on to when it was announced, once the next snap's in (sport.ts holdOutcomes): somebody who comes in after
    // that, or comes back, has it later than whoever was asked it, and it's the same question.
    if (!(off <= SAME_BREAK_MS)) return false;
    const asks = (x: PromptIn) => promptsOf(x).some((y) => y.id === q.id && near(y)) || !!askable(x, i)?.calls.some(near);
    if (asks(o)) return true;
    const then = asItStood(upTo);
    return !!then && asks(read(then));
  } catch {
    return false;
  }
}
/** The plays as a phone had them before the next snap: where a kick came down is told only with it. "Do the 49ers score on their next drive?" was asked at
 *  52, with the ball where it was punted from, and somebody who came in later made it 43 from their own 20. Null where nobody's had it since. */
function asItStood(plays: Play[]): Play[] | null {
  const ball = (p: Play | undefined) => (p?.spot?.sport === "football" ? p.spot.ball : null);
  const last = ball(plays[plays.length - 1]);
  const k = last ? plays.findLastIndex((p) => ball(p) != null && ball(p) !== last) : -1;
  return k < 0 || k < plays.length - 6 ? null : plays.map((p, i) => (i > k ? { ...p, spot: plays[k].spot } : p));
}
/** What a question's about, without its number, its odds or its moment. Its people's names are `named`'s: two phones can say one two ways. */
const shape = (q: CallPrompt) => {
  const [p, a, who] = [q.make.part, q.make.part?.asks, q.people.length > 0];
  return [q.make.kind, q.make.call, q.make.words, who ? null : (q.make.ofName ?? null), p?.from.kind, p?.to, a && { ...a, to: 0, ...(a.kind === "more" ? { of: a.of.map((x) => x.id) } : {}) }, who ? 0 : Object.keys(q.odds ?? {}).sort()];
};

// ---- played back ----

/** The whole game's plays in this long, beside its questions. */
const GAME_MS = 16 * 60_000;
const STOPPED = /timeout|warning|^end/;
/** A play's seen, and what it settled is up this long. */
export const BEAT_MS = 2_600;
export const RESULT_MS = 4_600;
const SKIP_MS = 170;

/** How long each play is up: a score longer, a stoppage less, and one that settles something as long as that takes to read. `up[i]` is what the
 *  play `i` has before the next. */
export function costsOf(plays: Play[], questions: Pick<CallPrompt, "make" | "id">[]): number[] {
  const each = Math.max(3_800, Math.min(6_500, GAME_MS / plays.length));
  const sum = (p: Play | undefined) => Object.values(p?.score ?? {}).reduce((n, v) => n + v, 0);
  const settles = new Map<number, number>();
  for (const q of questions) {
    const from = plays.findIndex((p) => p.id === q.id);
    // The first play it's known at.
    let [lo, hi] = [from + 1, plays.length];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (standingOf(q.make, plays.slice(0, mid + 1), mid + 1 >= plays.length).answer) hi = mid;
      else lo = mid + 1;
    }
    settles.set(lo, (settles.get(lo) ?? 0) + 1);
  }
  return plays.map((p, i) => Math.max(STOPPED.test(p.kind) ? each * 0.5 : sum(p) !== sum(plays[i - 1]) ? each * 1.5 : each, settles.has(i) ? BEAT_MS : 0) + (settles.get(i) ?? 0) * (RESULT_MS + 300));
}

/** The night's questions for a game played back, in order. */
export function questionsOf(facts: Facts, averages: ProjectedPlayer[]): { q: CallPrompt; first: boolean }[] {
  const start = facts.plays.slice(0, 1);
  const first = firstOf(facts, averages, start, timeOf(start[0]) + SETTLE_MS);
  const rest = promptsOf(inputOf(facts, facts.plays, averages, first ? [{ at: first.at, text: first.text }] : []));
  return [...(first ? [{ q: first, first: true }] : []), ...rest.map((q) => ({ q, first: false }))];
}
const sumOf = (xs: number[]) => Math.round(xs.reduce((n, x) => n + x, 0));
/** The plays between one question and the next, by how many are up: from (its own play) to (the next's). */
const stretch = (ids: string[], k: number, plays: Play[]): [number, number] => {
  const at = (id: string | undefined, none: number) => (id == null ? none : plays.findIndex((p) => p.id === id) + 1);
  return [k ? at(ids[k - 1], 1) : 1, at(ids[k], plays.length)];
};
/** What whoever starts it hands the room. */
export function listOf(facts: Facts, averages: ProjectedPlayer[]) {
  const qs = questionsOf(facts, averages);
  const [plays, ids] = [facts.plays, qs.map((x) => x.q.id)];
  const costs = costsOf(plays, qs.map((x) => x.q));
  const run = (k: number) => {
    const [from, to] = stretch(ids, k, plays);
    // The question's own play is seen first. It's up from here where nothing's gone before it.
    return Math.max(BEAT_MS, sumOf(costs.slice(from - 1, to - 1)) + BEAT_MS);
  };
  const list = qs.map((x, k) => ({ body: bodyOf(x.q), after: run(k), quick: (stretch(ids, k, plays)[1] - stretch(ids, k, plays)[0] + 1) * SKIP_MS }));
  // The last play's own time, with whatever it settles.
  return { list, tail: run(qs.length) + Math.round(costs[plays.length - 1]) };
}

/** How many of the plays are up at the room's time `now`. */
export function reachedAt(run: NonNullable<Meta["run"]>, calls: Call[], plays: Play[], costs: number[], now: number): number {
  const ids = run.list.map((x) => x.body.id);
  // While one's open, or just shut, its own play is the last there is.
  const [from, to] = stretch(ids, run.k, plays);
  if (run.next == null) return to;
  if (now <= run.from) return Math.max(1, from);
  const whole = run.list[run.k]?.after ?? sumOf(costs.slice(from - 1)) + BEAT_MS;
  let gone = now - run.from;
  if (run.skip != null) {
    const then = run.skip - run.from;
    gone = now <= run.skip ? gone : then + ((now - run.skip) / Math.max(1, run.next - run.skip)) * (whole - then);
  }
  let n = from;
  for (let t = costs[n - 1]; n < to && t <= gone; t += costs[n - 1]) n++;
  return void calls, n;
}
