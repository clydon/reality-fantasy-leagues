import { moveWords } from "./game-glance";
import { lockTime } from "@/new/clock";

// Your move in a league, on its Schedule (screens/league-page.tsx MoveStrip): which one, and its words, the app's one wording for a move
// (docs/design-round/games-due-spec.md): what you do, then quiet, which game, by when, how many after it. The soonest to lock leads
// (docs/PLAN-games-due.md): it was the first game's in the list, with no time, so an over/under locking Sunday morning stood behind a pick for
// Monday night. Pure: tests/sports-due.test.js, scripts/dev-test/due-check-sports.js.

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

/** `next`: its game's own next start, for a move with no time of its own (a turn in a draft is wanted by its game's); `name`: its game as the page
 *  names it. */
export function leagueMove<M extends LeagueMoveIn>(moves: M[], o: { next?: (m: M) => string | null; name?: (m: M) => string } = {}): LeagueMove<M> | null {
  const atOf = (m: M) => {
    const by = m.deadline ?? o.next?.(m) ?? null;
    return by ? Date.parse(by) : null;
  };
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
    line: [o.name?.(m) ?? m.leagueName, loose, at === null ? null : `by ${lockTime(at)}`, moves.length > 1 ? `then ${moves.length - 1} more` : null].filter(Boolean).join(" · "),
    at,
  };
}
