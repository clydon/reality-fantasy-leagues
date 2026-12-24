import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth, isUuid } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { setPrivate } from "@/lib/server/follows";

// Several of your follows in one write (follows.ts setPrivate): body { seasons: [id], private }, for a league's switch, which covers every
// season of it you're on. One season's own is [seasonId]/route.ts.
const MOST = 200;

export const PUT = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const { seasons, private: priv } = (await req.json().catch(() => ({}))) as { seasons?: unknown; private?: unknown };
  if (!Array.isArray(seasons) || !seasons.length || seasons.length > MOST || !seasons.every((id) => typeof id === "string" && isUuid(id)) || typeof priv !== "boolean")
    throw new HttpError(400, "Say which seasons: { seasons, private }");
  return NextResponse.json(await setPrivate(user.id, seasons, priv));
});
