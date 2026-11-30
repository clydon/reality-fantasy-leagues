import { pool } from "../db";
import { seasonHeaders } from "../show-space";
import { teamOfKey } from "./team-season";

// A sport season's own tabs (decisions.md 2026-11-30, "A sports game's place": the league is the home, the game is the place). The
// engine files a sports game under a season of a show (a team's: "49ers, 2026 season"; a league's slate); its pages aren't a place for
// sports any more: each tab lands on the league's (Tonight: This week; Schedule: the team in Schedule, else Schedule; Games: the
// league's Games; Chat: the league's Chat). A move's sheet (`?moves=…&game=…`) opens on that game's page. A link that opens one of the
// season's own pages (a reveal, the watch along, bingo, settings, Start a game's sheets) stays where it is. Null: not a sport's, or
// staying.

/** Query keys that open one of the season's own pages: those links stay (the agent's map of 2026-11-30). */
const STAYS = ["page", "notify", "bingo", "plan", "ep", "then"];

export async function sportSeasonDoor(seasonId: string, tab: string, query: Record<string, string | string[] | undefined>): Promise<string | null> {
  const h = (await seasonHeaders([seasonId])).get(seasonId);
  if (!h || h.show.kind !== "sport" || !h.sportsLeague) return null;
  const one = (k: string) => (Array.isArray(query[k]) ? (query[k] as string[])[0] : (query[k] as string | undefined)) ?? null;
  // A move's sheet: on its game's page (the game page mounts the moves sheet as Tonight's dock does).
  const moves = one("moves");
  const game = one("game");
  if (moves && game && /^[0-9a-f-]{36}$/i.test(game)) return `/show/${seasonId}/game/${game}?moves=${encodeURIComponent(moves)}&game=${encodeURIComponent(game)}`;
  if (STAYS.some((k) => one(k) !== null)) return null;
  if (tab === "games" && game && /^[0-9a-f-]{36}$/i.test(game)) return `/show/${seasonId}/game/${game}`;
  // The players (a fantasy game's pool) stay: no league page lists them.
  if (tab === "cast") return null;
  const league = h.sportsLeague;
  if (tab === "episodes") {
    const { rows } = await pool.query("SELECT key FROM sports_matchups WHERE season_id = $1 LIMIT 1", [seasonId]);
    const team = rows[0] ? teamOfKey(rows[0].key as string)?.team : null;
    return team ? `/league/${league}/schedule?team=${encodeURIComponent(team)}` : `/league/${league}/schedule`;
  }
  return `/league/${league}/${tab === "games" ? "games" : tab === "chat" ? "chat" : "week"}`;
}
