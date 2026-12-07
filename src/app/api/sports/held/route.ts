import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { heldFor } from "@/lib/server/sports/held";

// The spoiler shield (BACKLOG 427; src/lib/server/sports/held.ts): each league's hold window (a game that began before it counts as
// seen) and the games you've shown, from your account. Reading it also moves your sport seasons' marks through the games before each
// window, so their results come in as the screens stop holding them. { windows: { [league]: ISO }, shown: [event id] }.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const standIn = sportsFor(req);
  if (standIn === null) throw new HttpError(503, "Sports are off for this request");
  const providers = sportsProviders(standIn ? { base: standIn } : {});
  const out = await heldFor(user.id, { providers, tag: standIn ?? "" });
  return NextResponse.json(out, { headers: { "Cache-Control": "private, no-store" } });
});
