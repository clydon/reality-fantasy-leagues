import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { cardsMode, differences, fallBack, shadowNow } from "@/lib/server/cards";
import { couchHub } from "@/lib/server/couch-hub";
import { sportsFor, sportsProviders } from "@/lib/server/sports";

// The hub's couch (docs/PLAN-new-design.md step 8): who joins in, who's won (whos-won.ts), Commercial break's games, By the
// numbers' couch accolades, your numbers and On the couch, as you may see them (couch-hub.ts). For someone on the couch
// (or a site admin); 404 otherwise. Read when the hub opens, not polled.
//
// Cards (docs/PLAN-settle-once.md step 3, the hub's standings): with CARDS_HUB=on each game's standing and Couch points' moves are read
// from its card (cards.ts, the hub's part) instead of from the game read in full, and your marks from kept marks (marks.ts); =shadow
// serves today's read and, one read in twenty (CARDS_SHADOW_EVERY), makes it both ways and logs `[cards] differs hub` with each game,
// seat, mark and path that differ, never a value; unset or off, today's read alone; and off whatever it says while 0480's versions are
// off (cardsMode). A miss settles what's due in its game first, as Home's does. An admin looking as someone (Act as them) reads cards
// without settling a game or keeping a card or a mark (cards.ts Reading), and their look is never one the shadow samples.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ couchId: string }> }) => {
  const { couchId } = await params;
  const session = await requireAuthSession(req);
  const user = session.user;
  // A check's stand-in for the sports provider (its header), for who's watching a game's team names; else the providers as they are.
  const sports = sportsFor(req);
  const opts = sports ? { providers: sportsProviders({ base: sports }) } : {};
  const readOnly = isImpersonating(session);
  // What's left for them at an episode is between two people: never an admin's to read by looking as one of them.
  const notes = !readOnly;
  const flag = await cardsMode("CARDS_HUB");
  if (flag === "on") {
    const got = await couchHub(user, couchId, { ...opts, notes, cards: { readOnly } }).catch(fallBack("[cards] hub fell back to today's read:"));
    if (got) return NextResponse.json(got);
  } else if (flag === "shadow" && !readOnly && shadowNow()) {
    // Cards first: a miss settles what's due in a game, and today's read then sees the same games, so a settle never shows as a difference.
    const where = new Map<string, string>();
    const viaCards = await couchHub(user, couchId, { ...opts, notes, cards: { where }, quiet: true }).catch(fallBack("[cards] hub's shadow failed:"));
    const today = await couchHub(user, couchId, { ...opts, notes });
    if (viaCards) for (const d of differences(today, viaCards, where)) console.warn(`[cards] differs hub ${d}`);
    return NextResponse.json(today);
  }
  return NextResponse.json(await couchHub(user, couchId, { ...opts, notes }));
});
