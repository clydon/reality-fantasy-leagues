import { NextResponse } from "next/server";
import StateLogic from "@/lib/game/state-logic.js";
import Bots from "@/lib/game/bot-logic.js";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth, isUuid } from "@/lib/server/auth-helpers";
import { HttpError, withLeagueLock } from "@/lib/server/db";
import { gamesHere } from "@/lib/server/season-games";
import { undoLockFor } from "@/lib/game/watch-along";

// The episode-night strip's Lock in (docs/design-round/strip-night-spec.md; the user, 2026-11-18: "I made my picks, I'm about to
// watch"; a real lock since 2026-11-19). POST { episode }: you've started watching it, so your moves for it close in every game you
// play on this season, on any couch, as watching closes them (StateLogic.GhostLogic.lockIn, lateWindow; the move routes go by the
// window, own-pace-seats.ts lateMark). Only where it's open to you: a live or own-pace game, the episode aired, you one behind it.
// Catching up (2026-12-02), your week's moves close too (GhostLogic.applyAs), and a game at your own pace's computer players make
// theirs for it then (bot-logic.js readyFor), so the live card while you watch has their lineups.
// Lock in, Your moves' "Yes, I'm watching" and Watch along all send it. DELETE { episode } undoes it for a moment only (the toast's
// Undo, within UNDO_LOCK_MS of it): a mis-tap, not a change of heart mid-episode. { episode, unseen: true }, a start taken back later than that, for
// somebody nothing about the episode has reached (undoLockFor). Answers { leagues }: the games it changed.

async function askedOf(req: Request): Promise<{ n: number; unseen: boolean }> {
  const { episode, unseen } = (await req.json().catch(() => ({}))) as { episode?: unknown; unseen?: unknown };
  if (!Number.isInteger(episode) || (episode as number) < 1) throw new HttpError(400, "episode must be an episode number");
  return { n: episode as number, unseen: unseen === true };
}

export const POST = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n } = await askedOf(req);
  const { here } = await gamesHere(user, seasonId, null);
  const leagues: string[] = [];
  for (const h of here) {
    // Someone who sees results as they come in is never behind: nothing of theirs stays open past airtime.
    if (h.mark === null || h.mark !== n - 1) continue;
    // Catching up (a game at your own pace, a late joiner): their week is the one after their mark, open until they start
    // watching it or reveal it (GhostLogic.applyAs refuses a move once they've locked in).
    const catching = StateLogic.GhostLogic.isCatchingUp(h.state, h.playerId);
    // Only a game whose window is open on it is written (a save runs a league's after-write work, so none for nothing).
    if (!catching && StateLogic.GhostLogic.lateWindow(h.state, h.playerId, h.mark, Date.now())?.episode !== n) continue;
    if (catching && !StateLogic.GhostLogic.catchUpWeek(h.state, h.playerId, h.mark)) continue;
    let locked = false;
    await withLeagueLock(h.game.leagueId, (s) => {
      // Read on the league as it is now (its air times stamped by the lock), not the copy listed above.
      const at = new Date();
      if (h.mark !== n - 1) return;
      if (StateLogic.GhostLogic.isCatchingUp(s, h.playerId)) {
        if (StateLogic.GhostLogic.catchUpWeek(s, h.playerId, h.mark)?.episode !== n) return;
      } else if (StateLogic.GhostLogic.lateWindow(s, h.playerId, h.mark, at.getTime())?.episode !== n) return;
      // In a game that replaces as you go, a place they hadn't filled is filled as they start (StateLogic.AsYouGoLogic), so what they watch with is what counts.
      if (StateLogic.AsYouGoLogic.window(s, h.playerId, h.mark, at.getTime())?.after === n - 1) StateLogic.AsYouGoLogic.fillSeat(s, h.playerId, n - 1);
      locked = StateLogic.GhostLogic.lockIn(s, h.playerId, n, at.toISOString());
      // A game at your own pace: its computer players lock theirs in as you do (bot-logic.js readyFor), for the live card.
      if (locked && StateLogic.GhostLogic.ownPace(s)) Bots.readyFor(s, n);
    });
    if (locked) leagues.push(h.game.leagueId);
  }
  if (!leagues.length) throw new HttpError(409, `Nothing of yours is open for Episode ${n}`);
  return NextResponse.json({ leagues });
});

export const DELETE = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n, unseen } = await askedOf(req);
  const { here } = await gamesHere(user, seasonId, null);
  const now = Date.now();
  const leagues: string[] = [];
  for (const h of here) {
    if (!h.state.episodes?.find((e) => e.number === n)?.lockedIn?.[h.playerId]) continue;
    let undone = false;
    await withLeagueLock(h.game.leagueId, (s) => {
      undone = StateLogic.GhostLogic.unlockIn(s, h.playerId, n, now, undoLockFor({ mark: h.mark, episode: n, unseen }));
    });
    if (undone) leagues.push(h.game.leagueId);
  }
  if (!leagues.length) throw new HttpError(409, "Too late to undo: you said you're watching it");
  return NextResponse.json({ leagues });
});
