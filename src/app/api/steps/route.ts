import { apiRoute } from "@/lib/server/api-route";
import { MOST_BYTES, noteStep } from "@/lib/server/steps";

// How far somebody's got, said by a page of ours as they get there (lib/step.ts): { visit, step, show }. Answered at once with nothing, whatever it was, and looked at after (server/steps.ts).
//
// Not in /api/party, the one folder gameyourshow.com/play may reach: that page has no steps to say yet, and its folder has only what it needs (tests/nights.test.js).
export const POST = apiRoute(async (req) => {
  if (Number(req.headers.get("content-length") ?? 0) <= MOST_BYTES) void noteStep(req, await req.text().catch(() => ""));
  return new Response(null, { status: 204 });
});
