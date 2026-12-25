import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { SettingsSetUndo } from "./change-log";
import { fitLineups, hasLineup, unlocked } from "./game-set";
import { settleWeek, weekOf, type WeekWas } from "./waivers";

// What a change of a game's settings takes from people with it: fewer play, and every lineup that's set loses its last ones; nobody's replaced, and the week that's on shuts on everything
// that's been asked for in it. Changing a setting is one tap (game-board.ts saveBoard), so each is kept with the change (change-log.ts SettingsSetUndo) and comes back with it (settingsBack):
// when it's undone (league-changes.ts), and before a sheet that's sent again is done again. Whatever somebody has done since is theirs, and stays.

export interface KeptUndo {
  lineups?: KeptLineup[];
  week?: WeekWas;
}
interface KeptLineup {
  episodeId: string;
  playerId: string;
  /** Null: they'd set none for it. */
  before: string[] | null;
  after: string[] | null;
}
/** How a game stands before a change (stands): how many play, everybody's lineup for each one still to be played, and its week of replacements. */
export interface Stood {
  play: number;
  lineups: Omit<KeptLineup, "after">[];
  week: WeekWas;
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

export const stands = (s: LeagueState): Stood => ({
  play: playing(s),
  lineups: seated(s) ? unlocked(s).flatMap((ep) => s.players.map((p) => ({ episodeId: ep.id, playerId: p.id, before: ep.lineups?.[p.id] ?? null }))) : [],
  week: weekOf(s),
});
/** After it: every lineup fits and the week's as the rules now have it; and what that took, to keep with the change. Undefined: nothing. */
export async function settle(client: PoolClient, leagueId: string, s: LeagueState, was: Stood): Promise<KeptUndo | undefined> {
  fitLineups(s);
  await settleWeek(client, leagueId, s, was.week);
  const other = playing(s) !== was.play;
  const lineups = was.lineups.flatMap((k) => {
    const after = s.episodes.find((e) => e.id === k.episodeId)?.lineups?.[k.playerId] ?? null;
    // (A computer player sets its own again once how many play has changed.)
    return !same(k.before, after) || (other && s.players.find((p) => p.id === k.playerId)?.automated) ? [{ ...k, after }] : [];
  });
  const kept: KeptUndo = { ...(lineups.length ? { lineups } : {}), ...(weekOf(s).enabled !== was.week.enabled ? { week: was.week } : {}) };
  return Object.keys(kept).length ? kept : undefined;
}
/** A change taken back: each setting as it was (null: it wasn't there), what the change took from people with them, and nobody playing more than play. */
export async function settingsBack(client: PoolClient, leagueId: string, s: LeagueState, { before, kept }: Pick<SettingsSetUndo, "before" | "kept">): Promise<void> {
  const settings = s.settings as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(before)) {
    if (v === null) delete settings[k];
    else settings[k] = v;
  }
  // The fields are back as they were: a league carrying its spec carries theirs (the game-specs flag), before the waiver switches are read from it.
  StateLogic.syncGame(s);
  StateLogic.WaiverLogic.mirrorLegacy(s);
  giveBack(s, kept?.lineups);
  fitLineups(s);
  if (kept?.week) await settleWeek(client, leagueId, s, kept.week);
}
