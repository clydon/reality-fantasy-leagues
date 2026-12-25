import type { PoolClient } from "pg";
import { sportsGameName } from "@/lib/sports/play-name";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { pool, HttpError, syncStagesFor } from "./db";
import { logDesk } from "./desk";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { games, seasonHeaders, type Game } from "./show-space";

// "Just this game" (docs/PLAN-ways-in.md, slice 1a): whoever started a couch leaves somebody on it with only the games of its they play. Their row
// goes from couch_members and their seats stay, which is all a guest is (couches.ts): they keep each game, its table, their picks and points, and
// stop seeing everything else of the couch's: its Chat, its shows, its other games, where anybody is. The couch keeps what they said in it.
//
// Nobody's told: no push, nothing in Chat, no line in a game's Recent changes. The desk's history of the couch says who did it and when, and holds
// what the Undo on the toast puts back. What the couch had sent to them goes with it: a poll, a planned night, a game started, somebody joining, in
// their bell; and their phones forget the pages they'd kept (0493), or Home would come up with the couch on it once more before asking.
//
// A game always has somebody on the couch to run it, where anybody on it plays: one they ran alone goes to whoever started the couch, if they're in it, else to
// whoever's been in it longest (a week's sheet of picks is run by whoever picked first).

/** How long the toast's Undo has, and the slowest phone's request after it. */
const UNDO_MS = 120_000;

type Queryable = Pick<PoolClient, "query">;

/** A game they keep, as its row draws it. */
export interface KeptGame {
  leagueId: string;
  seasonId: string | null;
  /** The one name every list gives it ("Week 16 picks", "Lineup League"). */
  name: string;
  /** What it's on, for its picture: its show's name and art, or its league ("football/nfl"). */
  show: string;
  artUrl: string | null;
  league: string | null;
}

export interface JustGames {
  name: string;
  /** What they'd keep that's still going; somebody with nothing going, all they've played. */
  keeps: KeptGame[];
  /** And how many they've finished, which stay theirs too. */
  past: number;
  /** The couch's other games, which they'd stop seeing: how many are still going. */
  others: number;
}

/** The couch's games as one of its people has them: theirs, and the rest. A stage is its game's, and a call is a moment of one. */
async function theirGames(couchId: string, userId: string): Promise<{ mine: Game[]; others: Game[] }> {
  const all = (await games(userId, { couchIds: [couchId] })).filter((g) => !g.stageOf);
  const mine = all.filter((g) => g.yourRole);
  return { mine, others: all.filter((g) => !g.yourRole && !g.archived && !g.liveCall) };
}

/** Which of these are still being played. A couch keeps every game it's had, and last month's coin toss is nothing to keep or to lose: a show's is till its
 *  season's over, a sport's while there's a game of its to come or one that started in the last half day. */
async function going(list: Game[]): Promise<Set<string>> {
  if (!list.length) return new Set();
  const { rows } = await pool.query(
    `SELECT l.id FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE l.id = ANY($1::uuid[]) AND CASE WHEN s.kind <> 'sport' THEN ss.status IS DISTINCT FROM 'completed'
        ELSE NOT EXISTS (SELECT 1 FROM season_events e WHERE e.season_id = ss.id)
          OR EXISTS (SELECT 1 FROM season_events e WHERE e.season_id = ss.id AND e.starts_at > now() - interval '12 hours' AND e.episode >= COALESCE((l.settings->>'startEpisode')::int, 1)
                       AND e.episode <= COALESCE((l.settings->>'endEpisode')::int, e.episode)) END`,
    [list.map((g) => g.leagueId)]
  );
  return new Set(rows.map((r) => r.id as string));
}

/** Whoever started the couch, asking about somebody else on it who plays something there. */
async function about(user: SessionUser, couchId: string, userId: string, db: Queryable = pool): Promise<string> {
  if ((await requireCouch(user, couchId)) !== "owner") throw new HttpError(403, "Only whoever started the couch does that");
  if (userId === user.id) throw new HttpError(400, "That's you: to go yourself, leave the couch");
  const { rows } = await db.query(
    `SELECT left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name FROM couch_members cm JOIN "user" u ON u.id = cm.user_id WHERE cm.couch_id = $1 AND cm.user_id = $2`,
    [couchId, userId]
  );
  if (!rows.length) throw new HttpError(404, "They're not on the couch");
  return rows[0].name as string;
}

