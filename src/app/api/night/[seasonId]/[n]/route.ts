import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { nightAsk, readTicket } from "@/lib/server/night";

// The night's ask (docs/PLAN-settle-once.md step 4a; night.ts): the room's version for a watch along that's open, checked by the
// ticket its full read handed out, never the session table.
//   GET ?t=<ticket>[&beat=1][&on=1][&together=<session>]   -> { v, now? }
//       beat: the watch along's heartbeat (every 20 s; together, the session's); on: who else on the couch is watching it now
// 401 for a ticket that isn't one, is another night's or has run out (read the night again for a fresh one); 404 while the ask is
// off (NIGHT_ASK=off: back to the polls).
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const ep = Number(n);
  if (!Number.isInteger(ep) || ep < 1 || ep > 999) throw new HttpError(400, "Not an episode");
  const q = new URL(req.url).searchParams;
  const ticket = readTicket(q.get("t"), seasonId, ep);
  const answer = await nightAsk(ticket, { beat: q.get("beat") === "1", on: q.get("on") === "1", together: q.get("together") });
  return NextResponse.json(answer, { headers: { "cache-control": "private, no-store" } });
});
