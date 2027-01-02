import type { Bet, Castaway, LeagueState } from "./types";
import StateLogic from "./state-logic.js";
import { FINISHED_IT, plainWay, type Finish } from "./finished";

// Small pure helpers ported from public/app.js. These are view-layer derivations, not part of
// state-logic.js itself (they don't mutate state and aren't shared with the server), so they stay
// here rather than in the copied file -- matches the live app's own split between app.js helpers
// and shared/state-logic.js.

export function isBetSettled(bet: Bet): boolean {
  const preds = bet.predictions || [];
  return preds.length > 0 && preds.every((p) => p.correct !== null);
}

// Resolves a stored media URL (a castaway's photoUrl, a show's art_url, ...) into something usable
// as an <img src> from ANY route.
//
// Stored values are root-relative-without-the-slash ("photos/s51/ana.jpg") because the live app is a
// single page served at "/", where a relative URL happens to resolve correctly. This app has real
// routes, so the same value on /draft would resolve to /draft/photos/... and 404. Anything that
// already carries a scheme (or a protocol-relative //) or a leading slash is passed through
// untouched -- fields like League Settings' Photo URL accept arbitrary external URLs, and those must
// not be mangled.
export function publicMediaSrc(url: string | undefined | null): string | null {
  const raw = stripWikiRevisionSuffix((url || "").trim());
  if (!raw) return null;
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return raw;
  return raw.startsWith("/") ? raw : "/" + raw;
}

