import { warmAfterStart } from "@/lib/server/cards-warm";
import { quietFromHere, quietPass } from "@/lib/server/cards-quiet";
import { lend } from "@/lib/server/cards-warm-start";
import { knocked } from "@/lib/server/looks";

// Never made at the build: asked for is what loads it.
export const dynamic = "force-dynamic";

lend({ warmAfterStart, quietFromHere, quietPass });

// The hourly job's knock (.github/workflows/reminders-waivers.yml, its last step): it writes to the same database from a machine of GitHub's, so nothing
// here would know a line moved or a final was corrected till somebody looked. POST, no body, 204. It's noted, and once it's quiet the cards are looked at
// (cards-quiet.ts).
//
// Open, with no key, and not apiRoute's: it says nothing, reads nothing, and is no sign of anybody here. However often it's knocked on, it's heeded once
// in twenty minutes (cards-warm-start.ts KNOCK_MS), so nobody can keep a sleeping database awake with it.
export function POST(): Response {
  knocked();
  return new Response(null, { status: 204 });
}

/** The server's own, as it starts: loading this lends what makes cards in the background the pages' copy of the code (cards-warm-start.ts `keeper`). */
export function GET(): Response {
  return new Response(null, { status: 204 });
}
