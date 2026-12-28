import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { linesDesk, putBack } from "@/lib/server/lines-down";

// Lines people have taken down in a watch along (src/lib/server/lines-down.ts), on the desk's Public lobbies. GET { lines }; POST { back: <line> } puts one back, and answers the same.
export const GET = apiRoute(async (req) => {
  const user = await requireDesk(req);
  return NextResponse.json({ lines: await linesDesk(user.id) });
});
export const POST = apiRoute(async (req) => {
  const user = await requireDesk(req);
  await putBack(user.id, ((await req.json().catch(() => ({}))) as { back?: unknown }).back);
  return NextResponse.json({ lines: await linesDesk(user.id) });
});
