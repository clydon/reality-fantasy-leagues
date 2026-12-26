import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { answerQuestions, gameQuestions } from "@/lib/server/answers";
import { tapOn } from "@/lib/server/late-pick";
import { sportsFor } from "@/lib/server/sports";
import { alsoElsewhere } from "@/lib/server/sports/week-picks";

// A game's questions (step A4 of docs/PLAN-start-a-game-gpt.md; answers.ts), for one of your games on the season (`?league=`):
//   GET   ?episode=n (optional, a past one's for how it went; else this week's): the questions, yours, how many have answered;
//         once each locks, everyone's answers and how it stands as far as you've seen
//   POST  { episode?, answers: { [question]: answer | null } }: answer, change or take back yours before each locks
// 404 for a game you don't play, 409 for a question that's locked (or an episode that isn't this week's), 403 to name
// someone while you haven't seen the episode before it, 400 for an answer its question doesn't take.
type Params = { params: Promise<{ seasonId: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await gameQuestions(user, seasonId, q.get("league"), q.get("episode"), new Date(), sportsFor(req)));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { episode?: unknown; answers?: unknown };
  const league = new URL(req.url).searchParams.get("league");
  // Who wins a sport's game, said once: your other games on that couch that ask the same have it too (week-picks.ts). One that won't take it stays as it was.
  const elsewhere = (given: { answer: string; settle?: { by?: string } }[]) =>
    given.some((q) => q.answer === "side" && q.settle?.by === "final") ? alsoElsewhere(user, league!, body.answers as Record<string, unknown>).catch((e) => console.error("[picks] not carried over:", (e as Error).message)) : undefined;
  return NextResponse.json(await answerQuestions(user, seasonId, league, tapOn(req, body), new Date(), sportsFor(req), elsewhere));
});
