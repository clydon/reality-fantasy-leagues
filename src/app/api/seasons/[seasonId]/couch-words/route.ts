import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { gameHere } from "@/lib/server/answers";
import { sayWord } from "@/lib/server/couch-words";

// The couch's word on one of your games' own questions (docs/PLAN-create-a-game.md B0; couch-words.ts; the rule couch-word.js's, the
// couch's own moments' rule: whoever runs the game alone, otherwise two of you agreeing), for
// one of your games on the season (`?league=`):
//   POST  { question, episode, answer }: say what happened (yours replaces anything you said before) -> { word }
// 404 for a game you don't play or a question the couch doesn't settle, 403 for an episode you haven't seen, 409 before its results,
// 400 for an answer the question doesn't take. Read-only seats (the desk's, a watcher's) say nothing.
type Params = { params: Promise<{ seasonId: string }> };

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { question?: unknown; episode?: unknown; answer?: unknown };
  const h = await gameHere(user, seasonId, new URL(req.url).searchParams.get("league"));
  if (h.readOnly || h.watcher || !h.playerId) throw new HttpError(403, "Only someone playing it says what happened");
  return NextResponse.json(await sayWord(h.game.leagueId, h.state, { userId: user.id, mark: h.mark, question: body.question, episode: body.episode, answer: body.answer }));
});
