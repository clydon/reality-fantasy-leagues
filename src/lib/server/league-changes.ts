import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { applyDecision, orderPlacementsByEpisode, type DecisionFact } from "@/lib/game/decision-apply";
import { undoResults } from "@/lib/game/results-changes";
import type { LeagueState } from "@/lib/game/types";
import type { ChangeUndo, GameUndo, MemberUndo, Tier } from "./change-log";
import { isSuperAdminUser, type SessionUser } from "./auth-helpers";
import { EVERYTHING, seenThrough } from "./guard";
import { withdrawResults } from "./community-results";
import { requireCouch } from "./couches";
import { anyLockedDown, FROZEN, FROZEN_FIELDS, setLockFlags, setQuestions } from "./backstage-games";
import { botsIn, removeProblem, restoreBots, restoreProblem } from "@/lib/game/computer-players";
import { pool, withLeagueLock, HttpError } from "./db";
import { deletedHere, restoreGame } from "./end-game";
import { refused } from "./game-writes";
import { undoRulebookChange } from "./ours";
import { notifyPointsBack } from "./push-events";
import { undoReplace } from "./replace";
import { setLeagueRole } from "./roles";
import { putSeatBack } from "./seat-back";
import { shareCheck } from "./shared-seats";
import { syncLeagueDecisions } from "./season-decisions";
import { games } from "./show-space";
import { currentWeek, undoRun } from "./waivers";

// Reading Recent changes (docs/PLAN-new-design.md step 5), for everyone on the couch, and Undo, for whoever runs the
// games a change touched. The lines are written by change-log.ts, in the same transaction as each change.

// ---- reading them, for the couch ----

export interface ChangeLine {
  batch: string;
  at: string;
  kind: string;
  tier: Tier;
  episode: number | null;
  text: string;
  /** Who did it; null: it applied on its own. */
  who: { userId: string; name: string } | null;
  /** The games it changed, by name. */
  games: string[];
  undone: { at: string; by: string | null } | null;
  undoUntil: string | null;
  /** You run every game it changed, and it can still be taken back. */
  undoable: boolean;
}

/** The couch's games on a season, and which of them you run (Commissioner or Game admin; a site admin runs them all). */
export async function couchGames(user: SessionUser, seasonId: string, couchId: string) {
  await requireCouch(user, couchId);
  const here = await games(user.id, { couchIds: [couchId], seasonId });
  const runs = new Set(here.filter((g) => isSuperAdminUser(user) || g.yourRole === "commissioner" || g.yourRole === "admin").map((g) => g.leagueId));
  // The games you're Commissioner of (a site admin is everyone's): only they take back a Commissioner's changes (commissionerOnly).
  const commissions = new Set(here.filter((g) => isSuperAdminUser(user) || g.yourRole === "commissioner").map((g) => g.leagueId));
  return { here, runs, commissions };
}

interface ChangeRow {
  id: string;
  batch: string;
  league_id: string;
  user_id: string | null;
  who: string | null;
  kind: string;
  tier: number;
  episode: number | null;
  text: string;
  undo: ChangeUndo | null;
  undo_until: Date | null;
  undone_at: Date | null;
  undone_by_name: string | null;
  created_at: Date;
}

const ROW_COLUMNS = `c.id, c.batch, c.league_id, c.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who, c.kind, c.tier, c.episode, c.text, c.undo,
  c.undo_until, c.undone_at, left(split_part(COALESCE(NULLIF(trim(ub.name), ''), ub.username), ' ', 1), 15) AS undone_by_name, c.created_at`;
const ROW_JOINS = `LEFT JOIN "user" u ON u.id = c.user_id LEFT JOIN "user" ub ON ub.id = c.undone_by`;

/**
 * The newest results change on each league and episode that hasn't been undone: the only one of them Undo can take back.
 * Lines with no Undo of their own (a correction from the shared check) don't stand in the way.
 */
