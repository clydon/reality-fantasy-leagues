import { after, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { apiRoute } from "@/lib/server/api-route";
import { whence } from "@/lib/server/letters-gate";
import { lookAtNight } from "@/lib/server/lobby-nights";
import { onceOf } from "@/lib/server/lobby-once";
import { redditFor } from "@/lib/server/reddit";
import { frontLobbies, lobbyPage, myLobbies, seasonAsked } from "@/lib/server/show-lobbies";
import { requireAuth } from "@/lib/server/auth-helpers";

// What there is to walk into (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts), for anybody, signed in or not. Nothing here says a word of what happened in an episode.
//   GET ?season=<id>[&episode=<n>]                  an episode's lobbies, and how many are in each; none said, the one its page opens on. With `x-gys-once`, a phone with no account (lobbies/join), each says who
//                                                   they'd be in it
//   GET ?show=<the show's name in an address>[&number=<n>][&episode=<n>]   the same, by its name
//   GET ?front=1                                    { lobbies }: eight across everything there is, for the front page
//   GET ?mine=1                                     { lobbies }: the ones you're in, the latest first (signed in)
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const asOf = { headers: { "Cache-Control": "private, no-store" } };
  if (q.get("front") === "1") return NextResponse.json({ lobbies: await frontLobbies() }, asOf);
  if (q.get("mine") === "1") return NextResponse.json({ lobbies: await myLobbies((await requireAuth(req)).id) }, asOf);
  const [seasonId, session] = await Promise.all([seasonAsked({ season: q.get("season"), show: q.get("show"), number: q.get("number") }), auth.api.getSession({ headers: req.headers }).catch(() => null)]);
  const page = await lobbyPage(seasonId, q.get("episode"), session?.user.id ?? null, onceOf(req));
  // How many comments its night had, for whoever's next (lobby-nights.ts): looked for now somebody's opened it, once they've been answered.
  after(() => lookAtNight(seasonId, page.episode.n, page.episode.airAt, whence(req.headers), redditFor(req)));
  return NextResponse.json(page, asOf);
});
