import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid, requireAuth } from "@/lib/server/auth-helpers";
import { requireCouch } from "@/lib/server/couches";
import { HttpError, pool } from "@/lib/server/db";
import { everyStat } from "@/lib/server/every-stat";

// Castaways' Stats: everything the season counts, as far as you've seen it (every-stat.ts). `?couch=`: your games on that couch, for their
// points. For anyone, playing or not.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query("SELECT 1 FROM show_seasons WHERE id = $1", [seasonId]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  const couchId = new URL(req.url).searchParams.get("couch");
  if (couchId) await requireCouch(user, couchId);
  return NextResponse.json(await everyStat(user, seasonId, couchId));
});
