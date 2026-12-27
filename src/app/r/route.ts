import { NextResponse } from "next/server";
import { bringHome, refuseAsk } from "@/lib/server/ai-asks";
import { requireAuth } from "@/lib/server/auth-helpers";
import { landEpisodeAsk } from "@/lib/server/episode-ask";
import { landFix } from "@/lib/server/result-fixes";
import { requireDesk } from "@/lib/server/desk";
import { counted } from "@/lib/server/looks";
import { siteOf } from "@/lib/server/site";
import { isStoryAsk, landStory, storyAt } from "@/lib/server/story";

// Where the link ChatGPT writes lands (docs/PLAN-diy.md round 1, step 2; src/lib/server/ai-asks.ts): the address itself is
// the answer (`?r=<the ask>-<who left>&a=<everything else, in codes>`), read with the ask's own book and kept on the ask,
// once. Public on purpose: the link can open in a browser that isn't signed in (ChatGPT's own), and the address says nothing
// a person can read. Then: a desk admin signed in here goes straight back to the episode's check, which shows the answer;
// anyone else gets a plain page saying it's in, and the screen they asked from picks it up by itself. An episode asked for on
// its show's page (episode-ask.ts) is filed here, as whoever asked; they go back to that episode, its sheet open on how it went. So is one
// about a fix someone sent from the Episodes tab (result-fixes.ts): settled here, and they go back to that episode's page.
export const GET = counted(async (req: Request) => {
  const url = new URL(req.url);
  const out = await bringHome(url.search);
  if (out.ask?.kind === "fix") {
    if (out.state === "in") await landFix(out.ask).catch((e) => console.error(`[fixes] ${out.ask!.run} couldn't be settled:`, e));
    try {
      if ((await requireAuth(req)).id === out.ask.userId) return NextResponse.redirect(new URL(`/show/${out.ask.seasonId}/episodes?page=ep${out.ask.episode}`, siteOf(req)), 303);
    } catch {
      // Not signed in here: the plain page.
    }
  }
  // "What happens next?" (story.ts): its answers, or the questions themselves, for the game whoever asked is in; they go back to its page.
  if (out.ask && isStoryAsk(out.ask)) {
    if (out.state === "in")
      await landStory(out.ask).catch(async (e) => {
        console.error(`[story] ${out.ask!.run} couldn't be used:`, e instanceof Error ? e.message : e);
        await refuseAsk(out.ask!.id, "part");
        out.state = "refused";
      });
    try {
      if ((await requireAuth(req)).id === out.ask.userId) return NextResponse.redirect(new URL(storyAt(out.ask), siteOf(req)), 303);
    } catch {
      // Not signed in here: the plain page.
    }
  }
  if (out.ask?.kind === "episode") {
    if (out.state === "in") {
      const filed = await landEpisodeAsk(out.ask).catch(async (e) => {
        // Whole, and still not something we could file: awaited again, never an error page in ChatGPT's browser.
        console.error(`[ask] ${out.ask!.run} couldn't be filed:`, e);
        await refuseAsk(out.ask!.id, "part");
        return "refused" as const;
      });
      if (filed === "refused") out.state = "refused";
    }
    const to = `/show/${out.ask.seasonId}/episodes?get=${out.ask.episode}`;
    try {
      const user = await requireAuth(req);
      // Whoever asked, signed in here: straight back, whatever came of it (the sheet says which).
      if (user.id === out.ask.userId) return NextResponse.redirect(new URL(to, siteOf(req)), 303);
    } catch {
      // Not signed in here: the plain page.
    }
  }
  const back = out.ask && isStoryAsk(out.ask) ? storyAt(out.ask) : out.ask && out.ask.kind === "results-check" ? `/desk/season/${out.ask.seasonId}/e/${out.ask.episode}?ask=${out.ask.run}` : out.ask?.kind === "episode" ? `/show/${out.ask.seasonId}/episodes?get=${out.ask.episode}` : out.ask?.kind === "fix" ? `/show/${out.ask.seasonId}/episodes?page=ep${out.ask.episode}` : "/";
  if (out.ask?.kind !== "episode" && out.ask?.kind !== "fix" && out.ask && !isStoryAsk(out.ask) && (out.state === "in" || out.state === "already")) {
    try {
      await requireDesk(req);
      return NextResponse.redirect(new URL(back, siteOf(req)), 303);
    } catch {
      // Not signed in here (or not the desk's): the plain page.
    }
  }
  const to = new URL("/welcome/answer", siteOf(req));
  to.searchParams.set("s", out.state);
  if (out.ask) to.searchParams.set("to", back);
  return NextResponse.redirect(to, 303);
});
