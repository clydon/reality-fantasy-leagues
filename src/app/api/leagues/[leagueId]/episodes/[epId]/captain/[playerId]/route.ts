import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { apiRoute, stateResponse } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { withLeagueLock, HttpError } from "@/lib/server/db";
import { catchingUpMark } from "@/lib/server/late-join";
import { lateMark } from "@/lib/server/own-pace-seats";
import { forPlayerChange } from "@/lib/server/change-log";

// BACKLOG 471 (13): name a captain in a game with no lineups, a sport's draft whose whole team counts (the Game-night draft): anyone
// on your team for the episode, whose points multiply (the spec's score.captain), until the episode locks at its game's start
// (ActiveRosterLogic.validateCaptain). Nobody named, the game counts your first pick (captainFor). A lineup's captain is named with its
// lineup (the lineups route). A member names their own; whoever runs the game anyone's, logged as theirs. Refused with the reason.
export const PUT = apiRoute(
  async (req, { params }: { params: Promise<{ leagueId: string; epId: string; playerId: string }> }) => {
    const { leagueId, epId, playerId } = await params;
    const { user, membership } = await requireLeagueRole(req, leagueId, "member");
    const body = (await req.json().catch(() => ({}))) as { captainId?: unknown };
    const captainId = body.captainId ?? null;
    if (captainId !== null && typeof captainId !== "string") throw new HttpError(400, "captainId is a castaway's id, or null");
    if (membership.role !== "commissioner" && membership.role !== "admin" && playerId !== membership.playerId) {
      throw new HttpError(403, "You can only name your own captain");
    }
    const problemIn = (v: LeagueState) =>
      StateLogic.StatsLogic.wholeTeam(v) ? StateLogic.ActiveRosterLogic.validateCaptain(v, epId, playerId, captainId) : "This game's captain is named with its lineup";
    const state = await withLeagueLock(leagueId, async (s) => {
      // A late joiner catching up, or someone at their own pace: their episode, as they see the league (the lineups route's way).
      const caught = await catchingUpMark(leagueId, s, playerId);
      const late = caught === null ? await lateMark(leagueId, s, playerId, epId) : null;
      const mark = caught ?? late;
      const problem =
        mark === null
          ? problemIn(s)
          : StateLogic.GhostLogic.applyAs(s, playerId, mark, epId, (v) => {
              const p = problemIn(v);
              if (p) return p;
              StateLogic.setActiveRosterCaptain(v, epId, playerId, captainId);
              return null;
            }, { late: late !== null });
      if (problem) throw new HttpError(400, problem);
      if (mark === null) StateLogic.setActiveRosterCaptain(s, epId, playerId, captainId);
    }, forPlayerChange(user.id, membership.playerId, playerId, "lineup", (name) => `Named ${name}'s captain`, { kind: "lineup", episodeId: epId }));
    return stateResponse(req, state);
  }
);
