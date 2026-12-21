import StateLogic from "@/lib/game/state-logic.js";
import Bots from "@/lib/game/bot-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { surname } from "./matchup-game";

// When a sports lineup needs you (lane 6 part 56; the main session, 2026-12-21: Sleeper's and Yahoo's way, a reminder only when the
// lineup needs you, never a weekly buzz for a lineup that's fine). Pure: a league's state as a read stamps it (air-times.ts: the week's
// games, each holding's games, the teams on a bye; cast-props.ts: each player's injury and last name). The push is
// src/lib/server/sports/lineup-pushes.ts's; its words are game-push.ts lineupPush.
//
// What needs you, on the first week still open (a lineup locking at each game: the week until its last game starts):
//   unset   no lineup at all: none set this week and none carried in (a full lineup carried in from last week is set: the user,
//           2026-11-19, db/reminders.js's rule for shows)
//   empty   a starter's slot with nobody in it
//   bye     a starter whose team is on a bye (ep.byeTeams); idle: whose team has no game in the week (a day's slate)
//   out     a starter the roster rules out (bot-logic.js ruledOut: O, IR, PUP, a suspension, baseball's IL)
// Each with its lock: a starter ruled out, his own game's start; anything else, the lineup's next lock (the first game still to
// start among the seat's own players: past it, one of them can't move). Never a starter whose game has begun.

export type LineupNeedKind = "unset" | "empty" | "bye" | "idle" | "out";

export interface LineupNeed {
  kind: LineupNeedKind;
  /** Stable across reads, so a problem is told once (the push's key carries it). */
  id: string;
  /** The starter's castaway id (bye, idle, out). */
  castawayId?: string;
  /** The slot's label where the game names its slots ("RB", "W/R/T"; empty). */
  slot?: string | null;
  /** The roster's injury code (out): "SUSP" reads suspended. */
  code?: string;
  /** When it can no longer be fixed (ms). */
  lock: number;
}

type Ep = LeagueState["episodes"][number] & {
  gameStarts?: Record<string, { at: string; until?: string }>;
  holdingGames?: Record<string, string[]>;
  byeTeams?: string[];
  locksAt?: string;
  airsAt?: string;
};

const AR = StateLogic.ActiveRosterLogic;

/** The game's starts in a week (ms) for a holding, sorted; [] when it has none stamped. */
function startsOf(ep: Ep, id: string): number[] {
  return ((ep.holdingGames ?? {})[id] ?? [])
    .map((e) => Date.parse(ep.gameStarts?.[e]?.at ?? ""))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
}

/** The week a seat's lineup is still open for at `now`: the first in play, not over, not locked, with a lock still ahead. */
export function openWeek(state: LeagueState, now: number): Ep | null {
  const eps = [...(state.episodes as Ep[])].sort((a, b) => a.number - b.number);
  for (const ep of eps) {
    if (!StateLogic.inPlay(state, ep.number) || StateLogic.episodeHasResults(ep) || AR.isLineupLocked(state, ep.id, now)) continue;
    if (AR.eachGame(state, ep)) {
      if (Object.values(ep.gameStarts ?? {}).some((g) => Date.parse(g.at) > now)) return ep;
      continue;
    }
    const at = Date.parse(ep.locksAt ?? ep.airsAt ?? "");
    if (Number.isFinite(at) && at > now) return ep;
  }
  return null;
}

/**
 * What a seat's lineup needs on its open week at `now`, each with its lock; null for a game with no lineup (not a season lineup scored
 * by a sport's stats), a seat that doesn't play (a computer player, knocked out), or no week open. [] when it's fine.
 */
