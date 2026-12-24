import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { requireDesk } from "@/lib/server/desk";
import { libraryPage, lookedAt } from "@/lib/server/library/fresh";

// Imported shows on the desk (docs/PLAN-show-library.md): GET what's been brought in, how far each season is, and whether it's time for more.
// POST { looked: <season id> }: where its import says otherwise has been looked at, and what's here stays.
export const GET = apiRoute(async (req) => {
  await requireDesk(req);
  return NextResponse.json(await libraryPage());
});

export const POST = apiRoute(async (req) => {
  await requireDesk(req);
  const { looked } = (await req.json().catch(() => ({}))) as { looked?: unknown };
  if (typeof looked !== "string" || !isUuid(looked)) throw new HttpError(400, "Which season?");
  await lookedAt(looked);
  return NextResponse.json({ ok: true });
});