async function latestResults(leagueIds: string[]): Promise<Set<string>> {
  if (!leagueIds.length) return new Set();
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (league_id, episode) id FROM league_changes
      WHERE league_id = ANY($1::uuid[]) AND kind LIKE 'results%' AND undone_at IS NULL AND episode IS NOT NULL AND undo IS NOT NULL
      ORDER BY league_id, episode, created_at DESC`,
    [leagueIds]
  );
  return new Set(rows.map((r) => r.id));
}

/** Results changes (and answers sent, step 6b) come off newest first. */
const inOrder = (u: ChangeUndo) => u.type === "results" || u.type === "submission";

/** Who may take this line back besides whoever runs its game: an answer's sender, a deleted game's Commissioners. */
const ownUndo = (r: ChangeRow, you: string | null) =>
  !!you && ((r.undo?.type === "submission" && r.user_id === you) || (r.undo?.type === "game" && r.undo.commissioners.includes(you)));

/**
 * What only a Commissioner takes back, as only a Commissioner makes it (BACKLOG 233): the game's settings (how waivers work
 * included), its rules and questions, roles and who's in it. Results, a waiver run, the lock, answers sent, rulings, the draft's
 * picks and computer players are any runner's.
 */
const COMMISSIONERS: ReadonlySet<string> = new Set(["settings", "settingsSet", "role", "member", "rulebook", "questionList"]);
const commissionerOnly = (r: Pick<ChangeRow, "undo">) => !!r.undo && COMMISSIONERS.has(r.undo.type);

/**
 * Whoever runs every game a change touched may undo it (a Commissioner's change, only its Commissioner: `commissions`); an answer
 * sent, also whoever sent it; a deleted game, whoever ran it.
 */
function canUndo(rows: ChangeRow[], runs: Set<string>, latest: Set<string>, you: string | null = null, commissions: Set<string> = runs): boolean {
  const now = Date.now();
  return rows.every(
    (r) =>
      ((runs.has(r.league_id) && (!commissionerOnly(r) || commissions.has(r.league_id))) || ownUndo(r, you)) &&
      r.undo &&
      !r.undone_at &&
      r.undo_until &&
      r.undo_until.getTime() > now &&
      (!inOrder(r.undo) || latest.has(r.id))
  );
}

/** One batch as a line; `names` in the couch's order, which its games are listed in. */
function lineOf(rows: ChangeRow[], names: Map<string, string>, runs: Set<string>, latest: Set<string>, you: string | null = null, commissions: Set<string> = runs): ChangeLine {
  const order = [...names.keys()];
  rows = [...rows].sort((a, b) => order.indexOf(a.league_id) - order.indexOf(b.league_id));
  const r = rows[0];
  return {
    batch: r.batch,
    at: r.created_at.toISOString(),
    kind: r.kind,
    tier: r.tier as Tier,
    episode: r.episode,
    text: r.text,
    who: r.user_id ? { userId: r.user_id, name: r.who ?? "someone" } : null,
    games: rows.map((x) => names.get(x.league_id) ?? "a game"),
    undone: r.undone_at ? { at: r.undone_at.toISOString(), by: r.undone_by_name } : null,
    undoUntil: r.undo_until ? r.undo_until.toISOString() : null,
    undoable: canUndo(rows, runs, latest, you, commissions),
  };
}

/** Recent changes to the couch's games on a season, newest first, as one line per batch: for anyone on the couch. */
export async function changesFor(user: SessionUser, seasonId: string, couchId: string, limit = 60): Promise<{ lines: ChangeLine[]; runs: boolean }> {
  const { here, runs, commissions } = await couchGames(user, seasonId, couchId);
  // A game deleted in the last 30 days keeps its lines here, the deletion's with its Undo (step 10 part 2b).
  const gone = await deletedHere(couchId, seasonId);
  const ids = [...here.map((g) => g.leagueId), ...gone.map((g) => g.leagueId)];
  if (!ids.length) return { lines: [], runs: false };
  const { rows } = await pool.query<ChangeRow>(
    `SELECT ${ROW_COLUMNS} FROM league_changes c ${ROW_JOINS}
      WHERE c.batch IN (SELECT batch FROM league_changes WHERE league_id = ANY($1::uuid[]) GROUP BY batch ORDER BY max(created_at) DESC LIMIT $2)
        AND c.league_id = ANY($1::uuid[])
      ORDER BY c.created_at DESC`,
    [ids, limit]
  );
  const names = new Map([...here, ...gone].map((g) => [g.leagueId, g.name]));
  const latest = await latestResults(ids);
  const batches = new Map<string, ChangeRow[]>();
  // (Points changed on something the show only sprang later is news from that episode: game-points.ts pointsSave.)
  const seen = rows.some((r) => r.kind === "rules.points" && r.episode !== null) ? await seenThrough(user.id, seasonId) : EVERYTHING;
  for (const r of rows) if (r.kind !== "rules.points" || (r.episode ?? 0) <= seen) batches.set(r.batch, [...(batches.get(r.batch) ?? []), r]);
  return { lines: [...batches.values()].map((b) => lineOf(b, names, runs, latest, user.id, commissions)), runs: runs.size > 0 };
}

/** The newest results batch for an episode in these games (Backstage's quick and full cards), or null. */
export async function latestBatch(leagueIds: string[], episode: number, kind: string, runs: Set<string>, you: string | null = null): Promise<(ChangeLine & { count: number; own: boolean }) | null> {
  if (!leagueIds.length) return null;
  const { rows: last } = await pool.query(
    `SELECT batch FROM league_changes WHERE league_id = ANY($1::uuid[]) AND episode = $2 AND kind = $3 ORDER BY created_at DESC LIMIT 1`,
    [leagueIds, episode, kind]
  );
  if (!last.length) return null;
  const { rows } = await pool.query<ChangeRow & { detail: { count?: number; own?: boolean } | null }>(
    `SELECT ${ROW_COLUMNS}, c.detail, l.name AS league_name FROM league_changes c ${ROW_JOINS} JOIN leagues l ON l.id = c.league_id
      WHERE c.batch = $1 AND c.league_id = ANY($2::uuid[])`,
    [last[0].batch, leagueIds]
  );
  const named = new Map(rows.map((r) => [r.league_id, (r as unknown as { league_name: string }).league_name]));
  const names = new Map(leagueIds.filter((id) => named.has(id)).map((id) => [id, named.get(id)!]));
  const line = lineOf(rows, names, runs, await latestResults(leagueIds), you);
  return { ...line, count: rows[0]?.detail?.count ?? 0, own: !!rows[0]?.detail?.own };
}

// ---- taking one back ----

/**
 * Undoes a batch in every game it changed: you must run each of them, it must still be open (before the next episode
 * airs) and, for results, the newest results change on that episode (undo the later one first). Each league is put back
 * under its own lock, the row marked undone in the same transaction.
 */
export async function undoBatch(user: SessionUser, seasonId: string, couchId: string, batch: string): Promise<{ undone: number; text: string }> {
  const { here, runs, commissions: commissioner } = await couchGames(user, seasonId, couchId);
  const ids = [...here.map((g) => g.leagueId), ...(await deletedHere(couchId, seasonId)).map((g) => g.leagueId)];
  const { rows } = await pool.query<ChangeRow>(
    `SELECT ${ROW_COLUMNS} FROM league_changes c ${ROW_JOINS} WHERE c.batch = $1 AND c.league_id = ANY($2::uuid[])`,
    [batch, ids]
  );
  if (!rows.length) throw new HttpError(404, "That change isn't here");
  if (rows.some((r) => !runs.has(r.league_id) && !ownUndo(r, user.id))) {
    throw new HttpError(403, "Only whoever runs these games can undo this");
  }
  if (rows.some((r) => r.undone_at)) throw new HttpError(409, "That's already been undone");
  if (rows.some((r) => !r.undo)) throw new HttpError(409, "This one can't be undone here");
  if (rows.some((r) => !r.undo_until || r.undo_until.getTime() <= Date.now())) throw new HttpError(409, "Too late to undo: the next episode has aired");
  // The rules are a Commissioner's (step 6b part 3): a Game admin runs results and waivers, not the rulebook. So are the game's
  // questions (Settings Round 3b), its settings, roles and who's in it (BACKLOG 233: commissionerOnly).
  const theirs = (r: ChangeRow) => commissionerOnly(r) && !commissioner.has(r.league_id) && !ownUndo(r, user.id);
  if (rows.some((r) => theirs(r) && r.undo?.type === "rulebook")) throw new HttpError(403, "Only a Commissioner changes the rules");
  if (rows.some(theirs)) throw new HttpError(403, "Only a Commissioner takes this back");
  if (!canUndo(rows, runs, await latestResults(ids), user.id, commissioner)) throw new HttpError(409, "Undo the later change to this episode first");
  // Lock it down (step 15 part 4) freezes the rules for the season, and an undo is a change to them too (Lock it down's own line
  // isn't: it's how it comes off). The couch's rulebook is frozen while any game here is locked, a setting while its own game is.
  const frozen = rows.filter((r) => freezes(r.undo!));
  const asks = frozen.some((r) => r.undo!.type === "rulebook") ? here.map((g) => g.leagueId) : frozen.map((r) => r.league_id);
  if (asks.length && (await anyLockedDown(asks))) throw new HttpError(409, FROZEN);

  // An answer someone sent (step 6b): taken back once, for every league on the season, then its lines are marked.
  const first = rows[0].undo!;
  if (first.type === "submission") {
    await withdrawResults(first.researchId, couchId, user.id);
    await pool.query("UPDATE league_changes SET undone_at = now(), undone_by = $3 WHERE batch = $1 AND league_id = ANY($2::uuid[]) AND undone_at IS NULL", [batch, ids, user.id]);
    return { undone: rows.length, text: rows[0].text };
  }

  // A deleted game (step 10 part 2b) comes back: its people, its group, what scored meanwhile.
  if (first.type === "game") {
    for (const r of rows) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await restoreGame(client, r.league_id, r.undo as GameUndo);
        await client.query("UPDATE league_changes SET undone_at = now(), undone_by = $2 WHERE id = $1 AND undone_at IS NULL", [r.id, user.id]);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    }
    return { undone: rows.length, text: rows[0].text };
  }

  for (const r of rows) {
    const undo = r.undo!;
    const mark = async (client: PoolClient) => {
      const { rowCount } = await client.query("UPDATE league_changes SET undone_at = now(), undone_by = $2 WHERE id = $1 AND undone_at IS NULL", [r.id, user.id]);
      if (!rowCount) throw new HttpError(409, "That's already been undone");
    };
    if (undo.type === "role") {
      const { rows: m } = await pool.query("SELECT role FROM league_memberships WHERE league_id = $1 AND user_id = $2", [r.league_id, undo.userId]);
      if (m[0]?.role !== undo.after) throw new HttpError(409, "Their role has changed since");
      await setLeagueRole(r.league_id, undo.userId, undo.before, mark);
      continue;
    }
    await withLeagueLock(r.league_id, async (s, client) => {
      const settings = s.settings as unknown as Record<string, unknown>;
      if (freezes(undo) && StateLogic.GhostLogic.lockedDown(s)) throw new HttpError(409, FROZEN);
      if (undo.type === "results") undoResults(s, undo);
      else if (undo.type === "settings") {
        if (JSON.stringify(settings[undo.field] ?? null) !== JSON.stringify(undo.after)) throw new HttpError(409, "That setting has changed since");
        refused(StateLogic.updateSettings(s, undo.field, undo.before), 409);
      } else if (undo.type === "settingsSet") {
        if (Object.keys(undo.after).some((k) => JSON.stringify(settings[k] ?? null) !== JSON.stringify(undo.after[k]))) throw new HttpError(409, "Those settings have changed since");
        for (const [k, v] of Object.entries(undo.before)) {
          if (v === null) delete settings[k];
          else settings[k] = v;
        }
        // The fields are back as they were: a league carrying its spec carries theirs (the game-specs flag), before the
        // waiver switches below are read from it.
        StateLogic.syncGame(s);
        StateLogic.WaiverLogic.mirrorLegacy(s);
        // An archive taken back (step 10 part 2b): what came in while it stood still reaches it now.
        if ("archivedAt" in undo.before && !settings.archivedAt) await syncLeagueDecisions(client, r.league_id, s);
      } else if (undo.type === "ruling") {
        // The house ruling comes off: the shared result applies here again.
        await client.query("DELETE FROM league_rulings WHERE league_id = $1 AND decision_id = $2", [r.league_id, undo.decisionId]);
        await syncLeagueDecisions(client, r.league_id, s, { noCorrections: true });
      } else if (undo.type === "rulings") {
        // A result changed in these games only (fix-here.ts): each ruling as it was, and the game's own results back.
        for (const w of undo.was) {
          await client.query("DELETE FROM league_rulings WHERE league_id = $1 AND decision_id = $2", [r.league_id, w.decisionId]);
          if (w.keeps) await client.query("INSERT INTO league_rulings (league_id, decision_id, keeps, ruled_by) VALUES ($1, $2, $3::jsonb, $4)", [r.league_id, w.decisionId, JSON.stringify(w.keeps), user.id]);
        }
        await syncLeagueDecisions(client, r.league_id, s, { noCorrections: true });
        for (const o of undo.own as DecisionFact[]) applyDecision(s, o, []);
        if ((undo.own as DecisionFact[]).some((o) => o.kind === "elimination")) orderPlacementsByEpisode(s);
      } else if (undo.type === "waivers") {
        const p = currentWeek(s);
        if (!p || p.id !== undo.periodId || p.phase !== "processed" || !p.run) throw new HttpError(409, "That waiver run can't be taken back any more");
        const refused = undoRun(s);
        if (refused) throw new HttpError(409, refused);
      } else if (undo.type === "replace") {
        await undoReplace(client, r.league_id, s, undo);
      } else if (undo.type === "draftPick") {
        // Only the draft's last pick comes back (the one after it was made with it gone from the board).
        const last = s.draftLog?.[s.draftLog.length - 1];
        if (!last || last.castawayId !== undo.castawayId || last.n !== undo.n || s.draftPicksMade !== undo.n) throw new HttpError(409, "Picks came after it: take those back first");
        StateLogic.undraft(s, undo.castawayId);
      } else if (undo.type === "episodeLock") {
        // Settings Round 3b (rule 6): the lock as it was, while that episode is still current and has no results.
        const ep = s.episodes.find((e) => e.id === undo.episodeId);
        if (!ep || StateLogic.currentEpisode(s)?.id !== ep.id) throw new HttpError(409, "That episode has moved on");
        if (StateLogic.episodeHasResults(ep)) throw new HttpError(409, "Its results are in: it stays locked");
        if (!!ep.lineupsLocked !== undo.after.lineupsLocked || !!ep.openPastAir !== undo.after.openPastAir) throw new HttpError(409, "The lock has changed since");
        setLockFlags(ep, undo.before);
      } else if (undo.type === "questionList") {
        const now = (StateLogic.gameOf(s)?.ask ?? []).map((q: { id: string }) => q.id);
        if (now.join() !== undo.after.join()) throw new HttpError(409, "Its questions have changed since");
        await setQuestions(s, r.league_id, seasonId, undo.before);
      } else if (undo.type === "bot") {
        if (undo.action === "add") {
          const problem = removeProblem(s);
          if (problem) throw new HttpError(409, problem);
          if (!s.players.some((p) => p.id === undo.playerId)) throw new HttpError(409, "It's gone already");
          StateLogic.removePlayer(s, undo.playerId!);
        } else if (undo.action === "level") {
          const bot = botsIn(s).find((p) => p.id === undo.playerId);
          if (!bot) throw new HttpError(409, "It's gone already");
          if (bot.botLevel !== undo.after) throw new HttpError(409, "Its level has changed since");
          bot.botLevel = undo.before as typeof bot.botLevel;
        } else {
          const problem = restoreProblem(s, undo.seats ?? []);
          if (problem) throw new HttpError(409, problem);
          restoreBots(s, undo.seats ?? []);
        }
      } else if (undo.type === "member") await restoreMember(s, client, r.league_id, undo);
      else if (undo.type === "rulebook") await undoRulebookChange(client, r.league_id, s, undo);
      await mark(client);
    });
    // (Somebody back in a game is back in that game: on its couch only if they never left it. couches.ts)
    // A game's points, put back after its people had been told they'd changed (game-points.ts): they're told that too.
    if (r.kind === "rules.points") notifyPointsBack({ leagueId: r.league_id, batch: r.batch });
  }
  return { undone: rows.length, text: rows[0].text };
}

/** Whether putting this back changes what Lock it down freezes: the couch's rulebook, Game settings or the points. */
function freezes(undo: ChangeUndo): boolean {
  if (undo.type === "rulebook") return true;
  if (undo.type === "settings") return FROZEN_FIELDS.has(undo.field);
  if (undo.type === "settingsSet") return Object.keys(undo.after).some((k) => FROZEN_FIELDS.has(k));
  return false;
}

/**
 * Someone taken out of a game (or who left it) comes back: their seat (reclaimed, or put back as it was if it went: seat-back.ts) and
 * membership. Recent changes' Undo, and the desk's Put back (docs/PLAN-desk-parity.md part 6b), at any time.
 */
export async function restoreMember(s: LeagueState, client: PoolClient, leagueId: string, undo: MemberUndo): Promise<void> {
  const { rows } = await client.query("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, undo.userId]);
  if (rows.length) throw new HttpError(409, "They're back in already");
  const { rows: who } = await client.query(`SELECT 1 FROM "user" WHERE id = $1`, [undo.userId]);
  if (!who.length) throw new HttpError(409, "Their account was deleted");
  let playerId = undo.playerId;
  const seat = s.players.find((p) => p.id === playerId);
  let slot = 0;
  if (undo.shared && seat && !seat.disabled) {
    // A team they shared (step A10 part 4b), still held by the others on it: back on it while it has room.
    const share = await shareCheck(client, leagueId, s, playerId, { back: true });
    if ("problem" in share) throw new HttpError(409, `Their team has changed since: ${share.problem.charAt(0).toLowerCase()}${share.problem.slice(1)}`);
    slot = share.slot;
  } else if (seat?.disabled && (!seat.disabledFromUserId || seat.disabledFromUserId === undo.userId)) StateLogic.reclaimPlayer(s, playerId);
  else if (undo.removed || !seat) playerId = putSeatBack(s, undo);
  else throw new HttpError(409, "Their seat has changed since");
  await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through, explainer_seen_at, seat_slot) VALUES ($1, $2, $3, $4, $5, now(), $6)", [
    leagueId,
    undo.userId,
    playerId,
    undo.role,
    undo.seen,
    slot,
  ]);
}
