import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { sportsWeek } from "@/lib/server/sports/week";
import { resultsOf, scheduleOnly } from "@/lib/sports/week-parts";

// A week of games, for Home's week, the league pages and Start a game (docs/PLAN-start-a-game-gpt.md U1's sports slice; week.ts): `?from=2026-11-09` (a day in the East) and
// `&also=basketball/mens-college-basketball` (a couch team's league beyond the pro ones), a week of games a day at a time (`&only=1&to=` a league page's, of that league alone). Open
// signed out and the same for everyone: the edge keeps it five minutes (a game's state moves; the day scoreboards are cached on
// their own). Scores are in it: the phone hides them for whoever has Sports scores too on.
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const also = (q.get("also") ?? "").split(",").map((l) => l.trim().toLowerCase()).filter((l) => /^[a-z0-9-]+\/[a-z0-9.-]+$/.test(l)).slice(0, 6);
  const sports = sportsFor(req);
  if (sports === null) return NextResponse.json({ days: [], down: [] });
  // `only=1`: just `also`'s leagues, and `to` a week longer than seven days (a league's page, docs/PLAN-sports-couch.md B1).
  // The hub's two parts (src/lib/sports/week-parts.ts; BACKLOG 475), each for `also`'s leagues alone:
  //   part=schedule            who plays and when, nothing of a result: the same for an hour, kept half an hour at the edge (`to`: a day past
  //                            the seven, for a league's week that ends then);
  //   part=scores&events=a,b   those games' results, `from` to `to`: asked for the games a person may see, once their page is up.
  const part = q.get("part");
  if (part === "schedule" || part === "scores") {
    const events = new Set((q.get("events") ?? "").split(",").filter((id) => /^[A-Za-z0-9._-]{1,40}$/.test(id)).slice(0, 200));
    if (!also.length || (part === "scores" && !events.size)) return NextResponse.json(part === "scores" ? { games: [] } : { days: [], down: [] });
    const read = await sportsWeek({ from: q.get("from"), to: q.get("to"), also, only: true, ...(sports ? { providers: sportsProviders({ base: sports }) } : {}) });
    if (part === "schedule") return NextResponse.json(scheduleOnly(read), { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
    const games = resultsOf(read, events);
    // (Or should be by now: its first minutes.)
    const now = Date.now();
    const live = games.some((g) => g.state === "in") || read.days.some((d) => d.games.some((g) => events.has(g.id) && g.state === "pre" && !!g.at && Date.parse(g.at) <= now));
    return NextResponse.json({ games }, { headers: { "Cache-Control": live ? "public, s-maxage=60, stale-while-revalidate=120" : "public, s-maxage=300, stale-while-revalidate=900" } });
  }
  const only = q.get("only") === "1" && also.length > 0;
  const week = await sportsWeek({ from: q.get("from"), to: only ? q.get("to") : null, also, only, ...(sports ? { providers: sportsProviders({ base: sports }) } : {}) });
  // A week with a game on is kept a minute at the edge (its day scoreboard moves every three); one without, five.
  const on = week.days.some((d) => d.games.some((g) => g.state === "in"));
  return NextResponse.json(week, { headers: { "Cache-Control": on ? "public, s-maxage=60, stale-while-revalidate=120" : "public, s-maxage=300, stale-while-revalidate=900" } });
});
