import crypto from "crypto";
import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState, Player } from "@/lib/game/types";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { dropBlindPicksForPlayer } from "./blind-draft";
import { roleChange, type ChangeSpec, type MemberUndo } from "./change-log";
import { stayedOnCouch } from "./couches";
import { pool, withLeagueLock, HttpError } from "./db";
import { gameBots, type GameBots } from "./computer-players";
import { couchGames } from "./league-changes";
import { leagueStates } from "./league-states";
import { LEAGUE_ROLES, lastCommissionerProblem, setLeagueRole, type LeagueRole } from "./roles";
import type { Game } from "./show-space";
import { othersOnSeat } from "./shared-seats";
import { stagesBegun } from "./stages";

// Backstage › Members & roles (docs/PLAN-new-design.md step 6a; the mock's backstage.js bsMembers and guards.js): who plays
// the couch's games on a season and who runs each. Commissioner (results, waivers, rules and roles) and Game admin (results
// and waivers, picking for people in a draft) can be handed off or shared; a game always keeps a Commissioner, so the last
// one can't step down or leave (roles.ts lastCommissionerProblem). A role changes across every game here in one batch
// (tier 1, Undo on the toast and in Recent changes). Taking someone out of the games, or leaving them yourself, is tier 3:
// hard to undo (their seat stops playing), so the screen asks for a hold, and Recent changes can restore it for 30 days.

const RESTORE_DAYS = 30;

export interface MemberGame {
  leagueId: string;
  name: string;
  gameName: string;
  gameType: string;
  /** You're a Commissioner of it (or a site admin): you may change its roles. */
  yours: boolean;
  /** Its computer players, when you run it (Commissioner or Game admin) and they play it; else null. */
  computer: GameBots | null;
}

export interface Member {
  userId: string;
  name: string;
  you: boolean;
  /** Their role in each game here by league id; absent: not in that game. */
  roles: Record<string, LeagueRole>;
}

export interface Members {
  games: MemberGame[];
  members: Member[];
  /** You run a game here (you can read this page). */
  runs: boolean;
}

async function scope(user: SessionUser, seasonId: string, couchId: string | null) {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (!couchId) throw new HttpError(400, "couch required");
  const { here, runs } = await couchGames(user, seasonId, couchId);
  return { here, runs, admin: isSuperAdminUser(user) };
}

export async function membersFor(user: SessionUser, seasonId: string, couchId: string | null): Promise<Members> {
  const { here, runs, admin } = await scope(user, seasonId, couchId);
  if (!runs.size) throw new HttpError(403, "Only whoever runs a game here can open this");
  const ids = here.map((g) => g.leagueId);
  const [{ rows }, states] = await Promise.all([
    pool.query(
      `SELECT m.league_id, m.user_id, m.player_id, m.role, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, min(m.created_at) OVER (PARTITION BY m.user_id) AS first
         FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = ANY($1::uuid[])`,
      [ids]
    ),
    leagueStates(ids),
  ]);
  // Named as the games name them (their seat: "alex"), as the tables do; the account's name when there's no seat.
  const seatName = (leagueId: string, playerId: string | null) => states.get(leagueId)?.players.find((p) => p.id === playerId)?.name ?? null;
  const people = new Map<string, Member & { first: number }>();
  for (const r of rows) {
    const name = seatName(r.league_id, r.player_id) ?? r.name;
    const m: Member & { first: number } = people.get(r.user_id) ?? { userId: r.user_id, name, you: r.user_id === user.id, roles: {}, first: r.first ? Date.parse(r.first) : 0 };
    m.roles[r.league_id] = r.role;
    people.set(r.user_id, m);
  }
  // You first, then whoever runs the most, then by when they joined.
  const rank = (m: Member) => Object.values(m.roles).reduce((n, r) => n + (r === "commissioner" ? 2 : r === "admin" ? 1 : 0), 0);
  const members = [...people.values()]
    .sort((a, b) => Number(b.you) - Number(a.you) || rank(b) - rank(a) || a.first - b.first || a.name.localeCompare(b.name))
    .map((m): Member => ({ userId: m.userId, name: m.name, you: m.you, roles: m.roles }));
  return {
    games: here.map((g) => {
      const s = runs.has(g.leagueId) ? states.get(g.leagueId) : undefined;
      return {
        leagueId: g.leagueId,
        name: g.name,
        gameName: g.gameName,
        gameType: g.gameType,
        yours: admin || g.yourRole === "commissioner",
        computer: s ? gameBots(s) : null,
      };
    }),
    members,
    runs: true,
  };
}

