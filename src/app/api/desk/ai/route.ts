import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { deskAiUsage } from "@/lib/server/desk-ai";

// Find › AI use (docs/AI-USAGE.md): what our AI asks cost, estimated at a paid API's prices, this week or this season (period=week|season).
export const GET = apiRoute(async (req) => {
  await requireDesk(req);
  return NextResponse.json(await deskAiUsage({ period: new URL(req.url).searchParams.get("period") }));
});
