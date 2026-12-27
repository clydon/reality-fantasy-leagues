import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { botFor } from "@/lib/server/ask-bot";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { siteOf } from "@/lib/server/site";
import { asksFor, getAnswers, pasteStory, sayIt, storyAhead, storyPage, storyRun, swapOne } from "@/lib/server/story";

// "What happens next?" (docs/PLAN-story-games.md; src/lib/server/story.ts): an episode's questions in one game.
//   GET ?league=&episode=   the page (no episode: the one you're up to)
//   GET ?ahead=1            { ahead }: one of the next episode's, where nobody's playing yet; null on a sport. Only read: nothing's written, our bot isn't asked
//   GET ?asks=1             what you're being asked about this season ("Rose is asking"), for Tonight
//   GET ?run=               where your own trip to ChatGPT's got to: { state: out | in | not-found | part }
//   POST { league, episode, do }
//     say   { says: { [id]: unsure | a choice | [choices] } }   what you saw, by the choices' keys ([]: nobody did): the rest of the game's asked, and it's settled where that settles it
//     get   { way: bot | link, one? }               Ask ChatGPT, for what's open or for one: ours ({}), or a link to carry ({ run, code })
//     paste { run, text }                           its whole reply, where its link didn't open
//     swap  { id }                                  one for another, while nobody's answered it
export const maxDuration = 300;

export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const [user, { seasonId }] = [await requireAuth(req), await params];
  const q = new URL(req.url).searchParams;
  if (q.get("ahead")) return NextResponse.json({ ahead: await storyAhead(user, seasonId) });
  if (q.get("asks")) return NextResponse.json({ asks: await asksFor(user, seasonId) });
  if (q.get("run")) return NextResponse.json({ state: await storyRun(user, q.get("run")!) });
  return NextResponse.json(await storyPage(user, seasonId, q.get("league"), q.get("episode"), { bot: botFor(req) }));
});

export const POST = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const [user, { seasonId }] = [await requireAuth(req), await params];
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const bot = botFor(req);
  if (b.do === "get") return NextResponse.json((await getAnswers(user, seasonId, b.league, b.episode, { one: b.one, way: b.way, origin: siteOf(req), bot })) ?? {});
  if (b.do === "paste") {
    await pasteStory(user, b.run, b.text);
    return NextResponse.json({ ok: true });
  }
  if (b.do === "say") await sayIt(user, seasonId, b.league, b.episode, b.says);
  else if (b.do === "swap") await swapOne(user, seasonId, b.league, b.id);
  else throw new HttpError(400, "What to do?");
  return NextResponse.json(await storyPage(user, seasonId, b.league, b.episode, { bot }));
});
