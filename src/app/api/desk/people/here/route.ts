import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { deskHere } from "@/lib/server/desk-visits";

// Who is here now (desk-visits.ts), over the desk's People.
export const GET = apiRoute(async (req) => {
  const user = await requireDesk(req);
  return NextResponse.json(await deskHere(user));
});
