import type { Home, HomeShow, Move } from "../data";

// Which show Home's hero is (hub/sections.tsx UpNext), apart from its drawing so tests/next-show.test.js can hold it to its rule.

/** The show a move is for (a league on one of your shows), if any. */
export function showOfMove(home: Home, m: Move): HomeShow | undefined {
  return home.shows.find((s) => s.games.some((g) => g.leagueId === m.leagueId));
}

/** Moves in the order they're due: soonest deadline first, the ones without one after. */
/** Someone's waiting on these now (a draft to start, a draft turn), so they come before any deadline (action-items.js NOW_KINDS). */
const NOW = new Set(["draftStart", "draftTurn", "blindDraft"]);
export function movesByDue(moves: Move[]) {
  const at = (m: Move) => (NOW.has(m.kind) ? -Infinity : m.deadline ? Date.parse(m.deadline) : Infinity);
  return [...moves].sort((a, b) => (at(a) === at(b) ? 0 : at(a) < at(b) ? -1 : 1));
}

/** The shows whose results are in past where you are, the newest episode first. */
export const revealing = (home: Home) => home.shows.filter((s) => s.results?.reveal).sort((a, b) => b.results.reveal!.episode - a.results.reveal!.episode);

/**
 * The show to put up next, needs-you first: results in to reveal, then the show your soonest move is for, then the one
 * on now, then the soonest to air. A streaming drop never takes its countdown (step 14, the mock's heroPick): its home is the
 * rail; only something it needs of you puts it here.
 */
export function nextShow(home: Home, now: number = Date.now()): HomeShow | null {
  // Shows keep the hero (Home's piece, the user 2026-12-19): a sport's reveal, move or game never takes it from a show; a sport leads
  // only when no show has anything to put up (someone who follows only sports).
  return heroOf(home, (s) => s.show.kind !== "sport", now) ?? heroOf(home, (s) => s.show.kind === "sport", now);
}

/** A show you play on: a game of yours on it that can still move for you, not over and not one you're out of (action-items.js playsOn).
 *  One with only finished games is a show you follow. */
const playsOnShow = (s: HomeShow) => s.games.some((g) => !!g.yourRole && !g.archived && g.plays !== false);
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** Home's round (docs/design-round/home-intent.md, "The hero's rule"): a show on air now, then results to reveal, then the show your
 *  soonest move is for, then the soonest airing: of the shows you play on and any that airs today, else of the rest (lane 7 part 13,
 *  the main session, 2026-12-21: riley, who plays Survivor on Wednesday, had an empty Traitors plate all week for following it on
 *  Tuesday, and never a word of their games). */
function heroOf(home: Home, may: (s: HomeShow) => boolean, now: number): HomeShow | null {
  const on = home.shows.filter((s) => may(s) && s.upNext?.airAt && s.release !== "binge");
  const live = on.find((s) => s.upNext!.live && (s.following || s.games.length));
  if (live) return live;
  const reveal = revealing(home).filter(may)[0];
  if (reveal) return reveal;
  for (const m of movesByDue(home.moves)) {
    const s = showOfMove(home, m);
    if (s && may(s)) return s;
  }
  const airs = (s: HomeShow) => Date.parse(s.upNext!.airAt!);
  const first = (s: HomeShow) => playsOnShow(s) || sameDay(airs(s), now);
  on.sort((a, b) => Number(b.upNext!.live) - Number(a.upNext!.live) || Number(first(b)) - Number(first(a)) || airs(a) - airs(b));
  return on[0] ?? null;
}
