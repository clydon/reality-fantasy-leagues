import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { addMoment, addSuggested } from "@/lib/server/added-moments";

// A season's own added moments (docs/PLAN-start-a-game-gpt.md step G1 part 4, added-moments.ts): POST `{ ask, moment? }` takes the
// moment our check offered in one of your own Start-a-game GPT asks (game-words: offers.moments, rated at the bar) and adds it to
// the season's rules as a question research answers after every episode, from the next to air. It answers with the moment and the
// ask's words, to ask again with it on the page. No screen reads it yet (the wizard is U0/U1's).
// E5 (docs/PLAN-create-a-game.md decision 28): POST `{ suggested: label, couch? }` adds one of the season's suggested moments the same
// way, at once (the desk's Setup rated it: suggested-moments.ts).
export const POST = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { ask?: unknown; moment?: unknown; suggested?: unknown; couch?: unknown };
  if (body.suggested !== undefined) return NextResponse.json(await addSuggested(user, seasonId, typeof body.couch === "string" && body.couch ? body.couch : null, body.suggested));
  return NextResponse.json(await addMoment(user, seasonId, body));
});
