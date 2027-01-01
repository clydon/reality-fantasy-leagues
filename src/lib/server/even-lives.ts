import type { PoolClient } from "pg";
import { evenLives, MAX_LIVES } from "@/lib/game/start-gallery/lives.js";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { oftenOn } from "./show-often";

/**
 * All together (everybody against the show): how many lives there are is worked out from how many of you are playing (start-gallery/lives.js), so somebody joining before it's begun works it out again.
 * Lives they set themselves are left alone: only a number we'd have come to ourselves, for one of you, two, a few or more, is changed. Null: as it is. `end`: the episode it ends on; `goes`: how often somebody
 * goes home on the show.
 */
export function evened(state: LeagueState, end: number | null, goes: number | null): number | null {
  const g = StateLogic.gameOf(state) as unknown as { rank?: { by?: string }; score: { lives?: number } };
  const start = StateLogic.startEpisode(state);
  if (g.rank?.by !== "coop" || typeof g.score.lives !== "number" || start === null || end === null || StateLogic.SpoilerLogic.latestWithResults(state) >= start) return null;
  const of = (people: number) => evenLives({ people, left: state.castaways.filter((c) => c.status !== "eliminated").length, nights: end - start + 1, goes });
  if (![1, 2, 3, 5].map(of).includes(g.score.lives)) return null;
  const lives = of(state.players.filter((p) => !p.disabled && p.active !== false).length);
  return lives !== g.score.lives && lives >= 1 && lives <= MAX_LIVES ? lives : null;
}

/** The same, put in the game as somebody sits down. */
export async function evenOut(state: LeagueState, seasonId: string | null, client: PoolClient): Promise<void> {
  const start = StateLogic.startEpisode(state);
  const g = StateLogic.gameOf(state) as unknown as { rank?: { by?: string }; score: object };
  if (g.rank?.by !== "coop" || !seasonId || start === null) return;
  const { rows } = await client.query<{ n: number | null }>("SELECT episode_count AS n FROM show_seasons WHERE id = $1", [seasonId]);
  const often = await oftenOn(seasonId, start - 1).catch(() => null);
  const lives = evened(state, StateLogic.endEpisode(state) ?? rows[0]?.n ?? null, often?.goes ?? null);
  if (lives !== null) StateLogic.setGame(state, { ...g, score: { ...g.score, lives } } as never);
}
