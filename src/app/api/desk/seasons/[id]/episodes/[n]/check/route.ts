import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { askState, askYourself, checkResults, fixResults, keepAsIs } from "@/lib/server/results-check";
import { siteOf } from "@/lib/server/site";

// Check the results (src/lib/server/results-check.ts): GET reads the show's own sources for the episode and says what's
// missed and what's wrong, by person (nothing written); with `?ai=1` our bot is also asked what no source answers (minutes,
// not seconds); with `?ask=<run>` the answer someone carried home from ChatGPT is part of it; `?asked=<run>` only says whether
// that answer is back yet. POST `{ ask: true }` makes the question to carry (`{ run, code }`: the brief is at /b/<code>).
// POST `{ add: [{ kind, name, eventType | method, units? }], remove: [result ids], tell, sure }` fixes it in one go:
// `{ changeId, text }` for the toast's Undo. Only `tell: true` sends the "results changed" notice. What can't be so (lib/game/results-sanity.js: first and
// second at once, a second winner) is refused with a 422 and why; what only looks odd is refused till `sure: true` says a person has seen it.
// An episode looked up again (episode-ask.ts): `?again=round:<id>` compares the answer that came home by link with what's in,
// `?again=bot` has our bot look now (minutes) and compares that; POST `{ again, take: [keys], remove, add, recap }` applies what was
// chosen, `{ again, keep: true }` leaves everything as it is.
export const maxDuration = 300;

type Params = { params: Promise<{ id: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const user = await requireDesk(req);
  const { id, n } = await params;
  const q = new URL(req.url).searchParams;
  if (q.get("asked")) return NextResponse.json(await askState(id, q.get("asked")!));
  return NextResponse.json(await checkResults(user, id, n, { ai: q.get("ai") === "1", ask: q.get("ask"), again: q.get("again") }));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const user = await requireDesk(req);
  const { id, n } = await params;
  const body = (await req.json().catch(() => ({}))) as Parameters<typeof fixResults>[3] & { ask?: unknown; keep?: unknown };
  if (body.ask === true) return NextResponse.json(await askYourself(user, id, n, siteOf(req)));
  if (body.keep === true && typeof body.again === "string") return NextResponse.json(await keepAsIs(user, id, n, body.again));
  return NextResponse.json(await fixResults(user, id, n, body));
});
