import { apiRoute, saved } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { replaceSomebody } from "@/lib/server/replace";

// Somebody's out, pick someone new (src/lib/server/replace.ts), in a game that replaces as you go: { drop, add } is yours there and then (add null takes it
// back); `playerId` too, whoever runs the game picking for a friend; { undo }, one move put back by whoever runs it.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string }> }) => {
  const { leagueId } = await params;
  const { user, membership } = await requireLeagueRole(req, leagueId, "member");
  await replaceSomebody(user, leagueId, membership, (await req.json().catch(() => ({}))) as Record<string, unknown>);
  return saved(req);
});
