import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { deskCrowd } from "@/lib/server/desk-crowd";

// Everybody together (desk-crowd.ts): where from, on what, how they came and when, for a site admin alone.
export const GET = apiRoute(async (req) => {
  await requireDesk(req);
  return NextResponse.json(await deskCrowd());
});
