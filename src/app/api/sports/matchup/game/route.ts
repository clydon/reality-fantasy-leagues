import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { sportsFor } from "@/lib/server/sports";
import { cacheControl, liveAnswer } from "@/lib/server/sports/live-proxy";
import { matchupGameOf } from "@/lib/sports/matchup-game";

// One game for its matchup screen (src/lib/sports/matchup-game.ts): the teams, records, score and line score, the game's team stats,
// each side's leaders and the predictor, read from the game's summary as the live route keeps it (live-proxy.ts: the same one ask of
// ESPN that every phone watching the game shares, so this adds none). The same for everyone, so the edge keeps it as the live route
// does: 5 s while the game is on, longer once it's settled. Nothing held here: the screen holds what the spoiler shield says.
//   GET /api/sports/matchup/game?league=football/nfl&event=401772510
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const league = (q.get("league") ?? "").toLowerCase();
  const event = q.get("event") ?? "";
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || !/^\d{1,20}$/.test(event)) throw new HttpError(400, "Say which league and game");
  const standIn = sportsFor(req);
  if (standIn === null) throw new HttpError(503, "Sports are off for this request");
  const a = await liveAnswer("site", `/apis/site/v2/sports/${league}/summary?event=${event}`, true, standIn ? { base: standIn } : {});
  const game = matchupGameOf(JSON.parse(a.body), event);
  if (!game) throw new HttpError(404, "That game has no two teams yet");
  return NextResponse.json({ game }, { headers: { "Cache-Control": cacheControl(a), ...(a.refused ? { "X-GYS-Refused": "1" } : {}) } });
});
