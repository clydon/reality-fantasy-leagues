import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { SettingsSetUndo } from "./change-log";
import { fitLineups, hasLineup, unlocked } from "./game-set";

// What a change of a game's settings takes from people with it: fewer play, and every lineup that's set loses its last ones. Changing a setting is one tap (game-board.ts saveBoard), so it's kept
// with the change (change-log.ts SettingsSetUndo) and comes back with it (settingsBack): when it's undone (league-changes.ts), and before a sheet that's sent again is done again. Whatever somebody
// has done since is theirs, and stays. (Who's replaced takes nothing: what's been picked is on the team, and what's waiting its turn stays where it is, StateLogic.AsYouGoLogic.)

export interface KeptUndo {
  lineups?: KeptLineup[];
}
interface KeptLineup {
  episodeId: string;
  playerId: string;
  /** Null: they'd set none for it. */
  before: string[] | null;
  after: string[] | null;
}
/** How a game stands before a change (stands): where it starts, how many play, and everybody's lineup for each one still to be played. */
export interface Stood {
  starts: unknown;
  play: number;
  lineups: Omit<KeptLineup, "after">[];
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const seated = (s: LeagueState) => StateLogic.piecesOf(s).hasActiveRoster && hasLineup(s);
const playing = (s: LeagueState) => (seated(s) ? StateLogic.ActiveRosterLogic.activeSlots(s) : 0);

/** Lineups a change cut, as they were: each one nobody has set since, and a computer player's whatever it is. */
function giveBack(s: LeagueState, lineups: KeptLineup[] = []): void {
  if (!lineups.length || !seated(s)) return;
  const open = unlocked(s);
  for (const k of lineups) {
    const ep = open.find((e) => e.id === k.episodeId);
    const seat = s.players.find((p) => p.id === k.playerId);
    if (!ep || !seat || !(seat.automated || same(ep.lineups?.[k.playerId] ?? null, k.after))) continue;
    const lineups = { ...(ep.lineups ?? {}) };
    if (k.before) lineups[k.playerId] = k.before;
    else delete lineups[k.playerId];
    ep.lineups = lineups;
  }
}

const starts = (s: LeagueState) => [StateLogic.startEpisode(s), StateLogic.startPhase(s)];
const filled = (...xs: unknown[]) => xs.some((x) => x && typeof x === "object" && Object.keys(x).length > 0);
/** An episode a game was moved on to start at is made there and then, with everybody's lineup carried into it as it was that day. Once it starts before that one again, they'd find that lineup there in
 *  place of the one they last set: so what was only carried goes, and the episode with it, to be made afresh when it's next. One somebody has set for it is theirs. */
function startsSooner(s: LeagueState): void {
  const on = StateLogic.GhostLogic.ownPace(s) ? null : StateLogic.currentEpisode(s);
  if (!on) return;
  s.episodes = s.episodes.filter((e) => {
    if (e.number <= on.number || StateLogic.episodeHasResults(e) || e.lineupsLocked || e.openPastAir || filled(e.events, e.scoringEvents, e.picks, e.bets, e.calls)) return true;
    for (const p of s.players)
      if (e.lineups?.[p.id] && (p.automated || same(e.lineups[p.id], on.lineups?.[p.id]))) {
        delete e.lineups[p.id];
        if (e.captains) delete e.captains[p.id];
      }
    return filled(e.lineups);
  });
}

export const stands = (s: LeagueState): Stood => ({
  starts: starts(s),
  play: playing(s),
  lineups: seated(s) ? unlocked(s).flatMap((ep) => s.players.map((p) => ({ episodeId: ep.id, playerId: p.id, before: ep.lineups?.[p.id] ?? null }))) : [],
});
/** After it: every lineup fits; and what that took, to keep with the change. Undefined: nothing. */
export function settle(s: LeagueState, was: Stood): KeptUndo | undefined {
  if (!same(starts(s), was.starts)) startsSooner(s);
  fitLineups(s);
  const other = playing(s) !== was.play;
  const lineups = was.lineups.flatMap((k) => {
    const after = s.episodes.find((e) => e.id === k.episodeId)?.lineups?.[k.playerId] ?? null;
    // (A computer player sets its own again once how many play has changed.)
    return !same(k.before, after) || (other && s.players.find((p) => p.id === k.playerId)?.automated) ? [{ ...k, after }] : [];
  });
  return lineups.length ? { lineups } : undefined;
}
/** A change taken back: each setting as it was (null: it wasn't there), what the change took from people with them, and nobody playing more than play. */
export function settingsBack(s: LeagueState, { before, kept }: Pick<SettingsSetUndo, "before" | "kept">): void {
  const settings = s.settings as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(before)) {
    if (v === null) delete settings[k];
    else settings[k] = v;
  }
  // The fields are back as they were: a league carrying its spec carries theirs (the game-specs flag), before the waiver switches are read from it.
  StateLogic.syncGame(s);
  StateLogic.WaiverLogic.mirrorLegacy(s);
  if ("startEpisode" in before || "startPhase" in before) startsSooner(s);
  giveBack(s, kept?.lineups);
  fitLineups(s);
}
