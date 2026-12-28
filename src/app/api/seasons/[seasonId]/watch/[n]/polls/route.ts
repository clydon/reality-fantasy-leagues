import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { sayPoll } from "@/lib/server/night-polls";

// What you say to one of a night's polls (src/lib/server/night-polls.ts), on a couch (`?couch=`; none: yours alone). They're read with the watch along's calls.
//   POST { poll, answer, at, asked, shut? } -> { polls, people }
export const POST = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string; n: string }> }) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await sayPoll(user, seasonId, new URL(req.url).searchParams.get("couch"), n, body));
});
