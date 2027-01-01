import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { deskAwards, fixAwards, nomineesPrompt, pasteNominees, readNominations, type Fix } from "@/lib/server/awards";
import { requireDesk } from "@/lib/server/desk";
import { HttpError } from "@/lib/server/db";

// An award show's list on the desk (src/lib/server/awards.ts; docs/PLAN-award-shows.md, section 3).
//   GET                              its awards and nominees, what wants looking at, and who's said what so far
//   GET ?question=1                  the question our bot asks, for Ask an AI's links and its copy
//   POST { action: "page" }          its own page read again, now
//   POST { action: "paste", answer } our question's answer, pasted again over the last
//   POST { action: "fix", fix }      one thing put right by hand: it stands whatever anybody else says after
export const maxDuration = 120;

export const GET = apiRoute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  await requireDesk(req);
  const { id } = await params;
  return NextResponse.json(new URL(req.url).searchParams.has("question") ? await nomineesPrompt(id) : await deskAwards(id));
});

export const POST = apiRoute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireDesk(req);
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { action?: unknown; answer?: unknown; fix?: unknown };
  if (body.action === "page") await readNominations(id);
  else if (body.action === "paste") await pasteNominees(user, id, body.answer);
  else if (body.action === "fix" && body.fix && typeof body.fix === "object") await fixAwards(user, id, body.fix as Fix);
  else throw new HttpError(400, "Nothing to do");
  return NextResponse.json(await deskAwards(id));
});
