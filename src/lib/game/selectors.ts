import type { Bet, Castaway, LeagueState } from "./types";
import StateLogic from "./state-logic.js";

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

/** Knocked out of the game: eliminated, but not by reaching the end. A finalist or winner has an exit
 *  too (it's how placement is recorded), but showing them faded as "out" reads as a loss. */
export function isKnockedOut(state: LeagueState, c: Castaway): boolean {
  return c.status === "eliminated" && !StateLogic.formatOf(state).endgameExitMethods.includes(c.exitMethod ?? "");
}

/** Where somebody who's left waits to come back, in the show's words ("Redemption Island": the rulebook's, formats' wayBack), while they still
 *  could: null once they're back, out of it for good, or the season's over, and on a show where they just go home (docs/PLAN-returns.md). */
export function waitsAt(state: LeagueState, c: Castaway): string | null {
  const way = StateLogic.formatOf(state).wayBack;
  if (!way || !isKnockedOut(state, c) || StateLogic.seasonEnded(state)) return null;
  const out = StateLogic.StintLogic.at(state).exit(c)?.episode ?? 0;
  return state.episodes.some((e) => e.number >= out && (e.scoringEvents ?? []).some((x) => x.type === way.gone && x.castawayId === c.id)) ? null : way.place;
}

/** How someone finished when they left by reaching the end (BACKLOG 96: a winner and the finalists aren't "out"): the winner
 *  ("won", the format's winner exit) or a finalist ("final", any other end-of-game exit); null while in, or once knocked out. */
export function finishOf(state: LeagueState, c: Castaway): "won" | "final" | null {
  if (c.status !== "eliminated") return null;
  const format = StateLogic.formatOf(state) as { endgameExitMethods?: string[]; winnerExitMethod?: string | null };
  if (!(format.endgameExitMethods ?? []).includes(c.exitMethod ?? "")) return null;
  return format.winnerExitMethod && c.exitMethod === format.winnerExitMethod ? "won" : "final";
}
