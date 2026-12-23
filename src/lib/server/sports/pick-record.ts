import { pickRecords, type PickRecord, type PickRow } from "@/lib/sports/pick-record";
import { pool } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { holdWindows } from "./held";
import type { SportsProvider } from "./types";

// The couch's record on who wins, in one league, this season (docs/design-round/one-matchup-spec.md): read when somebody opens Help me choose,
// never with the page. Every game that asked "Who wins?" (the couch's Who wins, a Pick'em, a week's picks, a prop sheet), each real game once
// (pick-record.ts). Only games that began before the league's hold window count (hold.ts), for everyone: a game anybody could still be
// holding says nothing here.
//
//   GET /api/sports/matchup/record?couch=&league=

export async function couchPickRecord(couchId: string, league: string, o: { providers?: SportsProvider[] } = {}): Promise<PickRecord[]> {
  const from = (await holdWindows([league], o).catch(() => ({}) as Record<string, string>))[league];
  if (!from) return [];
  const { rows } = await pool.query<{ user_id: string; who: string; event_id: string; answer: unknown; teams: { id?: unknown; winner?: unknown }[] | null }>(
    `SELECT m.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who, e.event_id, a.answer, f.teams
       FROM leagues l ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id AND e.league = $2
       JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id AND f.final
       JOIN game_answers a ON a.league_id = l.id AND a.episode = e.episode AND a.question = 'winner'
       JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id
       JOIN "user" u ON u.id = m.user_id
       JOIN couch_members cm ON cm.couch_id = l.couch_id AND cm.user_id = m.user_id
      WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND e.starts_at < $3 AND e.starts_at > $3::timestamptz - interval '240 days'`,
    [couchId, league, from]
  );
  return pickRecords(
    rows.map((r): PickRow => {
      const won = (Array.isArray(r.teams) ? r.teams : []).find((t) => t.winner === true)?.id;
      return { userId: r.user_id, name: r.who, event: r.event_id, winner: typeof won === "string" ? won : null, answer: r.answer };
    })
  );
}
