import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { groupOf, sportOf } from "@/lib/sports";
import { pool } from "../db";

// The cast's position groups ("guards", "pitchers") for a sport's game before its season has a game linked (lane 7 part 21). They come with
// the games' own stamp (score.ts stampStats: state.statGroups), and a league's games are linked a week ahead, so a draft in the preseason had
// none: a place any batter fills, or any guard, was one nobody could, and a team was drafted around it. Read from each player's roster
// position (cast-props.ts, stamped before this) and the season's league. Never over the games' own, never saved (StatsLogic.stampedKeys).

type Db = { query: typeof pool.query };
/** A season's league by one of its cast's rows: neither moves. */
const leagues = new Map<string, string | null>();

async function leagueOf(castRow: string, db: Db): Promise<string | null> {
  const hit = leagues.get(castRow);
  if (hit !== undefined) return hit;
  const { rows } = await db.query("SELECT s.league FROM season_cast c JOIN sports_slates s ON s.season_id = c.season_id WHERE c.id = $1 LIMIT 1", [castRow]);
  const league = (rows[0]?.league as string | undefined) ?? null;
  // (None yet isn't kept: a season's slate can follow its cast.)
  if (league) leagues.set(castRow, league);
  if (leagues.size > 400) leagues.delete(leagues.keys().next().value!);
  return league;
}

export async function stampPositionGroups<S extends LeagueState>(state: S, db: Db = pool): Promise<S> {
  if (!StateLogic.StatsLogic.on(state) || state.statGroups || !StateLogic.SlotLogic.config(state)) return state;
  const props = (state as S & { castProps?: Record<string, { position?: string }> }).castProps;
  const row = state.castaways?.find((c) => c.seasonCastId)?.seasonCastId;
  if (!props || !row) return state;
  const league = await leagueOf(row, db);
  const sport = league ? sportOf(league) : null;
  if (!sport) return state;
  const groups: Record<string, string> = {};
  for (const c of state.castaways) {
    const g = props[c.id]?.position ? groupOf(sport, props[c.id].position!) : null;
    if (g) groups[c.id] = g;
  }
  if (Object.keys(groups).length) state.statGroups = groups;
  return state;
}
