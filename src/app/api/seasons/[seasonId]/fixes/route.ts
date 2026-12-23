import { after, NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { botFor } from "@/lib/server/ask-bot";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { nudgeBotClock } from "@/lib/server/desk-bot";
import { answerOpinion, askOpinion, checkFix, fixByLink, fixesFor, fixHere, overrule, sendFix, takeBackFix, tryFix, type FixBody } from "@/lib/server/result-fixes";
import { siteOf } from "@/lib/server/site";

// Fixes to a season's results, from its Episodes tab (src/lib/server/result-fixes.ts; docs/PLAN-episodes-tab.md part 2).
//   GET  [?couch=]                                        every fix as far as you've seen, where each stands, and the second opinions
//   POST { action: "try", episode, verb, takes, puts, only? }      what it would do to each game; nothing is written
//   POST { action: "send", episode, verb, about, takes, puts, note?, link?, hand? }   sent to be checked (hand: settled by whoever runs the season)
//   POST { action: "here", episode, verb, takes, puts, only? }     changed only in your own games: a house ruling
//   POST { action: "back", id }                           taken back, while it's being checked
//   POST { action: "overrule", id, to: "fixed" | "back" } over the check, by whoever runs the season
//   POST { action: "link", id }                           the question to carry to ChatGPT: { run, code } (its page is /b/<code>)
//   POST { action: "ask", episode, type, name, of }       a second opinion asked of someone on the couch
//   POST { action: "answer", id, answer, words? }         yours
// Our bot is asked once a fix is sent, after the answer has gone (checkFix); its clock tries again if it couldn't.
export const maxDuration = 300;

type Params = { params: Promise<{ seasonId: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  return NextResponse.json(await fixesFor(await requireAuth(req), seasonId, new URL(req.url).searchParams.get("couch") || null, botFor(req)));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const url = new URL(req.url);
  const couch = url.searchParams.get("couch") || null;
  const b = (await req.json().catch(() => ({}))) as FixBody & { action?: unknown; id?: unknown; to?: unknown; hand?: unknown; only?: unknown; type?: unknown; name?: unknown; of?: unknown; answer?: unknown; words?: unknown };
  const id = String(b.id ?? "");
  switch (b.action) {
    case "try":
      return NextResponse.json(await tryFix(user, seasonId, couch, b));
    case "here":
      return NextResponse.json(await fixHere(user, seasonId, couch, b));
    case "link":
      return NextResponse.json(await fixByLink(user, id, siteOf(req)));
    case "send": {
      const { ask, ...sent } = await sendFix(user, seasonId, couch, b);
      const bot = botFor(req);
      if (ask) after(() => checkFix(sent.id, bot).then(nudgeBotClock));
      return NextResponse.json(sent);
    }
    case "back":
      await takeBackFix(user, id);
      return NextResponse.json({ ok: true });
    case "overrule":
      if (b.to !== "fixed" && b.to !== "back") throw new HttpError(400, "Which way?");
      return NextResponse.json(await overrule(user, seasonId, couch, id, b.to));
    case "ask":
      await askOpinion(user, seasonId, couch, b);
      return NextResponse.json({ ok: true });
    case "answer":
      await answerOpinion(user, id, b);
      return NextResponse.json({ ok: true });
    default:
      throw new HttpError(400, "What about it?");
  }
});
