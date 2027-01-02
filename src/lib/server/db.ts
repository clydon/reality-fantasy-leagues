import StateLogic from "@/lib/game/state-logic.js";
import type { Pool, PoolClient } from "pg";
import { pool } from "./pool";
import type { LeagueState } from "@/lib/game/types";
import { HttpError } from "./http-error";
import { stampAirTimes, stampSeasonLength } from "./air-times";
import { stampVoteRecords } from "./vote-records";
import { stampSecretRoles } from "./secret-roles";
import { stampTwists } from "./twists";
import { stampHostCards } from "./host-cards";
import { runBots } from "./bots";
import { keepHands } from "./award-hands";
import { keepGuesses } from "./guesses";
import Bots from "@/lib/game/bot-logic.js";
import { syncWaivers } from "./waivers";
import { justProcessed, justSettled, sendProcessed, sendSettled, settledSoFar, snapshot as waiverSnapshot } from "./waiver-pushes";
import { recordChange, type ChangeOf } from "./change-log";
import { recordSeatMove, seatRoom } from "./shared-seats";
import { moved } from "./visits";
import { settleGroupSlots } from "./group-slots";
import { settleDueAuction } from "./auction";
import { revealAtClose } from "./blind-draft";
import { settleKeepers } from "./keepers";
import { stampSeatHistory } from "./handicaps";
import { seatStage, settleStageDraft, stagesToSeat } from "./stages";
import { stampStats } from "./sports/score";
import { stampCastProps } from "./cast-props";
import { stampCastValues } from "./sports/cast-values";
import { stampPositionGroups } from "./sports/position-groups";
import { stampProjections } from "./sports/projections";
import { keepSportPace } from "./sport-pace";
import { keepKnockedOut } from "./knocked-out";
import { approvedCastForLeague, applyCastToState } from "./season-cast";
import * as Spec from "@/lib/game/game-spec/index.js";
import { after } from "next/server";

// Re-exported so route handlers can import { pool, withLeagueLock, HttpError } from one place,
// matching how SurvivorDraft's server/db.js bundles the same three together.
export { HttpError };

// This repo's own app-data database -- the same Postgres database Better Auth already uses
// (AUTH_DATABASE_URL), just a different set of tables (leagues/league_memberships/chat_*/
// issue_reports -- see db/migrations/0001_app_schema.sql). One pool, reused by every route and by
// sign-in, guarded against a dropped idle connection (pool.ts).
export { pool };

/** One transaction on a client of its own: `fn`, then COMMIT, or ROLLBACK when it throws (the desk's writes). */
export async function tx<T>(fn: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const out = await fn(db);
    await db.query("COMMIT");
    return out;
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    db.release();
  }
}

