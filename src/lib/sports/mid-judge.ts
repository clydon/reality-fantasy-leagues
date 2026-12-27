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
