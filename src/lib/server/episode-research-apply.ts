import type { PoolClient, Pool } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState, StagedResearchDecision } from "@/lib/game/types";

// What a season has staged for an episode, and whether a league has it already (backstage.ts).

/** Everything staged for one episode of a season, wiki and research alike, in the season sync's order. */
export async function stagedForEpisode(db: Pool | PoolClient, seasonId: string, episodeNumber: number): Promise<StagedResearchDecision[]> {
  const { rows } = await db.query(
    `SELECT id, kind, castaway_name, method, event_type, jury_votes, units, confidence, sources, status,
            from_wiki, from_research, post_merge, applied, fact_status
       FROM season_decisions
      WHERE season_id=$1 AND episode_number=$2
      ORDER BY (kind = 'elimination') DESC, created_at ASC`,
    [seasonId, episodeNumber]
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    // An admin's correction is the better-informed version of the row, so it's what's offered.
    castawayName: (r.applied && r.applied.castawayName) || r.castaway_name,
    // Presence, not truthiness: a tribe move corrected to "no tribe" is a real "" (as syncLeagueDecisions reads it).
    method: r.applied && r.applied.method !== undefined ? r.applied.method : r.method,
    eventType: (r.applied && r.applied.eventType) || r.event_type,
    juryVotes: r.jury_votes,
    // NUMERIC arrives as text.
    units: r.units != null ? Number(r.units) : null,
    confidence: r.confidence,
    sources: r.sources || [],
    status: r.status,
    // Curator mode shows a corrected row as corrected (docs/PLAN-universal-season-cast.md, piece 5).
    corrected: !!r.applied,
    fromWiki: r.from_wiki,
    fromResearch: r.from_research,
    postMerge: r.post_merge,
    factStatus: r.fact_status ?? null,
  }));
}

/**
 * Whether a decision's result is already in the league's episode -- what makes applying it a no-op.
 * `seasonCast` (the season's [{ id, name }]) resolves the staged name through the league's link first.
 */
export function inLeague(
  state: LeagueState,
  episodeNumber: number,
  d: Pick<StagedResearchDecision, "kind" | "castawayName" | "eventType">,
  seasonCast?: { id: string; name: string }[]
): boolean {
  const ep = state.episodes.find((e) => e.number === episodeNumber);
  if (d.kind === "noexit") return !!ep?.noExit;
  const { castaway } = StateLogic.Core.findSeasonCastaway(state, d.castawayName, seasonCast);
  if (!ep || !castaway) return false;
  if (d.kind === "elimination") return (ep.events || []).some((e) => e.castawayId === castaway.id);
  if (d.kind === "event") return (ep.scoringEvents || []).some((e) => e.type === d.eventType && e.castawayId === castaway.id);
  if (d.kind === "exiled") return (ep.exiled || []).some((x) => x.castawayId === castaway.id);
  if (d.kind === "role") return (ep.roles || []).some((r) => r.castawayId === castaway.id);
  if (d.kind === "group") return (ep.groups || []).some((g) => g.castawayId === castaway.id);
  return false;
}
