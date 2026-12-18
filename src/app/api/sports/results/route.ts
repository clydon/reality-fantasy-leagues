import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { cardsMode, differences, shadowNow } from "@/lib/server/cards";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { sportsResults } from "@/lib/server/sports/results";

// Your results in a sports league (src/lib/server/sports/results.ts; docs/design-round/sports-results-spec.md): each of your games
// there, each answer of yours and how it went, your points and place, and the games they're on with their finals. GET
// `?league=football/nfl`. Yours alone: never kept at the edge.
//
// Cards (docs/PLAN-settle-once.md step 3, sports results): with CARDS_SPORTS=on each game's result is read from its card (cards.ts, the
// sports part) instead of from the game read in full, and your marks from kept marks (marks.ts); =shadow serves today's read and, one
// read in twenty (CARDS_SHADOW_EVERY), makes it both ways and logs `[cards] differs sports` with each game, seat, mark and path that
// differ, never a value; unset or off, today's read alone; and off whatever it says while 0480's versions are off (cardsMode). A miss
// settles what's due in its game first, as Home's does. An admin looking as someone (Act as them) reads cards without settling a game
// or keeping a card or a mark (cards.ts Reading), and their look is never one the shadow samples.
export const GET = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  const user = session.user;
  const league = (new URL(req.url).searchParams.get("league") ?? "").toLowerCase();
  if (!/^[a-z0-9.-]+\/[a-z0-9.-]+$/.test(league)) throw new HttpError(400, "Which league?");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const providers = sports ? sportsProviders({ base: sports }) : undefined;
  const json = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
  const readOnly = isImpersonating(session);
  const flag = await cardsMode("CARDS_SPORTS");
  if (flag === "on") {
    const got = await sportsResults(user, league, providers, { cards: { readOnly } }).catch((e) => {
      console.error("[cards] sports results fell back to today's read:", e);
      return null;
    });
    if (got) return json(got);
  } else if (flag === "shadow" && !readOnly && shadowNow()) {
    // Cards first: a miss settles what's due in a game, and today's read then sees the same games, so a settle never shows as a difference.
    const where = new Map<string, string>();
    const viaCards = await sportsResults(user, league, providers, { cards: { where }, quiet: true }).catch((e) => {
      console.error("[cards] sports results' shadow failed:", e);
      return null;
    });
    const today = await sportsResults(user, league, providers);
    if (viaCards) for (const d of differences(today, viaCards, where)) console.warn(`[cards] differs sports ${d}`);
    return json(today);
  }
  return json(await sportsResults(user, league, providers));
});