/** The games here a Commissioner may change for this person: every one they're in that you're a Commissioner of. */
function targets(here: Game[], admin: boolean, mine: Set<string>, leagueIds: unknown): Game[] {
  const yours = here.filter((g) => admin || g.yourRole === "commissioner");
  const wanted = Array.isArray(leagueIds) ? yours.filter((g) => leagueIds.includes(g.leagueId)) : yours;
  return wanted.filter((g) => mine.has(g.leagueId));
}

async function theirLeagues(userId: string, leagueIds: string[]): Promise<Map<string, { role: string; playerId: string | null; seen: number | null }>> {
  const { rows } = await pool.query("SELECT league_id, role, player_id, results_seen_through FROM league_memberships WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [
    userId,
    leagueIds,
  ]);
  return new Map(rows.map((r) => [r.league_id, { role: r.role, playerId: r.player_id, seen: r.results_seen_through }]));
}

/** Someone's role in the games here (all of theirs you're a Commissioner of, or `leagueIds`): one batch, with Undo. */
export async function setMemberRole(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  userId: string,
  role: unknown,
  leagueIds?: unknown
): Promise<{ batch: string; games: number }> {
  if (typeof role !== "string" || !LEAGUE_ROLES.includes(role as LeagueRole)) throw new HttpError(400, "role must be commissioner, admin or member");
  const { here, admin } = await scope(user, seasonId, couchId);
  const theirs = await theirLeagues(userId, here.map((g) => g.leagueId));
  const games = targets(here, admin, new Set(theirs.keys()), leagueIds).filter((g) => theirs.get(g.leagueId)?.role !== role);
  if (!here.some((g) => admin || g.yourRole === "commissioner")) throw new HttpError(403, "Only a Commissioner changes roles");
  if (!games.length) return { batch: "", games: 0 };
  // Every game checked before any changes, so a refusal never leaves the roles half changed.
  for (const g of games) {
    const { rows } = await pool.query("SELECT user_id, role FROM league_memberships WHERE league_id = $1", [g.leagueId]);
    const problem = lastCommissionerProblem(rows.map((r) => ({ userId: r.user_id, role: r.role })), userId, role as LeagueRole);
    if (problem) throw new HttpError(409, games.length > 1 || here.length > 1 ? `${problem.replace(/\.$/, "")} (${g.name}).` : problem);
  }
  const batch = crypto.randomUUID();
  for (const g of games) await setLeagueRole(g.leagueId, userId, role, (client, before) => roleChange(client, g.leagueId, user.id, userId, before, role as string, batch));
  return { batch, games: games.length };
}

/**
 * Someone's seat as they go (taken out, leaving, or their account deleted on the desk): before the draft it goes, with any
 * blind-draft picks; after it, it's disabled (its team and points stay in the standings, nobody plays it). True when it
 * went. Inside the league's lock (withLeagueLock's state and client). A seat someone else still holds (a team two people share:
 * step A10 part 4b, shared-seats.ts) stays as it is, theirs: false, and nothing changes but the membership the caller drops.
 */
export async function freeSeat(s: LeagueState, client: PoolClient, leagueId: string, seat: Player | null | undefined, userId: string): Promise<boolean> {
  if (seat && (await othersOnSeat(client, leagueId, seat.id, userId))) return false;
  // A game in stages (step A12 part 4c of docs/PLAN-start-a-game-gpt.md) has no draft of its own: once any stage has begun its seat is
  // kept, disabled, so the seat in each stage stays the same one and the account gets it back on its return (stages.ts seatStage).
  // A late joiner still catching up (GhostLogic, docs/PLAN-late-joiners.md) was never in anyone's game yet, so their seat goes whole,
  // as it would before a draft, rather than staying in the standings unplayed (the user, 2026-10-31).
  // So does one who joined live and has no episode with results yet (GhostLogic.yetToPlay): the join's Undo takes them back out whole.
  // Not in a game in stages, whose seat stays the one seat in every stage (above).
  const catchingUp = !!seat && (StateLogic.GhostLogic.isCatchingUp(s, seat.id) || (!StateLogic.StageLogic.on(s) && StateLogic.GhostLogic.yetToPlay(s, seat.id)));
  const removed = catchingUp || (StateLogic.StageLogic.on(s) ? !(await stagesBegun(client, leagueId)) : !s.draftPicksMade);
  if (!seat) return removed;
  if (removed) {
    StateLogic.removePlayer(s, seat.id);
    await dropBlindPicksForPlayer(client, leagueId, seat.id);
    StateLogic.BlindDraftLogic.setLockedPlayerIds(s, StateLogic.BlindDraftLogic.lockedPlayerIds(s).filter((id) => id !== seat.id));
  } else StateLogic.disablePlayer(s, seat.id, userId);
  return removed;
}

