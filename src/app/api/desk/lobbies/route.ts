import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { HttpError } from "@/lib/server/http-error";
import { askOf, lobbiesDesk } from "@/lib/server/lobbies-desk";

// The public lobbies on the desk (src/lib/server/lobbies-desk.ts): GET how they stand; POST `{ do: "switch", on }`, `{ do: "shut", id }` (a lobby) or
// `{ do: "undo", id }` (somebody silenced), each answering with how they stand after.
export const GET = apiRoute(async (req) => {
  await requireDesk(req);
  return NextResponse.json(await lobbiesDesk({ do: "look" }));
});
export const POST = apiRoute(async (req) => {
  await requireDesk(req);
  const m = askOf(await req.json().catch(() => null));
  if (!m) throw new HttpError(400, "Say what to do");
  return NextResponse.json(await lobbiesDesk(m));
});
