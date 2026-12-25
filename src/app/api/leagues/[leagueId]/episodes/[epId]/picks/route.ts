import StateLogic from "@/lib/game/state-logic.js";
import { apiRoute, saved } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { withLeagueLock, HttpError } from "@/lib/server/db";
import { catchingUpMark } from "@/lib/server/late-join";
import { lateMark } from "@/lib/server/own-pace-seats";
import { forPlayerChange } from "@/lib/server/change-log";
import { seenThrough } from "@/lib/server/guard";
import { cameLate, lateMoment, tapOn, tooLate } from "@/lib/server/late-pick";
import { leagueSeason } from "@/lib/server/push-events";
import { NextResponse } from "next/server";

// Pick'em only: sets (or replaces) the caller's own weekly pick for this episode. Same
// self-or-commissioner permission shape as the classic-draft bet-prediction routes this is
// modeled on (POST .../bets/:betId/predictions) -- any member can submit their own pick,
// commissioner/super-admin can submit on anyone's behalf. Business-rule validation (castaway
// still active, no repeat of the immediately-previous episode's pick) lives in
// StateLogic.setPickEmPick and silently no-ops rather than erroring, matching this repo's
// existing convention (e.g. drafting an already-owned castaway is also a silent no-op) -- the
// frontend is expected to not offer the invalid options in the first place.
//
// A pool's second pick (step A10 part 2, a pool with get.second): `second: true` sets it, beside a first already made.
// C5: a game picking several each episode (get.each): `castawayIds` sets the whole pick at once (in order); a lone `castawayId`
// adds one while the pick has room.
export const PUT = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string; epId: string }> }) => {
  const { leagueId, epId } = await params;
  const { user, membership } = await requireLeagueRole(req, leagueId, "member");
  const body = (await req.json().catch(() => ({}))) as { playerId?: string; castawayId?: string; castawayIds?: unknown; second?: boolean; blind?: boolean; backups?: unknown; tapped?: unknown; wall?: unknown; moved?: unknown };
  const { playerId, second } = body;
  const ids = Array.isArray(body.castawayIds) && body.castawayIds.length && body.castawayIds.every((x) => typeof x === "string") ? (body.castawayIds as string[]) : null;
  const castawayId = ids ? ids[0] : body.castawayId;
  const opts = second === true ? { second: true } : ids ? { picks: ids } : undefined;
  // Settings Round 3b (166): whoever runs the game, a Helper too, can set a move someone forgot; logged as theirs.
  if (membership.role !== "commissioner" && membership.role !== "admin" && playerId !== membership.playerId) {
    throw new HttpError(403, "You can only set your own pick");
  }
  if (!playerId || !castawayId) throw new HttpError(400, "playerId and castawayId (or castawayIds) required");

  // Picked without spoilers (E3's Survival pool, the user 2026-12-09): a seat behind in a game played together picks the episode open
  // ahead of the week it's on, from who it has seen still in, with backups in order (the first still in at the episode's start
  // stands: PickEmLogic.standing). Checked against the seat's own view, never the game as it stands (refusing someone who has gone
  // home since would give it away), and it answers nothing but ok. Only your own pick; only before the episode locks.
  if (body.blind === true) {
    if (playerId !== membership.playerId) throw new HttpError(403, "You can only pick your own without spoilers");
    const backups = Array.isArray(body.backups) ? body.backups.filter((id): id is string => typeof id === "string") : [];
    const { seasonId } = await leagueSeason(leagueId);
    const seen = seasonId ? await seenThrough(user.id, seasonId) : 0;
    await withLeagueLock(leagueId, async (s) => {
      if (StateLogic.ActiveRosterLogic.isLineupLocked(s, epId)) throw new HttpError(400, "This episode has started -- picks are locked");
      const view = StateLogic.GhostLogic.viewFor(s, playerId, Number.isFinite(seen) ? seen : null);
      const el = StateLogic.pickEmEligibility(view, epId, playerId);
      if (el.out != null) throw new HttpError(400, "You're out of this game");
      if (!el.available.includes(castawayId)) throw new HttpError(400, "Pick someone still in as far as you've watched");
      StateLogic.PickEmLogic.setBlind(s, epId, playerId, castawayId, backups.filter((id) => el.available.includes(id)));
    }, forPlayerChange(user.id, membership.playerId, playerId, "pick", (name) => `Made ${name}'s pick`, { kind: "pick", episodeId: epId }));
    return NextResponse.json({ ok: true });
  }

  let cameAt: number | null = null;
  await withLeagueLock(leagueId, async (s) => {
    // A late joiner catching up (StateLogic.GhostLogic): their week, as they see the league.
    const caught = await catchingUpMark(leagueId, s, playerId);
    // Someone playing at their own pace (docs/PLAN-own-pace-games.md): the aired episode, until they've watched it.
    const late = caught === null ? await lateMark(leagueId, s, playerId, epId) : null;
    const mark = caught ?? late;
    if (mark === null) {
      // Played together, a pick locks when its episode starts: refused, and said (E3: a pick an hour after airtime was answered 200
      // and quietly dropped). Only the lock is said: a rule the page never offers (someone gone, a repeat, out of the pool) stays
      // the engine's silent no-op, since saying "you're out" to a seat behind would spoil it.
      if (StateLogic.ActiveRosterLogic.isLineupLocked(s, epId)) {
        // Tapped before it locked, with no signal (late-pick.ts): as of then; one sent again because its answer was lost is in already.
        const mine = playerId === membership.playerId;
        const had = s.episodes.find((e) => e.id === epId)?.picks?.find((p) => p.playerId === playerId) as { castawayId?: string; more?: string[]; second?: string } | undefined;
        if (mine && had && (second === true ? had.second === castawayId : JSON.stringify([had.castawayId, ...(had.more ?? [])]) === JSON.stringify(ids ?? [castawayId]))) return;
        const at = mine ? await lateMoment(user.id, tapOn(req, body)) : null;
        if (at === null || StateLogic.ActiveRosterLogic.isLineupLocked(s, epId, at)) throw new HttpError(400, (mine && tooLate(body.tapped)) || "This episode has started -- picks are locked");
        cameAt = at;
      }
      return StateLogic.setPickEmPick(s, epId, playerId, castawayId, cameAt === null ? opts : { ...opts, now: cameAt });
    }
    const problem = StateLogic.GhostLogic.applyAs(s, playerId, mark, epId, (v) => StateLogic.setPickEmPick(v, epId, playerId, castawayId, opts), { late: late !== null });
    if (problem) throw new HttpError(400, problem);
  }, forPlayerChange(user.id, membership.playerId, playerId ?? "", "pick", (name) => (second === true ? `Made ${name}'s second pick` : `Made ${name}'s pick`), { kind: "pick", episodeId: epId }));
  if (cameAt !== null) await cameLate(user.id, leagueId);
  return saved(req);
});
