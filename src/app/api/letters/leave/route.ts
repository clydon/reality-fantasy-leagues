import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { leaveNight } from "@/lib/server/letters";

// Somebody who came by the letters, leaving: { pass }.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const { pass } = (await req.json().catch(() => ({}))) as { pass?: unknown };
  await leaveNight(user.id, String(pass ?? ""));
  return NextResponse.json({ ok: true });
});
