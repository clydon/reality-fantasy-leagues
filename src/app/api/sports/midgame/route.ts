import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { answerMidgame, askMidgame, midgameNow, openMidgame, unaskMidgame } from "@/lib/server/sports/midgame";

// The calls the app asks while a couch watches a game (src/lib/server/sports/midgame.ts): read, answer one, and ask the couch one of your own.
const asked = (req: Request) => {
  const q = new URL(req.url).searchParams;
  const couch = q.get("couch") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  return { couch, league: (q.get("league") ?? "").toLowerCase(), event: q.get("event") ?? "", at: q.get("at"), v: q.get("v") };
};

export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const { couch, ...game } = asked(req);
  return NextResponse.json(await midgameNow(user, couch, game), { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") throw new HttpError(400, "Send { league, event, play, at, make, answer }");
  const { couch } = asked(req);
  const said = body as Record<string, unknown>;
  const asks = said.ask ? askMidgame : said.unask ? unaskMidgame : said.come ? openMidgame : null;
  return NextResponse.json(asks ? await asks(user, couch, said) : { call: await answerMidgame(user, couch, said) });
});
