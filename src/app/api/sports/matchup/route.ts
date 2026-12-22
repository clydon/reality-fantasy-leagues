import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { readPickMatchup } from "@/lib/server/sports/pick-matchup";

// A game's matchup for a pick (docs/design-round/week-pickem-journey.md; src/lib/server/sports/pick-matchup.ts):
// `?league=football/nfl&event=401&away=2&home=12`. The line and total, each side's record, home or away record, last five, points a
// game and who's hurt, and their meetings this season. Public league data, the same for everyone: the edge keeps it ten minutes (the
// provider's answers are cached on their own), a minute while it says who a question on the game is between (a player ruled out before
// kickoff changes it, and the tap that starts the question reads it again) or while who plays in it is still coming (`lineups`).
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const league = (q.get("league") ?? "").toLowerCase();
  const event = q.get("event") ?? "";
  const away = q.get("away") ?? "";
  const home = q.get("home") ?? "";
  const ok = (v: string) => /^[A-Za-z0-9._-]{1,40}$/.test(v);
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/i.test(league) || !ok(event) || !ok(away) || !ok(home)) throw new HttpError(400, "Say which game: ?league=&event=&away=&home=");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(404, "No such game");
  const m = await readPickMatchup(league, event, away, home, sports ? { providers: sportsProviders({ base: sports }), base: sports } : {});
  if (!m) throw new HttpError(404, "No such game");
  return NextResponse.json(m, { headers: { "Cache-Control": m.most || m.lineups ? "public, s-maxage=60, stale-while-revalidate=60" : "public, s-maxage=600, stale-while-revalidate=3600" } });
});
