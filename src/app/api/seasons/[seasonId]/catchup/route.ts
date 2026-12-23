import { after, NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth, isUuid } from "@/lib/server/auth-helpers";
import { botFor } from "@/lib/server/ask-bot";
import { HttpError } from "@/lib/server/db";
import { lookSoon } from "@/lib/server/own-looks";
import { requireCouch } from "@/lib/server/couches";
import { catchUpReveal, catchUpRevealMany } from "@/lib/server/season-episodes";

// Catching up (docs/PLAN-new-design.md step 9): body { leagueId, couch?, episode? } reveals the next episode of your own season in a
// game you joined late, one at a time, and answers its beats in that game. `episode`: the one asked
// for; a game already there (its linked games took it along) only answers its beats. See season-episodes.ts catchUpReveal.
// { leagueIds: [...], couch?, episode }: the own-pace Reveal's one write, every game at once (catchUpRevealMany): { reveals, failed }.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { leagueId, leagueIds, couch, episode } = (await req.json().catch(() => ({}))) as { leagueId?: unknown; leagueIds?: unknown; couch?: unknown; episode?: unknown };
  if (leagueIds !== undefined) {
    if (!Array.isArray(leagueIds) || !leagueIds.length || leagueIds.length > 60 || !leagueIds.every((x) => typeof x === "string" && isUuid(x))) throw new HttpError(400, "leagueIds: up to 60 game ids");
    if (!Number.isInteger(episode) || (episode as number) < 1) throw new HttpError(400, "episode must be a whole number");
    const couchId = typeof couch === "string" && couch ? couch : null;
    if (couchId) await requireCouch(user, couchId);
    after(() => lookSoon(couchId, seasonId, episode as number, botFor(req)));
    return NextResponse.json(await catchUpRevealMany(user, seasonId, couchId, leagueIds as string[], episode as number));
  }
  if (typeof leagueId !== "string" || !isUuid(leagueId)) throw new HttpError(400, "leagueId required");
  if (episode !== undefined && (!Number.isInteger(episode) || (episode as number) < 1)) throw new HttpError(400, "episode must be a whole number");
  const couchId = typeof couch === "string" && couch ? couch : null;
  if (couchId) await requireCouch(user, couchId);
  // The couch's own moments our AI hasn't looked for there, or in the next one (own-looks.ts).
  if (episode !== undefined) after(() => lookSoon(couchId, seasonId, episode as number, botFor(req)));
  return NextResponse.json(await catchUpReveal(user, seasonId, couchId, leagueId, (episode as number | undefined) ?? null));
});
