import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { botFor } from "@/lib/server/ask-bot";
import { requireDesk } from "@/lib/server/desk";
import { makeSuggestions, suggestedRow } from "@/lib/server/suggested-moments";

// E5's suggested moments on the desk (src/lib/server/suggested-moments.ts; docs/PLAN-create-a-game.md decision 28): GET how the
// season's stand (Setup's row), POST rates the show's kind's list with our bot and keeps the reliable ones (a minute or three),
// replacing the last. A dev server's stand-in bot comes from x-gys-bot.
export const maxDuration = 300;

export const GET = apiRoute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  await requireDesk(req);
  const { id } = await params;
  return NextResponse.json(await suggestedRow(id));
});

export const POST = apiRoute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireDesk(req);
  const { id } = await params;
  return NextResponse.json(await makeSuggestions(user, id, { bot: botFor(req) }));
});
