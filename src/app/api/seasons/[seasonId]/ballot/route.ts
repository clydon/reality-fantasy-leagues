import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { ballotPage, clock, nomineeMore, openAward, pickAward, sayAward } from "@/lib/server/ballot";
import { HttpError } from "@/lib/server/db";

// An award show's ballot (ballot.ts; docs/PLAN-award-shows.md, section 6). `league` is the game.
//   GET   ?league=&at=            the whole page. `at`: the moment of the broadcast you're watching, in ms; none is now
//         ?league=&award=&more=   everything about one nominee
//   POST  { do: "pick", league, award, pick | null, seat?, tapped? }   one pick; `seat`: somebody typed in on this phone
//         { do: "won", league, award, winners: [key, or two that tied], at? }   who won; none takes it back
//         { do: "open", league, award | "all", at? }   uncover one, or all of them
// A winner's only ever in an answer once you've opened it or said it yourself.
type Params = { params: Promise<{ seasonId: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  if (q.has("more")) return NextResponse.json(await nomineeMore(user, seasonId, q.get("league"), q.get("award"), q.get("more")));
  return NextResponse.json(await ballotPage(user, seasonId, q.get("league"), q.has("at") ? clock(Number(q.get("at"))) : null));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.do === "pick") return NextResponse.json(await pickAward(user, seasonId, body));
  if (body.do === "won") return NextResponse.json(await sayAward(user, seasonId, body));
  if (body.do === "open") return NextResponse.json(await openAward(user, seasonId, body));
  throw new HttpError(400, "do is pick, won or open");
});
