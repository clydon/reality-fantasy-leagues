import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isApprovedUser, isSuperAdminUser, requireSession } from "@/lib/server/auth-helpers";
import { auth } from "@/lib/auth";
import { askToJoin, joinGame, joinOptions, withdrawAsk } from "@/lib/server/couch-joins";
import { HttpError } from "@/lib/server/db";
import { gameAt } from "@/lib/server/game-invites";
import { comeByName } from "@/lib/server/game-guest";
import { bringPicks } from "@/lib/server/sports/week-picks";
import { signupMode } from "@/lib/server/way-in";
import { invitesLetIn } from "@/lib/signups";

// Coming into a game by its own link (docs/PLAN-ways-in.md): what /api/couches/[id]/games/[id] is for somebody on the couch, with the code for a key. It's a
// seat in the game, and never a place on its couch.
//   GET  ?code=T4KW9P&start=N   where you can start and, for a start, who you'd pick your team from
//   POST { code, action: "name", name, face, colour }   with no account: one's made by the name, on this phone, signed in by the answer, and in the game
//   POST { code, action: "join", start, team } | { code, action: "ask" } | { code, action: "withdraw" }

/** Whoever's signed in. Somebody early access hasn't let in yet can come in by a link where the desk's Who gets in lets invites in. */
async function whoever(req: Request) {
  const { user } = await requireSession(req);
  if (!isSuperAdminUser(user) && !isApprovedUser(user) && !invitesLetIn(await signupMode())) throw new HttpError(403, "Pending approval");
  return user;
}

export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const user = await whoever(req);
  const door = await gameAt(q.get("code"));
  return NextResponse.json(await joinOptions(user, door, door.leagueId, q.get("start")));
});

export const POST = apiRoute(async (req) => {
  const body = (await req.json().catch(() => ({}))) as { code?: unknown; action?: string; start?: unknown; team?: unknown; name?: unknown; face?: unknown; colour?: unknown };
  if (body.action === "name") {
    if (await auth.api.getSession({ headers: req.headers }).catch(() => null)) throw new HttpError(409, "You’re signed in already");
    const { joined, cookies } = await comeByName(body, req.headers);
    const res = NextResponse.json(joined);
    for (const c of cookies) res.headers.append("set-cookie", c);
    return res;
  }
  const user = await whoever(req);
  const door = await gameAt(body.code);
  if (body.action === "join") {
    const joined = await joinGame(user, door, door.leagueId, body);
    await bringPicks(user, door.leagueId);
    return NextResponse.json(joined);
  }
  if (body.action === "ask") return NextResponse.json(await askToJoin(user, door, door.leagueId));
  if (body.action === "withdraw") return NextResponse.json(await withdrawAsk(user, door, door.leagueId));
  throw new HttpError(400, "action must be name, join, ask or withdraw");
});
