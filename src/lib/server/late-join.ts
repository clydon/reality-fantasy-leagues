import StateLogic from "@/lib/game/state-logic.js";
import { catchUpBots } from "./bots";
import type { LeagueState } from "@/lib/game/types";
import { pool, HttpError, withLeagueLock } from "./db";
import { groupLeagueIds, groupOrder } from "./league-groups";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { leagueState, leagueStates, statesAt } from "./league-states";
import { markResultsSeen, resultsSeenThrough } from "./results-seen";
import { leftOutOfBroadcasts } from "./push-targets";
import { seatMark } from "./shared-seats";

// Late joiners' server half (StateLogic.GhostLogic, docs/PLAN-late-joiners.md).

/**
 * When this player is a late joiner still catching up, their spoiler mark: the episode their week
 * comes after. Null for everyone else, whose moves follow the league's ordinary rules.
 */
export async function catchingUpMark(leagueId: string, state: LeagueState, playerId: string | null | undefined): Promise<number | null> {
  if (!playerId || !StateLogic.GhostLogic.isCatchingUp(state, playerId)) return null;
  const late = StateLogic.GhostLogic.lateJoinOf(state, playerId);
  if (!late || late.startEpisode === null) throw new HttpError(400, "Choose where to start first");
  // A team two people share (step A10 part 4b): the lowest of their marks, so neither is carried past what they've seen.
  const mark = (await seatMark(pool, leagueId, playerId, late.startEpisode - 1)) ?? late.startEpisode - 1;
  // A team sport's own pace (step 2.6): never behind the floor the seat was moved to, in the write's own transaction (sport-pace.ts),
  // which this read, outside it, doesn't see yet.
  const floor = StateLogic.GhostLogic.paceTarget(state);
  return floor !== null && (late.seenThrough ?? -1) >= floor ? Math.max(mark, floor) : mark;
}

/**
 * A late joiner's mark on a game as a reveal reads it: their own (`marked`, their membership's), else the episode before their start;
 * in a game at its own pace, where the show has them when that's earlier (one made before it aired gives nobody a mark of their own:
 * GhostLogic.settlePace makes its seats late joiners at its first results, so the episodes before its start are theirs to reveal
 * first). markRevealed, the own-pace Reveal's checks before it (season-episodes.ts) and a linked game's reveal (revealAcrossGroup) all
 * read this one, so a check never passes what the write then refuses, nor skips a game the write would move (the second review,
 * 2026-12-18). A start must be chosen first (reveal.ts paceRefusal).
 */
export async function lateMark(userId: string, leagueId: string, state: LeagueState, startEpisode: number, marked: number | null | undefined): Promise<number> {
  if (Number.isInteger(marked) || !StateLogic.GhostLogic.ownPace(state)) return lateMarkOf(state, startEpisode, marked, null);
  const { rows } = await pool.query(
    `SELECT f.seen_through FROM leagues l ${LEAGUE_SEASON_JOIN} JOIN show_follows f ON f.season_id = ss.id AND f.user_id = $2 WHERE l.id = $1`,
    [leagueId, userId]
  );
  return lateMarkOf(state, startEpisode, marked, rows[0]?.seen_through);
}

/** lateMark's rule, given where the show has them (`show`, their follow's mark: null when they have none). */
export function lateMarkOf(state: LeagueState, startEpisode: number, marked: number | null | undefined, show: number | null | undefined): number {
  if (Number.isInteger(marked)) return marked as number;
  return StateLogic.GhostLogic.ownPace(state) && Number.isInteger(show) ? Math.min(startEpisode - 1, show as number) : startEpisode - 1;
}

/** For the moves a late joiner sits out until they've caught up (side bets, finale predictions). */
export function refuseWhileCatchingUp(state: LeagueState, playerId: string | null | undefined, what: string) {
  if (playerId && StateLogic.GhostLogic.isCatchingUp(state, playerId)) {
    throw new HttpError(403, `${what} open once you've caught up`);
  }
}

/**
 * Linked leagues (league-groups.ts) share one reveal, and a late joiner's leagues in one group share
 * one catch-up (docs/PLAN-linked-late-join.md): how far someone has watched is a fact about them and
 * the season, not about a league. After this person's reveal in `fromLeagueId` moved their mark from
 * `prev` to `n`, the same reveal in every other linked league they're in, by carriedTo's rule; never one in `skip` (a game the
 * own-pace Reveal couldn't read: it would move its mark, then break on its state, the final review's finding 4).
 */
