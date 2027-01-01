import type { PoolClient } from "pg";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import type { SpecContext } from "@/lib/game/game-spec/index.js";
import type { Spec } from "@/lib/game/game-board";
import { tableOf } from "@/lib/game/game-view";
import { asksMore, tapOn, type Edge, type Held, type Open, type Tap } from "@/lib/game/game-taps";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { answerStanding, keepsAnswers, serverFacts, storedAnswers, walked, type AnswerRow } from "./answer-points";
import { HttpError } from "./db";
import { putFresh } from "./game-fresh";

// What can change in a game that's on, of the catalogue's own (docs/design-round/game-board-shape.md, "While it's on"). One table (SAFE) says which, and to what: each counts from the next one that's
// played, so each is open for what's still to come and shut on what isn't. And one guard for every change there is, these and the ones the page always had (how many play, who's replaced, how long):
// everybody's points and place after each episode that's been played are worked out before it and after it, and one that would move any of them isn't made.

export interface OnNow {
  s: LeagueState;
  spec: Spec;
  pg: PageFacts;
  /** The last that's aired or been played. */
  gone: number;
  /** Which of its questions somebody has answered. */
  answered: ReadonlySet<string>;
}
type Can = boolean | Held | null;

const partsOf = (o: OnNow, key: [string, string]): Edge[] => (C.controlsFor(o.spec as C.Spec, key[0], o.pg).find((c) => c.id === key[1])?.value ?? []) as Edge[];
/** Whether there's any of the season still to come. (A finale that's aired has been, whether or not anybody's put in what happened.) */
const more = (o: OnNow): boolean => !StateLogic.seasonEnded(o.s) && (o.pg.line?.total ?? Infinity) > o.gone;
/** Whether a part of it is: an episode after the last that's aired, the finale, a stage that hasn't begun. */
const ahead = (o: OnNow, at: Edge | "finale"): boolean => (typeof at === "number" ? at > o.gone : more(o) && (at === "finale" || (!!at && (o.pg.later ?? []).some((p) => p.id === at.phase))));
/** Whether its captains have counted in one that's been: everybody has one, chosen or not, from where it's in. */
const counted = (o: OnNow): boolean => { const c = o.spec.score?.captain; return !!c && o.gone >= Math.max(c.from ?? 1, StateLogic.startEpisode(o.s) ?? Infinity); };
/** Where its playoffs would begin with this many in them: null for none. */
const finalAt = (o: OnNow, teams: unknown): number | null => {
  const next = C.setControl(o.spec as C.Spec, "matchups", "playoffs", teams, o.pg);
  return (C.controlsFor(next, "matchups", o.pg).find((c) => c.id === "from")?.value as number | undefined) ?? null;
};

/** What can be tapped, by change or by control ("captain" is all of it: put in, set, taken out), and to what. */
export const SAFE: Record<string, (o: OnNow) => Can> = {
  // Till one's been played with it: from then on it's what everybody scored by. Put in, it's from the next one on (putSafe).
  captain: (o) => !counted(o) && (!!o.spec.score?.captain || C.canPut(o.spec as C.Spec, "captain", o.pg)),
  // What counts double: any part that's still to come, on or off; and by how much, while all of it is.
  times: (o) => { const on = partsOf(o, ["times", "on"]); return on.length ? on.every((x) => ahead(o, x)) : ahead(o, "finale") && !o.pg.sport && C.canPut(o.spec as C.Spec, "times", o.pg); },
  "times.on": (o) => {
    const reach = C.reachOf(o.spec as C.Spec, "times", "on", o.pg)?.only as (Edge | "finale")[] | undefined;
    const parts = (reach ?? []).filter((x) => ahead(o, x));
    return parts.length ? { parts } : null;
  },
  "times.x": (o) => { const on = partsOf(o, ["times", "on"]); return on.length > 0 && on.every((x) => ahead(o, x)); },
  // A final at the end, how many are in it and when it begins, while it hasn't.
  "matchups.playoffs": (o) => {
    const c = C.controlsFor(o.spec as C.Spec, "matchups", o.pg).find((x) => x.id === "playoffs");
    if (!c || (c.value && (finalAt(o, c.value) ?? 0) <= o.gone + 1)) return null;
    const only = (C.reachOf(o.spec as C.Spec, "matchups", "playoffs", o.pg)?.options ?? []).map(([v]) => v).filter((v) => v === c.value || !v || (finalAt(o, v) ?? 0) > o.gone + 1);
    return only.length > 1 ? { only } : null;
  },
  "matchups.from": (o) => {
    const c = C.controlsFor(o.spec as C.Spec, "matchups", o.pg).find((x) => x.id === "from");
    if (!c || (c.value as number) <= o.gone + 1) return null;
    const only = (C.reachOf(o.spec as C.Spec, "matchups", "from", o.pg)?.only ?? []).filter((v) => typeof v === "number" && v > o.gone + 1);
    return only.length > 1 ? { only } : null;
  },
  // The most a bet can be. One that's in already stands, whatever it's for; how much it is stays theirs, so it's no floor here.
  "bank.most": (o) => !!o.spec.score?.bank,
  "stake.most": (o) => (o.spec.ask ?? []).some((q: Spec) => typeof q.wager === "number"),
  // One more question, asked from the next episode. (A game with lives or knockouts goes by who got one wrong: a new one is a new way out.)
  another: (o) => !!StateLogic.piecesOf(o.s).hasQuestions && !o.spec.score?.lives && !o.spec.rank?.cut && asksMore(o.spec),
  // One nobody has answered yet is still to be made: what it asks, what it's worth, or not at all. (A card's is answered line by line, and a ticket's is what's on it.)
  ask: (o) => {
    const only = (o.spec.ask ?? []).filter((q: Spec) => !o.answered.has(q.id) && q.answer !== "ticket" && !q.card).map((q: Spec) => q.id as string);
    return StateLogic.piecesOf(o.s).hasQuestions && only.length ? { only } : null;
  },
};

