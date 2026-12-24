import { pool } from "../db";
import { fewPicked } from "@/lib/sports/big-days";

// The picks of a week (or a day) on your couches, as Home says them (GET /api/me/home; lib/hub/sports.ts): how many of its games you've picked, and who else
// has picked any. Who, never what: that's its own page's to show. Asked beside Home's other reads, and only for somebody who has one.

export interface PicksIn {
  leagueId: string;
  seasonId: string;
  couchId: string | null;
  /** The league it's in ("football/nfl"), and what it's the picks of ("Week 16"). */
  league: string;
  label: string;
  /** You're in it. */
  mine: boolean;
  /** Yours, and how many games it has. */
  in: number;
  of: number;
  /** One winner tapped somewhere, or only a day's that everybody knows: not a week taken up (big-days.ts), so Home says nothing of it. */
  few?: true;
  /** Who else on its couch has any, the first to pick first. */
  who: string[];
  /** When the last of its games starts. */
  last: string;
}

/** A pick, however it's kept: a side, or a side and how sure. */
const has = (v: unknown) => typeof v === "string" || (!!v && typeof v === "object" && (v as { answer?: unknown }).answer != null);
/** How long after its last game has begun it's still said: about as long as one runs. */
const OVER_MS = 4 * 3_600_000;

/** Those with a game still to come, or on, the one that's over first first. `games`: the week's picks to say it of; `follows`: the leagues that are yours,
 *  for one you aren't in (null: not known, so none of those). */
export async function picksIn(userId: string, games: { leagueId: string; seasonId: string | null; couchId: string | null; span: { from: number } | null; on: { what: string } | null }[], mine: Set<string>, follows: Set<string> | null, { now = Date.now(), db = pool }: { now?: number; db?: Pick<typeof pool, "query"> } = {}): Promise<PicksIn[]> {
  const on = new Map(games.filter((g) => g.seasonId && g.span && g.on && (mine.has(g.leagueId) || follows?.size)).map((g) => [g.leagueId, g]));
  if (!on.size) return [];
  const { rows } = await db.query(
    `SELECT g.league AS id, split_part(s.sports_league, ':', 2) AS league,
            (SELECT json_agg(json_build_object('id', e.event_id, 'at', COALESCE(f.starts_at, e.starts_at)))
               FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
              WHERE e.season_id = g.season AND e.episode = g.episode AND COALESCE(f.called, '') NOT IN ('postponed', 'canceled')) AS games,
            (SELECT json_agg(json_build_array(m.user_id, a.answer) ORDER BY a.created_at)
               FROM leagues l JOIN game_answers a ON a.league_id = l.id AND a.episode = g.episode AND jsonb_typeof(a.answer) = 'object'
               JOIN league_memberships m ON m.league_id = l.id AND m.player_id = a.player_id JOIN couch_members c ON c.couch_id = l.couch_id AND c.user_id = m.user_id
              WHERE l.id = g.league AND (m.user_id = $4 OR NOT EXISTS (SELECT 1 FROM show_follows w WHERE w.user_id = m.user_id AND w.season_id = g.season AND w.private))) AS picks,
            EXISTS (SELECT 1 FROM leagues l CROSS JOIN LATERAL jsonb_array_elements(l.state->'players') p JOIN league_memberships m ON m.league_id = l.id AND m.player_id = p->>'id'
              WHERE l.id = g.league AND m.user_id = $4 AND p ? 'came') AS came
       FROM unnest($1::uuid[], $2::uuid[], $3::int[]) AS g(league, season, episode) JOIN show_seasons ss ON ss.id = g.season JOIN shows s ON s.id = ss.show_id`,
    [[...on.keys()], [...on.values()].map((g) => g.seasonId), [...on.values()].map((g) => g.span!.from), userId]
  );
  return rows
    .flatMap((r): PicksIn[] => {
      const g = on.get(r.id as string)!;
      const its = ((r.games ?? []) as { id: string; at: string | null }[]).filter((x) => x.at);
      const last = its.map((x) => new Date(x.at!).toISOString()).sort().pop();
      if (!last || Date.parse(last) + OVER_MS < now || !(mine.has(g.leagueId) || follows?.has(r.league as string))) return [];
      const said = (r.picks ?? []) as [string, Record<string, unknown>][];
      const own = Object.assign({}, ...said.filter(([who]) => who === userId).map(([, a]) => a)) as Record<string, unknown>;
      const picked = its.filter((x) => has(own[x.id]));
      const few = !r.came && fewPicked(r.league as string, its.length, picked.map((x) => new Date(x.at!).toISOString()));
      return [{
        leagueId: g.leagueId, seasonId: g.seasonId!, couchId: g.couchId, league: r.league as string, label: g.on!.what, mine: mine.has(g.leagueId),
        in: picked.length, of: its.length, ...(few ? { few: true as const } : {}), who: [...new Set(said.filter(([id, a]) => id !== userId && Object.values(a).some(has)).map(([id]) => id))], last,
      }];
    })
    .sort((a, b) => a.last.localeCompare(b.last));
}
