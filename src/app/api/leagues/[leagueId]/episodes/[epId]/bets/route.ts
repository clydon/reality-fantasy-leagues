import { apiRoute } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";

// Side bets were dropped (BACKLOG 607; the user, 2026-12-20: "yes, drop side bets in lane 5"): nobody posts a new one. The bets
// posted before stay in their episodes, settled and counted as ever (the routes under [betId]: a commissioner's mark, the AI's).
// The route answers 410 so a client that still offers it says why.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string; epId: string }> }) => {
  const { leagueId } = await params;
  await requireLeagueRole(req, leagueId, "member");
  throw new HttpError(410, "Side bets have ended: you can't post a new one. Points from earlier ones stay in the totals.");
});
