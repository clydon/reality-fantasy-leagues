import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { putBack, takeOut } from "@/lib/server/letters";

// Somebody who came by the letters, taken out of the watch along by anybody on the couch (server/letters.ts takeOut): { couch, league, event, who }; with
// `undo`, put back.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await (body.undo === true ? putBack : takeOut)(user, body));
});
