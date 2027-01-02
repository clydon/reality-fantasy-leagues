import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { ballotBeside, ballotPage, clock, dealHands, nomineeMore, openAward, pickAward, sayAward, sayDeserved } from "@/lib/server/ballot";
import { HttpError } from "@/lib/server/db";
import { tapOn } from "@/lib/server/late-pick";

// An award show's ballot (ballot.ts; docs/PLAN-award-shows.md, section 6). `league` is the game.
//   GET   ?league=&at=&for=<seat>   the whole page; `for`, as somebody typed in on this phone has it, while it's in their hands. `at`: the moment of the broadcast you're watching, in ms; none is now
//         ?league=&award=&more=   everything about one nominee
//         ?league=&with=<seat>&at=   you and one friend: the same, and where you split
//   POST  { do: "pick", league, award, pick | null, seat?, tapped? }   one pick; `seat`: somebody typed in on this phone
//         { do: "deal", league }   in a game played with films: everybody's, out of a hat, once
//         { do: "won", league, award, winners: [key, or two that tied], at? }   who won; none takes it back
//         { do: "open", league, award | "all", at? }   uncover one, or all of them
//         { do: "deserved", league, award, pick | null }   who should have won it: no points
// A winner's only ever in an answer once you've opened it or said it yourself; what a friend said deserved it, once you've said too.
type Params = { params: Promise<{ seasonId: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  if (q.has("more")) return NextResponse.json(await nomineeMore(user, seasonId, q.get("league"), q.get("award"), q.get("more")));
  const at = q.has("at") ? clock(Number(q.get("at"))) : null;
  if (q.has("with")) return NextResponse.json(await ballotBeside(user, seasonId, q.get("league"), q.get("with"), at));
  return NextResponse.json(await ballotPage(user, seasonId, q.get("league"), at, q.get("for")));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.do === "pick") return NextResponse.json(await pickAward(user, seasonId, tapOn(req, body)));
  if (body.do === "deal") return NextResponse.json(await dealHands(user, seasonId, body.league));
  if (body.do === "won") return NextResponse.json(await sayAward(user, seasonId, body));
  if (body.do === "open") return NextResponse.json(await openAward(user, seasonId, body));
  if (body.do === "deserved") return NextResponse.json(await sayDeserved(user, seasonId, body));
  throw new HttpError(400, "do is pick, deal, won, open or deserved");
});
