import { drawnMoments, fairMoments, momentsWanted, type CallMoment } from "@/lib/game/calls";
import StateLogic from "@/lib/game/state-logic.js";
import { kindOf } from "@/lib/game/formats/rulebook-schema.js";
import type { LeagueState } from "@/lib/game/types";
import { episodeFacts, seasonBook } from "./calls";
import { pool, tx } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { latestBegun, seasonSchedules } from "./schedule";

// What the show's calls ask of each episode besides who goes home, written down as it's asked (BACKLOG 1094; migration 0539, season_calls). What's fair to ask goes by what's come up before that episode
// (calls.ts fairMoments), which later results and corrections would move, so the first to look at an episode's calls settles them for everybody. Nothing here reads the episode it's for, or a later one.
//
// What was asked before this was here stands: the first look at a season writes down every episode somebody's called, or a game of its calls has got to, as it was drawn then (`was`), and marks the season
// gone over (episode 0). A talk show's calls aren't kept: they're about any night of it, and its results say nothing of what's come up.

const kept = new Map<string, Map<number, CallMoment[]>>();
const KEPT_SEASONS = 40;

async function read(seasonId: string): Promise<Map<number, CallMoment[]>> {
  const { rows } = await pool.query<{ episode: number; moments: CallMoment[] }>("SELECT episode, moments FROM season_calls WHERE season_id = $1", [seasonId]);
  return new Map(rows.map((r) => [r.episode, r.moments]));
}

/** How far a season's calls had been asked before any were written down: the furthest anybody called, or a game that's scored by them has played to. */
async function askedBefore(seasonId: string): Promise<number> {
  const [{ rows: called }, { rows: games }, schedules] = await Promise.all([
    pool.query<{ n: number | null }>("SELECT max(episode) AS n FROM episode_calls WHERE season_id = $1 AND question LIKE 'm:%'", [seasonId]),
    pool.query<{ state: LeagueState }>(`SELECT l.state FROM leagues l ${LEAGUE_SEASON_JOIN} WHERE ss.id = $1 AND l.deleted_at IS NULL`, [seasonId]),
    seasonSchedules([seasonId]),
  ]);
  const begun = latestBegun(schedules.get(seasonId));
  const reached = games.filter((g) => StateLogic.piecesOf(g.state).hasCalls).map((g) =>
    StateLogic.GhostLogic.anyCatchingUp(g.state) ? Math.max(0, ...g.state.players.map((p) => StateLogic.GhostLogic.lateJoinOf(g.state, p.id)?.seenThrough ?? 0)) : begun
  );
  return Math.max(0, called[0]?.n ?? 0, ...reached);
}

/** What each of these episodes' calls ask about, written down now for any that weren't. Null for a talk show, whose calls go round as they always have. */
export async function askedMoments(seasonId: string, episodes: number[]): Promise<Map<number, CallMoment[]> | null> {
  const want = [...new Set(episodes)].filter((n) => n >= 1).sort((a, b) => a - b);
  let had = kept.get(seasonId);
  if (had && want.every((n) => had!.has(n))) return had;
  const book = await seasonBook(seasonId, 0);
  if (kindOf(book.blocks) === "talk") return null;
  had = await read(seasonId);
  if (!had.has(0) || want.some((n) => !had!.has(n))) had = await write(seasonId, want, had);
  kept.delete(seasonId);
  kept.set(seasonId, had);
  if (kept.size > KEPT_SEASONS) kept.delete(kept.keys().next().value as string);
  return had;
}

async function write(seasonId: string, want: number[], had: Map<number, CallMoment[]>): Promise<Map<number, CallMoment[]>> {
  const cast = (await pool.query("SELECT 1 FROM season_cast WHERE season_id = $1 LIMIT 1", [seasonId])).rows.length > 0;
  const add = new Map<number, CallMoment[]>();
  if (!had.has(0)) {
    const was = await askedBefore(seasonId);
    for (let n = 1; n <= was; n++) {
      const book = await seasonBook(seasonId, n - 1);
      add.set(n, drawnMoments(book, n, momentsWanted(book, cast) === 1));
    }
    add.set(0, []);
  }
  const all = () => new Map([...had, ...add]);
  const missing = want.filter((n) => !all().has(n));
  if (missing.length) {
    const facts = await episodeFacts(seasonId, await seasonBook(seasonId, missing.at(-1)! - 1), missing.at(-1)! - 1);
    for (const n of missing) {
      const book = await seasonBook(seasonId, n - 1);
      const been = new Set([...facts].filter(([k]) => k < n).flatMap(([, f]) => [...(f.events ?? [])]));
      const asked = [...all()].filter(([k]) => k >= 1 && k < n).sort(([a], [b]) => a - b).flatMap(([, ms]) => ms.map((m) => m.id));
      add.set(n, fairMoments(book, momentsWanted(book, cast), { been, asked }));
    }
  }
  await tx(async (c) => {
    for (const [n, moments] of add) await c.query("INSERT INTO season_calls (season_id, episode, moments) VALUES ($1, $2, $3::jsonb) ON CONFLICT DO NOTHING", [seasonId, n, JSON.stringify(moments)]);
  });
  // (Somebody else's look may have been first: theirs is what's asked.)
  return read(seasonId);
}
