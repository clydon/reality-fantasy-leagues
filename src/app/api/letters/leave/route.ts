import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { leaveNight } from "@/lib/server/letters";

// Somebody who came by the letters, leaving: { pass }. Answers { back }: whether the same ones would let them in again.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const { pass } = (await req.json().catch(() => ({}))) as { pass?: unknown };
  return NextResponse.json({ back: await leaveNight(user.id, String(pass ?? "")) });
});
