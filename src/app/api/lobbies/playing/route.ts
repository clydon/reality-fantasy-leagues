import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { apiRoute } from "@/lib/server/api-route";
import { playingNow } from "@/lib/server/playing-now";

// GET: { n }, how many people are playing right now over the whole site (src/lib/server/playing-now.ts), and nothing else: not who, nor what. 0 where it's only whoever's asking.
export const GET = apiRoute(async (req) => {
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  return NextResponse.json({ n: await playingNow(session?.user.id ?? null) }, { headers: { "Cache-Control": "private, no-store" } });
});
