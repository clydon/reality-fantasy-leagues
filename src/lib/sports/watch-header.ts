// The watch along's header, its two words (src/new/sports/live-view.tsx): where the game is at your moment (big, "TIP-OFF 8:07 AM",
// "Q3 4:12", "Final") and what your clock is doing (small, "Live", "Paused", "12 min behind"). One rule, read by the header and
// tests/sports-watch-header.test.js: a game not begun says when it starts, in its sport's word, and never "Live" (the main session,
// 2026-12-21: "Live" under "STARTS 8:07 AM" before the start; a game that hasn't begun is given a live clock, the mode, not the game).
import { StartWord } from "./make-game";

export type HeaderIn = {
  league: string;
  /** Your clock on the game: none yet (Watch from), live, your own (running or paused), or snapped to a moment. */
  clock: { mode: "live" | "synced" | "snapped"; running?: boolean } | null;
  /** Looked away with the score hidden: the minutes away. */
  awayMs: number | null;
  /** ESPN's first answer is in. */
  asked: boolean;
  /** The game has begun (ESPN's status is past "pre"). */
  started: boolean;
  /** Over on ESPN (final, or its status "post"). */
  over: boolean;
  /** Over at your moment: you've seen its last play. */
  atEnd: boolean;
  startsAt: string | null;
  /** At the half live (ESPN's situation says so). */
  half: boolean;
  /** Where the game is at your moment, as the clock says it ("Q3 4:12", "Top 5th", "Halftime"), or null with nothing to say. */
  here: string | null;
  /** How far behind live your clock is (ms). */
  behindMs: number;
};

export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** How far behind a clock is ("20 min behind", "1 h 5 min behind"): the watch along's header and the game's page (behindSaid). */
export function behindFor(ms: number): string {
  const min = Math.round(ms / 60_000);
  return min < 60 ? `${min} min behind` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""} behind`;
}
/** What your own clock's doing, as its round button has it: two short lines ("12 min", "behind"), and an hour or more without its "min" ("1 h 41", "behind"), which the ring has no room for. */
export const ownLines = (state: string): string[] => state.replace(/( h \d+) min (?=behind$)/, "$1 ").split(/ (?=behind$|clock$)/);
/** And as it's said aloud, in whole words ("1 hour 41 minutes behind"). */
export const aloud = (state: string): string => state.replace(/(\d+) (h|min)\b/g, (_, n: string, unit: string) => `${n} ${unit === "h" ? "hour" : "minute"}${n === "1" ? "" : "s"}`);

/** How long ago a place may have been kept and its clock still be taken as running on (watch-from.tsx AWAY_MS: Welcome back asks after). */
const FRESH_MS = 15 * 60_000;

/** Where you are in a game you're behind in (place.ts Left), as its page says it: your moment, and how far behind while your clock runs
 *  ("At Q2 4:10, 20 min behind", "20 min behind", "At Q2 4:10"), or null with neither. Read off your clock alone, so a game over live
 *  says just what one still on does. */
export function behindSaid(p: { wall: number; moment: number | null; words?: string | null; running: boolean } | null, now = Date.now()): string | null {
  if (!p) return null;
  const ms = p.running && p.moment !== null && now - p.wall < FRESH_MS ? p.wall - p.moment : null;
  const far = ms !== null && ms >= 60_000 && ms < 24 * 3_600_000 ? behindFor(ms) : null;
  return [p.words ? `At ${p.words}` : null, far].filter(Boolean).join(", ") || null;
}

/** How a game ended, at its end on the watch along: "Bills won by 3", "Bills won by 3 in overtime", "Yankees won by 1 in 11 innings",
 *  "Tied 20–20". `periods`: how many were played, of the sport's `regulation`, in its word ("quarter", "inning"). */
export function endedSaid(sides: { short: string; score: number }[], g: { periods: number; regulation: number; word: string }): string {
  const [w, l] = [...sides].sort((a, b) => b.score - a.score);
  if (!w || !l) return "Final";
  if (w.score === l.score) return `Tied ${w.score}–${l.score}`;
  const more = g.periods > g.regulation ? (g.word === "inning" ? ` in ${g.periods} innings` : " in overtime") : "";
  return `${w.short} won by ${w.score - l.score}${more}`;
}

/** Where you are on your own clock: what your screen's clock says, and Halftime once the half's last play is in. That clock runs on toward the next play, so
 *  it's at 0:00 a moment before the kick that ends a half is seen: "Halftime, 7 7" stood over the field goal that made it 10 (December 24, 2026). `halfAt`:
 *  the period the half ends with, or null; `elapsed`: a clock that counts up. */
export const hereOnClock = (screen: string, last: { period: number; clock?: string | null }, halfAt: number | null, elapsed: boolean): string =>
  !elapsed && last.period === halfAt && /^0?0:00(\.0+)?$/.test(String(last.clock ?? "").trim()) ? "Halftime" : screen;

/** The header's two words: `where` (big) and `state` (small, beside its dot). */
export function headerWords(h: HeaderIn): { where: string; state: string } {
  // Before the start, both words are about the start: when it is, and in small what it is, in the sport's word ("1:05 AM", "Kickoff"). Never "Live". (It was "KICKOFF 1:05 AM" over "Not
  // started": three lines where the clock has two, so everything under it moved up as the game began.)
  const before = !h.started && !h.over;
  const startLine = h.startsAt ? timeOf(h.startsAt) : "Starts soon";
  const startWord = h.startsAt ? StartWord(h.league) : "";
  const where = !h.clock
    ? h.over
      ? "Final"
      : h.started
        ? "On now"
        : startLine
    : h.awayMs != null
      ? "Hidden"
      : !h.asked
        ? ""
        : h.atEnd
          ? "Final"
          : before
            ? startLine
            : h.half
              ? "Halftime"
              : (h.here ?? "Starting");
  const behind = h.behindMs;
  const state = !h.clock
    ? h.over
      ? "Not watched"
      : h.started
        ? "Live"
        : startWord
    : h.awayMs != null
      ? `Away ${Math.round(h.awayMs / 60_000)} min`
      : before
        ? // Said only once ESPN has answered: a game in its 1st quarter read as not begun for the first moment of every visit.
          h.asked
          ? startWord
          : ""
        : // Seen to its end, nobody's behind on it, whatever clock got them there.
          h.atEnd
          ? "Over"
          : h.clock.mode === "live"
            ? "Live"
            : h.clock.mode === "synced" && !h.clock.running
              ? "Paused"
              : behind < 60_000 || behind >= 24 * 3_600_000
                ? "Your clock"
                : behindFor(behind);
  return { where, state };
}
