import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError, pool } from "@/lib/server/db";

// Home's champion plate (docs/design-round/l1-views-shape.md §4; migration 0484): closing a season's plate, kept on the account so
// it's closed on every device (the home read's `user.champClosed`). Body: { seasonId }; DELETE brings it back (the close's Undo).
// An admin acting as someone can close it, but it isn't kept for them (0048 was the same bug for What's New).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function seasonOf(req: Request): Promise<string> {
  const body = (await req.json().catch(() => ({}))) as { seasonId?: unknown };
  const seasonId = typeof body.seasonId === "string" ? body.seasonId : "";
  if (!UUID.test(seasonId)) throw new HttpError(400, "Say which season: { seasonId }");
  return seasonId;
}

export const POST = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  const seasonId = await seasonOf(req);
  if (isImpersonating(session)) return NextResponse.json({ ok: true, kept: false });
  // The newest first, the last 50 kept.
  await pool.query(
    `INSERT INTO user_settings (user_id, champ_closed) VALUES ($1, ARRAY[$2])
     ON CONFLICT (user_id) DO UPDATE SET
       champ_closed = (ARRAY[$2] || array_remove(user_settings.champ_closed, $2))[1:50],
       updated_at = now()`,
    [session.user.id, seasonId]
  );
  return NextResponse.json({ ok: true, kept: true });
});

export const DELETE = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  const seasonId = await seasonOf(req);
  if (isImpersonating(session)) return NextResponse.json({ ok: true, kept: false });
  await pool.query("UPDATE user_settings SET champ_closed = array_remove(champ_closed, $2), updated_at = now() WHERE user_id = $1", [session.user.id, seasonId]);
  return NextResponse.json({ ok: true, kept: true });
});
