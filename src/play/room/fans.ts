// What this phone hears of Reddit (docs/PLAN-guests.md, "Reddit, a play at a time"): whose fans, and how often. The room has the same comments for everybody, one a play at the most and one
// from each side on a big one (src/lib/server/lobby-reddit.ts picks them); this is only what's shown of them here, so a change is on the page at once and nobody else's.
import type { Reddit } from "../../../rooms/src/protocol";

/** Touchdowns, field goals and turnovers; what somebody else has upvoted; one for every play. */
export type Often = "big" | "best" | "every";
export const OFTEN: readonly (readonly [Often, string])[] = [["big", "Big plays"], ["best", "The best ones"], ["every", "Every play"]];
export interface Fans {
  /** Subreddits turned off by name: the same team's next week. */
  off: string[];
  /** Neither, whoever's playing: turned off altogether is off for the next game too. */
  none?: boolean;
  often: Often;
}
/** What the phone kept, whatever it is: `false` is the one switch there was till 2026-12-26, off. */
export function fansOf(kept: unknown): Fans {
  if (kept === false) return { off: [], none: true, often: "best" };
  const x = (kept && typeof kept === "object" ? kept : {}) as Partial<Fans>;
  return { off: Array.isArray(x.off) ? x.off.filter((s) => typeof s === "string") : [], ...(x.none === true && { none: true }), often: OFTEN.some(([id]) => id === x.often) ? x.often! : "best" };
}
export const hearsSub = (f: Fans, sub: string) => !f.none && !f.off.includes(sub);
/** One of this game's two turned on or off. */
export function turn(f: Fans, subs: readonly string[], sub: string, on: boolean): Fans {
  const ons = subs.filter((s) => (s === sub ? on : hearsSub(f, s)));
  return { off: [...f.off.filter((s) => !subs.includes(s)), ...subs.filter((s) => !ons.includes(s))], ...(!ons.length && { none: true }), often: f.often };
}
/** Whether this one's shown. A room that doesn't say which were liked is taken to mean they were. */
export const hears = (f: Fans, x: Reddit, big: boolean) => hearsSub(f, x.sub) && (f.often === "every" || (f.often === "big" ? big : !x.unliked));
