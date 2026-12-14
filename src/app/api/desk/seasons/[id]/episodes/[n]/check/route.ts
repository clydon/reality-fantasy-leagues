import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { askState, askYourself, checkResults, fixResults } from "@/lib/server/results-check";

// Check the results (src/lib/server/results-check.ts): GET reads the show's own sources for the episode and says what's
// missed and what's wrong, by person (nothing written); with `?ai=1` our bot is also asked what no source answers (minutes,
// not seconds); with `?ask=<run>` the answer someone carried home from ChatGPT is part of it; `?asked=<run>` only says whether
// that answer is back yet. POST `{ ask: true }` makes the question to carry (`{ run, code }`: the brief is at /b/<code>).
// POST `{ add: [{ kind, name, eventType | method, units? }], remove: [result ids], tell }` fixes it in one go:
// `{ changeId, text }` for the toast's Undo. `tell: false` sends no "results changed" notice.
export const maxDuration = 300;

type Params = { params: Promise<{ id: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const user = await requireDesk(req);
  const { id, n } = await params;
  const q = new URL(req.url).searchParams;
  if (q.get("asked")) return NextResponse.json(await askState(id, q.get("asked")!));
  return NextResponse.json(await checkResults(user, id, n, { ai: q.get("ai") === "1", ask: q.get("ask") }));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const user = await requireDesk(req);
  const { id, n } = await params;
  const body = (await req.json().catch(() => ({}))) as Parameters<typeof fixResults>[3] & { ask?: unknown };
  if (body.ask === true) return NextResponse.json(await askYourself(user, id, n, new URL(req.url).origin));
  return NextResponse.json(await fixResults(user, id, n, body));
});
