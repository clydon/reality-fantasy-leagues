// A couch's own mid-game call as it's judged, the same on our server (server/sports/midgame.ts) and on each phone (new/sports/midgame/use-midgame.ts): when it shut, whether it's been called
// off, and whose answers count. By what's fair (call-fair.ts) from when that began; one from before then by the rule it was asked under, for ever: it shut as the first play of any kind inside
// it was run, it was never called off, and every answer that was taken counts. Pure; tests/mid-judge.test.js.
import { byNewRules, changesAt, tooLate, type FairCall, type Off, type Side, type Someone } from "./call-fair";
import { offOf } from "./call-prompt";
import { keptPlays } from "./final";
import type { MakeAsk } from "./make-game";
import type { Play } from "./sport";
import { windowOpenedAt } from "./window";

/** One of them: its break's play and time (ms), and what it asks. */
export interface MidAsk {
  play: string;
  at: number;
  make: MakeAsk;
}
/** Every one of them came at a break. */
const fairOf = (c: MidAsk): FairCall => ({ id: c.play, at: c.at, make: c.make, until: c.at + 1 });

/** The play that shut it (ms), or null while none has. */
export function shutsAt(c: MidAsk, plays: Play[], league: string): number | null {
  if (!c.make.part) return null;
  return byNewRules(c.at, league) ? changesAt(fairOf(c), plays) : windowOpenedAt(keptPlays(plays), c.make.part);
}
/** Why it's been called off, or null. */
export function offIn(c: MidAsk, plays: Play[], who: { sides: Side[]; people: Someone[] }, league: string): Off | null {
  if (!c.make.part || !byNewRules(c.at, league)) return null;
  return offOf({ sides: who.sides.map((s) => ({ id: s.id, abbr: s.abbr ?? null, short: "" })), people: who.people.map((p) => ({ ...p, position: p.position ?? null })) }, fairOf(c), plays);
}
/** Whether an answer counts: `t`, when it was given (null: from before that was kept); `shuts`, `shutsAt`'s. */
export const countsFor = (c: Pick<MidAsk, "at">, t: number | null, shuts: number | null, league: string): boolean => t == null || !byNewRules(c.at, league) || !tooLate(t, 0, shuts);

/** What an answer was before it was changed: what was said, what was on it, and where in the game they were (ms). */
export type Before = [answer: string, bet: number | null, t: number];
/** An answer as it counts: the last of what they'd said before the snap. It's theirs to change for its whole minute, and a snap's known half a minute after it's run, so one that's changed after it is
 *  whatever it was changed from; null where none of it came in time. */
export function heldTo<T extends { answer: string; bet?: number | null; t?: number | null; was?: Before[] | null }>(c: Pick<MidAsk, "at">, a: T, shuts: number | null, league: string): T | null {
  if (countsFor(c, a.t ?? null, shuts, league)) return a;
  const i = (a.was ?? []).findLastIndex(([, , t]) => countsFor(c, t, shuts, league));
  return i < 0 ? null : { ...a, answer: a.was![i][0], bet: a.was![i][1], t: a.was![i][2], was: a.was!.slice(0, i) };
}
