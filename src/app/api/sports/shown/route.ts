import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { forget, markShown, remember } from "@/lib/server/sports/held";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { lockIn, locksFor } from "@/lib/server/sports/lock-in";

// Show the score (docs/PLAN-start-a-game-gpt.md, "Sports spoilers: Hide scores"; src/new/sports/scores.tsx): { league, event }.
// Kept with your account (the spoiler shield, BACKLOG 427: sports_shown), so the game stays shown on every phone; DELETE takes it
// back (Hide again), which holds it on the screens again without moving any mark back.
// With Sports scores too on, a sport's season goes by your mark (guard.ts), so tapping a game's Show the score moves the mark of
// every season you follow that has that game toward its episode, never past a week with a game still held (held.ts markShown: lane 6
// part 43; it went straight to the shown game's week, a held doubleheader's first game or Thursday's game with it): its results,
// standings and pushes come in. Never back.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { league?: unknown; event?: unknown; lockIn?: unknown };
  if (typeof body.league !== "string" || typeof body.event !== "string" || body.event.length > 64) throw new HttpError(400, "Say which game: { league, event }");
  await remember(user.id, body.league.toLowerCase(), body.event);
  // BACKLOG 471: your games at your own pace that play it count it as watched (asked first on the phone: sports/show-ask.tsx).
  const locked = body.lockIn === true ? await lockIn(user.id, body.event) : 0;
  // The hold windows read through the request's stand-in under next dev, as GET /api/sports/held reads them.
  const standIn = sportsFor(req);
  const providers = standIn === null ? [] : sportsProviders(standIn ? { base: standIn } : {});
  const moved = await markShown(user.id, body.league.toLowerCase(), body.event, { providers, tag: standIn ?? "" });
  return NextResponse.json({ moved, locked });
});

/** What showing `?event=` would lock: your games at your own pace that play it, not yet watched there, and what's open in each. */
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const event = new URL(req.url).searchParams.get("event") ?? "";
  if (!event || event.length > 64) throw new HttpError(400, "Say which game: ?event=");
  return NextResponse.json(await locksFor(user.id, event));
});

export const DELETE = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { league?: unknown; event?: unknown };
  if (typeof body.league !== "string" || typeof body.event !== "string" || body.event.length > 64) throw new HttpError(400, "Say which game: { league, event }");
  await forget(user.id, body.league.toLowerCase(), body.event);
  return NextResponse.json({ ok: true });
});
