import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { gifsFor } from "@/lib/server/gifs";
import { postRoom, readEarlierRoom, readLatest, readRoom } from "@/lib/server/league-chat";
import { facesFor, nightOn } from "@/lib/server/letters";
import { hereOn } from "@/lib/server/sports/here";
import { sipRead } from "@/lib/server/sip";
import { fnv1a } from "@/lib/game/fnv.js";
import { roomOf } from "./scope";

// A league's room (docs/PLAN-sports-couch.md B1 session 5; league-chat.ts): `?league=football/nfl&couch=<id>`. GET reads the newest
// 300 (`&v=` answers { unchanged } for the open room's 5-second poll; `&before=<message>` the 100 before it on a tap; `&since=` once
// you've read back; either with `&at=` its time). `&on=<event>` (with `clock=<ms>` on a clock of your own, `still=1` while it's paused): you've its
// watch along open, and the answer says who else has (`here`: sports/here.ts, nothing written); `told=1`, how the game stands live has reached it. POST { text | gif, event?, eventAt?, eventName? } posts, in a game's thread when
// `event` names one. What's said in a game waits for whoever's holding its score, and comes as a clock of their own (`clock`) reaches it.
// With `on`, the couch hears the game's letters and who's come by them (`night`: letters.ts). Somebody who came by them asks with `&pass=` in place of the
// couch's id, for that game alone: from when they came, with who everybody is (`people`), and a 403 with why (`out`) once they're not in it.
// And take a sip on it (`sip`: server/sip.ts), as far as they've got; "same" while it's what the phone has already (`&sip=`: the last `sipAs`).
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const scope = await roomOf(req, user, { guests: true });
  const guest = scope.guest;
  const q = new URL(req.url).searchParams;
  const at = q.get("at");
  if (q.has("before")) return NextResponse.json(await readEarlierRoom(user, scope, { before: q.get("before"), at }));
  // This week's line: the newest few, once.
  if (q.has("latest")) return NextResponse.json({ messages: await readLatest(user, scope) });
  const on = guest?.event ?? q.get("on");
  const clock = q.get("clock") ? Number(q.get("clock")) : null;
  const mine = !!on && on.length <= 40 && !guest && scope.role !== "viewer";
  const [read, here, night, sip] = await Promise.all([
    readRoom(user, scope, { v: q.get("v"), since: q.get("since"), at, on: on && on.length <= 40 && clock !== null && Number.isFinite(clock) ? { event: on, clock } : null }),
    on && on.length <= 40 && scope.role !== "viewer" ? hereOn(user.id, { couchId: scope.couchId, league: scope.league, event: on }, { live: !Number.isFinite(clock ?? NaN), at: clock, running: q.get("still") !== "1", told: q.get("told") === "1" }, !!guest) : undefined,
    mine ? nightOn({ couchId: scope.couchId, league: scope.league, event: on }) : undefined,
    mine ? sipRead(user, { sport: { league: scope.league, event: on }, couch: scope.couchId, aired: Date.now() }, clock !== null && Number.isFinite(clock) ? clock : Date.now()).then((x) => x.sip) : undefined,
  ]);
  const people = guest ? await facesFor([...(here ?? []).map((x) => x.userId), ...("messages" in read ? read.messages.flatMap((m) => m.userId ?? []) : [])]) : null;
  return NextResponse.json({
    ...("messages" in read ? { ...read, gifs: !guest && !!gifsFor(req) } : read),
    ...(here ? { here } : {}),
    ...(night ? { night } : {}),
    ...(sip === undefined ? {} : sipSaid(sip, q.get("sip"))),
    ...(guest ? { guest: { by: guest.by, since: guest.since }, people } : {}),
  });
});

/** The table, or that it's the one the phone has. */
function sipSaid(sip: Awaited<ReturnType<typeof sipRead>>["sip"], had: string | null) {
  const as = sip && fnv1a(JSON.stringify(sip)).toString(36);
  return as && as === had ? { sip: "same" as const, sipAs: as } : { sip, ...(as ? { sipAs: as } : {}) };
}

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const scope = await roomOf(req, user, { guests: true });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json({ message: await postRoom(user, scope, body, gifsFor(req)) });
});
