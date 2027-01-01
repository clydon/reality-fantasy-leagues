import { isCheer, SLOT_MS, type Cheered } from "@/lib/game/lobby-cheers";
import { isUuid } from "./auth-helpers";
import { HttpError, pool } from "./db";

// An emoji tapped in a public lobby's watch along, and what everybody before you tapped where you are now (docs/PLAN-lobbies.md, "What's said in one"; migration 0592). One crowd an episode,
// whichever lobby anybody came by. How many, and never whose: nobody's id, name or face leaves here with one. Anybody with a seat in one of its lobbies, and nobody else.
//
// Each is at its moment of the AIRING, ads and all (watch-along.ts broadcastAt), which is the one clock every copy can be read by; the page draws it once it's there by its own (copyAt).

/** Tapped faster than this it's one person filling the talk: so many in ten seconds, and in an episode. */
const QUICK = 6;
const MOST = 240;
/** The longest there is. */
const LONGEST_MS = 21_600_000;
/** What's asked for at once, at the most. */
const ASKED_MS = 20 * 60_000;

async function seated(userId: string, season: unknown, episode: unknown): Promise<{ season: string; episode: number }> {
  if (typeof season !== "string" || !isUuid(season) || !Number.isInteger(episode) || (episode as number) < 1) throw new HttpError(400, "Which episode?");
  const { rowCount } = await pool.query("SELECT 1 FROM lobby_seats WHERE user_id = $1 AND season_id = $2 AND episode = $3 LIMIT 1", [userId, season, episode]);
  if (!rowCount) throw new HttpError(404, "You’re not in a lobby on that one");
  return { season, episode: episode as number };
}

/** One tap. The same moment twice is one; more than anybody taps is let go by, and nobody's told off for it. */
export async function cheer(userId: string, body: { season?: unknown; episode?: unknown; at?: unknown; emoji?: unknown }): Promise<{ said: boolean }> {
  const { at, emoji } = body;
  if (!isCheer(emoji)) throw new HttpError(400, "Which one?");
  if (!Number.isInteger(at) || (at as number) < 0 || (at as number) > LONGEST_MS) throw new HttpError(400, "How far into it?");
  const e = await seated(userId, body.season, body.episode);
  const { rowCount } = await pool.query(
    `INSERT INTO lobby_cheers (user_id, season_id, episode, at_ms, emoji)
     SELECT $1, $2, $3, $4, $5
      WHERE (SELECT count(*) FROM lobby_cheers c WHERE c.user_id = $1 AND c.season_id = $2 AND c.episode = $3 AND c.said_at > now() - interval '10 seconds') < ${QUICK}
        AND (SELECT count(*) FROM lobby_cheers c WHERE c.user_id = $1 AND c.season_id = $2 AND c.episode = $3) < ${MOST}
     ON CONFLICT (user_id, season_id, episode, at_ms) DO NOTHING`,
    [userId, e.season, e.episode, at, emoji]
  );
  return { said: !!rowCount };
}

/** What was tapped between two moments of the airing: everybody else's, so many of each, and your own. */
export async function cheersOf(userId: string, q: { season: string | null; episode: number; from: number; to: number }): Promise<{ all: Cheered[]; mine: { at: number; emoji: string }[] }> {
  const e = await seated(userId, q.season, q.episode);
  const from = Math.max(0, Math.floor((Number.isFinite(q.from) ? q.from : 0) / SLOT_MS) * SLOT_MS);
  const to = Math.min(Number.isFinite(q.to) ? q.to : from, from + ASKED_MS, LONGEST_MS);
  const [{ rows: all }, { rows: mine }] = await Promise.all([
    pool.query<Cheered>(
      `SELECT (at_ms / ${SLOT_MS})::int AS slot, emoji, count(*)::int AS n FROM lobby_cheers WHERE season_id = $1 AND episode = $2 AND at_ms >= $3 AND at_ms < $4 AND user_id <> $5 GROUP BY 1, 2 ORDER BY 1, 3 DESC, 2`,
      [e.season, e.episode, from, to, userId]
    ),
    pool.query<{ at: number; emoji: string }>("SELECT at_ms AS at, emoji FROM lobby_cheers WHERE season_id = $1 AND episode = $2 AND at_ms >= $3 AND at_ms < $4 AND user_id = $5 ORDER BY at_ms", [e.season, e.episode, from, to, userId]),
  ]);
  return { all, mine };
}
