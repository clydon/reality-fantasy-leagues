import { MOST_BYTES, noteStep } from "@/lib/server/steps";

// How far somebody's got, said by a page of ours as they get there (lib/step.ts): { visit, step, show }. Answered at once with nothing, whatever it was, and looked at after (server/steps.ts). It's in this
// folder because it's the one gameyourshow.com/play may reach (scripts/server/Caddyfile).
//
// Not apiRoute: a write by that has everybody's cards made again (looks.ts `stirred`), and this moves none.
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) <= MOST_BYTES) void noteStep(req, await req.text().catch(() => ""));
  return new Response(null, { status: 204 });
}
