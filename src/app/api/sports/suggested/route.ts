import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError, pool } from "@/lib/server/db";

// Suggested's dismissals (docs/PLAN-sport-show.md slice 5; migration 0459): GET your dismissed suggestions' keys (the last 400
// days'), POST { key } dismisses one, DELETE { key } brings it back (the dismissal's Undo: docs/PLAN-sports-polish.md, BACKLOG 287). What's suggested is worked out on This week from what the page already reads (the
// couch's teams meeting, a friend's call, your team's season not yet called); only the dismissals are kept, so one never nags.
const KEY = /^(rivalry|call|season|day):[\w.:/-]{1,150}$/;

export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const { rows } = await pool.query("SELECT key FROM sports_suggestion_dismissals WHERE user_id = $1 AND created_at > now() - interval '400 days'", [user.id]);
  return NextResponse.json({ dismissed: rows.map((r) => r.key as string) }, { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { key?: unknown };
  const key = typeof body.key === "string" ? body.key : "";
  if (!KEY.test(key)) throw new HttpError(400, "Say which suggestion: { key }");
  await pool.query("INSERT INTO sports_suggestion_dismissals (user_id, key) VALUES ($1, $2) ON CONFLICT DO NOTHING", [user.id, key]);
  return NextResponse.json({ ok: true });
});

export const DELETE = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { key?: unknown };
  const key = typeof body.key === "string" ? body.key : "";
  if (!KEY.test(key)) throw new HttpError(400, "Say which suggestion: { key }");
  await pool.query("DELETE FROM sports_suggestion_dismissals WHERE user_id = $1 AND key = $2", [user.id, key]);
  return NextResponse.json({ ok: true });
});