// A Fandom image address copied off a wiki page carries a revision suffix:
//
//   .../images/5/57/S51_aaliyah_t.png/revision/latest?cb=20260904163427
//
// which doesn't load from another site, while the canonical path above it does. The connector cuts
// this at import (db/wiki-sync.js's normalizePhotoUrl); this second copy covers the other way such a
// URL gets in -- someone pasting one into League Settings' Photo URL field, which is the obvious
// thing to do when you have a wiki page open. Scoped to wikia's own hosts so it can't mangle an
// unrelated URL that happens to contain "/revision/".
function stripWikiRevisionSuffix(raw: string): string {
  if (!/(^|\.)(wikia\.nocookie\.net|fandom\.com)\//i.test(raw)) return raw;
  const cut = raw.indexOf("/revision/");
  return cut === -1 ? raw : raw.slice(0, cut);
}

export type { Finish } from "./finished";

/** Knocked out of the game: they've left, and not by reaching the end (finishOf). A finalist or winner has an exit
 *  too (it's how placement is recorded), but showing them faded as "out" reads as a loss. */
export function isKnockedOut(state: LeagueState, c: Castaway): boolean {
  return c.status === "eliminated" && finishOf(state, c) === null;
}

/** Where somebody who's left waits to come back, in the show's words ("Redemption Island": the rulebook's, formats' wayBack), while they still
 *  could: null once they're back, out of it for good, or the season's over, and on a show where they just go home (docs/PLAN-returns.md). */
export function waitsAt(state: LeagueState, c: Castaway): string | null {
  const way = StateLogic.formatOf(state).wayBack;
  if (!way || !isKnockedOut(state, c) || StateLogic.seasonEnded(state)) return null;
  const out = StateLogic.StintLogic.at(state).exit(c)?.episode ?? 0;
  return state.episodes.some((e) => e.number >= out && (e.scoringEvents ?? []).some((x) => x.type === way.gone && x.castawayId === c.id)) ? null : way.place;
}

/** How someone finished when they left by reaching the end (BACKLOG 96: a winner and the finalists aren't "out"), by what the show's rules say its
 *  end-of-game exits mean, never by their words or a place: each winner (two can share it), a finalist, or somebody who was there when a season
 *  nobody wins ended (a crew's last charter crowns nobody). Null while in, or once knocked out. Null too for somebody cut partway through a final
 *  that goes on without them (The Challenge's runs over days): they're out of it, and one of its finalists once it's been won. */
export function finishOf(state: LeagueState, c: Castaway): Finish | null {
  if (c.status !== "eliminated") return null;
  const format = StateLogic.formatOf(state) as { endgameExitMethods?: string[]; winnerExitMethod?: string | null };
  if (!(format.endgameExitMethods ?? []).includes(c.exitMethod ?? "")) return null;
  if (format.winnerExitMethod == null) return "end";
  if (c.exitMethod === format.winnerExitMethod) return "won";
  return goesOnWithout(state, c) ? null : "final";
}

/** Whether the final goes on without a finalist who has left it: nobody has won yet, somebody's still in, and that isn't only because the night they
 *  left is still coming in (early results, or the season's last episode). */
function goesOnWithout(state: LeagueState, c: Castaway): boolean {
  if (StateLogic.seasonWinner(state) || !state.castaways.some((x) => x.status !== "eliminated")) return false;
  const ep = state.episodes?.find((e) => e.id === c.exitEpisodeId);
  if (!ep || StateLogic.resultsStage(ep) === "early") return false;
  return !(Number.isInteger(state.seasonEpisodes) && ep.number >= state.seasonEpisodes!);
}

/** The same, as the night they left tells it: somebody cut on one night of a final that was won on another was out that night, though they're one of
 *  the season's finalists since. For an episode's own page, strip box and reveal. */
export function finishThatNight(state: LeagueState, c: Castaway): Finish | null {
  const finish = finishOf(state, c);
  const winner = finish === "final" ? StateLogic.seasonWinner(state) : null;
  return winner && winner.exitEpisodeId !== c.exitEpisodeId ? null : finish;
}
/** Out, on the night they left. */
export const wentOutThatNight = (state: LeagueState, c: Castaway): boolean => c.status === "eliminated" && finishThatNight(state, c) === null;

/** Where someone finished, once they've left: everybody who won it 1st, however many share it; null on a show nobody wins, where there's no place. */
export function placeOf(state: LeagueState, c: Castaway): number | null {
  if (c.status !== "eliminated" || typeof c.placementOrder !== "number") return null;
  const { winnerExitMethod: winner } = StateLogic.formatOf(state) as { winnerExitMethod?: string | null };
  if (winner == null) return null;
  return c.exitMethod === winner ? 1 : state.castaways.length - c.placementOrder + 1;
}

/** What somebody was, on a show with secret roles, as the night they left told it: as it was known by then, never by anything recorded since (somebody
 *  recruited later, a role found out at the finale). Null while they're in; on a show that tells nobody's till it's won, until it has been; and where
 *  no role's recorded yet, since nothing's known then and "a Faithful" would be a guess. */
export function toldRole(state: LeagueState, c: Castaway): string | null {
  const roles = StateLogic.formatOf(state).roles;
  if (!roles || c.status !== "eliminated") return null;
  if (roles.told === "finale") return StateLogic.seasonWinner(state) ? StateLogic.roleOf(state, c.id) : null;
  const left = state.episodes.find((e) => e.id === c.exitEpisodeId);
  if (!left || !state.episodes.some((e) => e.number <= left.number && e.roles?.length)) return null;
  return StateLogic.roleOf(state, c.id, left.number);
}

/** How someone left, as the show says it. Having been there when a season nobody wins ended is a person's own: the show's name for it where it has
 *  several ("Stayed married"), plainly where it has only the one (a crew's is "Season Ends", which is the season's, not theirs). Null for a list's
 *  "Other", which is nobody's way of leaving: a screen says what it says where it isn't known ("Out", "went home"). */
export function exitWord(state: LeagueState, c: Castaway): string | null {
  if (finishOf(state, c) !== "end") return c.exitMethod && !/^other$/i.test(c.exitMethod) ? plainWay(c.exitMethod) : null;
  return ((StateLogic.formatOf(state).endgameExitMethods ?? []).length > 1 && c.exitMethod) || FINISHED_IT;
}