/** `%term%` for ILIKE, its wildcards taken literally. */
export const likeOf = (term: string) => `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;

// Loads a league's state row FOR UPDATE inside a transaction, runs mutatorFn(state) against the
// in-memory object, writes the result back, and returns the updated state. Direct port of
// SurvivorDraft's server/db.js withLeagueLock -- a real row lock means two near-simultaneous
// writes (e.g. two clicks from the same commissioner screen) can't silently clobber each other.
//
// The mutator also gets the transaction's own `client`, for the one case that needs to read or
// write a table alongside `state` atomically: blind draft's lock/reveal (see
// src/lib/server/blind-draft.ts), where "is everyone locked in now?" is read from
// blind_draft_picks and the resulting reveal is written into `state` -- both under the same row
// lock, so two players locking at the same moment can't both observe "not everyone yet" or both
// trigger the reveal. Every other caller ignores the second argument and is unaffected.
//
// `change` (docs/PLAN-new-design.md step 5): a write someone makes for others (results, settings, the cast) appends its
// line to Recent changes in this same transaction (change-log.ts), worked out from the league before and after the
// mutation alone (not the bots' moves or the waiver clock around it). Results changes carry their exact undo.
/** L3 part 2: JSON.stringify's replacer for a state the server stamped (a sport's stat lines: StateLogic.StatsLogic), leaving them
 *  out of what's saved. */
const STAMPED = new Set<string>(StateLogic.StatsLogic.stampedKeys());
const unstamped = (key: string, value: unknown) => (STAMPED.has(key) ? undefined : value);

/** A game that names nobody (Spec.needsPeople: a Pick'em, an over/under) on a season: stored without its people (docs/PLAN-settle-once.md
 *  step 1). An NFL game kept the whole league's 2,673 players, 1.2 MB, read and written on every look. */
export const storedWithoutPeople = (state: LeagueState): boolean =>
  !!state.settings?.showId && state.settings.wikiSeason != null && !Spec.needsPeople(StateLogic.gameOf(state));

/** Gives a game stored without its people (storedWithoutPeople) its season's, as they were given it when it was made: for the lock's
 *  rules, and for a read that takes one of your games for its season's people (the season's stats, How it works, Episodes' "still in").
 *  Changes `state`, so hand it your own copy (leagueStates' are). True when it filled them. */
export async function fillPeople(db: Pool | PoolClient, state: LeagueState): Promise<boolean> {
  if (state.castaways?.length || !storedWithoutPeople(state)) return false;
  const approved = await approvedCastForLeague(db, state);
  if (!approved) return false;
  state.castaways ??= [];
  applyCastToState(state, approved.cast, approved.tribesFromEpisode);
  return true;
}

export async function withLeagueLock(
  leagueId: string,
  mutatorFn: (state: LeagueState, client: PoolClient) => void | Promise<void>,
  change?: ChangeOf
): Promise<LeagueState> {
  const client = await pool.connect();
  let written: LeagueState;
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("SELECT state FROM leagues WHERE id=$1 FOR UPDATE", [leagueId]);
    if (!rows.length) throw new HttpError(404, "League not found");
    const state: LeagueState = rows[0].state;
    // A game stored without its people (storedWithoutPeople) has them filled in from its season first, as it was made, so everything
    // below reads what it always has; it's saved without them again while it still names nobody and nothing in it points at one of
    // them (the UPDATE, below). One stored with its people keeps them.
    const castless = !state.castaways?.length;
    await fillPeople(client, state);
    // Air times first: whether a lineup or pick is still open depends on them (air-times.ts).
    await stampAirTimes(client, state, leagueId);
    // L3 part 2: a game scored by a sport's stats, its final games' lines (read for its moves: a free agent's points), never saved.
    await stampStats(state);
    // Cast properties (a crew's department and job), read per request for the mutation's rules, never saved.
    await stampCastProps(state, client);
    await stampPositionGroups(state, client);
    // Round e3x: a sport's players' season so far at this game's table, for the computer players' picks (sports/cast-values.ts).
    await stampCastValues(state, client);
    // L3 part 2e: a squares game keeps what its first lock settled (a deal's seats) and each locked episode's digits as stamped, so a
    // seat joining later or the secret changing moves nothing already dealt or drawn.
    StateLogic.SquaresLogic.settle(state);
    const waiversBefore = waiverSnapshot(state);
    const settledBefore = settledSoFar(state);
    // Then the waiver clock, so the mutation sees the week as it stands now: a claim saved after its
    // week processed is refused rather than slipped in (waivers.js).
    await syncWaivers(client, leagueId, state);
    // A game with group slots (step A10 part 1, group-slots.ts): the season's format groups, so the mutation reads what's on
    // offer now; settled again after it, for results it applied.
    const slots = await settleGroupSlots(client, state, true);
    // A game that keeps castaways from last season's (step A10 part 4, keepers.ts): each seat's options while they're open, and
    // locked once the draft has started, before a draw deals or anything is picked.
    const keepers = await settleKeepers(client, leagueId, state, true);
    StateLogic.KeeperLogic.settle(state);
    // A draw whose scheduled time has come (step A10 part 3, StateLogic.DrawLogic): drawn now, so the mutation sees the teams.
    StateLogic.DrawLogic.settle(state);
    // An auction whose bidding closed with bids still out (step A10 part 3b, auction.ts): settled now, with the bids it has.
    await settleDueAuction(client, leagueId, state);
    // A pool on part of a game picked in private (Make a game's) whose part has begun: revealed now, with the picks it has
    // (blind-draft.ts revealAtClose; until then the couch can still join it and pick).
    await revealAtClose(client, leagueId, state);
    // Teams of players (step A11 part 5, StateLogic.TeamLogic): kept once the game has started, so the mutation sees who's on which.
    StateLogic.TeamLogic.settle(state, Date.now());
    // Who's been knocked out for good at your own pace (knocked-out.ts): kept before the mutation can correct a result or seat anyone.
    await keepKnockedOut(client, leagueId, state);
    // A draft that opens at its game's start (step A12 part 1: a later stage's), as it opens: an exclusive one the seats no longer fit
    // among who's still in is shared from then on, so the mutation drafts as it will be played (stages.ts settleStageDraft).
    // A team sport's game at its own pace (docs/PLAN-sports-ready.md step 2.6): a seat the next game's start has passed moves on before
    // the mutation, so a move for a week it has passed is refused as it would be after (sport-pace.ts; again after the mutation, below).
    await keepSportPace(client, leagueId, state);
    const sharedBefore = settleStageDraft(state);
    const before = change ? structuredClone(state) : null;
    await mutatorFn(state, client);
    // Somebody left an episode that has closed: the guess a game puts in for them (guesses.ts), before anything reads who's still in.
    await keepGuesses(client, leagueId, state);
    // An award show's films, dealt: whoever this seated is given theirs, and everybody is as it starts (award-hands.ts).
    await keepHands(client, leagueId, state);
    // A bounty (step A14 part 3, vote-records.ts): an episode whose results the mutation just applied gets its record of who voted for
    // whom now, so the waiver clock after it (an order by the standings) and the rest of the write read its bounty.
    await stampVoteRecords(client, state);
    // Secret roles (step A14 part 4, secret-roles.ts): a mutation that started the game deals them; one that applied the reveal's
    // results stamps them, so the rest of the write (the waiver clock's order by the standings) reads their points.
    await stampSecretRoles(client, state, leagueId);
    // A rotating host's card (step A14 part 6, host-cards.ts): a mutation that locked an episode files its card now.
    await stampHostCards(client, state, leagueId);
    // The top scorer's twist (step A14 part 5, twists.ts): a mutation that locked an episode or applied its results files its twist
    // now, so the rest of the write reads it.
    await stampTwists(client, state, leagueId);
    // A mutation that turned group slots on reads them now; one that turned them off clears them (settle keeps none).
    if (slots) StateLogic.GroupSlotLogic.settle(state, slots);
    else if (StateLogic.GroupSlotLogic.config(state)) await settleGroupSlots(client, state, true);
    // A mutation that turned keepers on reads their options; one that started the draft locks them.
    if (!keepers && StateLogic.KeeperLogic.config(state)) await settleKeepers(client, leagueId, state, true);
    StateLogic.KeeperLogic.settle(state);
    // Head to head (step A11 part 4): the season's length for its playoffs, read again in case the mutation turned it on; then when
    // each seat joined its schedule, and where the playoffs began once their first round has results (or let go when those are
    // taken back), so neither a seat coming in nor the season's schedule changing rewrites what's been played.
    await stampSeasonLength(client, state);
    StateLogic.MatchupLogic.settle(state);
    // A game at your own pace keeps waiting all season (docs/PLAN-own-pace-games.md, "Pace is the game's setting" step 2): a seat that
    // results the mutation applied have left behind is catching up again, before the waiver clock and the bots read it.
    StateLogic.GhostLogic.settlePace(state);
    // A team sport's game at its own pace is never more than one game behind (docs/PLAN-sports-ready.md step 2.6): a seat the next
    // game's start has passed moves on by itself (sport-pace.ts), before the waiver clock and the bots read it.
    await keepSportPace(client, leagueId, state);
    // Teams of players (step A11 part 5): a seed for the draw on the write that turns them on; once the game has started, who's on
    // which kept, a seat new to it placed, a disabled one off its team, from the first episode still to play.
    StateLogic.TeamLogic.settle(state, Date.now());
    // A handicap (step A11 part 5b): each seat's history on the couch (handicaps.ts), read after the mutation in case it turned one on
    // or seated someone; then who's new kept once the game has started, so the history changing mid-season moves nothing.
    await stampSeatHistory(client, leagueId, state, true);
    StateLogic.HandicapLogic.settle(state, Date.now());
    // Whoever a cut everybody has now watched takes (a reveal is such a write).
    await keepKnockedOut(client, leagueId, state);
    // Step A12 part 1 (stages.ts): a draft that opens at its start, opened by results the mutation applied. Whoever runs the game
    // hears when it's shared.
    const sharedDraft = sharedBefore ?? settleStageDraft(state);
    if (sharedDraft) await recordChange(client, leagueId, state, { userId: null, kind: "game.settled", tier: 1, text: sharedDraft });
    const spec = change && before ? (typeof change === "function" ? change(before, state) : change) : null;
    // A move on a team two people share (step A10 part 4b): who made it, in this transaction. Only where the game shares its
    // seats, so no other game pays for a query.
    const move = typeof change === "function" ? change.seatMove : undefined;
    if (move && seatRoom(state) > 1) await recordSeatMove(client, leagueId, move.playerId, move.userId, move.kind, move.episodeId);
    // Every write leaves the league with an episode to play next (bets and picks always have
    // somewhere to go; nobody creates episodes by hand). See EpisodeLogic.ensureNextEpisode.
    StateLogic.ensureNextEpisode(state);
    // BACKLOG 471: a sport's one-game draft that picks who plays: each seat's lineup for the game once the draft's done (firstLineups),
    // the best projected first where there are projections (stamped only then: a write needs them nowhere else).
    const lineupGame = StateLogic.gameOf(state) as { count?: { start?: number; slots?: unknown } };
    if (StateLogic.StatsLogic.on(state) && lineupGame.count?.start && Array.isArray(lineupGame.count.slots) && StateLogic.ActiveRosterLogic.firstLineups(structuredClone(state))) {
      await stampProjections(state, client);
      StateLogic.ActiveRosterLogic.firstLineups(state);
    }
    // And again after: results the mutation just applied open (or close) a waiver week.
    await syncWaivers(client, leagueId, state);
    // Then any computer player's move this opened up (a turn, a new episode's lineup). See bots.ts.
    await runBots(client, leagueId, state);
    // BACKLOG 469 (h): a person's first lineup filled from their draft once it's over, while they've set none (bot-logic.js
    // draftFill), after the bots in case one of theirs was the draft's last pick.
    Bots.draftFill(state, Date.now());
    // Without its people again (fillPeople, above) while it names nobody and nothing points at one of them: else with them, for good.
    const lean = castless && storedWithoutPeople(state) ? JSON.stringify({ ...state, castaways: [] }, unstamped) : null;
    const body = lean !== null && !StateLogic.peopleNamedIn(lean, state.castaways ?? []) ? lean : JSON.stringify(state, unstamped);
    await client.query("UPDATE leagues SET state=$1, updated_at=now() WHERE id=$2", [body, leagueId]);
    if (spec) {
      // The next episode may be new since the mutation (ensureNextEpisode): stamped, so Undo stays open until it airs.
      await stampAirTimes(client, state, leagueId);
      await recordChange(client, leagueId, state, spec);
    }
    await client.query("COMMIT");
    // Their own move, for the desk's "What they've been doing" (visits.ts): that one was saved, never which or what.
    if (move) moved(move.userId, leagueId);
    // A waiver week that processed here -- its time came (lazily, on this write or a load), or the
    // commissioner's Process now -- is announced once it's committed (waiver-pushes.js). The hourly job
    // announces the ones it processes itself, so each week is announced by whoever processed it.
    const processed = justProcessed(waiversBefore, state);
    if (processed) {
      const send = () => sendProcessed(pool, leagueId, state, processed);
      try {
        after(send);
      } catch {
        void send(); // outside a request (never expected): send anyway, it never throws
      }
    }
    // And a pick somebody had waiting its turn in a one-of-a-kind game, now that it's settled (whoever's tap it was sees it there).
    const settled = justSettled(settledBefore, state);
    if (settled.length) {
      const send = () => sendSettled(pool, leagueId, state, settled, { except: move?.userId });
      try {
        after(send);
      } catch {
        void send();
      }
    }
    written = state;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  // Step A12 part 1: a game in stages' seats in each of its stages, now this write's committed and its connection's given back: each stage takes a lock of its own (syncStages).
  await syncStages(leagueId, written);
  return written;
}

/**
 * A game in stages' seats and memberships in each of its stages (step A12 part 1: stages.ts seatStage), each stage that differs
 * written through its own withLeagueLock, so its bots, settles and draft share run as on any write. After the game's write has
 * committed: one that fails is logged and the next write to the game mirrors it again. Nothing for any other league.
 */
export async function syncStages(parentId: string, parent: LeagueState): Promise<void> {
  if (!StateLogic.StageLogic.on(parent)) return;
  try {
    for (const id of await stagesToSeat(pool, parentId, parent)) await withLeagueLock(id, async (s, client) => void (await seatStage(client, parentId, parent, id, s)));
  } catch (e) {
    console.error(`[stages] seats of ${parentId}:`, e);
  }
}

/**
 * Step A12 part 4c: syncStages for whichever of these leagues is a game in stages, after a write to their memberships that isn't a write
 * to the game (the desk's unlink and hand-on, a role change: roles.ts setLeagueRole), so the stages follow at once rather than at the
 * game's next write. One query; nothing for any other league.
 */
export async function syncStagesFor(leagueIds: string[]): Promise<void> {
  const ids = [...new Set(leagueIds)].filter(Boolean);
  if (!ids.length) return;
  try {
    const { rows } = await pool.query(
      "SELECT l.id, l.state FROM leagues l WHERE l.id = ANY($1::uuid[]) AND EXISTS (SELECT 1 FROM leagues c WHERE c.stage_of = l.id AND c.deleted_at IS NULL)",
      [ids]
    );
    for (const r of rows) await syncStages(r.id as string, r.state as LeagueState);
  } catch (e) {
    console.error("[stages] seats after a membership change:", e);
  }
}

// A subtle, non-editable feed entry (episode eliminations, resolved bets) attributed to no user.
