import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";

/**
 * Who has been knocked out for good, in a game at your own pace that waits for everybody to watch (StateLogic.KnockoutLogic.waitsForAll):
 * kept on every write, before the change and after it, so a corrected result, somebody leaving or somebody joining takes no cut back.
 * Where the answers say who's out (a game of questions, a draft with its own), they're read on the write's own connection, and only once
 * everybody still in has watched further than what's kept. Nothing for any other league.
 */
export async function keepKnockedOut(client: PoolClient, leagueId: string, state: LeagueState): Promise<void> {
  const K = StateLogic.KnockoutLogic;
  if (!K.keeps(state)) return void K.settle(state);
  // Read as it's needed: answer-points.ts reads db.ts, which calls this.
  const { asItStands, keepsAnswers, storedAnswers } = await import("./answer-points");
  if (!keepsAnswers(state)) return void K.settle(state);
  const kept = K.kept(state);
  const next = Math.max(kept?.through ?? 0, (StateLogic.startEpisode(state) ?? 1) - 1) + 1;
  // Somebody still in has that episode to watch: nothing can have fallen since.
  const G = StateLogic.GhostLogic;
  if (state.players.some((p) => !p.disabled && !p.ghost && p.active !== false && kept?.out[p.id] === undefined && !G.needsStart(state, p.id) && (G.startFor(state, p.id) ?? 1) <= next && !K.watched(state, p.id, next))) return;
  K.settle(state, (await asItStands(leagueId, state, await storedAnswers(leagueId, client))).state);
}