/**
 * Takes `userId` out of `leagueId` (tier 3), as classic's leave does: before the draft the seat goes; after it, it's
 * disabled (its team and points stay in the standings, nobody plays it). Their membership goes; the last Commissioner
 * can't go. The line carries a MemberUndo, open for 30 days. `inside` runs in the same transaction, with the undo (the
 * desk's History lines: docs/PLAN-desk-parity.md part 6b).
 */
export async function takeOut(
  leagueId: string,
  userId: string,
  spec: { actor: string; batch: string; text: string; inside?: (client: PoolClient, undo: MemberUndo) => Promise<void> }
): Promise<boolean> {
  let undo: MemberUndo | null = null;
  await withLeagueLock(
    leagueId,
    async (s, client: PoolClient) => {
      const { rows } = await client.query("SELECT user_id, role, player_id, results_seen_through FROM league_memberships WHERE league_id = $1 FOR UPDATE", [leagueId]);
      const me = rows.find((r) => r.user_id === userId);
      if (!me) return;
      const problem = lastCommissionerProblem(rows.map((r) => ({ userId: r.user_id, role: r.role })), userId, "member");
      if (problem) throw new HttpError(409, problem);
      const seat = me.player_id ? s.players.find((p) => p.id === me.player_id) : null;
      // A team they share stays with the others on it (step A10 part 4b): Undo puts them back on it.
      const shared = !!seat && rows.some((r) => r.player_id === seat.id && r.user_id !== userId);
      const removed = await freeSeat(s, client, leagueId, seat, userId);
      await client.query("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, userId]);
      // Leaving a seat that went whole (never played) leaves an ask-first game's let-in standing again, as before the join (its Undo).
      if (removed && spec.actor === userId)
        await client.query(
          "UPDATE game_join_requests SET outcome = 'let-in' WHERE id = (SELECT id FROM game_join_requests WHERE league_id = $1 AND user_id = $2 AND outcome = 'joined' ORDER BY decided_at DESC LIMIT 1)",
          [leagueId, userId]
        );
      undo = { type: "member", userId, playerId: me.player_id ?? "", name: seat?.formerName ?? seat?.name ?? "someone", role: me.role, seen: me.results_seen_through, removed, ...(shared ? { shared: true } : {}) };
      await spec.inside?.(client, undo);
    },
    (): ChangeSpec | null =>
      undo
        ? {
            userId: spec.actor,
            kind: "member",
            tier: 3,
            text: spec.text,
            batch: spec.batch,
            undo,
            undoUntil: new Date(Date.now() + RESTORE_DAYS * 24 * 3600 * 1000),
          }
        : null
  );
  if (!undo) return false;
  // They stay on the couch (step 9; the mock: "they stay on the couch"). Only leaving the couch takes them off.
  await stayedOnCouch(leagueId, userId);
  return true;
}

/** What taking someone out (or leaving) would do, for the hold sheet's sentence; and the guard, before anyone holds. */
export interface OutPreview {
  name: string;
  games: string[];
  /** After the draft their seat stays in the standings, unplayed; before it, it goes. */
  drafted: boolean;
  /** Why it can't happen (the last Commissioner), or null. */
  problem: string | null;
}

/** Whether `userId`'s seat in a game (not in stages) joined late and has no episode with results yet (GhostLogic.yetToPlay). */
async function yetToPlay(leagueId: string, userId: string): Promise<boolean> {
  const { rows } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, userId]);
  const s = rows[0]?.player_id ? (await leagueStates([leagueId])).get(leagueId) : null;
  return !!s && !StateLogic.StageLogic.on(s) && StateLogic.GhostLogic.yetToPlay(s, rows[0].player_id);
}

