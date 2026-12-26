import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { partyPictures } from "@/lib/server/couch-pictures";
import { HttpError } from "@/lib/server/db";

// The third and last thing the party's page asks of our server (../nights, ../games): your own couch's pictures for the teams it's drawing, small and in the
// answer itself, so the page's rule on where a picture may come from stays as it is. GET ?league=football/nfl&team=4&team=11, and `x-gys-as`, whose phone it
// thinks it is. Only for somebody signed in, and only what a couch they're on has set: whose they are comes from the session and never from what's asked. The
// page keeps them on that phone alone; the room's never told there are any.

/** Every team there is in the largest league it could be. */
const MOST = 40;

export const GET = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Their pictures are theirs");
  if (req.headers.get("x-gys-as") !== session.user.id) throw new HttpError(401, "Signed in as somebody else");
  const q = new URL(req.url).searchParams;
  const [league, teams] = [q.get("league") ?? "", [...new Set(q.getAll("team"))]];
  if (!/^[a-z]+\/[a-z0-9.-]{1,30}$/.test(league) || !teams.length || teams.length > MOST || !teams.every((t) => /^\d{1,12}$/.test(t))) throw new HttpError(400, "Say which teams");
  return NextResponse.json({ pictures: await partyPictures(session.user.id, league, teams) }, { headers: { "Cache-Control": "private, no-store" } });
});
