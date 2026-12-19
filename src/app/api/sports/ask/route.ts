import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { answerAsk } from "@/lib/server/sports/asks";

// A question on one game, by anyone on the couch (src/lib/server/sports/asks.ts; the matchup screen's more ways to play): POST `?couch=`
// { league, event, team, id, answer | null, line? }. The first answer starts the couch's game on that question and answers; a later
// one joins and answers; null takes yours back (out of the game, and a game nobody's answering is gone); closed at the start. Answers
// the question with every answer, or null once nobody's in it.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const couch = new URL(req.url).searchParams.get("couch") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") throw new HttpError(400, "Send { league, event, team, id, answer }");
  // A check's stand-in ESPN for the schedules and the game's summary (a most's leaders going in), else ESPN.
  const providers = sports ? { providers: sportsProviders({ base: sports }), base: sports } : {};
  return NextResponse.json({ ask: await answerAsk(user, couch, body as Record<string, unknown>, providers) });
});
