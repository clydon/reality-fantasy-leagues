import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { saysIn } from "@/lib/server/whose-copy";
import { addLiveResult } from "@/lib/server/live-results-write";
import { stageRead } from "@/lib/server/score-stage";

// Community scoring (docs/PLAN-community-scoring.md; live-results-write.ts), on a couch (`?couch=`; without one it's yours alone):
//   POST  { entry, moment?, out?, people?, at, mode?, replaces? }   score something at a moment of episode n, as one of Score it's
//         entries (formats/rulebook-entry.js): a moment of it for these people, or who went home (`out`, for a vote). The same as
//         one already in agrees with it (one result, at the latest moment). `replaces`: one of yours this changes.
//         -> { id, agreed }. 409 before it's aired, once research's results are in, or for an entry slice 1 doesn't take.
//         `vote`: which vote of the night someone went home at (1 by default); `nobody`: nobody did (no `people`).
//   GET   ?entry=&at=   Score it by stage (score-stage.ts): what's known of that stage's outcome at your moment (`at`, ms), one
//         result at a time: { vote, done, next: { id, research, by, names, covered, at, result? } | null }.
// What's been scored reaches you on watch along's read (GET .../watch/[n], its `results`).
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await addLiveResult(user, seasonId, new URL(req.url).searchParams.get("couch"), n, body));
});

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await stageRead(user, seasonId, q.get("couch"), n, { entry: q.get("entry"), at: q.get("at"), ...saysIn(q) }));
});
