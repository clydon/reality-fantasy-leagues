import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { requireDesk } from "@/lib/server/desk";
import { deskStops } from "@/lib/server/steps";
import { isPath, SPANS, type Span } from "@/lib/steps";

// Where people stop (server/steps.ts), for a site admin alone. GET ?path=lobby|private|account|load&days=1|7|30&show=<a season's id, or a league>.
export const GET = apiRoute(async (req) => {
  await requireDesk(req);
  const q = new URL(req.url).searchParams;
  const [path, days] = [q.get("path") ?? "lobby", Number(q.get("days") ?? 7)];
  if (!isPath(path) || !SPANS.includes(days as Span)) throw new HttpError(400, "Say which path, and how many days");
  return NextResponse.json(await deskStops(path, days as Span, q.get("show")?.slice(0, 60) || null));
});
