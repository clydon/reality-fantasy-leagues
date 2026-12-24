import { NextResponse } from "next/server";
import StateLogic from "@/lib/game/state-logic.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { pointGroups } from "@/lib/game/formats/rulebook-describe.js";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import { scoringPage } from "@/lib/game/scoring-page";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid, requireAuth, requireLeagueRole, type SessionUser } from "@/lib/server/auth-helpers";
import { requireCouch } from "@/lib/server/couches";
import { pool, HttpError } from "@/lib/server/db";
import { leagueState } from "@/lib/server/league-states";
import { readyLeague } from "@/lib/server/league-read";
import { EVERYTHING } from "@/lib/server/guard";
import { seatMark } from "@/lib/server/seat-mark";
import { inForceEdits, rulebookForLeague } from "@db/rulebooks.js";

// A game's Scoring page (docs/design-round/scoring-spec.md, "Release 1, See it"; show/scoring-page.tsx; the sums are scoring-page.ts):
// every moment the game scores and what it's worth here, at the rulebook as it stood at your mark (a moment the show added later isn't
// on it yet), who's done each as far as you've seen, and each of your episodes added up. All of it from the one copy of the game you may
// see (GhostLogic.viewFor), what tells a secret role left out as the stats leave it out. Read when the page opens, not with the games.
//
// GET (somebody in the game, or on its couch and watching: the list, and nothing of anybody's): { scoring } for a game scored by
// moments, else { scoring: null } (a pool, a game of questions, a sport: How to play says how they score).

export const GET = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string }> }) => {
  const { leagueId } = await params;
  const { user, seat } = await readerOf(req, leagueId);
  const raw = await leagueState(leagueId);
  if (!raw) throw new HttpError(404, "League not found");
  const state = await readyLeague(leagueId, raw);
  if (StateLogic.piecesOf(state).scores !== "moments") return NextResponse.json({ scoring: null });
  const mark = await seatMark(user.id, leagueId, state, seat);
  const view = StateLogic.spanView(StateLogic.GhostLogic.viewFor(state, seat, mark === EVERYTHING ? null : mark));
  const format = StateLogic.formatOf(view);
  const row = await rulebookForLeague(pool, { leagueId, settings: state.settings });
  const seen = mark === EVERYTHING ? Infinity : mark;
  const book = row?.blocks ? { blocks: blocksAt(row.blocks, await inForceEdits(pool, row.id), seen), aliases: row.aliases } : rulebookFor(format.id, format.data);
  const groups = pointGroups(book.blocks, { compiled: format.data, aliases: book.aliases, points: state.settings.eventPoints, ownership: state.settings.ownershipMode, seen, names: true });
  return NextResponse.json({ scoring: scoringPage(view, seat, groups, book) });
});

/** Who's reading: somebody in the game with their seat, or somebody on its couch who plays none of it (as its page opens for them:
 *  season-games.ts couchOthers). */
async function readerOf(req: Request, leagueId: string): Promise<{ user: SessionUser; seat: string | null }> {
  try {
    const { user, membership } = await requireLeagueRole(req, leagueId, "member");
    return { user, seat: membership.playerId ?? null };
  } catch (e) {
    if (!(e instanceof HttpError) || e.status !== 403 || !isUuid(leagueId)) throw e;
    const user = await requireAuth(req);
    const { rows } = await pool.query<{ couch_id: string | null }>("SELECT couch_id FROM leagues WHERE id = $1 AND deleted_at IS NULL", [leagueId]);
    if (!rows[0]?.couch_id) throw e;
    await requireCouch(user, rows[0].couch_id);
    return { user, seat: null };
  }
}
