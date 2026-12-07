import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireSession } from "@/lib/server/auth-helpers";
import { earlyAccessOf, saveEarlyAccess } from "@/lib/server/early-access";

// Early access's two questions (src/lib/server/early-access.ts), open to an account still waiting to get in (requireSession,
// not requireAuth). GET answers { answers (null until answered), watching: the shows they follow }; PUT
// { shows: string[], heard, heardOther? } saves them and answers { answers }.
export const GET = apiRoute(async (req) => {
  const { user } = await requireSession(req);
  return NextResponse.json(await earlyAccessOf(user.id));
});

export const PUT = apiRoute(async (req) => {
  const { user, session } = await requireSession(req);
  if ((session as { impersonatedBy?: unknown }).impersonatedBy) return NextResponse.json({ error: "Acting as them: their answers are theirs to give" }, { status: 403 });
  return NextResponse.json(await saveEarlyAccess(user, await req.json().catch(() => ({}))));
});
