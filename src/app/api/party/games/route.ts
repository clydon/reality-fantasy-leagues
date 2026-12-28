import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { fillsSeats } from "@/lib/server/fills-seats";
import { partyGames } from "@/lib/server/party-games";

// The second of the three things the party's page asks of our server (../nights, ../pictures): the games of yours on the match-up a party's on, as far as that phone has
// got (server/party-games.ts). GET ?league=football/nfl&event=401&at=<ms of the last play reached>&over=1, and `x-gys-as`, whose phone it thinks it is. Only for
// somebody signed in: a page that doesn't know it's anybody's never asks. With them, whether their picks may fill a seat (`fills`): it may have been turned off on another phone, and this one
// tells its room to leave them out (src/lib/apart.ts).
export const GET = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Their games are theirs");
  if (req.headers.get("x-gys-as") !== session.user.id) throw new HttpError(401, "Signed in as somebody else");
  const q = new URL(req.url).searchParams;
  const [league, event, at] = [q.get("league") ?? "", q.get("event") ?? "", Number(q.get("at"))];
  if (!/^[a-z]+\/[a-z0-9.-]{1,30}$/.test(league) || !/^\d{6,12}$/.test(event) || !Number.isInteger(at) || at <= 0) throw new HttpError(400, "Say which game, and how far");
  const [games, fills] = await Promise.all([partyGames(session.user, league, event, Math.min(at, Date.now()), q.get("over") === "1"), fillsSeats(session.user.id)]);
  return NextResponse.json({ games, fills }, { headers: { "Cache-Control": "private, no-store" } });
});
