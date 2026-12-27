import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { sayOut } from "@/lib/server/said-out";

// "It's out": your word on an episode nobody has said the hour of, from the start of its day (said-out.ts). `{ episode, out }`; out false takes it back.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await sayOut(user, seasonId, await req.json().catch(() => ({}))));
});
