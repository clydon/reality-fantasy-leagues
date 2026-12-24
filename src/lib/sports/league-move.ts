import { moveWords } from "./game-glance";
import { lockTime } from "@/new/clock";

// Your move in a league, on its Schedule (screens/league-page.tsx MoveStrip): which one, and its words. The soonest to lock leads and its time
// comes first under it (docs/PLAN-games-due.md: what, by when, where). It was the first game's in the list, with no time, so an over/under
// locking Sunday morning stood behind a pick for Monday night. Pure: tests/league-move.test.js, scripts/dev-test/due-check-sports.js.

/** One of the league's moves, as Home lists them. */
export interface LeagueMoveIn {
  kind?: string;
  text: string;
  leagueName: string;
  deadline?: string | null;
}

export interface LeagueMove<M> {
  m: M;
  title: string;
  line: string;
  /** When it locks (ms), or null where nothing says. */
  at: number | null;
}

const atOf = (m: LeagueMoveIn) => (m.deadline ? Date.parse(m.deadline) : null);

export function leagueMove<M extends LeagueMoveIn>(moves: M[]): LeagueMove<M> | null {
  // A draft waiting on you holds everybody up: first. Then by the clock; one with no time last, in the list's order.
  const rank = (m: M) => (m.kind === "draftTurn" ? -Infinity : (atOf(m) ?? Infinity));
  const m = moves.reduce<M | null>((a, b) => (a && rank(a) <= rank(b) ? a : b), null);
  if (!m) return null;
  const at = atOf(m);
  // A count of anything but picks goes under it ("1 question"): after the move it broke the line wherever it wrapped (BACKLOG 254 j).
  const count = / \(([^)]+)\)$/.exec(m.text)?.[1] ?? null;
  const words = moveWords(m.text);
  const loose = count && words.endsWith(` · ${count}`) ? count : null;
  return {
    m,
    title: loose ? words.slice(0, -loose.length - 3) : words,
    // The time first: a truncation then cuts the game's name, never when it's due.
    line: [at === null ? null : `by ${lockTime(at)}`, loose, m.leagueName, moves.length > 1 ? `+${moves.length - 1} more` : null].filter(Boolean).join(" · "),
    at,
  };
}
