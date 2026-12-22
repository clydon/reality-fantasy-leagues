import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { MAX_SCREEN_PARTS, screenPartOf, type ScreenPart } from "@/lib/screen-parts";

// One call per screen (docs/PLAN-settle-once.md step 2b). The phone sends the reads a screen starts together as one call (src/new/
// data.ts's get), each by its own route's address, and each is answered here by that route's own handler, in this one request: the
// reads they share are made once (request-once.ts: your games in full and their views, your mark, the season's schedule, the couch,
// the session), and every part's answer is its route's own by construction.
//   GET ?p=<path>&p=<path>...   -> { parts: [[path, status, body], ...] }, in the order asked
// Only the routes in src/lib/screen-parts.ts, only GET, at most MAX_SCREEN_PARTS; each with the caller's own headers (their session,
// view-as, read-only, a check's stand-ins), so it's what the phone could ask for itself, nothing more. A part that fails comes back
// with its route's status and error, as its own read would have. Every route stays, for a part read on its own.
// SCREEN_CALLS=off: { off: true } and no parts, and the phone reads each part on its own for the rest of the page (the back out;
// an answer, not a 404, so no browser logs an error for it).

type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;

// Each part's handler, by its pattern (a static import each, so the build includes it).
const LOADERS: Record<ScreenPart, () => Promise<{ GET: unknown }>> = {
  "/api/seasons/[seasonId]/fill": () => import("@/app/api/seasons/[seasonId]/fill/route"),
  "/api/seasons/[seasonId]/backstage": () => import("@/app/api/seasons/[seasonId]/backstage/route"),
  "/api/seasons/[seasonId]/moment-votes": () => import("@/app/api/seasons/[seasonId]/moment-votes/route"),
  "/api/seasons/[seasonId]/waivers": () => import("@/app/api/seasons/[seasonId]/waivers/route"),
  "/api/seasons/[seasonId]/space": () => import("@/app/api/seasons/[seasonId]/space/route"),
  "/api/seasons/[seasonId]/games": () => import("@/app/api/seasons/[seasonId]/games/route"),
  "/api/seasons/[seasonId]/episodes": () => import("@/app/api/seasons/[seasonId]/episodes/route"),
  "/api/seasons/[seasonId]/archive": () => import("@/app/api/seasons/[seasonId]/archive/route"),
  "/api/seasons/[seasonId]/polls": () => import("@/app/api/seasons/[seasonId]/polls/route"),
  "/api/seasons/[seasonId]/stats": () => import("@/app/api/seasons/[seasonId]/stats/route"),
  "/api/seasons/[seasonId]/every-stat": () => import("@/app/api/seasons/[seasonId]/every-stat/route"),
  "/api/seasons/[seasonId]/record": () => import("@/app/api/seasons/[seasonId]/record/route"),
  "/api/seasons/[seasonId]/record/[episode]": () => import("@/app/api/seasons/[seasonId]/record/[episode]/route"),
  "/api/seasons/[seasonId]/fixes": () => import("@/app/api/seasons/[seasonId]/fixes/route"),
  "/api/seasons/[seasonId]/trivia": () => import("@/app/api/seasons/[seasonId]/trivia/route"),
  "/api/seasons/[seasonId]/how-it-works": () => import("@/app/api/seasons/[seasonId]/how-it-works/route"),
  "/api/seasons/[seasonId]/chat/unread": () => import("@/app/api/seasons/[seasonId]/chat/unread/route"),
  "/api/seasons/[seasonId]/bingo/[n]": () => import("@/app/api/seasons/[seasonId]/bingo/[n]/route"),
  "/api/seasons/[seasonId]/gifs/[n]": () => import("@/app/api/seasons/[seasonId]/gifs/[n]/route"),
  "/api/seasons/[seasonId]/watch/[n]/calls": () => import("@/app/api/seasons/[seasonId]/watch/[n]/calls/route"),
  "/api/couches/[couchId]/games": () => import("@/app/api/couches/[couchId]/games/route"),
  "/api/couches/[couchId]/now": () => import("@/app/api/couches/[couchId]/now/route"),
  "/api/couches/[couchId]/hub": () => import("@/app/api/couches/[couchId]/hub/route"),
  "/api/me/home": () => import("@/app/api/me/home/route"),
  "/api/me/profile": () => import("@/app/api/me/profile/route"),
  "/api/sports/places": () => import("@/app/api/sports/places/route"),
  "/api/sports/couch": () => import("@/app/api/sports/couch/route"),
  "/api/sports/held": () => import("@/app/api/sports/held/route"),
  "/api/sports/recordings": () => import("@/app/api/sports/recordings/route"),
  "/api/sports/mine": () => import("@/app/api/sports/mine/route"),
};

export const GET = apiRoute(async (req) => {
  if (process.env.SCREEN_CALLS === "off") return NextResponse.json({ off: true, parts: [] }, { headers: { "cache-control": "private, no-store" } });
  const url = new URL(req.url);
  const asked = url.searchParams.getAll("p");
  if (!asked.length || asked.length > MAX_SCREEN_PARTS) throw new HttpError(400, `Ask for 1 to ${MAX_SCREEN_PARTS} parts`);
  const parts = await Promise.all(
    asked.map(async (p): Promise<[string, number, unknown]> => {
      const at = new URL(p, url.origin);
      if (at.origin !== url.origin) return [p, 400, { error: "Not a part" }];
      const found = screenPartOf(at.pathname);
      if (!found) return [p, 404, { error: "Not a part a screen asks for" }];
      const { GET: handler } = (await LOADERS[found.pattern]()) as { GET: Handler };
      const res = await handler(new Request(at, { method: "GET", headers: req.headers }), { params: Promise.resolve(found.params) });
      const text = await res.text();
      try {
        return [p, res.status, text ? JSON.parse(text) : null];
      } catch {
        return [p, res.status, null];
      }
    })
  );
  return NextResponse.json({ parts }, { headers: { "cache-control": "private, no-store" } });
});
