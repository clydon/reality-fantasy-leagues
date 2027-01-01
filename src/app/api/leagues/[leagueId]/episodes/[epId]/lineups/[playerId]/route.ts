import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { apiRoute, saved } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { withLeagueLock, HttpError } from "@/lib/server/db";
import { sportLineup } from "@/lib/sports/lineup-due";
import { catchingUpMark } from "@/lib/server/late-join";
import { lateMark } from "@/lib/server/own-pace-seats";
import { forPlayerChange } from "@/lib/server/change-log";
import { cameLate, lateMoment, tapOn, tooLate } from "@/lib/server/late-pick";

// Active Roster only: set which of a player's castaways are ACTIVE for this episode (and, set without spoilers, its backups). A member sets
// their own; the commissioner can set anyone's, same shape as the bet-prediction and pick'em routes.
//
// Returns a real 400 with the reason on an invalid lineup (too many, not yours, episode locked)
// rather than silently no-opping the way most mutators here do -- a lineup the player thinks they
// set but didn't would quietly cost them points, so it has to fail loudly.
//
// `captainId` (docs/PLAN-start-a-game-gpt.md step A9 part 2, a game with a captain: its spec's score.captain): one of the
// lineup's starters, whose points multiply, or null for your first pick who's in it; left out, whoever you last named goes on being
// it. Set with the lineup it's one of and locked with it (ActiveRosterLogic.validateCaptain).
export const PUT = apiRoute(
  async (req, { params }: { params: Promise<{ leagueId: string; epId: string; playerId: string }> }) => {
    const { leagueId, epId, playerId } = await params;
    const { user, membership } = await requireLeagueRole(req, leagueId, "member");
    const body = (await req.json().catch(() => ({}))) as { castawayIds?: string[]; captainId?: string | null; blind?: boolean; backups?: string[]; tapped?: unknown; wall?: unknown; moved?: unknown };
    if (!Array.isArray(body.castawayIds)) throw new HttpError(400, "castawayIds required");
    // Set without spoilers (E3, the user 2026-12-08): a seat behind sets the lineup open ahead of its locked week from the team as it
    // has seen it. Someone who has since left is kept (they score nothing, or the bench fills the spot where the game does); someone
    // already replaced off the team is quietly left out (naming them would give it away); and it answers nothing but ok.
    const blind = body.blind === true;
    const chosen = body.castawayIds;
    // Its backups (the user, 2026-12-08): the bench in the order they'd come in for a starter gone before the episode (engine:
    // ActiveRosterLogic.withBackups). Only with a lineup set without spoilers; any other lineup takes them away.
    const backups = blind && Array.isArray(body.backups) ? body.backups.filter((id): id is string => typeof id === "string" && !chosen.includes(id)) : null;
    let castawayIds = body.castawayIds;
    const naming = Object.prototype.hasOwnProperty.call(body, "captainId");
    const captainId = naming ? body.captainId ?? null : undefined;
    if (naming && captainId !== null && typeof captainId !== "string") throw new HttpError(400, "captainId is a castaway's id, or null");
    // Settings Round 3b (166): whoever runs the game, a Helper too, can set a lineup someone forgot; logged as theirs.
    if (membership.role !== "commissioner" && membership.role !== "admin" && playerId !== membership.playerId) {
      throw new HttpError(403, "You can only set your own lineup");
    }

    // `at`: judged as of then, one tapped in time that came late (late-pick.ts); else as it is now.
    const problemIn = (v: LeagueState, at?: number) =>
      StateLogic.ActiveRosterLogic.validateLineup(v, epId, playerId, castawayIds, at) ??
      (naming && !blind ? StateLogic.ActiveRosterLogic.validateCaptain(v, epId, playerId, captainId ?? null, castawayIds, at) : null);
    const write = (v: LeagueState, at?: number) => {
      StateLogic.setActiveRosterLineup(v, epId, playerId, castawayIds, at);
      // The choice as made without spoilers, for that sheet to show back as it was chosen (who was left out tells nothing); a lineup
      // set any other way drops it. Read by game-view.ts blindLineupOf only; the game scores the lineup above.
      const ep = (v.episodes ?? []).find((e) => e.id === epId) as (LeagueState["episodes"][number] & { lineupsBlind?: Record<string, string[]> }) | undefined;
      if (ep) {
        if (blind) ep.lineupsBlind = { ...(ep.lineupsBlind ?? {}), [playerId]: chosen };
        else if (ep.lineupsBlind && playerId in ep.lineupsBlind) delete ep.lineupsBlind[playerId];
      }
      StateLogic.ActiveRosterLogic.setBackups(v, epId, playerId, backups, chosen.length);
      // Chosen without spoilers it's kept as it was tapped, never refused: why it couldn't be them would say who has left since (captainFor goes to the next).
      if (naming && blind && ep) ep.captains = { ...(ep.captains ?? {}), [playerId]: captainId ?? null };
      else if (naming) StateLogic.setActiveRosterCaptain(v, epId, playerId, captainId ?? null, at);
    };
    let cameAt: number | null = null;
    await withLeagueLock(leagueId, async (s) => {
      if (blind) castawayIds = castawayIds.filter((id) => (StateLogic.Core.getCastaway(s, id)?.ownerIds ?? []).includes(playerId));
      // A late joiner catching up (StateLogic.GhostLogic): their week, as they see the league.
      // Not a sport's week past theirs: rule 2 locks it at the real starts for everyone, so it's set on the game as it stands (lane 6
      // part 57; only their own week was open, so a week starting before they'd shown the last couldn't be set at all).
      const seat = await catchingUpMark(leagueId, s, playerId);
      const n = s.episodes.find((e) => e.id === epId)?.number ?? 0;
      const caught = seat !== null && sportLineup(s) && n > seat + 1 ? null : seat;
      // Someone playing at their own pace (docs/PLAN-own-pace-games.md): the aired episode, until they've watched it.
      const late = caught === null ? await lateMark(leagueId, s, playerId, epId) : null;
      const mark = caught ?? late;
      let problem =
        mark === null
          ? problemIn(s)
          : StateLogic.GhostLogic.applyAs(s, playerId, mark, epId, (v) => {
              const p = problemIn(v);
              if (p) return p;
              write(v);
              return null;
            }, { late: late !== null });
      if (problem && mark === null && playerId === membership.playerId) {
        // Sent again because its answer was lost on the way: it's in already.
        const ep = s.episodes.find((e) => e.id === epId) as { lineups?: Record<string, string[]>; captains?: Record<string, string | null> } | undefined;
        if (JSON.stringify(ep?.lineups?.[playerId]) === JSON.stringify(castawayIds) && (!naming || (ep?.captains?.[playerId] ?? null) === (captainId ?? null))) return;
        // Tapped before it locked, with no signal: as of then.
        const at = StateLogic.ActiveRosterLogic.isLineupLocked(s, epId) || StateLogic.gameOf(s).closes === "game" ? await lateMoment(user.id, tapOn(req, body)) : null;
        if (at !== null && !problemIn(s, at)) [problem, cameAt] = [null, at];
        else if (tooLate(body.tapped)) problem = tooLate(body.tapped);
      }
      if (problem) throw new HttpError(400, problem);
      if (mark === null) write(s, cameAt ?? undefined);
    }, forPlayerChange(user.id, membership.playerId, playerId, "lineup", (name) => `Set ${name}'s lineup`, { kind: "lineup", episodeId: epId }));
    if (cameAt !== null) await cameLate(user.id, leagueId);
    return saved(req);
  }
);
