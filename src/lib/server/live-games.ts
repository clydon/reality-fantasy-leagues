import StateLogic from "@/lib/game/state-logic.js";
import { tableOf, type TableRow } from "@/lib/game/game-view";
import { draftState, type LiveResult } from "@/lib/game/live-results";
import type { LeagueState } from "@/lib/game/types";
import { pool } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import type { LiveSeen } from "./live-results";

// The live view's game cards (docs/PLAN-community-scoring.md slice 3b; the design: Round 2c's Elevator with bars, the user's pick):
// each of the couch's games on the season that you play, as a draft of tonight. Your own copy of the league as you've seen it (the
// episode before this one: GhostLogic.viewFor, so a result research has for tonight never shows early), with the results you can
// count added (yours and the ones you've opened that count; research's nobody scored, once opened), ranked as the app ranks the
// game (game-view.ts tableOf: ties, a streak, worth). Never written into a league; never a final score.

export interface LiveGameRow {
  playerId: string;
  name: string;
  /** Their colour in the game (the face chip's). */
  color: string;
  you: boolean;
  /** "1", "T2". */
  rank: string;
  place: number;
  /** The game's own measure: points, a best streak, worth. */
  total: number;
}

export interface LiveGame {
  leagueId: string;
  name: string;
  /** What `total` counts, in words for the card ("pts", "in a row"). */
  measure: string;
  rows: LiveGameRow[];
}

/** What reaches the live view about your games: each card, and your points from each result (your first game's), by its id. */
export interface LiveGames {
  games: LiveGame[];
  yours: Record<string, number>;
}

/** The results you can count, as the rules take them: uncovered (yours, or opened) and counting. */
function countable(seen: LiveSeen[]): (Pick<LiveResult, "kind" | "moment" | "method" | "people" | "units" | "group" | "on" | "onMoment" | "member" | "votes"> & { id: string })[] {
  return seen
    .filter((s) => !s.covered && s.result && s.counts && s.verdict !== "contradicts")
    .map((s) => ({ id: s.id, ...s.result!, method: s.result!.method ?? null }));
}

const measureOf = (state: LeagueState): string => {
  const pieces = StateLogic.piecesOf(state);
  const pool = pieces.hasWeeklyPicks && !StateLogic.PickEmLogic.byMoments(state);
  const by = StateLogic.gameOf(state).rank.by;
  return pool && (by === "streak" || by === "standing") ? "in a row" : by === "worth" ? "worth" : "pts";
};

// A league's state, kept 30 s (a league is 20-45 KB and barely changes during an episode; the read asks when results change).
const STATE_KEPT_MS = 30_000;
const stateKept = new Map<string, { at: number; state: unknown }>();
async function statesOf(ids: string[]): Promise<Map<string, unknown>> {
  const now = Date.now();
  const stale = ids.filter((id) => !(stateKept.get(id) && now - stateKept.get(id)!.at < STATE_KEPT_MS));
  if (stale.length) {
    const { rows } = await pool.query<{ id: string; state: unknown }>("SELECT id, state FROM leagues WHERE id = ANY($1::uuid[])", [stale]);
    for (const r of rows) {
      stateKept.delete(r.id);
      stateKept.set(r.id, { at: now, state: r.state });
    }
    while (stateKept.size > 300) stateKept.delete(stateKept.keys().next().value as string);
  }
  return new Map(ids.map((id) => [id, stateKept.get(id)?.state]));
}

export async function liveGames(userId: string, seasonId: string, n: number, couchId: string | null, seen: LiveSeen[]): Promise<LiveGames> {
  if (!couchId) return { games: [], yours: {} };
  const [{ rows: leagues }, { rows: cast }, { rows: merged }] = await Promise.all([
    pool.query<{ id: string; name: string; player_id: string }>(
      `SELECT l.id, l.name, m.player_id
         FROM leagues l ${LEAGUE_SEASON_JOIN}
         JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $3
        WHERE ss.id = $1 AND l.couch_id = $2 AND l.deleted_at IS NULL AND COALESCE(l.state->'settings'->>'archivedAt', '') = ''
        ORDER BY l.created_at`,
      [seasonId, couchId, userId]
    ),
    pool.query<{ id: string; name: string }>("SELECT id, name FROM season_cast WHERE season_id = $1", [seasonId]),
    pool.query<{ post_merge: boolean }>(
      "SELECT post_merge FROM season_decisions WHERE season_id = $1 AND episode_number < $2 AND status = 'accepted' ORDER BY episode_number DESC LIMIT 1",
      [seasonId, n]
    ),
  ]);
  if (!leagues.length) return { games: [], yours: {} };
  const states = await statesOf(leagues.map((l) => l.id));
  const counted = countable(seen);
  const postMerge = !!merged[0]?.post_merge;
  const yours: Record<string, number> = {};
  const games = leagues.map((l, i): LiveGame => {
    const state = StateLogic.migrateLeagueState(structuredClone(states.get(l.id)));
    // As you've seen it: through the episode before this one (tonight's research, if it's in, stays out of your copy).
    const view = StateLogic.GhostLogic.viewFor(state, l.player_id, n - 1);
    const table = (with_: typeof counted): TableRow[] => tableOf(draftState(view, n, with_, cast, postMerge), l.player_id, () => null);
    const rows = table(counted);
    // Your first game: what each result is worth to you (the line's +1.5), as the draft with it less the draft without it.
    if (i === 0) {
      const mine = (t: TableRow[]) => t.find((r) => r.you)?.total ?? 0;
      const all = mine(rows);
      for (const r of counted) {
        const d = all - mine(table(counted.filter((x) => x.id !== r.id)));
        if (d) yours[r.id] = Math.round(d * 100) / 100;
      }
    }
    return {
      leagueId: l.id,
      name: l.name,
      measure: measureOf(view),
      rows: rows.map((r) => ({ playerId: r.playerId, name: r.name, color: view.players.find((p) => p.id === r.playerId)?.color ?? "#75708a", you: r.you, rank: r.rank, place: r.place, total: r.total })),
    };
  });
  return { games, yours };
}
