import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { teamOfKey } from "@/lib/server/sports/team-season";

// The seasons a real game is in, and its episode in each (docs/PLAN-sports-couch.md B4: a game's sheet says which of the couch's
// games already cover this game, so nobody starts a second one). From `season_events`; nothing of anyone's in it, so the same for
// everyone and kept a minute at the edge. GET `?league=&event=`.
// The other way (docs/PLAN-live-view.md slice 1): `?season=&episode=`, the real games an episode of a sports season is (a team's
// week is one; a league's slate several), each with its league and start, so a sports season's Watch along opens the game's live view.
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const season = q.get("season");
  if (season != null) {
    const episode = Number(q.get("episode"));
    if (!isUuid(season) || !Number.isInteger(episode) || episode < 1) return NextResponse.json({ error: "Say which season and episode" }, { status: 400 });
    const { rows } = await pool.query("SELECT league, event_id, starts_at FROM season_events WHERE season_id = $1 AND episode = $2 ORDER BY starts_at NULLS LAST, event_id", [season, episode]);
    return NextResponse.json(
      { games: rows.map((r) => ({ league: r.league as string, event: String(r.event_id), startsAt: r.starts_at ? (r.starts_at as Date).toISOString() : null })) },
      { headers: { "Cache-Control": "public, s-maxage=60" } }
    );
  }
  const league = (q.get("league") ?? "").toLowerCase();
  const event = q.get("event") ?? "";
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || !/^[\w.-]{1,40}$/.test(event)) return NextResponse.json({ error: "Say which league and game" }, { status: 400 });
  // Each with the team whose season it is (a team's season; null for a league's slate): the game's sheet keeps the couch's GIF for the
  // game on its home team's (decisions.md 2026-11-30: the GIF moved from that season's Tonight to the game's sheet).
  const { rows } = await pool.query(
    `SELECT e.season_id, e.episode, (SELECT m.key FROM sports_matchups m WHERE m.season_id = e.season_id LIMIT 1) AS key
       FROM season_events e WHERE e.league = $1 AND e.event_id = $2 ORDER BY e.season_id`,
    [league, event]
  );
  return NextResponse.json(
    { seasons: rows.map((r) => ({ seasonId: r.season_id as string, episode: r.episode as number, team: r.key ? (teamOfKey(r.key as string)?.team ?? null) : null })) },
    { headers: { "Cache-Control": "public, s-maxage=60" } }
  );
});
