import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState, Player } from "@/lib/game/types";

// A seat that went whole (taken out before a draft, in a game with none like a pool, or by a late joiner who hadn't played) put back by
// Undo or the desk's Put back: league-changes.ts restoreMember. It used to come back as a new seat, so a pool's leader had no points, and
// in a game that's under way one nobody could start (found December 23). No database: tests/seat-back.test.js.

const { GhostLogic, StageLogic, SpoilerLogic, Core } = StateLogic;

/** A seat as it was when it went: MemberUndo carries it. */
export interface SeatAsItWas {
  player: Player;
  /** Its place among the seats, and in the draft's order (-1 for none). */
  at: number;
  order: number;
  /** Whoever it had, and its place among those who had them. */
  team: { id: string; at: number }[];
  /** The last episode with results by then: one after it is one they were out for. */
  through: number;
  /** The draft's picks by then: one made since, and it can't slip back into it. */
  picks: number;
}

const picksMade = (s: LeagueState) => s.draftPicksMade ?? 0;

export function seatAsItWas(s: LeagueState, player: Player): SeatAsItWas {
  return {
    player: structuredClone(player),
    at: s.players.findIndex((p) => p.id === player.id),
    order: s.draftOrder.indexOf(player.id),
    team: s.castaways.flatMap((c) => ((c.ownerIds ?? []).includes(player.id) ? [{ id: c.id, at: c.ownerIds.indexOf(player.id) }] : [])),
    through: SpoilerLogic.latestWithResults(s),
    picks: picksMade(s),
  };
}

/** Whether the seat's own moves are still in the game: leaving takes the seat, not what it did. */
const played = (s: LeagueState, playerId: string) => JSON.stringify([s.episodes, s.squares ?? null]).includes(`"${playerId}"`);

type Undo = { playerId: string; name: string; seen: number | null; seat?: SeatAsItWas };

/** How a seat that went whole comes back: `as-was` from its line, `by-id` for a line from before lines kept it, or as somebody new. */
function wayBack(s: LeagueState, { playerId, seat: was }: Undo): "as-was" | "by-id" | "new" {
  if (!playerId || s.players.some((p) => p.id === playerId) || (StageLogic.on(s) && StageLogic.started(s))) return "new";
  if (was) return was.picks === picksMade(s) ? "as-was" : "new";
  return !picksMade(s) && played(s, playerId) ? "by-id" : "new";
}

/** In a game with a pick every episode, the episodes played while they were out, with no pick of theirs: missed ones once they're back. */
export function missedWhileOut(s: LeagueState, undo: Undo): number[] {
  if (!StateLogic.piecesOf(s).hasWeeklyPicks || wayBack(s, undo) === "new") return [];
  // (Where whoever forgets has a guess put in, theirs are guessed once they're back, as anybody's are.)
  if (StateLogic.GuessLogic.on(s)) return [];
  const theirs = (e: LeagueState["episodes"][number]) => (e.picks ?? []).some((p) => p.playerId === undo.playerId);
  const from = undo.seat?.through ?? Math.max(0, ...s.episodes.filter(theirs).map((e) => e.number));
  return s.episodes.filter((e) => e.number > from && StateLogic.episodeHasResults(e) && !theirs(e)).map((e) => e.number).sort((a, b) => a - b);
}

/**
 * Puts it back; its id. Its own seat, with what it did, while no draft pick has been made since: `was`, or, for a line written before lines
 * kept the seat, one with the same id where the game still holds its moves. An episode played while they were out is one they missed, as
 * for anybody who forgets. Else a new seat, as somebody new gets, started from the next episode where there's no team to pick first.
 * `seen`: the last episode whose results they had seen.
 */
export function putSeatBack(s: LeagueState, undo: Undo): string {
  const { playerId, seat: was } = undo;
  const way = wayBack(s, undo);
  if (was && way === "as-was") {
    s.players.splice(was.at, 0, structuredClone(was.player));
    if (was.order >= 0) s.draftOrder.splice(was.order, 0, playerId);
    const shared = GhostLogic.sharedJoin(s);
    // Whoever somebody else took meanwhile, in a game where nobody shares, stays theirs.
    for (const { id, at } of was.team) {
      const c = Core.getCastaway(s, id);
      if (c && (shared || !(c.ownerIds ?? []).length)) (c.ownerIds ??= []).splice(at, 0, playerId);
    }
    return playerId;
  }
  const p = StateLogic.addPlayer(s, undo.name);
  if (way === "by-id") {
    s.draftOrder = s.draftOrder.filter((id) => id !== p.id);
    p.id = playerId;
    p.active = true;
    delete p.ghost;
    delete p.lateJoin;
    s.draftOrder.push(playerId);
    return playerId;
  }
  if (GhostLogic.needsStart(s, p.id)) {
    const from = SpoilerLogic.latestWithResults(s) + 1;
    // A refusal (a team to pick first) writes nothing, and the seat waits for its start as before.
    if (GhostLogic.begin(s, p.id, from, [], { freeAgents: !GhostLogic.sharedJoin(s) }) === null) {
      GhostLogic.convert(s, p.id);
      const lj = GhostLogic.lateJoinOf(s, p.id);
      if (lj) lj.seenThrough = Math.min(from - 1, undo.seen ?? from - 1);
    }
  }
  return p.id;
}
