import { lobbiesFrontPage } from "@/lib/server/front";
import { lobbyMe } from "@/lib/server/lobby-me";

// The new front page (docs/PLAN-lobbies.md), at an address nobody's sent to, for whoever opens it, signed in or not: to try on a phone before it takes the place of today's (../welcome/route.ts).
export async function GET() {
  const me = await lobbyMe();
  return (await lobbiesFrontPage(!!me && !me.guest)) ?? new Response(null, { status: 307, headers: { location: "/welcome", "cache-control": "no-store" } });
}
