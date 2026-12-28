import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuth, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { whence } from "@/lib/server/letters-gate";
import { bodyOf } from "@/lib/server/lobby-once";
import { hiddenFor, takeDown } from "@/lib/server/lines-down";

// Taking one of Reddit's lines down, in a watch along (docs/PLAN-lobbies.md, "What's said in one"; src/lib/server/lines-down.ts). Anybody with a seat or an account.
//   POST { season, episode, line }        ->   { everybody }: off everybody's feed, or (past five an episode or fifteen a day, twice that from one connection, or one an admin's put back) hidden from them alone. 404 for one that isn't here. The phone drops it as they tap, either way
//   GET ?season=<id>&episode=<n>          ->   { hidden: [ids] }: the ones only they've hidden, to leave out of what Reddit's read brings
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json({ hidden: await hiddenFor(user.id, q.get("season"), Number(q.get("episode"))) }, { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: that’s theirs to say");
  return NextResponse.json(await takeDown(session.user.id, await bodyOf<{ season: unknown; episode: unknown; line: unknown }>(req), whence(req.headers)));
});
