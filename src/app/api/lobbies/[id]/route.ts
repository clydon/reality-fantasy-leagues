import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuth, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { whence } from "@/lib/server/letters-gate";
import { bodyOf } from "@/lib/server/lobby-once";
import { act, lobbyOf } from "@/lib/server/show-lobbies";

// A lobby you've a seat in (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts); 404 for anybody else.
//   GET                                          who's in it, what there is to pick, yours; and once you've finished the episode, how everybody did
//   POST { do: "pick", picks: { people: [ids] } }           your people (Pick 3), or the one who goes home
//        { do: "pick", picks: { answers: { id: choice } } }  every question answered
//        { do: "start" }                         you're about to watch: your picks are as they are
//        { do: "done" }                          you've finished it: 409 till it's aired
//        { do: "say", says: { id: choice } }     "What happened?", once they've finished: for each of `results.say`, one of its choices, "0" for nobody, or "unsure"
//        { do: "leave" }                         before you've finished: { left: true }
//        { do: "here" }                          a watch along is open, every half a minute while it is: { here }, how many are
//        { do: "out", seat }                     a private one's host takes somebody out, by their seat: at once and for good, and its letters are new ones, the host's alone to see
// The rest answer the lobby as it now is. 409 with why "closed": too late to change a pick.
type Params = { params: Promise<{ id: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const user = await requireAuth(req);
  return NextResponse.json(await lobbyOf(user.id, (await params).id), { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: their picks are theirs");
  return NextResponse.json(await act(session.user.id, (await params).id, await bodyOf<{ do: unknown; picks: unknown; seat: unknown; says: unknown }>(req), whence(req.headers)));
});
