import type { MakeAsk } from "./make-game";
import { askedAfter, quickOf } from "./quick";
import type { Play } from "./sport";

// One you've something on, while it's still going (docs/design-round/football-questions-spec.md, "What you've something on"): which of them is known soonest, when, and how near
// it is. The same in a room and alone (play/game.tsx) and on a game with your couch (new/sports/midgame). Pure; tests/quick.test.js.

const ORDER = ["", "1st", "2nd", "3rd", "4th"];

/** How far off knowing is, by what it's about: a play, a drive, then a score or a quarter, then the half, then the end. */
export function farOf(make: MakeAsk): number {
  const quick = quickOf(make.part?.asks);
  if (quick) return quick.sport.far(quick.a);
  const to = make.part?.to;
  return to?.kind === "unit" ? 1 : make.call === "next" ? 2 : to?.kind === "period" ? 2 + to.period : 9;
}
/** Whichever's known soonest first, and of two alike the newer. */
export const soonestOf = <T>(all: T[], makeOf: (x: T) => MakeAsk | null): T[] =>
  all.map((x, i) => ({ x, i, far: ((m) => (m ? farOf(m) : 9))(makeOf(x)) })).sort((a, b) => a.far - b.far || b.i - a.i).map((a) => a.x);

/** When it'll be known: what comes after "We'll know". */
export function knownWhen(make: MakeAsk, plays: Play[]): string {
  const part = make.part;
  const quick = quickOf(part?.asks);
  if (quick) return quick.sport.when(quick.a, plays.slice(0, askedAfter(part!, plays) + 1));
  const to = part?.to;
  return to?.kind === "unit" ? "when this drive ends" : to?.kind === "period" ? (to.period === 2 ? "by halftime" : `by the end of the ${ORDER[to.period] ?? "game"}`) : make.call === "next" ? "when someone scores" : "by the end";
}
/** How near it is, or when: one line, whatever it's about. */
export function waitWords(make: MakeAsk, plays: Play[]): string {
  const quick = quickOf(make.part?.asks);
  return (quick && quick.sport.near(quick.a, plays, askedAfter(make.part!, plays))) ?? `We\u2019ll know ${knownWhen(make, plays)}`;
}
