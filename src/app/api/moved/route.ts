import { apiRoute } from "@/lib/server/api-route";

// The hourly job's knock (.github/workflows/reminders-waivers.yml, its last step): it writes to the same database from a machine of GitHub's, so nothing
// here would know a line moved or a final was corrected till somebody looked. POST, no body, 204. Any write that's answered is noted as something that may
// have moved a kept card (api-route.ts, looks.ts `stirred`), and once it's quiet the cards are looked at (cards-quiet.ts), so there's nothing to do here.
//
// Open, with no key: it says nothing and changes nothing, and however often it's knocked on, the database is asked once a minute at most.
export const POST = apiRoute(async () => new Response(null, { status: 204 }));
