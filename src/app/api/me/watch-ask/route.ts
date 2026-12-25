import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { answeredWatchAsk } from "@/lib/server/watch-ask";

// "What do you watch?" answered, by picking or by Not now, or there long enough to be (lib/server/watch-ask.ts): it isn't asked again.
export const POST = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  // (An admin looking as someone answers nothing for them.)
  if (!isImpersonating(session)) await answeredWatchAsk(session.user.id);
  return NextResponse.json({ ok: true });
});