export async function revealAcrossGroup(userId: string, fromLeagueId: string, prev: number | null, n: number, jump: boolean, skip: readonly string[] = []) {
  const ids = (await groupLeagueIds(fromLeagueId)).filter((id) => id !== fromLeagueId && !skip.includes(id));
  if (!ids.length) return;
  const { rows } = await pool.query(
    "SELECT l.id, l.state, m.player_id, m.results_seen_through FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.id = ANY($2::uuid[])",
    [userId, ids]
  );
  for (const r of rows) {
    const id = r.id as string;
    const playerId = r.player_id as string | null;
    const late = playerId ? StateLogic.GhostLogic.lateJoinOf(r.state, playerId) : null;
    const seen = late?.catchingUp && Number.isInteger(late.startEpisode) ? await lateMark(userId, id, r.state, late.startEpisode as number, r.results_seen_through) : null;
    const to = carriedTo(r.state, playerId, r.results_seen_through, seen, prev, n, jump);
    if (to === null) continue;
    await markResultsSeen(userId, id, to);
    if (seen === null || !playerId || !late) continue;
    // As markRevealed: the seat follows the lowest mark on it (a team two people share), forward only.
    const seat = (await seatMark(pool, id, playerId, (late.startEpisode as number) - 1)) ?? to;
    await withLeagueLock(id, async (s, client) => {
      StateLogic.GhostLogic.markCaughtUp(s, playerId, seat);
      const lj = StateLogic.GhostLogic.lateJoinOf(s, playerId);
      if (lj && !((lj.seenThrough ?? -1) >= seat)) lj.seenThrough = seat;
      // Its computer players keep pace with whoever reveals first, here as in its own reveal (found 2026-11-13: a game at its
      // own pace linked to the couch's others was only ever reached this way, so its computer players never moved).
      if (StateLogic.GhostLogic.ownPace(s)) await catchUpBots(client, id, s, to);
    });
  }
}

/**
 * Where a reveal elsewhere in its linked group, moving this person from `prev` to `n`, carries their mark in this game, or null
 * where it stays. revealAcrossGroup moves by it, and the games read says by it which games a game's own-pace Reveal moves
 * (season-games.ts revealAlong: the ask counts them, the second review, 2026-12-18). `marked` is their membership's mark here; `seen`
 * their mark as a reveal reads it (lateMark), null unless they're catching up here with a start chosen.
 *   - where they're catching up: only if this game was at the same mark (in step) -- one episode at a time, or to its latest on a
 *     jump, never past an episode whose results it lacks (a hole below its latest: season-episodes.ts refuseHole, 2026-12-15; each
 *     one it would pass, the second review: a jump to the latest carried it over a hole below), stopping before the first, where its
 *     own Reveal says the results aren't in. A game reading a sport's stats has them as its games finish. Never past its team or its
 *     draft, as its own reveal holds (reveal.ts markRevealed). A game they're catching up in at a different mark keeps its own, so a
 *     reveal elsewhere can never carry them past the week they've watched.
 *   - where they haven't chosen a start yet: nothing (the late-join step asks them).
 *   - anywhere else: forward to n, as linked leagues always have.
 */
export function carriedTo(state: LeagueState, playerId: string | null, marked: number | null | undefined, seen: number | null, prev: number | null, n: number, jump: boolean): number | null {
  const G = StateLogic.GhostLogic;
  const late = playerId ? G.lateJoinOf(state, playerId) : null;
  if (late && late.startEpisode === null) return null;
  if (!late || !late.catchingUp || !playerId) return Number.isInteger(marked) && (marked as number) >= n ? null : n;
  if (G.needsTeam(state, playerId) || (G.draftsTogether(state) && !G.draftDone(state))) return null;
  if (seen === null || prev === null || seen !== prev) return null;
  const latest = StateLogic.SpoilerLogic.latestWithResults(state);
  let to = jump ? latest : Math.min(n, latest);
  if (!StateLogic.StatsLogic.readsGames(state)) {
    for (let k = seen + 1; k <= to; k++) {
      const ep = state.episodes.find((e) => e.number === k);
      if (!ep || !StateLogic.episodeHasResults(ep)) {
        to = k - 1;
        break;
      }
    }
  }
  return to > seen ? to : null;
}

