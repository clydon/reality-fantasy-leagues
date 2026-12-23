import { frontPage } from "@/lib/server/front";

// gameyourshow.com for somebody who isn't signed in, at its own address; "/" without a session is this too (next.config.ts). A file, handed
// out (src/lib/server/front.ts). Not built (a development PC): it says how.
export async function GET() {
  return (await frontPage()) ?? new Response("Not built yet: node scripts/play/build.js\n", { status: 503, headers: { "content-type": "text/plain" } });
}
