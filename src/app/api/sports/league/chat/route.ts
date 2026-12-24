import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { gifsFor } from "@/lib/server/gifs";
import { postRoom, readEarlierRoom, readLatest, readRoom } from "@/lib/server/league-chat";
import { hereOn } from "@/lib/server/sports/here";
import { roomOf } from "./scope";

// A league's room (docs/PLAN-sports-couch.md B1 session 5; league-chat.ts): `?league=football/nfl&couch=<id>`. GET reads the newest
// 300 (`&v=` answers { unchanged } for the open room's 5-second poll; `&before=<message>` the 100 before it on a tap; `&since=` once
// you've read back; either with `&at=` its time). `&on=<event>` (with `clock=<ms>` on a clock of your own, `still=1` while it's paused): you've its
// watch along open, and the answer says who else has (`here`: sports/here.ts, nothing written); `told=1`, how the game stands live has reached it. POST { text | gif, event?, eventAt?, eventName? } posts, in a game's thread when
// `event` names one. What's said in a game waits for whoever's holding its score, and comes as a clock of their own (`clock`) reaches it.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const scope = await roomOf(req, user);
  const q = new URL(req.url).searchParams;
  const at = q.get("at");
  if (q.has("before")) return NextResponse.json(await readEarlierRoom(user, scope, { before: q.get("before"), at }));
  // This week's line: the newest few, once.
  if (q.has("latest")) return NextResponse.json({ messages: await readLatest(user, scope) });
  const on = q.get("on");
  const clock = q.get("clock") ? Number(q.get("clock")) : null;
  const [read, here] = await Promise.all([
    readRoom(user, scope, { v: q.get("v"), since: q.get("since"), at, on: on && on.length <= 40 && clock !== null && Number.isFinite(clock) ? { event: on, clock } : null }),
    on && on.length <= 40 && scope.role !== "viewer" ? hereOn(user.id, { couchId: scope.couchId, league: scope.league, event: on }, { live: !Number.isFinite(clock ?? NaN), at: clock, running: q.get("still") !== "1", told: q.get("told") === "1" }) : undefined,
  ]);
  return NextResponse.json({ ...("messages" in read ? { ...read, gifs: !!gifsFor(req) } : read), ...(here ? { here } : {}) });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const scope = await roomOf(req, user);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json({ message: await postRoom(user, scope, body, gifsFor(req)) });
});
