import { personName } from "./person-name";
import StateLogic from "@/lib/game/state-logic.js";
import { catchUpBots } from "./bots";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "./auth-helpers";
import { pool, HttpError, withLeagueLock } from "./db";
import { switchOn } from "./guard";
import { lateMark, revealAcrossGroup } from "./late-join";
import { markResultsSeen } from "./results-seen";
import { seatMark } from "./shared-seats";
import { notifyReveal } from "./push-events";
import { after } from "next/server";

// One member's "Reveal": they've now seen results through episode n in a league (StateLogic.SpoilerLogic). Forward
// only. Classic's results-seen route and the new design's reveal (season-episodes.ts: one reveal per episode for
// every game on the couch's season) both come through here, so the rules are the same:
//
// Linked leagues (league-groups.ts) play the same season, so one reveal is a reveal in all of them the member is
// in. And the conversation hears about it -- one "conor revealed episode 9" line in the shared chat -- so everyone
// knows who's caught up and what's safe to talk about; unless they don't share Where I am (step 15 part 3's What your
// couch sees: a reveal line says how far they are), when it says nothing.
//
// A late joiner catching up (StateLogic.GhostLogic) moves one episode per reveal -- the server holds that line too,
// so nothing (a stale tab, a double tap) can carry them past the week they've watched. `jump` is the one
// exception: their deliberate "jump to the latest episode". Their reveal says nothing in chat (the league can't see
// them). It does move their other linked leagues at the same mark: one catch-up per group (revealAcrossGroup,
// docs/PLAN-linked-late-join.md).
/**
 * What a seat at your own pace must do before it reveals anything, or null: choose where to start, pick its team (part 3a: or its
 * first episode would score nobody), or draft together with everyone (sync point 1). Said as "Pick your team" (markRevealed adds
 * "first"); the own-pace Reveal's one write (season-episodes.ts catchUpRevealMany) asks it of every game before writing any.
 */
export function paceRefusal(state: LeagueState, playerId: string): string | null {
  const late = StateLogic.GhostLogic.lateJoinOf(state, playerId);
  if (!late) return null;
  if (late.startEpisode === null) return "Choose where to start";
  if (StateLogic.GhostLogic.needsTeam(state, playerId)) return "Pick your team";
  if (StateLogic.GhostLogic.draftsTogether(state) && !StateLogic.GhostLogic.draftDone(state)) return "Draft together";
  return null;
}

/** The bell's rows for a reveal of `n` in these games and the ones linked to them, once the answer has gone (push-events.ts notifyReveal:
 *  how a game ended, the finale next, a night in its own words). One call a reveal, however many games it moves, so the rows go in by how
 *  much they matter across all of them (lane 7 part 12). Never before their reveal: it would say who won the show. `games`: each game
 *  that moved, with the mark before it (a game that had ended by then isn't told again). */
export function tellReveal(userId: string, games: ReadonlyMap<string, number>, n: number) {
  const leagueIds = [...games.keys()];
  if (!leagueIds.length) return;
  after(async () => {
    const { rows: mine } = await pool.query<{ id: string }>(
      `SELECT l.id FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2
        WHERE l.id = ANY($1::uuid[]) OR (l.group_id IS NOT NULL AND l.group_id IN (SELECT group_id FROM leagues WHERE id = ANY($1::uuid[])))`,
      [leagueIds, userId]
    );
    await notifyReveal(userId, mine.map((r) => r.id), n, games).catch((e) => console.error("[reveal] the bell:", e));
  });
}

/** `skip`: linked games the reveal mustn't carry into (the own-pace Reveal's games it couldn't read: catchUpRevealMany). `tell`: a reveal
 *  of several games adds this one (and its mark before) to its list for one tellReveal, in place of telling the bell alone. */
export async function markRevealed(user: SessionUser, leagueId: string, playerId: string | null, through: number, jump = false, skip: readonly string[] = [], tell?: Map<string, number>): Promise<void> {
  let n = through;
  const { rows } = await pool.query("SELECT results_seen_through FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, user.id]);
  const before: number | null = rows[0]?.results_seen_through ?? null;

  const { rows: leagueRows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId]);
  const current = leagueRows[0]?.state as LeagueState | undefined;
  const late = current && playerId ? StateLogic.GhostLogic.lateJoinOf(current, playerId) : null;
  if (late && current && playerId) {
    const why = paceRefusal(current, playerId);
    if (why || late.startEpisode === null) throw new HttpError(400, `${why ?? "Choose where to start"} first`);
    const latest = StateLogic.SpoilerLogic.latestWithResults(current);
    // Their mark here, else the episode before their start, or where the show has them (late-join.ts lateMark: the own-pace Reveal's
    // checks read the same one).
    const seen = await lateMark(user.id, leagueId, current, late.startEpisode, before);
    if (late.catchingUp) {
      if (jump) n = latest;
      // One at a time. An episode they've already passed here (a stale tab, a double tap) changes nothing, below.
      else if (n > seen + 1) throw new HttpError(400, `You're on episode ${seen + 1}: reveal that one first`);
    }
    if (n <= seen) return;
    await markResultsSeen(user.id, leagueId, n);
    // The seat's own state follows the lowest mark on it (a team two people share, step A10 part 4b: shared-seats.ts), so
    // one of them revealing never carries the other past what they've seen.
    const seat = (await seatMark(pool, leagueId, playerId, late.startEpisode - 1)) ?? n;
    await withLeagueLock(leagueId, async (s, client) => {
      StateLogic.GhostLogic.markCaughtUp(s, playerId, seat);
      const lj = StateLogic.GhostLogic.lateJoinOf(s, playerId);
      // Forward only: someone behind on the team never takes it back.
      if (lj && !((lj.seenThrough ?? -1) >= seat)) lj.seenThrough = seat;
      // A game at your own pace (docs/PLAN-own-pace-games.md): its computer players play each week up to this one on their own
      // copies, the moment the first person reveals it, so they're never ahead of or behind anyone.
      if (StateLogic.GhostLogic.ownPace(s)) await catchUpBots(client, leagueId, s, n);
    });
    await revealAcrossGroup(user.id, leagueId, seen, n, late.catchingUp && jump, skip);
    if (StateLogic.getPlayer(current, playerId)?.ghost) return;
  } else {
    await markResultsSeen(user.id, leagueId, n);
    // Their other linked leagues; one they're catching up in follows only when in step (late-join.ts).
    await revealAcrossGroup(user.id, leagueId, before, n, false, skip);
  }

  // Each of their games (this one and its linked games) says in the bell what they've now seen of it, once.
  if (n > (before ?? 0)) {
    if (tell) tell.set(leagueId, before ?? 0);
    else tellReveal(user.id, new Map([[leagueId, before ?? 0]]), n);
  }

  if (before !== null && n > before) {
    const name = personName(user);
    const what = n - before === 1 ? `episode ${n}` : `episodes ${before + 1}–${n}`;
    // In its couch's Chat, by somebody on that couch: a guest in the game (docs/PLAN-ways-in.md) is no part of its conversation, and says nothing in it.
    await pool.query(
      `INSERT INTO chat_messages (league_id, user_id, author_name, type, text) SELECT $1::uuid, $2::text, $3::text, 'reveal', $4::text WHERE ${switchOn("where", "$2")}
          AND EXISTS (SELECT 1 FROM leagues l WHERE l.id = $1::uuid AND (l.couch_id IS NULL OR EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = l.couch_id AND cm.user_id = $2::text)))`,
      [leagueId, user.id, name, `${name} revealed ${what}`]
    );
  }
}
