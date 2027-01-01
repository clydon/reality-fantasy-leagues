import { momentAtHalf, playAt, playMoment } from "./clock";
import type { Play } from "./sport";

// Which parts of a game somebody who isn't at its end can pick from (Watch from, and the live view's Where are you?), and what's said of where it is live: the
// regular ones, the same number whatever was played, so an overtime or an eleventh inning is news when they get there and not before (note 1208). Nor does a
// game won without its last half-inning say so. Past the regular ones, only what they've reached at their own moment, and the next once theirs is over for
// them. Pure (tests/sports-offered.test.js).

type Of = Pick<Play, "at" | "period" | "half" | "final">;
export type Half = { inning: number; half: "top" | "bottom" };

const real = <P extends Of>(plays: P[]) => plays.filter((p) => !p.final);
/** What comes after the part somebody's in (a period, or a half-inning) has begun, and theirs has nothing more in it at their moment. */
function nextIs(plays: Of[], at: number): boolean {
  const mine = playAt(plays, at);
  if (!mine) return false;
  const after = plays.slice(plays.indexOf(mine) + 1).find((p) => playMoment(p) != null);
  return !!after && (after.period !== mine.period || after.half !== mine.half);
}

/** How many periods to offer. `at`: their moment (none: not started). */
export function periodsOffered(all: Of[], regulation: number, at: number | null): number {
  const plays = real(all);
  const mine = at === null ? null : playAt(plays, at);
  if (!mine || at === null) return Math.max(1, regulation);
  return Math.max(1, regulation, mine.period + (mine.period >= regulation && nextIs(plays, at) ? 1 : 0));
}

/** Whether one of them can be picked: it's been played; or the game's over, where one that never was isn't told apart till it's asked for. */
export const canPick = (all: Of[], period: number, over: boolean): boolean => over || all.some((p) => !p.final && p.period === period);

/** The half-innings to offer, in order: every regular one of a game that's over, the ones begun of one that's on. */
export function halvesOffered(all: Of[], regulation: number, at: number | null, over: boolean): Half[] {
  const plays = real(all);
  const mine = at === null ? null : playAt(plays, at);
  const out: Half[] = [];
  const last = Math.max(regulation, ...plays.map((p) => p.period));
  for (let inning = 1; inning <= last; inning++)
    for (const half of ["top", "bottom"] as const) {
      const begun = momentAtHalf(plays, inning, half) != null;
      const reached = !!mine?.half && (inning < mine.period || (inning === mine.period && (half === "top" || mine.half === "bottom")));
      if (inning <= regulation ? begun || over : begun && (reached || isNext(plays, { inning, half }, at))) out.push({ inning, half });
    }
  return out;
}

const after = (p: Pick<Play, "period" | "half">): Half => (p.half === "top" ? { inning: p.period, half: "bottom" } : { inning: p.period + 1, half: "top" });
const isNext = (plays: Of[], h: Half, at: number | null): boolean => {
  const mine = at === null ? null : playAt(plays, at);
  if (!mine?.half || at === null || !nextIs(plays, at)) return false;
  const n = after(mine);
  return n.inning === h.inning && n.half === h.half;
};

/** The half-inning after theirs, to tap at its first pitch. From the top of the last regular one on, only once theirs is over for them: whether there's another is how the game went. */
export function halfAfter(all: Of[], regulation: number, at: number): Half | null {
  const plays = real(all);
  const mine = playAt(plays, at);
  if (!mine?.half) return null;
  const n = after(mine);
  if (momentAtHalf(plays, n.inning, n.half) == null) return null;
  return mine.period < regulation || nextIs(plays, at) ? n : null;
}

/** The newest play, for saying where a game is live to somebody who isn't there. None from the last regular period on: past it, being there says how it's gone, and saying nothing only then would say it too. */
export function newestSaid<P extends Of>(all: P[], regulation: number): P | null {
  const p = real(all).at(-1) ?? null;
  return p && p.period < regulation ? p : null;
}
