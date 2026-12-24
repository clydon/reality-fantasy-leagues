import type { Castaway, LeagueState } from "./types";

// Somebody who's come back (docs/PLAN-returns.md), as a face on a screen carries it: `out` is where they stand now (null while they're in), and
// `away` each time they were gone and back before that, as far as you've seen. Everybody else has no `away`, and every rule here is then the plain
// one. Pure and small: the phone reads it as the server does.

export interface Away {
  /** The episode they left in, and how. */
  out: number;
  how: string | null;
  /** The one they came back in. */
  back: number;
}
type Face = { out: number | null; away?: readonly Pick<Away, "out" | "back">[] };

/** A castaway's times away, from a copy of the state at your mark; undefined for somebody who's never come back. */
export function awayOf(state: LeagueState, c: Castaway): Away[] | undefined {
  if (!c.stints) return undefined;
  const n = new Map(state.episodes.map((e) => [e.id, e.number]));
  return c.stints.slice(0, -1).map((s, i) => ({ out: n.get(s.out ?? "") ?? 0, how: s.method, back: n.get(c.stints![i + 1].from ?? "") ?? 0 }));
}

/** The episode they first left in: the order people went home in, and who went first, go by it. Null for somebody who's never left. */
export const firstOut = (c: Face): number | null => c.away?.[0]?.out ?? c.out;

/** They weren't in the game for any of episode `n`: gone before it, and not back in it. */
export const goneFor = (c: Face, n: number): boolean => (c.away ?? []).some((a) => n > a.out && n < a.back) || (c.out != null && n > c.out && !(c.away ?? []).some((a) => n <= a.back));

/** They came back in episode `n`. */
export const backIn = (c: Face, n: number): boolean => (c.away ?? []).some((a) => a.back === n);

/** Their latest time away, for the line that says both ("Out Ep 3, back Ep 6"). */
export const lastAway = <T extends Pick<Away, "out" | "back">>(c: { away?: readonly T[] }): T | null => c.away?.at(-1) ?? null;
