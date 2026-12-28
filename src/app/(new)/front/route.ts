import { lobbiesFrontPage } from "@/lib/server/front";

// The new front page (docs/PLAN-lobbies.md), at an address nobody's sent to, for whoever opens it, signed in or not: to try on a phone before it takes the place of today's (../welcome/route.ts).
export async function GET() {
  return (await lobbiesFrontPage()) ?? new Response(null, { status: 307, headers: { location: "/welcome", "cache-control": "no-store" } });
}
