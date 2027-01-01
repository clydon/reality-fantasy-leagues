import { movedUp, type InLine } from "./ask-line";
import { NAMED_MOST } from "./ask-words";
import type { CallPrompt, PromptKind } from "./call-prompt";
import type { MakeAsk } from "./make-game";
import { quickOf, type QuickAsk } from "./quick";

// People on a couch asking each other, each of them wherever they are in the game (docs/design-round/football-questions-spec.md, section 4). A room's line is the room's own, since everybody in it's at
// the one moment (rooms/src/room.ts); a couch's is worked out here for whoever's looking, from what's been asked and the calls it's had (server/sports/midgame.ts keeps both). Every sport's, and pure.
//
// What's asked is in the line from where whoever asked it was, for everybody from there on. It goes to the first break after that that nobody on the couch has been asked anything at, whoever gets there
// first, and then it's that break's question for all of them, whenever they do. So one call a break, as ever, and nothing anybody's been through is changed.
//
// Nobody's told of anything from further on than they are: not that somebody asked, nor that one of theirs has come up already. Somebody behind whose friends have had more since is told it comes after
// those (`later`), and not how many: that'd be how long the game goes on.

/** Not heard from for this long, whoever asked has gone: it isn't asked without them, and it's where it was if they come back. */
export const AWAY_MS = 2 * 60_000;
/** How many somebody can ask for in a game, the ones they changed their mind about among them: a room has the same. */
export const ASKS_MOST = 10;

/** One that somebody's asked for, as it's kept. */
export interface AskRow {
  id: string;
  who: string;
  name: string;
  kind: string;
  man: string | null;
  /** Where in the game they were (ms), and when it was. */
  moment: number;
  asked: number;
  /** The call it's come up as. */
  call: string | null;
  gone: boolean;
}
/** A call, as far as this goes: when its break was, and when it was called off. */
export interface AskedCall {
  id: string;
  at: number;
  off: number | null;
}
/** Whose one is, as it's handed to a phone. More than a dozen there, and they're only counted, with a few of their faces. */
export interface AskedFor {
  n: number;
  you: boolean;
  who?: { id: string; name: string }[];
  some?: string[];
}
export interface CouchLine extends InLine, AskedFor {
  kind: string;
  man?: string;
}
export interface CouchAsks {
  /** Somebody could be asked in time. */
  can: boolean;
  /** What's waiting, as it stands where you are. */
  line: CouchLine[];
  /** Yours, by its place in the line; not in it where it's come up already, further on than you are. */
  yours: { id: string; kind: string; man?: string } | null;
  /** The others have had some since where you are, and it comes after those. */
  later: boolean;
  /** You've asked all you can tonight. */
  lots: boolean;
}

export const askId = (x: { kind: string; man?: string | null }): string => `${x.kind}:${x.man ?? ""}`;

/** Whose they are, by what's been asked, in this order. */
const forWhom = (all: AskRow[], me: string, counted: boolean): AskedFor => ({
  n: all.length,
  you: all.some((a) => a.who === me),
  ...(!counted ? { who: all.map((a) => ({ id: a.who, name: a.name })) } : all.length >= 3 ? { some: all.filter((a) => a.who !== me).slice(0, 3).map((a) => a.who) } : {}),
});
/** When it was last somebody's turn, as far as anybody at `before` knows: never is before all of them. One that was called off is as if they'd never had it. */
const sinceOf = (who: string, before: number, asks: AskRow[], at: Map<string, AskedCall>): number =>
  asks.reduce((n, a) => {
    const c = a.who === who && a.call ? at.get(a.call) : undefined;
    return c && c.at < before && !(c.off != null && c.off <= before) ? Math.max(n, c.at) : n;
  }, -Infinity);
/** Whoever's gone longest first, then whoever asked first. */
const byTurn = (all: AskRow[], before: number, asks: AskRow[], at: Map<string, AskedCall>): AskRow[] => {
  const since = new Map(all.map((a) => [a.id, sinceOf(a.who, before, asks, at)]));
  const level = (a: AskRow, b: AskRow) => (since.get(a.id) === since.get(b.id) ? 0 : since.get(a.id)! - since.get(b.id)!);
  return [...all].sort((a, b) => level(a, b) || a.asked - b.asked);
};

