import { createHash } from "crypto";
import { reaching, type LiveResult, type ResearchFact, type Seen, type Viewer } from "@/lib/game/live-results";
import { LATE_MS } from "@/lib/game/watch-along";
import type { PoolClient } from "pg";
import { pool } from "./db";
import { sharesSql } from "./guard";

// Community scoring, the read (docs/PLAN-community-scoring.md; the rules are src/lib/game/live-results.ts; migration 0457). Watch
// along's poll (watch-along.ts watchRead) carries what reaches you when it asks (`rv`): the couch's results (from people on it who
// share their watch along reactions, or their play in your together session, as its reactions are) and your own, judged against
// research's results once they're in; and nothing (null) while the version it has still holds. The writes are
// live-results-write.ts. Nothing here is a final result.

/** A result as it reaches you, with who added it by name for its faces. */
export interface LiveSeen extends Seen {
  names: string[];
}

/** Where your watch along is: your clock (ms into the episode, never past what's aired) and your together session, if any. */
export interface LiveView {
  at: number;
  session: string | null;
}

interface TapRow {
  id: string;
  entry: string;
  kind: "event" | "elimination";
  moment: string;
  method: string | null;
  people: string[];
  segment: string | null;
  slot: string | null;
  units: number | null;
  user_id: string;
  runtime_ms: number;
  mode: "stream" | "live";
  confirmed_at: Date;
  taken_back_at: Date | null;
  name: string;
}

// The parameters every query here shares: $1 season, $2 episode, $3 couch (null: on your own), $4 you, $5 your together session.
const ON_EPISODE = "r.season_id = $1 AND r.episode = $2 AND r.couch_id IS NOT DISTINCT FROM $3::uuid";
// A tap made in your together session: after it began, by someone in it now (watch-along.ts SAID_TOGETHER, for taps; the rules'
// tapDelay reads the same from Viewer.together).
const TAP_TOGETHER = `($5::uuid IS NOT NULL AND t.confirmed_at >= (SELECT created_at FROM watch_sessions WHERE id = $5::uuid)
  AND EXISTS (SELECT 1 FROM watch_session_people p WHERE p.session_id = $5::uuid AND p.user_id = t.user_id AND p.left_at IS NULL))`;
// The taps you may see, as watch along's reactions: yours, and the couch's people's who share their reactions, or their play in
// your together session.
const TAP_SEEN = `(t.user_id = $4 OR ($3::uuid IS NOT NULL AND t.user_id IN (SELECT user_id FROM couch_members WHERE couch_id = $3::uuid)
  AND (${sharesSql("reactions", "t.user_id", "r.season_id")} OR (${sharesSql("play", "t.user_id", "r.season_id")} AND ${TAP_TOGETHER}))))`;

/**
 * A couch's results on an episode (none: yours alone), as the rules read them, and who added each by name: the taps you may see,
 * or with `all` every tap on the couch's (the write's agreeing: the same result is one, whoever can see whose taps).
 */
export async function couchResults(
  seasonId: string,
  n: number,
  couchId: string | null,
  me: string,
  opts: { db?: Pick<PoolClient, "query">; all?: boolean; session?: string | null } = {}
): Promise<{ results: LiveResult[]; names: Map<string, string> }> {
  const { rows } = await (opts.db ?? pool).query<TapRow>(
    `SELECT r.id, r.entry, r.kind, r.moment, r.method, r.people, r.segment, r.slot, r.units,
            t.user_id, t.runtime_ms, t.mode, t.confirmed_at, t.taken_back_at, COALESCE(u.username, u.name) AS name
       FROM live_results r
       JOIN live_result_taps t ON t.result_id = r.id
       JOIN "user" u ON u.id = t.user_id
      WHERE ${ON_EPISODE} AND (($6::boolean AND $3::uuid IS NOT NULL) OR ${TAP_SEEN})`,
    [seasonId, n, couchId, me, opts.session ?? null, !!opts.all]
  );
  const byId = new Map<string, LiveResult>();
  const names = new Map<string, string>();
  for (const r of rows) {
    names.set(r.user_id, r.name);
    const res = byId.get(r.id) ?? { id: r.id, entry: r.entry, kind: r.kind, moment: r.moment, method: r.method, people: r.people, segment: r.segment, slot: r.slot, units: r.units, taps: [] };
    res.taps.push({ userId: r.user_id, at: r.runtime_ms, mode: r.mode, confirmedAt: new Date(r.confirmed_at).getTime(), takenBack: !!r.taken_back_at });
    byId.set(r.id, res);
  }
  return { results: [...byId.values()], names };
}

/** Research's results for the episode as facts, or null while it has none (a night nobody left counts as in). */
export async function researchFacts(seasonId: string, n: number): Promise<ResearchFact[] | null> {
  const { rows } = await pool.query<{ kind: string; castaway_name: string; event_type: string | null; method: string | null }>(
    `SELECT kind, castaway_name, event_type, method FROM season_decisions
      WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('event', 'elimination', 'noexit')`,
    [seasonId, n]
  );
  if (!rows.length) return null;
  return rows
    .filter((r) => r.kind !== "noexit")
    .map((r) => ({ kind: r.kind as ResearchFact["kind"], castawayName: r.castaway_name, eventType: r.event_type, method: r.method }));
}

