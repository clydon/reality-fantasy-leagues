import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { hubNumber } from "@/lib/server/season-number";

// The number that surprises, for whoever's looking (lib/server/season-number.ts), up to where they are; null most days. Asked for by Channels
// once its first view is up.
export const GET = apiRoute(async (req) => {
  return NextResponse.json({ number: await hubNumber(await requireAuth(req)) }, { headers: { "Cache-Control": "private, no-store" } });
});