/** Whether this game takes any of it now: it's on, whoever's asking runs it, and it's one everybody plays together. (At everybody's own pace there's nobody's "next".) */
export const changesOn = (s: LeagueState, o: { you: string | null; stage: boolean; started: boolean; over: boolean }): boolean =>
  o.you === "runs" && o.started && !o.over && !o.stage && !StateLogic.StageLogic.on(s) && !StateLogic.GhostLogic.lockedDown(s) && !StateLogic.GhostLogic.ownPace(s);
/** Which of its questions anybody has answered: never who, nor what they said. */
export async function answeredIn(leagueId: string, s: LeagueState, client?: PoolClient): Promise<ReadonlySet<string>> {
  return new Set(keepsAnswers(s) ? (await storedAnswers(leagueId, client)).map((r) => r.question) : []);
}
/** One that says nothing of what it is: who comes in, how it's run. Nobody's points go by it. */
export const quiet = (t: Tap): boolean => "run" in t || ("set" in t && Array.isArray(t.set) && t.set[0] === "join");

/** What of it's open on this game as it stands. */
export function safeOpen(o: OnNow): Open {
  const out: Record<string, boolean | Held> = {};
  for (const [key, can] of Object.entries(SAFE)) {
    const v = can(o);
    if (v) out[key] = v;
  }
  return out;
}