export function lineupNeeds(state: LeagueState, playerId: string, now: number): { episode: number; needs: LineupNeed[] } | null {
  if (!StateLogic.StatsLogic.on(state) || !StateLogic.piecesOf(state).hasActiveRoster) return null;
  const slots = AR.activeSlots(state);
  if (!slots) return null;
  const p = StateLogic.getPlayer(state, playerId) as { automated?: boolean; disabled?: boolean; active?: boolean; ghost?: boolean } | null;
  if (!p || p.automated || p.disabled || p.active === false || p.ghost || StateLogic.KnockoutLogic.outs(state).has(playerId)) return null;
  const ep = openWeek(state, now);
  if (!ep) return null;
  const each = AR.eachGame(state, ep);
  const weekLock = Date.parse(ep.locksAt ?? ep.airsAt ?? "");
  // The lineup's next lock: the first game still to start among the seat's own players (else the week's), or the week's one lock.
  const held = state.castaways.filter((c) => c.status === "active" && (c.ownerIds ?? []).includes(playerId)).map((c) => c.id);
  const ahead = (ts: number[]) => ts.filter((t) => t > now);
  const lineupLock = each
    ? Math.min(...(ahead(held.flatMap((id) => startsOf(ep, id))).length ? ahead(held.flatMap((id) => startsOf(ep, id))) : ahead(Object.values(ep.gameStarts ?? {}).map((g) => Date.parse(g.at)))))
    : weekLock;
  if (!Number.isFinite(lineupLock) || lineupLock <= now) return { episode: ep.number, needs: [] };
  const lineup = AR.lineupFor(state, ep.id, playerId) as string[];
  if (!lineup.length) return { episode: ep.number, needs: [{ kind: "unset", id: "unset", lock: lineupLock }] };
  const needs: LineupNeed[] = [];
  // Empty slots, by the slots' own labels where the game has them.
  if (StateLogic.SlotLogic.on(state)) {
    (StateLogic.SlotLogic.assignment(state, lineup) as { label: string; id: string | null }[]).forEach((s, i) => {
      if (!s.id) needs.push({ kind: "empty", id: `empty-${i}`, slot: s.label || null, lock: lineupLock });
    });
  } else for (let i = lineup.length; i < slots; i++) needs.push({ kind: "empty", id: `empty-${i}`, slot: null, lock: lineupLock });
  const byes = new Set(ep.byeTeams ?? []);
  const stamped = each && Object.keys(ep.holdingGames ?? {}).length > 0;
  const injuries = ((state as { castInjuries?: Record<string, { code: string }> }).castInjuries ?? {}) as Record<string, { code: string }>;
  for (const id of lineup) {
    if (each && AR.heldLocked(ep, id, now)) continue;
    const c = StateLogic.getCastaway(state, id) as { tribeId?: string | null } | undefined;
    const team = c?.tribeId ? (StateLogic.getTribe(state, c.tribeId) as { name?: string } | undefined)?.name : undefined;
    const starts = startsOf(ep, id);
    if (team && byes.has(team)) needs.push({ kind: "bye", id: `bye-${id}`, castawayId: id, lock: lineupLock });
    else if (stamped && !starts.length) needs.push({ kind: "idle", id: `idle-${id}`, castawayId: id, lock: lineupLock });
    else if (Bots.ruledOut(injuries[id]?.code)) {
      // His own game's start (a lineup locking at each game: once it has begun he can't move, and heldLocked skipped him).
      const lock = each ? ahead(starts)[0] : weekLock;
      if (Number.isFinite(lock) && lock > now) needs.push({ kind: "out", id: `out-${id}`, castawayId: id, code: injuries[id].code, lock });
    }
  }
  return { episode: ep.number, needs };
}

/** The needs whose lock is within `lead` ms of `now`, and not yet told (`told`: their ids), soonest first. */
export function dueNeeds(needs: LineupNeed[], now: number, lead: number, told: Set<string> = new Set()): LineupNeed[] {
  return needs.filter((n) => n.lock > now && n.lock - now <= lead && !told.has(n.id)).sort((a, b) => a.lock - b.lock);
}

/** A starter's surname as every sports screen shows it (the roster's last name where the read stamps it: castLast). */
export function needName(state: LeagueState, castawayId: string): string {
  const c = StateLogic.getCastaway(state, castawayId) as { name?: string } | undefined;
  const last = ((state as { castLast?: Record<string, string> }).castLast ?? {})[castawayId];
  return surname(String(c?.name ?? "A starter"), last);
}

/** A reminder's key (lineup-pushes.ts): the league, the week and the problems told, and the first lock, after which the bell drops it
 *  (notify-prefs.ts reminderHolds): "slineup:<league>:w12-bye-c1+out-c2:<lock ms>". `needs`: soonest first (dueNeeds). */
export function needKey(league: string, week: number, needs: LineupNeed[]): string {
  return `slineup:${league}:w${week}-${needs.map((n) => n.id).join("+")}:${needs[0].lock}`;
}

/** The problems a key told, for its week ("slineup:<league>:w12-bye-c1+out-c2:<lock>" → bye-c1, out-c2); [] for another week's. */
export function toldIn(key: string, week: number): string[] {
  const m = /^slineup:[^:]+:w(\d+)-([^:]+):\d+$/.exec(key);
  return m && Number(m[1]) === week ? m[2].split("+") : [];
}