export interface LateJoinGroupLeague {
  id: string;
  name: string;
  /** Still to choose where they start (and draft). */
  pending: boolean;
  /** Where they've watched to here, once they're playing it: the answer the step reuses. */
  mark: number | null;
}

/**
 * The late-join step's group: every linked league this person is in, in the group's order. One
 * "Which episodes have you watched?" answer covers all the pending ones.
 */
export async function lateJoinGroup(userId: string, leagueId: string): Promise<LateJoinGroupLeague[]> {
  const { ids } = await groupOrder(leagueId);
  const { rows } = await pool.query(
    "SELECT l.id, l.name, l.state, m.player_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.id = ANY($2::uuid[])",
    [userId, ids]
  );
  const out: LateJoinGroupLeague[] = [];
  for (const id of ids) {
    const r = rows.find((x) => x.id === id);
    if (!r) continue;
    const pending = !!r.player_id && StateLogic.GhostLogic.needsStart(r.state, r.player_id);
    const seen = pending ? null : await resultsSeenThrough(userId, id, r.state);
    const mark = pending ? null : (seen ?? StateLogic.SpoilerLogic.latestWithResults(r.state));
    out.push({ id, name: r.name, pending, mark });
  }
  return out;
}

/**
 * A linked league's chat is the whole group's. The people out of it: those who are a late joiner (a
 * ghost, or catching up) in every league of the group they're in. Someone who's a late joiner in one
 * linked league but an ordinary player in another is in the conversation through that other one.
 */
export async function outOfGroupChat(leagueIds: string[]): Promise<Set<string>> {
  // Each league's state once (league-states.ts), not once per member: the chat polls run this.
  const { rows } = await pool.query("SELECT user_id, player_id, league_id FROM league_memberships WHERE league_id = ANY($1::uuid[])", [
    leagueIds,
  ]);
  const states = await leagueStates(leagueIds);
  const inChat = new Set<string>();
  const all = new Set<string>();
  for (const r of rows) {
    const state = states.get(r.league_id);
    if (!state) continue;
    all.add(r.user_id);
    if (!leftOutOfBroadcasts(state, r.player_id)) inChat.add(r.user_id);
  }
  return new Set([...all].filter((id) => !inChat.has(id)));
}

/**
 * The new design's couch chat (step 9): the people a season's games can't see, a ghost in every one of them they're in.
 * Someone catching up whom the games can see is in the talk: the couch chat folds what others said past where they are
 * (chat-fold.ts), so it's spoiler-safe for them, which classic's league chat isn't (outOfGroupChat).
 */
export async function hiddenFromGroup(leagueIds: string[]): Promise<Set<string>> {
  const { rows } = await pool.query("SELECT m.user_id, m.player_id, m.league_id, l.updated_at::text AS hash FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.league_id = ANY($1::uuid[])", [leagueIds]);
  const states = await statesAt([...new Map(rows.map((r) => [r.league_id as string, r.hash as string]))].map(([id, hash]) => ({ id, hash })));
  const seen = new Set<string>();
  const all = new Set<string>();
  for (const r of rows) {
    const state = states.get(r.league_id);
    if (!state) continue;
    all.add(r.user_id);
    if (!StateLogic.GhostLogic.isGhost(StateLogic.getPlayer(state, r.player_id))) seen.add(r.user_id);
  }
  return new Set([...all].filter((id) => !seen.has(id)));
}

/**
 * Chat is the league's conversation: a ghost can't be part of it while the league can't see them, and
 * a late joiner catching up would be reading spoilers. True when this member is out of it.
 */
export async function outOfChat(leagueId: string, playerId: string | null | undefined): Promise<boolean> {
  if (!playerId) return false;
  // A season's public pool has no chat at all (solo.ts: usernames only).
  const { rows } = await pool.query("SELECT solo FROM leagues WHERE id = $1", [leagueId]);
  if (rows[0]?.solo === "public") return true;
  const state = await leagueState(leagueId);
  if (!state) return false;
  return StateLogic.GhostLogic.isCatchingUp(state, playerId) || StateLogic.GhostLogic.isGhost(StateLogic.getPlayer(state, playerId));
}
