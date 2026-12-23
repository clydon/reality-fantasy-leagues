import { frontPage } from "@/lib/server/front";

// gameyourshow.com for somebody who isn't signed in, at its own address; "/" without a session is this too (next.config.ts). A file, handed
// out (src/lib/server/front.ts). With no such file, the page from before it.
export async function GET() {
  return (await frontPage()) ?? new Response(null, { status: 307, headers: { location: "/welcome/old", "cache-control": "no-store" } });
}
