import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { gifsFor, searchGifs } from "@/lib/server/gifs";

// The fourth thing the party's page asks of our server (../nights, ../games, ../pictures): a GIF for a private room's talk (src/play/room/gif.ts), found with KLIPY's strictest filter, since
// whoever came by the letters may be anybody's child. GET ?q=, or none for what's featured, and `x-gys-as`, whose phone it thinks it is. Only for somebody signed in, and only as they look
// for one: a stranger's page never asks. The search goes no further than KLIPY, and the room hears only which picture was sent.
export const GET = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Their room is theirs");
  if (req.headers.get("x-gys-as") !== session.user.id) throw new HttpError(401, "Signed in as somebody else");
  const src = gifsFor(req);
  if (!src) throw new HttpError(404, "GIFs aren't on here");
  return NextResponse.json({ gifs: await searchGifs(src, new URL(req.url).searchParams.get("q") ?? "", { strict: true }) }, { headers: { "Cache-Control": "private, max-age=600" } });
});
