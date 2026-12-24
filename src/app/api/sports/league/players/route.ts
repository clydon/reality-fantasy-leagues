import { NextResponse, after } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { leaguePath } from "@/lib/server/sports/find";
import { fillFinals, leagueTable } from "@/lib/server/sports/leaders";

// A league's players by the numbers (docs/PLAN-player-stats.md 1.1: the league's Players tab, a pick's Stats side):
// `?league=football/nfl` answers every player's regular season as the stats table's rows, with the sport's chips (leaders.ts).
// `&span=w4` (a stretch the league's calendar has: `spans` in the answer): those weeks' or days' games instead, counted from the
// league's kept finals; any not kept yet are read after the answer (`filling` says how many are in), so asking again shows more.
// `&last=1`: before anyone has played, last season's instead of nobody (`lastSeason` in the answer: the Players tab says so).
// `&team=17`: that team's players only (its page's best, without the whole league's).
// `&hide=<ISO>`: the first game the phone is holding began then, so the numbers come from before it (or none, saying why).
// Nothing about anyone: open signed out, the same for everyone with the same `hide`; the edge keeps it ten minutes (a stretch
// still filling, not at all).
export const maxDuration = 300;

export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const league = leaguePath(q.get("league"));
  if (!league) throw new HttpError(400, "Say which league: ?league=");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const providers = sports ? sportsProviders({ base: sports }) : sportsProviders();
  const table = await leagueTable(league, providers, {
    hideFrom: q.get("hide"),
    span: q.get("span"),
    last: q.get("last") === "1",
    onMissing: (refs) => after(() => fillFinals(league, providers, refs).catch((e) => console.error("[sports] a stretch's finals:", league, e))),
  });
  const team = q.get("team");
  const keep = table.filling ? "no-store" : "public, s-maxage=600, stale-while-revalidate=3600";
  return NextResponse.json(team ? { ...table, rows: table.rows.filter((r) => r.team === team) } : table, { headers: { "Cache-Control": keep } });
});
