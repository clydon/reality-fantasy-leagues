import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { countIt, storyCounts } from "@/lib/server/story-counts";

// What a story's watchers count by eye (docs/PLAN-story-games.md; src/lib/server/story-counts.ts).
//   GET ?couch=                                  what can be counted, yours, and the couch's as far as you've seen
//   POST ?couch= { episode, what, who, n }       how many times you saw them do it there
type Params = { params: Promise<{ seasonId: string }> };
const couchOf = (req: Request) => new URL(req.url).searchParams.get("couch") || null;

export const GET = apiRoute(async (req, { params }: Params) => {
  const [user, { seasonId }] = [await requireAuth(req), await params];
  return NextResponse.json(await storyCounts(user, seasonId, couchOf(req)));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const [user, { seasonId }] = [await requireAuth(req), await params];
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  return NextResponse.json(await countIt(user, seasonId, couchOf(req), body));
});
