import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid, requireAuth, requireLeagueRole, type SessionUser } from "@/lib/server/auth-helpers";
import { requireCouch } from "@/lib/server/couches";
import { pool, HttpError } from "@/lib/server/db";
import { gamePoints, pointsPreview, pointsSave, pointsSets, pointsUndo } from "@/lib/server/game-points";

// A game's Scoring page (docs/design-round/scoring-spec.md; show/scoring-page.tsx; the sums are lib/game/scoring-page.ts, the reads and
// writes server/game-points.ts): every moment the game scores and what it's worth here, at the rulebook as it stood at your mark (a moment
// the show added later isn't on it yet), who's done each as far as you've seen, and each of your episodes added up. All of it from the one
// copy of the game you may see (GhostLogic.viewFor), what tells a secret role left out as the stats leave it out. Read when the page opens,
// not with the games.
//
// GET (somebody in the game, or on its couch and watching: the list, and nothing of anybody's): { scoring } for a game scored by
// moments, else { scoring: null } (a pool, a game of questions, a sport: How to play says how they score).
// GET ?sets=1 (whoever runs it): what else it could be scored by, and where each would put them: { sets, saved }.
// POST (whoever runs it): { set?, points } as a draft (scoring-worth.ts PointsDraft); with `preview`, what it would do ({ effect }) and
// nothing written; else it's saved for this game, and with `name` or `into` as a name to use again too: { batch, named }.
// DELETE ?batch= (whoever runs it): takes that change back.

type Ctx = { params: Promise<{ leagueId: string }> };
const ran = async (req: Request, leagueId: string) => {
  const { user, membership } = await requireLeagueRole(req, leagueId, "commissioner");
  return { user, seat: membership.playerId ?? null };
};

export const GET = apiRoute(async (req, { params }: Ctx) => {
  const { leagueId } = await params;
  if (new URL(req.url).searchParams.has("sets")) return NextResponse.json(await pointsSets(leagueId, await ran(req, leagueId)));
  const { runs, ...who } = await readerOf(req, leagueId);
  return NextResponse.json({ scoring: await gamePoints(leagueId, who, runs) });
});

export const POST = apiRoute(async (req, { params }: Ctx) => {
  const { leagueId } = await params;
  const who = await ran(req, leagueId);
  const body = (await req.json().catch(() => ({}))) as { set?: unknown; points?: unknown; preview?: unknown; name?: unknown; into?: unknown };
  return NextResponse.json(body.preview === true ? { effect: await pointsPreview(leagueId, who, body) } : await pointsSave(leagueId, who, body));
});

export const DELETE = apiRoute(async (req, { params }: Ctx) => {
  const { leagueId } = await params;
  const { user } = await ran(req, leagueId);
  await pointsUndo(leagueId, user, new URL(req.url).searchParams.get("batch"));
  return NextResponse.json({ undone: true });
});

/** Who's reading: somebody in the game with their seat, or somebody on its couch who plays none of it (as its page opens for them:
 *  season-games.ts couchOthers). */
async function readerOf(req: Request, leagueId: string): Promise<{ user: SessionUser; seat: string | null; runs: boolean }> {
  try {
    const { user, membership } = await requireLeagueRole(req, leagueId, "member");
    return { user, seat: membership.playerId ?? null, runs: membership.role === "commissioner" };
  } catch (e) {
    if (!(e instanceof HttpError) || e.status !== 403 || !isUuid(leagueId)) throw e;
    const user = await requireAuth(req);
    const { rows } = await pool.query<{ couch_id: string | null }>("SELECT couch_id FROM leagues WHERE id = $1 AND deleted_at IS NULL", [leagueId]);
    if (!rows[0]?.couch_id) throw e;
    await requireCouch(user, rows[0].couch_id);
    return { user, seat: null, runs: false };
  }
}
