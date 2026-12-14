import { NextResponse } from "next/server";
import { bringHome } from "@/lib/server/ai-asks";
import { requireDesk } from "@/lib/server/desk";

// Where the link ChatGPT writes lands (docs/PLAN-diy.md round 1, step 2; src/lib/server/ai-asks.ts): the address itself is
// the answer (`?r=<the ask>-<who left>&a=<everything else, in codes>`), read with the ask's own book and kept on the ask,
// once. Public on purpose: the link can open in a browser that isn't signed in (ChatGPT's own), and the address says nothing
// a person can read. Then: a desk admin signed in here goes straight back to the episode's check, which shows the answer;
// anyone else gets a plain page saying it's in, and the screen they asked from picks it up by itself.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const out = await bringHome(url.search);
  const back = out.ask && out.ask.kind === "results-check" ? `/desk/season/${out.ask.seasonId}/e/${out.ask.episode}?ask=${out.ask.run}` : "/";
  if (out.ask && (out.state === "in" || out.state === "already")) {
    try {
      await requireDesk(req);
      return NextResponse.redirect(new URL(back, url.origin), 303);
    } catch {
      // Not signed in here (or not the desk's): the plain page.
    }
  }
  const to = new URL("/welcome/answer", url.origin);
  to.searchParams.set("s", out.state);
  if (out.ask) to.searchParams.set("to", back);
  return NextResponse.redirect(to, 303);
}
