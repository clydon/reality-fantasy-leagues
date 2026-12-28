import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { whoComes } from "@/lib/server/lobby-guest";
import { joinLobby, wantOf } from "@/lib/server/show-lobbies";

// Into a public lobby (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts), in one tap and one request.
//   POST { season, episode, kind, once, anyway? }   ->   { lobby, kind, seasonId, episode, already, go, made }
// Signed in, as you are. With no account, one's made by the name we deal, on this phone, and the answer signs it in (lobby-guest.ts): `once`, 36 letters and digits (0-9, a-f) the page makes up as it's
// opened and sends with every tap on it, is what makes two taps the one account, and what their name, color and face are dealt by (the page's read, asked with it, says who that is). Tapped again,
// it's the seat you have. `go`: where to go next.
// 409 with `why`: "aired" (its picks have closed), "early" (they open once the last one's results are in), "none" (not on this episode), "ahead" (you're further back on the show: `at`, the episode you're
// on; `may`, whether { anyway: true } would let you in).
export const POST = apiRoute(async (req) => {
  const body = (await req.json().catch(() => ({}))) as { season?: unknown; episode?: unknown; kind?: unknown; once?: unknown; anyway?: unknown };
  // What they want first: nobody's given an account to be told no with.
  const want = await wantOf(body);
  const { userId, cookies, made } = await whoComes(req, body.once);
  const res = NextResponse.json({ ...(await joinLobby(userId, want, { anyway: body.anyway === true })), made });
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
});
