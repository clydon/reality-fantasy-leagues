import { frontPage, lobbiesFrontPage } from "@/lib/server/front";

// gameyourshow.com for somebody who isn't signed in, at its own address; "/" without a session is this too (next.config.ts). A file, handed
// out (src/lib/server/front.ts). With no such file, the page from before it.
export async function GET() {
  // The one that opens onto the lobbies (docs/RELEASE-LOBBIES.md); the one before it where that's been taken away, or can't be put together just now.
  const page = await lobbiesFrontPage().catch((e) => (console.error("[front]", e), null));
  return page ?? (await frontPage()) ?? new Response(null, { status: 307, headers: { location: "/welcome/old", "cache-control": "no-store" } });
}