/** What it would leave them with, and what they'd stop seeing: said before it's done. */
export async function justGames(user: SessionUser, couchId: string, userId: string): Promise<JustGames> {
  const name = await about(user, couchId, userId);
  const { mine, others } = await theirGames(couchId, userId);
  const all = mine.filter((g) => !g.liveCall);
  const on = await going([...all, ...others]);
  const now = all.filter((g) => !g.archived && on.has(g.leagueId));
  const kept = now.length ? now : all;
  const headers = await seasonHeaders([...new Set(kept.map((g) => g.seasonId).filter((id): id is string => !!id))]);
  const keeps = kept.map((g): KeptGame => {
    const h = g.seasonId ? headers.get(g.seasonId) : undefined;
    return { leagueId: g.leagueId, seasonId: g.seasonId, name: g.on ? sportsGameName(g) : g.name.trim() || g.gameName, show: h?.show.name ?? g.gameName, artUrl: h?.show.artUrl ?? null, league: h?.sportsLeague ?? null };
  });
  return { name, keeps, past: all.length - kept.length, others: others.filter((g) => on.has(g.leagueId)).length };
}

interface Was {
  member: Record<string, unknown>;
  roles: { leagueId: string; userId: string; role: string }[];
  plans: Record<string, unknown>[];
  /** Their own codes for the couch that still worked, and what each was to stop at. */
  codes: { code: string; expires_at: string | null }[];
  hubCouch: boolean;
}

/** Leaves them with just those games. Answers what its Undo sends back. */
export async function leaveWithGames(user: SessionUser, couchId: string, userId: string): Promise<{ id: string; name: string }> {
  const name = await about(user, couchId, userId);
  const { mine } = await theirGames(couchId, userId);
  if (!mine.some((g) => !g.liveCall)) throw new HttpError(409, `${name} isn't in a game here`);
  const ids = mine.map((g) => g.leagueId);
  const touched = new Set<string>();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: row } = await client.query("SELECT to_jsonb(m) AS row, m.role FROM couch_members m WHERE m.couch_id = $1 AND m.user_id = $2 FOR UPDATE", [couchId, userId]);
    if (!row.length) throw new HttpError(409, `${name} isn't on the couch now`);
    if (row[0].role === "owner") throw new HttpError(409, "They started the couch");
    const was: Was = { member: row[0].row, roles: [], plans: [], codes: [], hubCouch: false };
    const { rows: seats } = await client.query<{ league_id: string; user_id: string; role: string; here: boolean; mine: boolean }>(
      `SELECT m.league_id, m.user_id, m.role, m.user_id = $3 AS mine, EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = $2 AND cm.user_id = m.user_id) AS here
         FROM league_memberships m WHERE m.league_id = ANY($1::uuid[]) ORDER BY m.created_at, m.user_id FOR UPDATE OF m`,
      [ids, couchId, user.id]
    );
    const give = async (leagueId: string, to: string, role: string, had: string) => {
      was.roles.push({ leagueId, userId: to, role: had });
      touched.add(leagueId);
      await client.query("UPDATE league_memberships SET role = $3 WHERE league_id = $1 AND user_id = $2", [leagueId, to, role]);
    };
    for (const leagueId of ids) {
      const on = seats.filter((s) => s.league_id === leagueId);
      const theirs = on.find((s) => s.user_id === userId);
      if (!theirs || theirs.role === "member") continue;
      const next = on.some((s) => s.user_id !== userId && s.role === "commissioner") ? null : (on.find((s) => s.mine) ?? on.find((s) => s.here && s.user_id !== userId));
      // Nobody from the couch plays it: it's theirs to run, wherever they are.
      if (next === undefined && theirs.role === "commissioner") continue;
      if (next && theirs.role === "commissioner") await give(leagueId, next.user_id, "commissioner", next.role);
      await give(leagueId, userId, "member", theirs.role);
    }
    await client.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couchId, userId]);
    // Whoever they've sent the couch's link to would still come onto it by theirs: that's for the people on it to say.
    const { rows: codes } = await client.query(
      `UPDATE couch_invites i SET expires_at = now() FROM couch_invites had
        WHERE had.code = i.code AND i.couch_id = $1 AND i.created_by = $2 AND (i.expires_at IS NULL OR i.expires_at > now()) RETURNING i.code, had.expires_at`,
      [couchId, userId]
    );
    was.codes = codes;
    // The couch's planned nights still to come go on without them: nobody's invited, and nobody's told if one's called off.
    const { rows: plans } = await client.query(
      `DELETE FROM watch_plan_people x USING watch_plans p WHERE p.id = x.plan_id AND p.couch_id = $1 AND x.user_id = $2 AND p.created_by IS DISTINCT FROM $2 AND p.starts_at > now() - interval '1 day' RETURNING to_jsonb(x) AS row`,
      [couchId, userId]
    );
    was.plans = plans.map((p) => p.row);
    await client.query("UPDATE watch_session_people p SET left_at = now() FROM watch_sessions s WHERE s.id = p.session_id AND s.couch_id = $1 AND p.user_id = $2 AND p.left_at IS NULL", [couchId, userId]);
    await client.query("DELETE FROM sports_watching WHERE couch_id = $1 AND user_id = $2", [couchId, userId]);
    await client.query(
      `UPDATE game_join_requests r SET decided_at = now(), decided_by = $2, outcome = 'withdrawn' FROM leagues l
        WHERE l.id = r.league_id AND l.couch_id = $1 AND r.user_id = $2 AND r.decided_at IS NULL`,
      [couchId, userId]
    );
    const { rowCount: hub } = await client.query("UPDATE user_settings SET hub_couch = NULL WHERE user_id = $2 AND hub_couch::text = $1::text", [couchId, userId]);
    was.hubCouch = !!hub;
    await tidyBell(client, couchId, userId);
    // What their phones kept of the couch's isn't theirs to be shown again (kept-reads.tsx).
    await client.query("INSERT INTO user_hidden_again (user_id) VALUES ($1)", [userId]);
    const id = await logDesk(client as PoolClient, {
      entity: "couch",
      entityId: couchId,
      action: "just-games",
      text: `Left ${name} with just ${ids.length === 1 ? "their game" : `their ${ids.length} games`}`,
      before: was,
      after: { userId, games: ids },
      userId: user.id,
    });
    await client.query("COMMIT");
    await syncStagesFor([...touched]);
    return { id, name };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/** The couch's own notices to them, gone from their bell: somebody joining it, a game of its they aren't in, a poll, a planned night, a line of bingo. */
