// A game's clock in the watch along's drawing (docs/design-round/watch-along-one-spec.md, "The clock", 7): ads aren't the unit in a game, the next thing on television is. Every play has the time it really happened
// and nothing happens inside a break, so the play after this one is where somebody who's skipped the ads is: exact, where a show's three minutes is a guess.
// Everything here is worked out from what this clock has already passed, and nothing after it. Checked on whole recorded games: scripts/dev-test/watch-lab-game.js.
import type { Play } from "@/lib/sports/sport";

export type Kind = "football" | "basketball" | "hockey" | "baseball";
/** Where a game's clock is: the last play there's been, and the one that's about to start where it's been taken there. */
export interface At { i: number; go: number | null }
/** What's on the button while a part's being played. */
const NEXT: Record<Kind, string> = { football: "Next play", basketball: "Next play", hockey: "Next faceoff", baseball: "Next batter" };
/** The longest it gets, so the button's one size all game. */
export const WIDEST: Record<Kind, string[]> = { football: ["2nd quarter"], basketball: ["2nd quarter"], hockey: ["Next faceoff"], baseball: ["Next batter", "Bottom 3rd"] };
const PART = { football: "quarter", basketball: "quarter", hockey: "period", baseball: "" };
/** How many every game has. */
const PARTS: Record<Kind, number> = { football: 4, basketball: 4, hockey: 3, baseball: 9 };
/** Longer than this between two plays and they've most likely skipped it; and how long skipping one takes. */
export const WAIT = 100;
export const SKIPS = 30;
const ord = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const secsOf = (x: string | null) => (x ?? "0").split(":").map(Number).reduce((t, y) => t * 60 + y, 0);
/** When it happened, in seconds. */
export const when = (p: Play) => Date.parse(p.at!) / 1000;
/** Something they'd see start: a snap, a faceoff, a batter coming up. */
const starts = (k: Kind, p: Play) => (k === "baseball" ? p.kind === "at-bat" : k === "hockey" ? p.kind === "faceoff" || (p.kind === "period-start" && p.period > PARTS.hockey + 1) : !/timeout|warning|substitution|^replaced$|^end|-end$/.test(p.kind));
export const stopped = (p: Play) => /timeout|warning|^end|-end$/.test(p.kind);
/** That was the end of a quarter, a period or half an inning. */
const ended = (k: Kind, p: Play) => (k === "baseball" ? p.spot?.sport === "baseball" && p.spot.outs >= 3 : /^(end-period|end-of-half|period-end)$/.test(p.kind));
/** And of the game: by the score they've just seen. */
function done(k: Kind, p: Play, home: string) {
  if (/^(end|end-of-game|shootout-end)$/.test(p.kind)) return true;
  const mine = p.score[home] ?? 0, theirs = Math.max(0, ...Object.entries(p.score).flatMap(([id, n]) => (id === home ? [] : [n])));
  if (k === "baseball") return p.period >= PARTS[k] && (p.half === "bottom" ? mine > theirs || (ended(k, p) && mine !== theirs) : ended(k, p) && mine > theirs);
  return mine !== theirs && ((p.period >= PARTS[k] && ended(k, p)) || (k === "hockey" && p.period > PARTS[k]));
}
/** The start of the next thing after here, or null where there's none yet (the button's still there in the last at-bat of a game, or its going would say so; a tap stays put). */
export function next(k: Kind, plays: Play[], { i, go }: At): At | null {
  const j = plays.findIndex((p, n) => n > (go ?? i) && starts(k, p));
  return j < 0 ? null : startOf(k, j);
}
/** (A batter coming up is a line of its own, and gives nothing away. A play's line is how it went, so it isn't shown yet.) */
const startOf = (k: Kind, j: number): At => (k === "baseball" ? { i: j, go: null } : { i: j - 1, go: j });
/** One back: the start of the play that's just been. */
export function before(k: Kind, plays: Play[], { i, go }: At): At {
  const j = plays.findLastIndex((p, n) => n < (go ?? (k === "baseball" ? i : i + 1)) && starts(k, p));
  return j < 0 ? { i, go } : startOf(k, j);
}
/** What's on the button: the next thing they'll see. Null once the game's over. */
export function nextWords(k: Kind, plays: Play[], { i, go }: At, home: string): string | null {
  const p = plays[i];
  if (go !== null) return NEXT[k];
  if (done(k, p, home)) return null;
  if (!ended(k, p)) return NEXT[k];
  if (k === "baseball") return p.half === "top" ? `Bottom ${ord(p.period)}` : `Top ${ord(p.period + 1)}`;
  return p.period < PARTS[k] ? `${ord(p.period + 1)} ${PART[k]}` : k === "hockey" && p.period > PARTS[k] ? "Shootout" : "Overtime";
}
/** What the corner of their television says there. Hockey's counts down on television and up in what we're sent. */
export function tvSays(k: Kind, p: Play) {
  if (k === "baseball") return `${p.half === "bottom" ? "Bottom" : "Top"} ${ord(p.period)}`;
  const left = k === "hockey" ? (p.period > PARTS[k] ? 300 : 1200) - secsOf(p.clock) : null;
  return `${p.period > PARTS[k] ? "OT" : `${k === "hockey" ? "P" : "Q"}${p.period}`} ${left === null ? p.clock : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}`;
}
/** Where they'd be if they'd skipped every break since they last told us: the time that's gone by since then, run through the plays from there, with half a minute for each long wait. Never on into what only some games have
 *  (overtime, the bottom of the 9th): it stops before it whether there was one or not, so it says nothing. */
export function ifSkipped(k: Kind, plays: Play[], told: number, secs: number) {
  let i = told, left = secs;
  for (; i + 1 < plays.length; i++) {
    const p = plays[i + 1], wait = when(p) - when(plays[i]), took = wait >= WAIT ? SKIPS : wait;
    if (took > left || p.period > PARTS[k] || (k === "baseball" && p.period === PARTS[k] && p.half === "bottom")) break;
    left -= took;
  }
  return i;
}
/** What their television says, put in: the earliest it could be, since late is safe (a clock that hasn't moved across a break says the same on both sides of it). */
export function toBoard(k: Kind, plays: Play[], b: { part: number; clock: string | null; half?: "top" | "bottom"; outs?: number }): At {
  if (k === "baseball") {
    const on = (p: Play) => p.period * 10 + (p.half === "bottom" ? 5 : 0) + (p.spot?.sport === "baseball" ? p.spot.outs : 0), want = (b.part + 1) * 10 + (b.half === "bottom" ? 5 : 0) + (b.outs ?? 0);
    const j = plays.findIndex((p) => starts(k, p) && on(p) >= want);
    return j < 0 ? { i: plays.length - 1, go: null } : startOf(k, j);
  }
  const left = (p: Play) => (k === "hockey" ? 1200 - secsOf(p.clock) : secsOf(p.clock)), want = secsOf(b.clock);
  const last = plays.findLastIndex((p) => p.period < b.part + 1 || (p.period === b.part + 1 && left(p) >= want));
  const first = plays.findIndex((p, n) => n <= last && p.period === plays[Math.max(0, last)].period && left(p) === left(plays[Math.max(0, last)]));
  const j = Math.max(1, first);
  return starts(k, plays[j]) ? startOf(k, j) : { i: j, go: null };
}
