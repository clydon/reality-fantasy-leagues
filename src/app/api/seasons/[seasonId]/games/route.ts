import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth, isUuid } from "@/lib/server/auth-helpers";
import { HttpError, pool } from "@/lib/server/db";
import { requireCouch } from "@/lib/server/couches";
import { readOnlyFor } from "@/lib/server/read-only";
import { couchOthers, seasonGames } from "@/lib/server/season-games";

// Your games on a show (docs/PLAN-new-design.md step 1): with `?couch=` that couch's games here that you play, else
// all of yours. Each one's moves for the next episode, its table, its rules and its cast, as far as you've seen
// (season-games.ts, game-view.ts). The sheet that changes them writes through the league routes. Open read-only from the
// desk (read-only.ts): that couch game alone, as the couch sees it. With `&others=1`, instead the couch's games here that you
// don't play and that are still on, each at your own mark (couchOthers: the castaway sheet's In the couch's games). With
// `&running=1` (E2), only those not over as far as you've seen (the rest are the archive's: /archive; B3: a season-long game or a
// stage stays in it once over). `&only=<league id>` (B3), that one game: a finished game's page, opened from the archive; with
// `?couch=`, a couch game you don't play is read as its watcher's (show games slice 3, BACKLOG 319: couchOthers' only, at your mark).
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query("SELECT 1 FROM show_seasons WHERE id = $1", [seasonId]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  const couchId = new URL(req.url).searchParams.get("couch");
  if (couchId) await requireCouch(user, couchId);
  if (couchId && new URL(req.url).searchParams.get("others") === "1") return NextResponse.json(await couchOthers(user, seasonId, couchId));
  const running = new URL(req.url).searchParams.get("running") === "1";
  const one = new URL(req.url).searchParams.get("only");
  const only = one && isUuid(one) ? new Set([one]) : undefined;
  const readOnly = await readOnlyFor(req, user, seasonId, couchId);
  // `&ahead=blind` with `only`: that game with its lineup the one open ahead of a week locked for you, on the team as you've seen it
  // (set without spoilers). Nothing past your mark is read.
  const ahead = !!only && new URL(req.url).searchParams.get("ahead") === "blind";
  const mine = await seasonGames(user, seasonId, couchId, readOnly, { running, only, ahead });
  if (one && only && couchId && !readOnly && !mine.games.length) return NextResponse.json(await couchOthers(user, seasonId, couchId, { only: one }));
  return NextResponse.json(mine);
});