// The events research answers for a season (its rulebook's research and implied rules). The watch along polls every 5 s, so
// this asks only for their award ids (a few hundred bytes; the whole rulebook row is ~30 KB), and at most every 30 s a season.
const ANSWERED_KEPT_MS = 30_000;
const answeredKept = new Map<string, { at: number; ids: Set<string> }>();
/** The event ids research answers on a season: a draft result on any other (a moment the league answers) is never research's to judge. */
export async function answeredEvents(seasonId: string): Promise<Set<string>> {
  const kept = answeredKept.get(seasonId);
  if (kept && Date.now() - kept.at < ANSWERED_KEPT_MS) return kept.ids;
  const { rows } = await pool.query<{ award: string }>(
    `SELECT DISTINCT x->>'award' AS award
       FROM rulebooks r,
            jsonb_array_elements(
              CASE WHEN jsonb_typeof(r.compiled->'rules'->'research') = 'array' THEN r.compiled->'rules'->'research' ELSE '[]'::jsonb END ||
              CASE WHEN jsonb_typeof(r.compiled->'rules'->'implied') = 'array' THEN r.compiled->'rules'->'implied' ELSE '[]'::jsonb END) x
      WHERE r.owner_kind = 'season' AND r.season_id = $1 AND r.status <> 'archived' AND x->>'award' IS NOT NULL`,
    [seasonId]
  );
  const ids = new Set(rows.map((r) => r.award));
  answeredKept.delete(seasonId);
  answeredKept.set(seasonId, { at: Date.now(), ids });
  if (answeredKept.size > 200) answeredKept.delete(answeredKept.keys().next().value as string);
  return ids;
}

/** Who's in a together session now and when it began, as the rules read it (Viewer.together). */
async function sessionPeople(session: string | null): Promise<Viewer["together"]> {
  if (!session) return null;
  const { rows } = await pool.query<{ since: Date; people: string[] | null }>(
    `SELECT s.created_at AS since, array_agg(p.user_id) FILTER (WHERE p.left_at IS NULL) AS people
       FROM watch_sessions s LEFT JOIN watch_session_people p ON p.session_id = s.id
      WHERE s.id = $1 GROUP BY s.created_at`,
    [session]
  );
  return rows[0] ? { people: new Set(rows[0].people ?? []), since: new Date(rows[0].since).getTime() } : null;
}

/**
 * What reaches you now on episode n: the couch's results and your own, through your clock, watching together or not; covered
 * until you open one, never one you've hidden, never a draft research proved wrong that you hadn't seen (one you'd opened or
 * added stays, marked, so it's corrected in front of you).
 */
export async function liveResultsRead(userId: string, seasonId: string, n: number, couchId: string | null, view: LiveView): Promise<LiveSeen[]> {
  const { results, names } = await couchResults(seasonId, n, couchId, userId, { session: view.session });
  if (!results.length) return [];
  const [marks, research, answered, together] = await Promise.all([
    pool.query<{ result_id: string; revealed_at: Date | null; hidden_at: Date | null }>(
      "SELECT result_id, revealed_at, hidden_at FROM live_result_marks WHERE user_id = $1 AND result_id = ANY($2::uuid[])",
      [userId, results.map((r) => r.id)]
    ),
    researchFacts(seasonId, n),
    answeredEvents(seasonId),
    sessionPeople(view.session),
  ]);
  const revealed = new Set(marks.rows.filter((m) => m.revealed_at).map((m) => m.result_id));
  const hidden = new Set(marks.rows.filter((m) => m.hidden_at).map((m) => m.result_id));
  const mine = new Set(results.filter((r) => r.taps.some((t) => t.userId === userId && !t.takenBack)).map((r) => r.id));
  const seen = reaching(results, { userId, at: view.at, together, revealed, hidden }, research, answered, new Set([...revealed, ...mine]));
  return seen.map((s) => ({ ...s, names: s.by.map((id) => names.get(id) ?? "") }));
}

/**
 * What the read would send you now, as a version: it changes when a tap reaches you on your clock (the count of those that
 * have: for the same taps, that count is which ones) or anything you'd be sent changes (a tap, a take back, who shares, your
 * marks, research's results). One row of a few dozen bytes, so watch along's poll asks it each 5 s and reads the results only
 * when it moves. The delay here is the rules' tapDelay: yours and your together session's at once, the rest LATE_MS.
 */
export async function liveResultsVersion(userId: string, seasonId: string, n: number, couchId: string | null, view: LiveView): Promise<string> {
  const { rows } = await pool.query<{ taps: string; marks: string; research: string }>(
    `SELECT
       (SELECT concat_ws(':', count(*), count(DISTINCT r.id),
                 count(*) FILTER (WHERE t.taken_back_at IS NULL AND t.runtime_ms + CASE WHEN t.user_id = $4 OR ${TAP_TOGETHER} THEN 0 ELSE $7::int END <= $6::int),
                 extract(epoch FROM max(t.confirmed_at)), extract(epoch FROM max(t.taken_back_at)))
          FROM live_results r JOIN live_result_taps t ON t.result_id = r.id WHERE ${ON_EPISODE} AND ${TAP_SEEN}) AS taps,
       (SELECT concat_ws(':', count(*), extract(epoch FROM max(greatest(m.revealed_at, m.hidden_at))))
          FROM live_result_marks m JOIN live_results r ON r.id = m.result_id WHERE m.user_id = $4 AND ${ON_EPISODE}) AS marks,
       (SELECT md5(coalesce(string_agg(concat_ws(':', kind, castaway_name, event_type, method), ';' ORDER BY kind, castaway_name, event_type, method), ''))
          FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('event', 'elimination', 'noexit')) AS research`,
    [seasonId, n, couchId, userId, view.session, Math.floor(view.at), LATE_MS]
  );
  const r = rows[0];
  return createHash("sha1").update(`${r.taps}|${r.marks}|${r.research}`).digest("base64url").slice(0, 16);
}
