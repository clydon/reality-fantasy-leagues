import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isApprovedUser, isSuperAdminUser, requireSession } from "@/lib/server/auth-helpers";
import { botFor } from "@/lib/server/ask-bot";
import { startFill } from "@/lib/server/season-fill";
import { saveFirstRun } from "@/lib/server/way-in";
import { listingsFor } from "@/lib/server/listings";
import { sportsFor, sportsProviders } from "@/lib/server/sports";

// First run's shows, saved once there's an account (docs/PLAN-new-design.md step 9 part 2): body
// { follows: [{ seasonId, seenThrough } | { listing, seenThrough } | { name, seenThrough }], teams?: [{ league, team? }], face?, colour? } (a show from the TV
// listings, or added by name, is made if it has to be: step 10). Open to an account still waiting to get in: its own shows are
// all it saves. Answers { saved }.
export const POST = apiRoute(async (req) => {
  const { user } = await requireSession(req);
  const body = (await req.json().catch(() => ({}))) as { follows?: unknown; teams?: unknown; face?: unknown; colour?: unknown };
  // Teams and leagues first run picked (docs/PLAN-sports-couch.md B3), followed as Follow does; a check's stand-in ESPN by its header.
  const sports = sportsFor(req);
  const { saved, fresh } = await saveFirstRun(user, body, listingsFor(req), sports ? { providers: sportsProviders({ base: sports }) } : {});
  // One that isn't a game yet gets ready by itself from now (season-fill.ts), as it would have from Add a show: nobody's first evening has "Not a game yet" and a button to make it one.
  if (isApprovedUser(user) || isSuperAdminUser(user)) for (const id of fresh) await startFill(user, id, { episodes: true }, { base: listingsFor(req), bot: botFor(req) }).catch((e) => console.error("[first-run] getting it ready:", id, e));
  return NextResponse.json({ saved });
});
