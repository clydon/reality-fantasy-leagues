import { BASKETBALL_QUICK, HOCKEY_QUICK } from "./quick-breaks";
import { FOOTBALL } from "./quick-football";
import type { Play } from "./sport";
import type { PlayWindow } from "./window";

// A quick question: one about the next few minutes, known while everybody's still thinking about it (docs/design-round/football-questions-spec.md; the user, 2026-12-31). This is what
// every sport's have in common; what they're about, and the words, is a sport's own (quick-football.ts). A sport that has some adds its own file to QUICKS, and every screen, the room and our
// server read them the same.
//
// What's asked goes in the call itself, as every other's does (window.ts PlayAsk `quick`), never its words: each phone writes those from its own plays. Pure; tests/quick.test.js.

export interface QuickAsk {
  kind: "quick";
  /** Which it is, with its sport's name in front: `football-first`. Every sport has a first something, and a run, and they're all kept in one place. */
  of: string;
  /** Whose: a side, by ESPN's number. */
  team?: string;
  /** Somebody to watch, as a stat's asked (`espn:4426515`). */
  who?: string;
  /** The home side, which a place on the field's measured from. */
  home?: string;
  /** A line to get to (football's: so many yards from the end zone they're after). */
  line?: number;
  /** What the sports of ask-breaks.ts have besides (`BreakAsk` says what each is): a second somebody, a number, and where it's over with. */
  and?: string;
  to?: number;
  by?: "stop" | "period" | "half" | "end";
  period?: number;
  half?: "top" | "bottom";
  clock?: number;
}

/** How one reads (call-view.ts CallView has the same). */
export interface QuickSays {
  lead: string;
  ask: string;
  short: string;
  title: string;
  /** In the three or four words a chip has. */
  chip: string;
  answers: { value: string; label: string; team?: string }[];
}
export interface QuickCame {
  /** What was right; "off" where it counts for nobody; null while it isn't known. */
  answer: string | "off" | null;
  /** The play that settled it (ms). */
  at: number | null;
}
export type QuickSide = { id: string; short: string };

/** A sport's own. It's handed each of them by the rest of its name (`first`), and never sees another's. */
export interface QuickSport {
  /** What goes in front. */
  name: string;
  of: readonly string[];
  /** Whether one's as this sport makes them: nothing missing, and nothing there that shouldn't be. */
  fine: (a: QuickAsk, sides: string[]) => boolean;
  /** The question whole, as every other screen has one; null where a name it needs isn't there. */
  text: (a: QuickAsk, name: string | null) => string | null;
  /** `seen`: the plays there were as it was asked. */
  says: (a: QuickAsk, name: string, seen: Play[], sides: QuickSide[]) => QuickSays;
  /** When it'll be known: "We'll know at the next score". */
  when: (a: QuickAsk, seen: Play[]) => string;
  /** How near it is, where that's a number: "31 yards to go". Null where there's none, or it hasn't begun. `i`: the play it was asked after. */
  near: (a: QuickAsk, plays: Play[], i: number) => string | null;
  /** What came of it, in a line. */
  result: (a: QuickAsk, name: string, answer: string, sides: QuickSide[]) => string;
  /** What's come of one that was asked after the play at `i` (-1: before any). `over`: that's all the plays there'll be. */
  came: (a: QuickAsk, plays: Play[], i: number, over: boolean) => QuickCame;
  /** What it's about, for the numbers a night ends with: a score, somebody, or what a side does with the ball. */
  about: (a: QuickAsk) => "score" | "player" | "drive";
  /** How far off knowing is: 0 the next play, 1 the next few minutes (a drive, a possession), 2 whenever it comes (a score, the end of a quarter), 9 the end. */
  far: (a: QuickAsk) => 0 | 1 | 2 | 9;
  /** Whether it's about a drive (a possession) that's about to start: called off where that turns out to be the other side's. */
  next: (a: QuickAsk) => boolean;
  /** A play that's played and not only written down: nobody has anything on anybody till the first of these. */
  snap: (p: Play) => boolean;
  /** Somebody's number that says he's had the ball. */
  touch: string;
  /** A number that's climbing to where it has to get, for a sport that asks for one of those this way. */
  standing?: (a: QuickAsk, plays: Play[]) => { now: number; to: number; unit: string } | null;
  /** A score's seldom enough that one by itself changes what's likely of anything it asks for longer than a few minutes. */
  swings?: boolean;
  /** Whether a play's a break one's asked at; football's are call-prompt.ts's (breakAt). */
  breaks?: (plays: Play[], i: number) => boolean;
  /** The play that settled one, in a word or two: "Halftime", "4:32". Football's: new/sports/midgame/fact.ts. */
  fact?: (p: Play) => string;
}

const QUICKS: QuickSport[] = [FOOTBALL, BASKETBALL_QUICK, HOCKEY_QUICK];
export const quickOf = (a: { kind: string } | null | undefined): { a: QuickAsk; sport: QuickSport } | null => {
  if (a?.kind !== "quick") return null;
  const { of: whole } = a as QuickAsk;
  const cut = typeof whole === "string" ? whole.indexOf("-") : -1;
  const of = cut < 0 ? "" : whole.slice(cut + 1);
  const sport = cut < 0 ? undefined : QUICKS.find((s) => s.name === whole.slice(0, cut));
  return sport?.of.includes(of) ? { a: { ...(a as QuickAsk), of }, sport } : null;
};
/** The words every call carries for its part of the game (make-game.ts PartWords): nothing says a quick one's, but they go with it. */
export const QUICK_WORDS = { label: "The next few minutes", in: "in the next few minutes", the: "the next few minutes", closes: "at the next play" };

const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
/** The play one was asked after, among these: -1 for one from before the first. */
export function askedAfter(part: PlayWindow, plays: Play[]): number {
  const f = part.from;
  if (f.kind !== "moment") return -1;
  const i = f.after ? plays.findIndex((p) => p.id === f.after) : -1;
  // Written again under another id: by its time.
  return i >= 0 ? i : plays.findLastIndex((p) => timeOf(p) < f.at);
}
/** How one stands after these plays, or null for a call that isn't one. */
export function quickCame(part: PlayWindow | null, plays: Play[], over: boolean): QuickCame | null {
  const q = quickOf(part?.asks);
  const real = q && plays.filter((p) => !p.final);
  return q && q.sport.came(q.a, real!, askedAfter(part!, real!), over);
}