export async function outPreview(here: Game[], userId: string): Promise<OutPreview> {
  const theirs = await theirLeagues(userId, here.map((g) => g.leagueId));
  const games = here.filter((g) => theirs.has(g.leagueId));
  const { rows: who } = await pool.query(`SELECT COALESCE(username, name) AS name FROM "user" WHERE id = $1`, [userId]);
  let problem: string | null = null;
  let drafted = false;
  for (const g of games) {
    const { rows } = await pool.query("SELECT user_id, role FROM league_memberships WHERE league_id = $1", [g.leagueId]);
    const p = lastCommissionerProblem(rows.map((r) => ({ userId: r.user_id, role: r.role })), userId, "member");
    if (p && !problem) problem = `Every game needs a Commissioner. Hand ${g.name} to someone first.`;
    const { rows: st } = await pool.query(
      `SELECT (l.state->>'draftPicksMade')::int AS made, EXISTS (SELECT 1 FROM leagues c WHERE c.stage_of = $1 AND c.deleted_at IS NULL) AS staged,
              EXISTS (SELECT 1 FROM league_memberships m, jsonb_array_elements(COALESCE(l.state->'players', '[]'::jsonb)) p
                       WHERE m.league_id = l.id AND m.user_id = $2 AND p->>'id' = m.player_id AND p->'lateJoin'->>'catchingUp' = 'true') AS catching
         FROM leagues l WHERE l.id = $1`,
      [g.leagueId, userId]
    );
    // A late joiner still catching up goes whole, as freeSeat lets them; so does one who hasn't played an episode yet.
    if (st[0]?.catching) continue;
    if (await yetToPlay(g.leagueId, userId)) continue;
    if (st[0]?.made) drafted = true;
    // A game in stages (step A12 part 4c) keeps the seat once any stage has begun, as freeSeat does.
    else if (st[0]?.staged && (await stagesBegun(pool, g.leagueId))) drafted = true;
  }
  return { name: who[0]?.name ?? "someone", games: games.map((g) => g.name), drafted, problem };
}

/**
 * Takes someone else out of every game here you're a Commissioner of, or of one (`leagueId`: Manage this game's Remove from this
 * game, settings Round 3a's A14) (tier 3). `preview`: only what it would do.
 */
export async function removeMember(user: SessionUser, seasonId: string, couchId: string | null, userId: string, preview: boolean, leagueId: string | null = null) {
  if (userId === user.id) throw new HttpError(400, "To leave yourself, use Leave these games");
  const { here, admin } = await scope(user, seasonId, couchId);
  const theirs = await theirLeagues(userId, here.map((g) => g.leagueId));
  const games = targets(here, admin, new Set(theirs.keys()), leagueId ? [leagueId] : undefined);
  if (!games.length) throw new HttpError(403, leagueId ? "Only this game's Commissioner can take someone out of it" : "Only a Commissioner of their games can take them out");
  const out = await outPreview(games, userId);
  if (preview || out.problem) {
    if (!preview && out.problem) throw new HttpError(409, out.problem);
    return { ...out, batch: null };
  }
  const batch = crypto.randomUUID();
  for (const g of games) await takeOut(g.leagueId, userId, { actor: user.id, batch, text: leagueId ? `Took ${out.name} out of ${g.name}` : `Took ${out.name} out of the games` });
  return { ...out, batch };
}

/**
 * You leave every game of the couch's on this season, or one of them (`leagueId`: Leave this game, settings Round 2's A11) (tier 3);
 * never as the last Commissioner. `preview`: only what it would do.
 */
export async function leaveGames(user: SessionUser, seasonId: string, couchId: string | null, preview: boolean, leagueId: string | null = null) {
  const { here } = await scope(user, seasonId, couchId);
  const mine = here.filter((g) => g.yourRole && (!leagueId || g.leagueId === leagueId));
  if (!mine.length) throw new HttpError(404, "You're not in a game here");
  const out = await outPreview(mine, user.id);
  if (preview || out.problem) {
    if (!preview && out.problem) throw new HttpError(409, out.problem);
    return { ...out, batch: null };
  }
  const batch = crypto.randomUUID();
  for (const g of mine) await takeOut(g.leagueId, user.id, { actor: user.id, batch, text: leagueId ? `${out.name} left ${g.name}` : `${out.name} left the games` });
  return { ...out, batch };
}

/** Classic's leave (POST /api/leagues/[id]/leave): the same guard, so a league is never left without a Commissioner. */
export async function leaveProblem(leagueId: string, userId: string): Promise<string | null> {
  const { rows } = await pool.query("SELECT user_id, role FROM league_memberships WHERE league_id = $1", [leagueId]);
  return lastCommissionerProblem(rows.map((r) => ({ userId: r.user_id, role: r.role })), userId, "member");
}
