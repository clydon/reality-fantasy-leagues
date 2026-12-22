import { addUp, type LineTable, type StatItem } from "@/lib/game/sports-stats";
import { isUuid, type SessionUser } from "../auth-helpers";
import { HttpError, pool } from "../db";
import { seenThrough } from "../guard";
import { momentsIn } from "./places";

// A player's game log (docs/PLAN-start-a-game-gpt.md U1's sports slice; PLAN-sports-live's player sheet): a sport's person in a
// game's sheet shows their games where a castaway shows their story: each game's line (the box score's own columns, game_lines,
// 0150), newest first, with the opponent and the day, up to where the viewer may be told (guard.ts: everything while sports are
// live; with Sports scores too on, the games they've shown the score of). Matched by name, as the season's cast and lines are.

export interface LoggedGame {
  episode: number;
  at: string | null;
  /** The other side, as the game's link names it (null when the link didn't say). */
  opponent: string | null;
  /** Their team that game, as the box score said. */
  team: string | null;
  items: StatItem[];
  /** The game itself in its league, and their team's id in it: the log's line opens the game's sheet (sports/sheets.tsx). */
  game: { league: string; id: string; team: string } | null;
}

/** `team`: theirs, for a name two players share (step 1.3: a sport's people are unique by id, not name); every team's without it. */
export async function playerLog(user: SessionUser, seasonId: string, name: string, team: string | null = null): Promise<{ games: LoggedGame[]; newer: boolean }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const who = name.trim();
  if (!who || who.length > 120) throw new HttpError(400, "Say who: ?name=");
  // Behind live on one of the season's games on your own clock (lane 6 part 64): its week's lines wait for you, as its picks do.
  const [seen, behind] = await Promise.all([seenThrough(user.id, seasonId), momentsIn(user.id)]);
  const mark = Math.min(seen, behind.get(seasonId)?.before ?? 2_147_483_646, 2_147_483_646);
  const [{ rows }, { rows: later }] = await Promise.all([
    pool.query(
      `SELECT g.episode, g.team, g.tables, e.starts_at, e.teams, e.event_id, e.league
         FROM game_lines g LEFT JOIN LATERAL (SELECT starts_at, teams, event_id, league FROM season_events x WHERE x.season_id = g.season_id AND x.episode = g.episode ORDER BY starts_at LIMIT 1) e ON true
        WHERE g.season_id = $1 AND lower(g.name) = lower($2) AND g.episode BETWEEN 1 AND $3 AND ($4::text IS NULL OR g.team = $4)
        ORDER BY g.episode DESC`,
      [seasonId, who, mark, team || null]
    ),
    // A later game's line, past where they are: it opens once they've seen that game.
    pool.query("SELECT 1 FROM game_lines WHERE season_id = $1 AND lower(name) = lower($2) AND episode > $3 AND ($4::text IS NULL OR team = $4) LIMIT 1", [seasonId, who, mark, team || null]),
  ]);
  const games = rows.map((r) => {
    const sides = Array.isArray(r.teams) ? (r.teams as { id: string; name: string }[]) : [];
    const opponent = sides.find((t) => t.name !== r.team && t.id !== r.team)?.name ?? null;
    const theirs = sides.find((t) => t.name === r.team || t.id === r.team) ?? sides[0] ?? null;
    const game = r.event_id && r.league && theirs?.id ? { league: r.league as string, id: String(r.event_id), team: String(theirs.id) } : null;
    return { episode: r.episode as number, at: r.starts_at ? new Date(r.starts_at).toISOString() : null, opponent, team: (r.team as string | null) ?? null, items: addUp([r.tables as LineTable[]]) ?? [], game };
  });
  return { games, newer: later.length > 0 };
}
