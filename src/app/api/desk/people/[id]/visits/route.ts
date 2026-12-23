import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { deskVisits } from "@/lib/server/desk-visits";

// What they have been doing (desk-visits.ts): somebody's last thirty days by visit, for a site admin alone.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireDesk(req);
  return NextResponse.json(await deskVisits(user, (await params).id));
});
