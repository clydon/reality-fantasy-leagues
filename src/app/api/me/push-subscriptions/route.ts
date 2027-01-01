import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { pool, HttpError } from "@/lib/server/db";
import { loopback } from "@/lib/server/push-core";
import { mayRenew, turnedOn } from "@/lib/server/phones";

interface SubscriptionBody {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
  /** The sign-up this one takes the place of (made with a key we no longer have): forgotten. */
  replaces?: unknown;
  /** The phone's own doing as it opened, nobody's tap: one turned off from another phone stays off. */
  quiet?: unknown;
}

// Register THIS device for pushes. Body is the browser's PushSubscription.toJSON().
//
// Upsert on endpoint, and re-point it at the current user: the same browser can be signed into a
// different account later, and its pushes should follow whoever is signed in now -- not keep
// delivering the previous person's notifications to the new one.
// A site admin viewing as someone can't register their own phone for that person's pushes, or switch that person's off (settings
// Round 1: the profile route's rule, on every route that changes your notifications).
function mine(session: Awaited<ReturnType<typeof requireAuthSession>>) {
  if (isImpersonating(session)) throw new HttpError(403, "You're viewing as someone. Their notifications are theirs to change.");
  return session.user;
}

export const POST = apiRoute(async (req) => {
  const user = mine(await requireAuthSession(req));
  const body = (await req.json().catch(() => ({}))) as SubscriptionBody;
  const endpoint = body.endpoint;
  const p256dh = body.keys?.p256dh;
  const auth = body.keys?.auth;
  // A real push service is https; a dev server also takes a check's loopback stand-in (scripts/dev-test/fake-push.js).
  if (!endpoint || !p256dh || !auth || !(/^https:\/\//.test(endpoint) || loopback(endpoint))) {
    throw new HttpError(400, "Invalid push subscription");
  }
  const replaces = typeof body.replaces === "string" && body.replaces !== endpoint ? body.replaces : null;
  if (body.quiet === true && !(await mayRenew(user.id, replaces))) return NextResponse.json({ ok: true, off: true });
  await pool.query(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (endpoint)
     DO UPDATE SET user_id=EXCLUDED.user_id, p256dh=EXCLUDED.p256dh, auth=EXCLUDED.auth, user_agent=EXCLUDED.user_agent`,
    [user.id, endpoint, p256dh, auth, (req.headers.get("user-agent") || "").slice(0, 300)]
  );
  if (replaces) await pool.query("DELETE FROM push_subscriptions WHERE endpoint=$1 AND user_id=$2", [replaces, user.id]);
  await turnedOn([endpoint, replaces]);
  return NextResponse.json({ ok: true });
});

// Unregister THIS device ("turn off on this device", or signing out). Only the caller's own row:
// knowing an endpoint URL must not let one account switch off another's notifications.
export const DELETE = apiRoute(async (req) => {
  const user = mine(await requireAuthSession(req));
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!endpoint) throw new HttpError(400, "endpoint required");
  await pool.query("DELETE FROM push_subscriptions WHERE endpoint=$1 AND user_id=$2", [endpoint, user.id]);
  return NextResponse.json({ ok: true });
});
