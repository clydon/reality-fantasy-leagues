import { NextResponse } from "next/server";
import { nameOf } from "../../../../../rooms/src/filter";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireSession } from "@/lib/server/auth-helpers";
import { auth } from "@/lib/auth";
import { HttpError, pool } from "@/lib/server/db";
import { makeGuest, mayMake } from "@/lib/server/guest-account";
import { whence } from "@/lib/server/letters-gate";
import { hereOf, keepNight, MOST_BYTES, nightOf, ownPage } from "@/lib/server/nights";

// The party's page (gameyourshow.com/play) may ask our server two things, and this folder is all its rule lets it reach (scripts/server/Caddyfile).
//
// A night, kept (server/nights.ts). POST { night, for }: for whoever's signed in, where it says it was theirs as it was played. { night, for: null, tap: true }:
// played with nobody signed in, and somebody has tapped Keep this night. With an account it's theirs; with none, { make: { name, face, colour }, once } makes
// one of the name they're playing under, as a couch's letters do (server/guest-account.ts), and the answer signs this phone in.
//
// Answers { id, here, fills, made }: `here` is who they are, and `fills` whether their picks may fill a seat (server/fills-seats.ts), for the phone to write down.

/** Accounts just made, by what the phone said with the tap: the same tap again (its answer never came; two tabs) is the same account. */
const making = ((globalThis as { gysNightsMade?: Map<string, Promise<{ userId: string; cookies: string[] }>> }).gysNightsMade ??= new Map());
const HELD_MS = 2 * 60_000;

export const POST = apiRoute(async (req) => {
  if (!ownPage(req)) throw new HttpError(403, "Not from here");
  if (Number(req.headers.get("content-length") ?? 0) > MOST_BYTES) throw new HttpError(413, "That's more than a night");
  const text = await req.text();
  if (Buffer.byteLength(text) > MOST_BYTES) throw new HttpError(413, "That's more than a night");
  const body = ((): Record<string, unknown> => {
    try {
      return (JSON.parse(text) as Record<string, unknown> | null) ?? {};
    } catch {
      return {};
    }
  })();
  // The night first: nothing's made for one that can't be kept.
  const night = nightOf(body.night);
  if (!night) throw new HttpError(400, "That night can't be kept");
  const whose = typeof body.for === "string" ? body.for : null;
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (session) {
    if (isImpersonating(session)) throw new HttpError(403, "Acting as them: their nights are theirs");
    const { user } = await requireSession(req);
    if (whose ? whose !== user.id : body.tap !== true) throw new HttpError(409, "Somebody else is signed in here", { why: "other" });
    return NextResponse.json({ id: await keepNight(user.id, night), ...(await hereOf(user)), made: false });
  }
  const make = body.make && typeof body.make === "object" ? (body.make as { name?: unknown; face?: unknown; colour?: unknown }) : null;
  if (whose || body.tap !== true || !make) throw new HttpError(401, "Not logged in");
  const once = typeof body.once === "string" && /^[0-9a-f]{36}$/.test(body.once) ? body.once : null;
  const from = whence(req.headers);
  let one = once ? making.get(once) : undefined;
  if (!one) {
    mayMake(from);
    // A name with nothing in it that can be one is their color's, as in the room.
    one = makeGuest({ name: nameOf(make.name) ?? night.people.find((p) => p.you)!.name, face: make.face, colour: make.colour }, from, req.headers, "party");
    if (once) {
      const key = once;
      making.set(key, one);
      one.then(
        () => setTimeout(() => making.delete(key), HELD_MS).unref?.(),
        () => making.delete(key)
      );
    }
  }
  const { userId, cookies } = await one;
  const id = await keepNight(userId, night);
  const { rows } = await pool.query(`SELECT id, name, username FROM "user" WHERE id = $1`, [userId]);
  const res = NextResponse.json({ id, ...(await hereOf(rows[0])), made: true });
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
});
