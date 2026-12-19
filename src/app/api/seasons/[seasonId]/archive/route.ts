import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, isUuid, requireAuthSession } from "@/lib/server/auth-helpers";
import { cardsMode, differences, fallBack, shadowNow } from "@/lib/server/cards";
import { HttpError, pool } from "@/lib/server/db";
import { requireCouch } from "@/lib/server/couches";
import { seasonArchive, seasonArchiveViaCards } from "@/lib/server/season-games";

// Your finished games on a show, a page at a time (docs/PLAN-start-a-game-redo.md E2; Round 3's archive, built in B3): with `?couch=`
// that couch's games here that you play, else all of yours; only those over as far as you've seen, newest first, each kept small (its
// episodes, who won it, your place). `&before=<episode>` (the last page's oldest `ended`) and `&limit=` (20 by default, 50 at most; a page ends on a
// whole episode) page through them; `more` says whether there are older ones. Round 3: `&kind=<a game's name>` keeps one kind;
// `&record=1` adds your record across them (each game's places by person) and the kinds there are, for the archive's head.
//
// Cards (docs/PLAN-settle-once.md step 3, the Games tab and the archive): with CARDS_GAMES=on each game's word on whether it's over and
// its view kept small are read from its card (season-games.ts seasonArchiveViaCards); =shadow serves today's read and, one read in twenty,
// reads it both ways and logs `[cards] differs archive` with each game, seat, mark and path that differ, never a value; as the Games
// tab's route says.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const session = await requireAuthSession(req);
  const user = session.user;
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query("SELECT 1 FROM show_seasons WHERE id = $1", [seasonId]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  const q = new URL(req.url).searchParams;
  const couchId = q.get("couch");
  if (couchId) await requireCouch(user, couchId);
  const num = (k: string) => (q.get(k) !== null && /^\d+$/.test(q.get(k) ?? "") ? Number(q.get(k)) : null);
  const ask = { before: num("before"), limit: num("limit") ?? undefined, kind: q.get("kind") || null, record: q.get("record") === "1" };
  const acting = isImpersonating(session);
  const flag = await cardsMode("CARDS_GAMES");
  if (flag === "on") {
    const got = await seasonArchiveViaCards(user, seasonId, couchId, ask, { readOnly: acting }).catch(fallBack("[cards] archive fell back to today's read:"));
    if (got) return NextResponse.json(got);
  } else if (flag === "shadow" && !acting && shadowNow()) {
    const where = new Map<string, string>();
    const viaCards = await seasonArchiveViaCards(user, seasonId, couchId, ask, { where }).catch(fallBack("[cards] archive's shadow failed:"));
    const today = await seasonArchive(user, seasonId, couchId, ask);
    if (viaCards) for (const d of differences(today, viaCards, where)) console.warn(`[cards] differs archive ${d}`);
    return NextResponse.json(today);
  }
  return NextResponse.json(await seasonArchive(user, seasonId, couchId, ask));
});
