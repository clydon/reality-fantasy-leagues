import type { Home, HomeShow, Move } from "../data";

// My moves by when they're due, and the show each is on. Pure: tests/hub-due.test.js.

/** The show a move is for (a league on one of your shows), if any. */
export function showOfMove(home: Home, m: Move): HomeShow | undefined {
  return home.shows.find((s) => s.games.some((g) => g.leagueId === m.leagueId));
}

/** Someone's waiting on these now (a draft to start, a draft turn), so they come before any deadline (action-items.js NOW_KINDS). */
const NOW = new Set(["draftStart", "draftTurn", "blindDraft"]);
/** Soonest deadline first, the ones without one after. */
export function movesByDue(moves: Move[]) {
  const at = (m: Move) => (NOW.has(m.kind) ? -Infinity : m.deadline ? Date.parse(m.deadline) : Infinity);
  return [...moves].sort((a, b) => (at(a) === at(b) ? 0 : at(a) < at(b) ? -1 : 1));
}
