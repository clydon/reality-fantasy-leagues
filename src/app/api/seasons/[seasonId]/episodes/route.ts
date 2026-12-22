import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, isUuid, requireAuthSession } from "@/lib/server/auth-helpers";
import { cardsMode, differences, fallBack, shadowNow } from "@/lib/server/cards";
import { HttpError, pool } from "@/lib/server/db";
import { requireCouch } from "@/lib/server/couches";
import { fixNews } from "@/lib/server/result-fixes";
import { readOnlyFor } from "@/lib/server/read-only";
import { seasonEpisodes, seasonEpisodesViaCards, type SeasonEpisodes } from "@/lib/server/season-episodes";

// A show's episodes (docs/PLAN-new-design.md step 2): with `?couch=` told from that couch's games here that you play,
// else from all of yours; playing none, the season's own results. As far as you've seen (season-episodes.ts). Open
// read-only from the desk (read-only.ts): told from that couch game, as the couch has it.
//
// Cards (docs/PLAN-settle-once.md step 3, "a game's page, the reveal and `episodes`"): with CARDS_EPISODES=on each game's part is read
// from its card (season-episodes.ts seasonEpisodesViaCards), your mark from kept marks (marks.ts); =shadow serves today's read and, one
// read in twenty (CARDS_SHADOW_EVERY), reads it both ways and logs `[cards] differs episodes` with each game, seat, mark and path that
// differ, never a value; unset or off, today's read alone; and off whatever it says while 0480's versions are off (cardsMode). The desk's
// read-only look is read today's way. An admin looking as someone (Act as them) reads cards without settling a game or keeping a card or a
// mark (cards.ts Reading), and their look is never one the shadow samples.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const session = await requireAuthSession(req);
  const user = session.user;
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query("SELECT 1 FROM show_seasons WHERE id = $1", [seasonId]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  const couchId = new URL(req.url).searchParams.get("couch");
  if (couchId) await requireCouch(user, couchId);
  const readOnly = await readOnlyFor(req, user, seasonId, couchId);
  if (!readOnly) {
    // A fix that changed your points: read beside the rest, and nothing without it but a missing line.
    const fixed = fixNews(user.id, seasonId, couchId).catch(fallBack("[fixes] Tonight's line:"));
    const answer = async (read: SeasonEpisodes) => NextResponse.json({ ...read, fixed: (await fixed) ?? null });
    const acting = isImpersonating(session);
    const flag = await cardsMode("CARDS_EPISODES");
    if (flag === "on") {
      const got = await seasonEpisodesViaCards(user, seasonId, couchId, { readOnly: acting }).catch(fallBack("[cards] episodes fell back to today's read:"));
      if (got) return answer(got);
    } else if (flag === "shadow" && !acting && shadowNow()) {
      // Cards first: a miss settles what's due in a game, and today's read then sees the same games, so a settle never shows as a difference.
      const where = new Map<string, string>();
      const viaCards = await seasonEpisodesViaCards(user, seasonId, couchId, { where }).catch(fallBack("[cards] episodes' shadow failed:"));
      const today = await seasonEpisodes(user, seasonId, couchId);
      if (viaCards) for (const d of differences(today, viaCards, where)) console.warn(`[cards] differs episodes ${d}`);
      return answer(today);
    }
    return answer(await seasonEpisodes(user, seasonId, couchId));
  }
  return NextResponse.json(await seasonEpisodes(user, seasonId, couchId, readOnly));
});