/** The line for `me` at `moment` (Infinity live). `calls`: all the couch has had, in order; `here`: who has it open; `offered`: whether they can ask at all (canAsk). */
export function lineFor(o: { asks: AskRow[]; calls: AskedCall[]; me: string; moment: number; here: ReadonlySet<string>; offered: boolean }): CouchAsks {
  const { asks, calls, me, moment } = o;
  const at = new Map(calls.map((c) => [c.id, c]));
  const waits = byTurn(asks.filter((a) => !a.gone && !a.call && a.moment <= moment && (a.who === me || o.here.has(a.who))), moment, asks, at);
  const counted = o.here.size > NAMED_MOST;
  const kinds = new Map<string, AskRow[]>();
  for (const a of waits) kinds.set(askId(a), [...(kinds.get(askId(a)) ?? []), a]);
  const line = [...kinds].map(([id, all]): CouchLine => {
    const a = all[0];
    // How many are before each of them, and not since when: that would be somebody's.
    return { id, kind: a.kind, ...(a.man && { man: a.man }), turns: movedUp(all.map((x): [number, number] => [x.moment, waits.indexOf(x)])), ...forWhom(all, me, counted) };
  });
  // Yours has come up for somebody further on: as far as you know it's waiting.
  const mine = asks.filter((a) => a.who === me && !a.gone && (!a.call || (at.get(a.call)?.at ?? -Infinity) > moment)).sort((a, b) => b.asked - a.asked)[0];
  const till = mine?.call ? at.get(mine.call)!.at : Infinity;
  return {
    can: o.offered,
    line,
    yours: mine ? { id: askId(mine), kind: mine.kind, ...(mine.man && { man: mine.man }) } : null,
    later: calls.some((c) => c.at > moment && c.at < till),
    lots: asks.filter((a) => a.who === me).length >= ASKS_MOST,
  };
}
/** Whether anybody could be asked in time: it's still being played, or there's nothing further on that the couch has had already, or somebody's still watching further on. */
export const canAsk = (o: { calls: Pick<AskedCall, "at">[]; moment: number; final: boolean; ahead: boolean }): boolean => !o.final || o.ahead || !o.calls.some((c) => c.at > o.moment);

/** Whose a call was, as somebody who's got to it is told; null for one of ours. `counted`: as the line has it. */
export function askedOf(call: AskedCall & { make: MakeAsk }, o: { asks: AskRow[]; calls: AskedCall[]; me: string; counted: boolean }): (AskedFor & { swapped?: true }) | null {
  const all = o.asks.filter((a) => a.call === call.id);
  if (!all.length) return null;
  const q = promptFrom({ play: "", at: call.at, make: call.make, text: "" });
  const swapped = all[0].kind !== q.kind || (all[0].man != null && all[0].man !== q.people[0]);
  return { ...forWhom(byTurn(all, call.at, o.asks, new Map(o.calls.map((c) => [c.id, c]))), o.me, o.counted), ...(swapped && { swapped: true as const }) };
}

/** A call that somebody asked for, as the picker has its own (call-prompt.ts PromptIn `theirs`): what's asked after it goes by what it was. */
export function promptFrom(c: { play: string; at: number; make: MakeAsk; text: string }): CallPrompt {
  const quick = quickOf(c.make.part?.asks);
  const asks = c.make.part?.asks as (QuickAsk & { team?: string }) | undefined;
  return {
    id: c.play,
    // (The one of the longer kinds that can be asked for is whether a drive scores.)
    kind: quick ? ((asks as QuickAsk).of as PromptKind) : "drive",
    at: c.at,
    until: Infinity,
    text: c.text,
    odds: c.make.odds ?? null,
    make: c.make,
    team: asks?.team ?? null,
    people: quick?.a.who ? [quick.a.who.replace(/^\w+:/, "")] : [],
  };
}
