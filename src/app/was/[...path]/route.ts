import { auth } from "@/lib/auth";
import { forwardOld, OLD_OVERVIEW, OLD_PAGES, type OldGame } from "@/lib/old-addresses";
import { pool } from "@/lib/server/db";
import { LEAGUE_SEASON_JOIN } from "@/lib/server/league-season";
import { counted } from "@/lib/server/looks";
import { isSuperAdminUser } from "@/lib/server/auth-helpers";
import { roleAtLeast } from "@/lib/server/roles";
import { paths } from "@/new/routes";

// An address of the older design, on its way to the page that does its job now (src/lib/old-addresses.ts says which). next.config.ts sends
// each old address here with its path and query. Never kept by a browser: the same address goes elsewhere once you're signed in, or play
// on another show.
export const GET = counted(async (req: Request, ctx: RouteContext<"/was/[...path]">) => {
  const path = (await ctx.params).path.map(plain);
  if (path[0] !== OLD_OVERVIEW && !(OLD_PAGES as readonly string[]).includes(path[0])) return to("/");
  const league = new URL(req.url).searchParams.get("league");
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return to(forwardOld(path, league, null));
  // The old Reports was a site admin's; its link took anyone else home.
  if (path[0] === "reports" && !isSuperAdminUser(session.user)) return to(paths.home);
  return to(forwardOld(path, league, await gamesOf(session.user.id)));
});

/** A piece of the address as it reads; one that isn't well formed ("100%") as it came: only a scanner sends those, and it was an error a time. */
const plain = (p: string) => {
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
};

const to = (location: string) => new Response(null, { status: 307, headers: { location, "cache-control": "no-store" } });

/** Your games, the put away among them. */
async function gamesOf(userId: string): Promise<OldGame[]> {
  const { rows } = await pool.query(
    `SELECT l.id, ss.id AS season_id, m.role, COALESCE(l.settings->>'archivedAt', '') <> '' AS away FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.solo IS DISTINCT FROM 'public'`,
    [userId]
  );
  return rows.map((r) => ({ leagueId: r.id, seasonId: r.season_id, runs: roleAtLeast(r.role, "admin"), away: r.away }));
}
