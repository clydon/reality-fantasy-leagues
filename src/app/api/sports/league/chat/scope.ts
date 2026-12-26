import { HttpError } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth-helpers";
import { guestScope, roomScope } from "@/lib/server/league-chat";
import { leaguePath } from "@/lib/server/sports/find";

/** The room a request names: `?league=football/nfl&couch=<id>` (league-chat.ts). `guests`: or `&pass=`, for somebody who came by a game's letters (letters.ts);
 *  a route that doesn't say so has nothing for them. */
export async function roomOf(req: Request, user: SessionUser, o: { guests?: true } = {}) {
  const q = new URL(req.url).searchParams;
  const league = leaguePath(q.get("league"));
  if (!league) throw new HttpError(400, "Say which league: ?league=");
  const pass = o.guests ? q.get("pass") : null;
  return pass ? guestScope(user, league, pass) : roomScope(user, league, q.get("couch"));
}