async function tidyBell(client: Queryable, couchId: string, userId: string): Promise<void> {
  await client.query(
    `DELETE FROM notifications n WHERE n.user_id = $2 AND n.key IS NOT NULL AND (
        n.key LIKE 'couch-joined:' || $1::text || ':%' OR n.key LIKE 'livecall:' || $1::text || ':%'
        OR (n.key LIKE 'started:%' AND EXISTS (SELECT 1 FROM leagues l WHERE l.id::text = substr(n.key, 9) AND l.couch_id = $1::uuid
                                                  AND NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = $2)))
        OR (n.key LIKE 'poll:%' AND EXISTS (SELECT 1 FROM couch_polls p WHERE p.id::text = substr(n.key, 6) AND p.couch_id = $1::uuid))
        OR (n.key LIKE 'planned:%' AND EXISTS (SELECT 1 FROM watch_plans p WHERE p.id::text = substr(n.key, 9) AND p.couch_id = $1::uuid))
        OR (n.key LIKE 'plan-off:%' AND EXISTS (SELECT 1 FROM watch_plans p WHERE p.id::text = split_part(n.key, ':', 2) AND p.couch_id = $1::uuid))
        OR (n.key LIKE 'show-call:%' AND EXISTS (SELECT 1 FROM show_calls c WHERE c.id::text = substr(n.key, 11) AND c.couch_id = $1::uuid))
        OR (n.key LIKE 'bingo:%' AND split_part(n.key, ':', 4) <> $2 AND EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = $1::uuid AND cm.user_id = split_part(n.key, ':', 4))))`,
    [couchId, userId]
  );
}

/** Its Undo, by whoever did it, while the toast is up: they're on the couch as they were. (What went from their bell stays gone.) */
export async function backOnCouch(user: SessionUser, couchId: string, userId: string, id: unknown): Promise<{ ok: true }> {
  if ((await requireCouch(user, couchId)) !== "owner") throw new HttpError(403, "Only whoever started the couch does that");
  if (typeof id !== "string" || !isUuid(id)) throw new HttpError(400, "Which one?");
  const client = await pool.connect();
  let was: Was;
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE admin_changes SET undone_at = now(), undone_by = $3
        WHERE id = $1 AND entity = 'couch' AND entity_id = $2 AND action = 'just-games' AND user_id = $3 AND after->>'userId' = $4 AND undone_at IS NULL
          AND created_at > now() - $5 * interval '1 millisecond' RETURNING before`,
      [id, couchId, user.id, userId, UNDO_MS]
    );
    if (!rows.length) throw new HttpError(409, "Too late to undo: ask them back with the couch's link");
    was = rows[0].before as Was;
    await client.query("INSERT INTO couch_members SELECT r.* FROM jsonb_populate_record(NULL::couch_members, $1::jsonb) r ON CONFLICT DO NOTHING", [JSON.stringify(was.member)]);
    for (const r of was.roles) await client.query("UPDATE league_memberships SET role = $3 WHERE league_id = $1 AND user_id = $2", [r.leagueId, r.userId, r.role]);
    for (const p of was.plans) await client.query("INSERT INTO watch_plan_people SELECT r.* FROM jsonb_populate_record(NULL::watch_plan_people, $1::jsonb) r ON CONFLICT DO NOTHING", [JSON.stringify(p)]);
    for (const c of was.codes) await client.query("UPDATE couch_invites SET expires_at = $3 WHERE code = $1 AND couch_id = $2", [c.code, couchId, c.expires_at]);
    if (was.hubCouch) await client.query("UPDATE user_settings SET hub_couch = $2 WHERE user_id = $1 AND hub_couch IS NULL", [userId, couchId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  await syncStagesFor([...new Set(was.roles.map((r) => r.leagueId))]);
  return { ok: true };
}
