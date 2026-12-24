import { after } from "next/server";
import type { LeagueState } from "@/lib/game/types";
import { castStats } from "@/lib/game/cast-stats";
import StateLogic from "@/lib/game/state-logic.js";
import { numberFor, numbersIn, type HubNumber, type SeasonNumber } from "@/lib/hub/number";
import type { SessionUser } from "./auth-helpers";
import { pool } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { readStates } from "./league-states";
import { seasonMarks } from "./marks";
import { seasonSchedules } from "./schedule";
import { seasonFactsFor } from "./season-stats";

// The number that surprises, under Channels' first view (docs/PLAN-hub.md, slice 7; what surprises: lib/hub/number.ts). Working out a season's
// is dear (200 to 490 ms of a fast machine's time a show), so nobody waits for it: it's kept, one row a season and a mark (season_numbers,
// 0499), for whoever is there, and a look that finds none, or one from before the season last moved, is answered with what's kept and has it
// made after. What a season's row says is what anyone at that mark may know: nothing of a game's, nor of who's looking, is in it. Whose team
// they're on is the reader's own, said as it's read.

/** Made again no oftener than this while a night's results come in. */
const REST_MS = 15 * 60_000;
/** Fewer episodes than this and everything's a first. */
const FROM = 4;
/** Seasons read at a time: the ones I moved in last. */
const MOST = 4;
/** When what a number is called last changed (lib/hub/number.ts): one kept from before that is made again, since a season that's over never
 *  moves. Set it a little after the release that changes it. */
const SAID_SINCE = "2026-12-24T18:00:00Z";

interface Row {
  season_id: string;
  name: string;
  number: number | null;
  numbers: SeasonNumber[] | null;
  stale: boolean;
}

/** A season as anyone at this mark may know it, its clear leaders kept. */
async function make(seasonId: string, mark: number, v: string): Promise<void> {
  const f = await seasonFactsFor(null, seasonId, null, mark);
  const stats = castStats(f.facts, { seen: mark, book: f.book });
  await pool.query(
    `INSERT INTO season_numbers (season_id, mark, v, numbers) VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (season_id, mark) DO UPDATE SET v = EXCLUDED.v, numbers = EXCLUDED.numbers, made_at = now()`,
    [seasonId, mark, v, JSON.stringify(numbersIn(stats))]
  );
}
const making = new Set<string>();
/** One at a time, after the answer's gone: the server has one core. */
async function makeAll(todo: { id: string; mark: number; v: string }[]) {
  for (const t of todo) {
    const key = `${t.id}:${t.mark}`;
    if (making.has(key)) continue;
    making.add(key);
    await make(t.id, t.mark, t.v)
      .catch((e) => console.error(`[season-number] ${key}:`, e))
      .finally(() => making.delete(key));
  }
}

/** The names on this person's team in each of these seasons, in every game of theirs with one, as it stands at their mark. */
async function teamsOf(userId: string, marks: Map<string, number>): Promise<Map<string, Set<string>>> {
  const { rows } = await pool.query<{ id: string; player_id: string; season_id: string }>(
    `SELECT l.id, m.player_id, ss.id AS season_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND m.player_id IS NOT NULL AND ss.id = ANY($2::uuid[]) AND l.deleted_at IS NULL`,
    [userId, [...marks.keys()]]
  );
  const states = rows.length ? await readStates(rows.map((r) => r.id)) : new Map<string, LeagueState>();
  const out = new Map<string, Set<string>>();
  for (const r of rows) {
    const s = states.get(r.id);
    const ep = s && [...s.episodes].reverse().find((e) => e.number <= marks.get(r.season_id)!);
    if (!s || !ep) continue;
    let team: string[] = [];
    try {
      team = StateLogic.ActiveRosterLogic.teamFor(s, ep, r.player_id);
    } catch {
      // a game with no teams
    }
    const names = team.flatMap((id) => s.castaways.find((c) => c.id === id)?.name ?? []);
    out.set(r.season_id, new Set([...(out.get(r.season_id) ?? []), ...names]));
  }
  return out;
}

/** This person's number, or null: most days there's none. */
export async function hubNumber(user: SessionUser): Promise<HubNumber | null> {
  const { rows: mine } = await pool.query<{ id: string }>(
    `SELECT f.season_id AS id FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id
      WHERE f.user_id = $1 AND f.following AND s.kind IN ('competition', 'series') AND f.seen_through >= $2
      ORDER BY COALESCE(f.seen_at, f.updated_at) DESC LIMIT $3`,
    [user.id, FROM, MOST]
  );
  if (!mine.length) return null;
  const ids = mine.map((r) => r.id);
  const seen = await seasonMarks(user.id, ids, seasonSchedules(ids));
  // Everything as it comes: up to the last results there are, which is what any mark past them reads.
  const marks = new Map([...seen].flatMap(([id, n]) => (n >= FROM ? [[id, Number.isFinite(n) ? n : 9999] as [string, number]] : [])));
  if (!marks.size) return null;
  const { rows } = await pool.query<Row & { v: string }>(
    `SELECT x.id AS season_id, s.name, ss.season_number AS number, n.numbers, COALESCE(sv.v, 0)::text AS v,
            (n.v IS NULL OR ((n.v <> COALESCE(sv.v, 0) OR n.made_at < $4::timestamptz) AND n.made_at < now() - make_interval(secs => $3))) AS stale
       FROM unnest($1::uuid[], $2::int[]) AS x(id, mark)
       JOIN show_seasons ss ON ss.id = x.id JOIN shows s ON s.id = ss.show_id
       LEFT JOIN season_versions sv ON sv.season_id = x.id
       LEFT JOIN season_numbers n ON n.season_id = x.id AND n.mark = x.mark`,
    [[...marks.keys()], [...marks.values()], REST_MS / 1000, SAID_SINCE]
  );
  const todo = rows.filter((r) => r.stale).map((r) => ({ id: r.season_id, mark: marks.get(r.season_id)!, v: r.v }));
  if (todo.length) after(() => makeAll(todo));
  const kept = rows.filter((r) => r.numbers?.length);
  if (!kept.length) return null;
  const teams = await teamsOf(user.id, new Map(kept.map((r) => [r.season_id, marks.get(r.season_id)!])));
  return numberFor(kept.map((r) => ({ seasonId: r.season_id, numbers: r.numbers!, team: teams.get(r.season_id) ?? new Set() })));
}