/** What a tap is on, in the table's words, and what it puts it to: one of its questions is the question. */
export function safeKey(t: Tap, spec?: Spec): [key: string, to: unknown] | null {
  if ("put" in t) return [t.put, true];
  if ("take" in t) return t.take.length === 1 ? [t.take[0], false] : null;
  if ("another" in t || "own" in t) return ["another", true];
  if ("ask" in t || "drop" in t) return ["ask", (spec?.ask ?? [])["ask" in t ? t.ask?.[0] : t.drop]?.id ?? null];
  return tapOn(t);
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Whether it's in the table: by its own key, or as part of a captain, who's in it whole. */
export const isSafe = (key: string): boolean => key in SAFE || key.startsWith("captain.");

/** One tap of the table's, made on the game as it's stored: by the catalogue, as a new game's is, held to what's still to come (`next`, the first that is). False where it changed nothing. */
export function putSafe(s: LeagueState, t: Tap, open: Open, pg: PageFacts, ctx: SpecContext, next: number): boolean {
  const [key, to] = safeKey(t, StateLogic.gameOf(s) as unknown as Spec) ?? ["", null];
  const held = open[key];
  if (held && typeof held === "object") {
    const no = new HttpError(409, "It can’t be put to that now");
    if (held.only && !held.only.some((v) => same(v, to))) throw no;
    if (held.parts) {
      const [change, control] = key.split(".");
      const was = (C.controlsFor(StateLogic.gameOf(s) as unknown as C.Spec, change, pg).find((c) => c.id === control)?.value ?? []) as unknown[];
      const now = Array.isArray(to) ? to : [];
      const moved = [...was.filter((x) => !now.some((y) => same(x, y))), ...now.filter((x) => !was.some((y) => same(x, y)))];
      if (!moved.every((x) => held.parts!.some((y) => same(x, y)))) throw no;
    }
  }
  if ("another" in t || "own" in t) {
    const asks = () => ((StateLogic.gameOf(s) as unknown as Spec).ask ?? []) as Spec[];
    const was = new Set(asks().map((q) => q.id));
    const made = putFresh(s, t, pg, ctx);
    const q = asks().find((x) => !was.has(x.id));
    // One that closes as the game starts has closed, once it has. One asked again and again is asked from the next on: nothing that's been played ever asked it. (Drafted, and its first still to come:
    // it's asked from the start, as any other.)
    const begun = (StateLogic.startEpisode(s) ?? Infinity) < next;
    if (q && begun && q.asked === "once" && (q.closes ?? "start") === "start") throw new HttpError(409, "That one’s asked before it starts, and it has");
    if (q && begun && q.asked !== "once") {
      const problems = StateLogic.setGame(s, { ...StateLogic.gameOf(s), ask: asks().map((x) => (x.id === q.id ? { ...x, since: next } : x)) } as never, { ctx } as never);
      if (problems.length) throw new HttpError(409, problems[0].problem ?? "That doesn’t make a game");
    }
    return made;
  }
  const made = putFresh(s, t, pg, ctx);
  if ("put" in t && t.put === "captain" && (StateLogic.startEpisode(s) ?? Infinity) < next) {
    // Nobody had one in what's been played, and everybody would: it counts from the next on.
    const spec = StateLogic.gameOf(s) as unknown as Spec;
    const problems = StateLogic.setGame(s, { ...spec, score: { ...spec.score, captain: { ...spec.score.captain, from: next } } } as never, { ctx } as never);
    if (problems.length) throw new HttpError(409, problems[0].problem ?? "That doesn’t make a game");
  }
  return made;
}

// ---------- the guard ----------

/** Everybody's points and place after each episode a game has played, as the stored game has them, in the order of its table. `rows`: its answers, read in the write that's being made. (What the server
 *  knows of its questions is read once, not once a night: each night is graded on the answers there were for it and the ones before.) */
export async function playedOf(leagueId: string, s: LeagueState, rows?: AnswerRow[]): Promise<string[]> {
  const from = StateLogic.startEpisode(s);
  const last = StateLogic.SpoilerLogic.latestWithResults(s);
  if (from === null || !last) return [];
  const sheet = !!StateLogic.piecesOf(s).hasQuestions;
  const all = keepsAnswers(s) ? (rows ?? (await storedAnswers(leagueId))) : [];
  const extra = keepsAnswers(s) ? await serverFacts(s, s, leagueId) : {};
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const out: string[] = [];
  for (let n = from; n <= last; n++) {
    const o = { leagueId, state: s, playerId: null, mark: n, rows: all.filter((r) => r.episode <= n), extra };
    if (sheet) {
      const at = (await answerStanding(o))!;
      out.push(JSON.stringify([n, s.players.map((p) => [p.id, round(at.right(p.id))]), tableOf(at.view, "", () => null, at.right).map((r) => [r.playerId, r.place])]));
    } else out.push(JSON.stringify([n, tableOf((await walked(o)).view, "", () => null).map((r) => [r.playerId, r.place, round(r.total ?? 0), r.points ?? 0])]));
  }
  return out;
}
/** What a game stands at before anything's changed in it, for `unmoved`: null where it has played nothing. */
export async function standsAt(client: PoolClient, leagueId: string, s: LeagueState): Promise<{ rows?: AnswerRow[]; played: string[] } | null> {
  if (!StateLogic.SpoilerLogic.latestWithResults(s)) return null;
  const rows = keepsAnswers(s) ? await storedAnswers(leagueId, client) : undefined;
  return { rows, played: await playedOf(leagueId, s, rows) };
}
/** Nothing that's been played has moved, or the change isn't made: whoever's points or place it would have been. */
export async function unmoved(leagueId: string, s: LeagueState, was: { rows?: AnswerRow[]; played: string[] } | null): Promise<void> {
  if (!was?.played.length) return;
  const now = await playedOf(leagueId, s, was.rows);
  if (!same(now, was.played)) throw new HttpError(409, "That would change points you’ve already played for");
}
