import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { rosterBook, type LeagueRosters, type RosterGame } from "@/lib/sports/roster-book";
import { HttpError, pool } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { statesAt } from "../league-states";

// Who on the couch has whom in a league, and who's hurt (docs/design-round/look-league-spec.md: the league's Players tab, a team's best players): the
// people on the teams of the couch's games there that are still going, by the provider's athlete id, and each player's injury as his roster says it now
// (season_cast.injury, which the hourly job keeps). A team is everybody's to see once it's drafted; a blind draft's or an auction's picks are in a table of
// their own till everybody's are in, so they're never here. Two small reads and the games' states, kept by version (league-states.ts).

export type { LeagueRosters };

export async function leagueRosters(userId: string, couchId: string | null, league: string, provider = "espn"): Promise<LeagueRosters> {
  if (couchId) {
    const on = await pool.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couchId, userId]);
    if (!on.rowCount) throw new HttpError(404, "No such couch");
  }
  // On no couch: your own games there.
  const [{ rows: games }, { rows: hurt }] = await Promise.all([
    pool.query(
      `SELECT l.id, l.name, l.updated_at::text AS hash, ss.id AS season_id FROM leagues l ${LEAGUE_SEASON_JOIN}
        WHERE l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL AND s.sports_league = $3
          AND ${couchId ? "l.couch_id = $1 AND $2::text IS NOT NULL" : "$1::uuid IS NULL AND l.couch_id IS NULL AND EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = $2)"}`,
      [couchId, userId, `${provider}:${league}`]
    ),
    // The newest word on each one, whichever of the app's seasons on the league has it.
    pool.query(
      `SELECT DISTINCT ON (c.provider_ids->>$1) c.provider_ids->>$1 AS athlete, c.injury->>'code' AS code, c.injury->>'status' AS status
         FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows s ON s.id = ss.show_id
        WHERE s.sports_league = $2 AND c.injury IS NOT NULL AND c.provider_ids ? $1
        ORDER BY c.provider_ids->>$1, c.injury->>'date' DESC NULLS LAST`,
      [provider, `${provider}:${league}`]
    ),
  ]);
  const states = await statesAt(games.map((g) => ({ id: g.id as string, hash: g.hash as string })));
  const going = games.filter((g) => {
    const s = states.get(g.id as string) as LeagueState | undefined;
    return !!s && s.castaways?.some((c) => (c.ownerIds ?? []).length) && !StateLogic.gameOver(s);
  });
  const owned = [...new Set(going.flatMap((g) => (states.get(g.id as string)!.castaways ?? []).filter((c) => (c.ownerIds ?? []).length).map((c) => c.seasonCastId).filter((x): x is string => !!x)))];
  const [{ rows: cast }, { rows: seats }] = owned.length
    ? await Promise.all([
        pool.query("SELECT id, provider_ids->>$2 AS athlete FROM season_cast WHERE id = ANY($1::uuid[]) AND provider_ids ? $2", [owned, provider]),
        pool.query(
          `SELECT m.league_id, m.player_id, u.id AS user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who
             FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = ANY($1::uuid[]) AND m.player_id IS NOT NULL`,
          [going.map((g) => g.id)]
        ),
      ])
    : [{ rows: [] }, { rows: [] }];
  const list: RosterGame[] = going.map((g) => ({
    name: g.name as string,
    seats: seats.filter((s) => s.league_id === g.id).map((s) => ({ playerId: s.player_id as string, id: s.user_id as string, name: s.who as string })),
    people: (states.get(g.id as string)!.castaways ?? []).filter((c) => (c.ownerIds ?? []).length && c.seasonCastId).map((c) => ({ castId: c.seasonCastId as string, owners: c.ownerIds as string[] })),
  }));
  return rosterBook(list, new Map(cast.map((c) => [c.id as string, c.athlete as string])), hurt.map((h) => ({ athlete: h.athlete as string, code: h.code as string | null, status: h.status as string | null })), userId);
}
