import { lobbiesFrontPage } from "@/lib/server/front";
import { lobbyMe } from "@/lib/server/lobby-me";

// The front page (docs/PLAN-lobbies.md) at an address of its own, for whoever has a session: "/" is Home to them (next.config.ts), and Games brings them here. The page itself is "/" (../welcome/route.ts), so
// a search engine's told this is the same one.
export async function GET() {
  const me = await lobbyMe();
  const page = await lobbiesFrontPage(!!me && !me.guest);
  page?.headers.set("x-robots-tag", "noindex");
  return page ?? new Response(null, { status: 307, headers: { location: "/welcome", "cache-control": "no-store" } });
}
