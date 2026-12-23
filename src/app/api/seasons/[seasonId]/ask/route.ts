import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { botFor } from "@/lib/server/ask-bot";
import { isUuid, requireAuth } from "@/lib/server/auth-helpers";
import { requireCouch } from "@/lib/server/couches";
import { HttpError } from "@/lib/server/db";
import { askByBot, askByLink, episodeAsk, pasteReply, undoEpisodeAsk } from "@/lib/server/episode-ask";
import { siteOf } from "@/lib/server/site";

// One episode looked up from the show's own page (src/lib/server/episode-ask.ts): its results, its write-up, or both.
//   GET  ?episode=<n>[&couch=]                       what it has, what an ask would get, our bot, a big cast's parts, your own ask
//   POST { episode, action: "link", again? }         the question to carry to ChatGPT: { run, code } (its page is /b/<code>)
//   POST { episode, action: "bot", again? }          our bot asks; the page reads GET while it does
//   POST { episode, action: "paste", text }         ChatGPT's reply, copied, when its link came broken: the same answer, mended
//   POST { episode, action: "undo", run }            what you brought in comes back out
// Nothing here names anyone or says what happened. The answer comes home through /r.
export const maxDuration = 300;

type Params = { params: Promise<{ seasonId: string }> };

async function couchOf(req: Request, user: Awaited<ReturnType<typeof requireAuth>>, seasonId: string): Promise<string | null> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const couch = new URL(req.url).searchParams.get("couch");
  if (couch) await requireCouch(user, couch);
  return couch || null;
}

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const couch = await couchOf(req, user, seasonId);
  return NextResponse.json(await episodeAsk(user, seasonId, couch, new URL(req.url).searchParams.get("episode"), botFor(req)));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const couch = await couchOf(req, user, seasonId);
  const b = (await req.json().catch(() => ({}))) as { episode?: unknown; action?: unknown; again?: unknown; run?: unknown; text?: unknown };
  const again = b.again === true;
  if (b.action === "link") return NextResponse.json(await askByLink(user, seasonId, couch, b.episode, again, siteOf(req)));
  if (b.action === "bot") return NextResponse.json(await askByBot(user, seasonId, couch, b.episode, again, botFor(req)));
  if (b.action === "paste") return NextResponse.json(await pasteReply(user, seasonId, couch, b.episode, b.text));
  if (b.action === "undo") return NextResponse.json(await undoEpisodeAsk(user, seasonId, couch, b.episode, b.run));
  throw new HttpError(400, "link, bot, paste or undo");
});
