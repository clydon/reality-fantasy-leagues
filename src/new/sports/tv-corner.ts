// What the corner of their television says in a game, and that corner put in (docs/design-round/watch-along-one-spec.md, "The clock", 7): each sport's own words for the plays we're sent. The rules of the clock are lib/sports/tv-game.ts's.
import { clockAtMoment } from "@/lib/sports/clock";
import { periodsOffered } from "@/lib/sports/offered";
import { periodOf } from "@/lib/sports/period";
import type { Play } from "@/lib/sports/sport";
import { atOf, ord, putClock, putInning, type Kind, type Put } from "@/lib/sports/tv-game";
import type { Board } from "../watch/sheets";
import { clockSecs, countsDown, elapsedClock, mmss, periodSeconds, tvSeconds } from "./play-words";

/** What the corner of their television says at a play. */
export function cornerOf(k: Kind, league: string, p: Play): string {
  if (k === "baseball") return `${p.half === "bottom" ? "Bottom" : "Top"} ${ord(p.period)}`;
  const s = clockSecs(p.clock), left = s === null ? null : mmss(elapsedClock(league) ? tvSeconds(p.period, s) : s);
  if (k === "soccer") return left ?? periodWords(k, league, p.period);
  return [periodWords(k, league, p.period), left].filter(Boolean).join(" ");
}
/** A part's short name: "Q3", "P2", "H1", "OT". */
export const periodWords = (k: Kind, league: string, n: number) => (k === "halves" ? (n <= 2 ? `H${n}` : n === 3 ? "OT" : `${n - 2}OT`) : k === "soccer" ? (n <= 2 ? `${ord(n)} half` : "Extra time") : periodOf(league, n, false, null).short);

/** The scoreboard their television has, as far as we know it: at their moment, or at the play it most likely is at (`guess`). Overtime's one of its parts once they're in it. */
export function boardAt(k: Kind, league: string, plays: Play[], regulation: number, m: number, guess: number | null = null): Board {
  const timed = plays.filter((p) => !p.final), here = atOf(k, timed, m).i;
  const p = timed[Math.max(0, guess ?? here)];
  const count = Math.max(periodsOffered(timed, regulation, m), p?.period ?? 1);
  const parts = Array.from({ length: count }, (_, i) => (k === "baseball" ? String(i + 1) : i < regulation ? ord(i + 1) : periodWords(k, league, i + 1)));
  const part = Math.max(0, (p?.period ?? 1) - 1);
  if (k === "baseball") return { parts, part, clock: null, half: p?.half ?? "top", outs: p?.spot?.sport === "baseball" ? p.spot.outs % 3 : 0 };
  const at = (guess === null && here >= 0 ? clockAtMoment(timed, m) : null) ?? clockSecs(p?.clock) ?? 0;
  return { parts, part, clock: mmss(elapsedClock(league) ? tvSeconds(part + 1, at) : at) };
}
/** That corner, put in: where it is in the game. Null where it hasn't been played yet. */
export function boardPut(k: Kind, league: string, plays: Play[], b: Board): Put | null {
  const timed = plays.filter((p) => !p.final), n = b.part + 1;
  if (k === "baseball") return putInning(timed, { inning: n, half: b.half ?? "top", outs: b.outs ?? 0 });
  // Hockey's counts down on a television and up in what we're sent.
  const typed = clockSecs(b.clock);
  if (typed === null) return null;
  const clock = elapsedClock(league) ? mmss(Math.max(0, periodSeconds(n, Math.max(0, ...timed.filter((p) => p.period === n).map((p) => clockSecs(p.clock) ?? 0))) - typed)) : b.clock!;
  return putClock(k, timed, n, clock, countsDown(timed, n));
}
/** How a part's clock starts on their television: "15:00", "20:00"; a soccer half's, "0:00" and "45:00". */
export function startsWith(league: string, plays: Play[], n: number): string {
  const secs = plays.filter((p) => !p.final && p.period === n).map((p) => clockSecs(p.clock)).filter((x): x is number => x !== null);
  if (!secs.length) return "";
  if (elapsedClock(league)) return mmss(periodSeconds(n, Math.max(...secs)));
  return mmss(countsDown(plays, n) ? Math.max(...secs) : Math.min(...secs));
}
/** Said where what they put in isn't there yet. */
export const NOT_YET = "That part of the game hasn’t been played yet. Check the clock on your screen.";
