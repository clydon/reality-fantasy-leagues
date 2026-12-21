import { apiRoute } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";

// Side bets were dropped (BACKLOG 607; the user, 2026-12-20): no new calls on one, so a bet still open when they went pays only on the
// calls already in (a bet needs two). Marking a call (the [predId] route) and the AI's settling stay, so no earlier bet is stranded.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string; epId: string; betId: string }> }) => {
  const { leagueId } = await params;
  await requireLeagueRole(req, leagueId, "member");
  throw new HttpError(410, "Side bets have ended: you can't make a new call. Points from earlier ones stay in the totals.");
});
