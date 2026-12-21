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

/** The header's two words: `where` (big) and `state` (small, beside its dot). */
export function headerWords(h: HeaderIn): { where: string; state: string } {
  // Before the start, both words are about the start: when it is, in the sport's word, and that it hasn't begun. Never "Live".
  const before = !h.started && !h.over;
  const startLine = h.startsAt ? `${StartWord(h.league)} ${timeOf(h.startsAt)}` : "Starts soon";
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
        : "Not started"
    : h.awayMs != null
      ? `Away ${Math.round(h.awayMs / 60_000)} min`
      : before
        ? "Not started"
        : h.clock.mode === "live"
          ? h.atEnd
            ? "Over"
            : "Live"
          : h.clock.mode === "synced" && !h.clock.running
            ? "Paused"
            : behind < 60_000 || behind >= 24 * 3_600_000
              ? "Your clock"
              : behind < 3_600_000
                ? `${Math.round(behind / 60_000)} min behind`
                : `${Math.floor(behind / 3_600_000)} h ${Math.round((behind % 3_600_000) / 60_000)} min behind`;
  return { where, state };
}
