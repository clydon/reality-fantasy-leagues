import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { couchRound, couchSeason, couchTable } from "@/lib/server/sports/couch-picks";
import { pickWinners } from "@/lib/server/sports/week-picks";

// What the couch picked on who wins in a league (src/lib/server/sports/couch-picks.ts). GET `?couch=&league=`: the table, a line a person;
// `&round=2026-12-16`: that round opened; `&season=1`: how often each of us is right. For people on the couch and nobody else, a site admin who isn't on it included: the read itself asks, in
// its one trip. Each reader's own (what they're holding is theirs), so never kept at the edge.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const couch = q.get("couch") ?? "";
  const league = (q.get("league") ?? "").toLowerCase();
  const round = q.get("round");
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league)) throw new HttpError(400, "Say which league");
  if (round !== null && !(/^\d{4}-\d{2}-\d{2}$/.test(round) && Number.isFinite(Date.parse(round)))) throw new HttpError(400, "Say which round by its first day: ?round=2026-12-16");
  const sports = sportsFor(req);
  const o = sports === null ? { providers: [] } : sports ? { providers: sportsProviders({ base: sports }), tag: sports } : {};
  const said = round !== null ? await couchRound(user.id, couch, league, round, o) : ((await (q.get("season") === "1" ? couchSeason : couchTable)(user.id, couch, league, o)) ?? undefined);
  if (said === undefined) throw new HttpError(404, "Couch not found");
  if (said === null) throw new HttpError(404, "Nothing by that day");
  return NextResponse.json(said, { headers: { "Cache-Control": "private, no-store" } });
});

// Who wins, picked: `?couch=` { league, picks: { [event]: side | null } }, or { league, open: event } for the sheet that game's week is on. In the couch's
// one sheet for that week, made by the first pick, and in every other game of yours there that asks the same (week-picks.ts). Closed at each game's start.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const couch = new URL(req.url).searchParams.get("couch") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const body = (await req.json().catch(() => null)) as { league?: unknown; picks?: unknown; open?: unknown } | null;
  if (!body || typeof body !== "object") throw new HttpError(400, "Send { league, picks }");
  return NextResponse.json(await pickWinners(user, couch, body, sports ? { providers: sportsProviders({ base: sports }) } : {}));
});
