import { momentsKey, type At } from "@/lib/sports/moment-read";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import Bots from "@/lib/game/bot-logic.js";
import { copyState } from "@/lib/game/copy-state.js";
import { pool, withLeagueLock } from "./db";
import { stampAirTimes } from "./air-times";
import { draftOver, notifyDraftDone, notifyDraftOpen, notifyDraftTurn } from "./push-events";
import { stampStats } from "./sports/score";
import { stampProjections } from "./sports/projections";
import { stampCastProps } from "./cast-props";
import { stampPositionGroups } from "./sports/position-groups";
import { botsDue } from "./bots";
import { handsDue } from "./award-hands";
import { guessesDue } from "./guesses";
import { seatsShowing } from "./sport-pace";
import { stopwatch } from "./timing";
import { note, once } from "./request-once";

// What a league read does before it answers: a show's games (season-games.ts) read through here, so a league moves on when anybody
// opens it.

// Who's on the clock in the draft, to tell whether a bot's picks passed the turn on to someone (read
// on a copy: currentDraftTurn tidies draftOrder as it goes).
function draftTurn(state: LeagueState) {
  return StateLogic.currentDraftTurn(copyState(state))?.playerId;
}

/**
 * The league's state with air times stamped, after anything that was waiting for a read:
 *
 * A league that predates the always-a-next-episode rule (or hasn't been written to since) gets it on load --
 * persisted, not just computed, since bets and picks key on the episode's id and an id invented fresh on every
 * read would never match. The check runs on a copy so the common case (nothing to do) costs no write.
 *
 * Same for a computer player with a move waiting that no write has prompted -- typically a draft whose scheduled
 * start time just passed with a bot first on the clock; or (E1b) answers due now that no write prompted (a card that came out, a
 * window the clock opened) or its turn to host a card (bots.ts botsDue). withLeagueLock runs the bots. If that moved a turn on,
 * whoever's up now hears about it as they would after a person's pick. Air times are stamped first so a bot never
 * sees a lineup as open when its episode is already airing.
 *
 * And a waiver week with a step due (opening, processing, closing: docs/PLAN-midseason-waivers.md), so the week
 * moves on when its time comes even if nobody has written to the league since; and a draw whose scheduled time has come
 * (DrawLogic, step A10 part 3), so its teams are dealt when it's due, whoever looks first; and an auction whose bidding closed
 * with bids still out (AuctionLogic, part 3b), settled the same way; and keepers whose draft has started (KeeperLogic, part 4),
 * locked the same way.
 *
 * L3 part 2: a game scored by a sport's stats gets its final games' lines stamped (sports/score.ts stampStats), never stored. Part
 * 2e: a squares game's deal at its first lock, and each locked episode's digits, kept the same way as a draw's teams.
 *
 * `live` (docs/PLAN-sports-ready.md step 1.1, part 3): the games being played counted too, their lines so far, for a viewer the
 * season shows everything to (the caller knows: season-games.ts). Off unless asked, so every other read stays at the finals.
 */
export async function readyLeague(leagueId: string, state: LeagueState, o: { live?: boolean; at?: At } = {}): Promise<LeagueState> {
  const sw = stopwatch(`readyLeague ${leagueId}`, 200);
  try {
    return await readyLeagueTimed(leagueId, state, o, sw);
  } finally {
    sw.done();
  }
}

/** readyLeague, once a request (request-once.ts): a screen's parts that read a game in full (your games' views, the episodes, waivers,
 *  Backstage) ready it once between them. The state is theirs together: read, never written to. `state` as it was read (league-states.ts
 *  readStates): copied here, once. Read at your moment behind live (`at`: moment-read.ts), it's another state, never the one as it stands. */
export const readyOnce = (leagueId: string, state: LeagueState, o: { live?: boolean; at?: At } = {}): Promise<LeagueState> =>
  once(`ready:${leagueId}:${o.live ? 1 : 0}${o.at !== undefined ? `@${momentsKey(o.at)}` : ""}`, () => readyLeague(leagueId, copyState(state), o));

/** readyLeague on a game whose waiting work is already done (cards.ts makeCards settles it first: settleLeague): its stamps alone, so
 *  the state is the one readyLeague would hand back, and making a card never writes (cards-clock.js makes them at a moved clock). */
export async function stampedLeague(leagueId: string, state: LeagueState, o: { live?: boolean; at?: At } = {}): Promise<LeagueState> {
  const sw = stopwatch(`stampedLeague ${leagueId}`, 200);
  try {
    await stampAirTimes(pool, state, leagueId);
    sw.mark("air");
    return await stamped(state, o, sw);
  } finally {
    sw.done();
  }
}

/** The stamps a read ends with, each timed. */
async function stamped(state: LeagueState, o: { live?: boolean; at?: At }, sw: ReturnType<typeof stopwatch>): Promise<LeagueState> {
  const a = await stampStats(state, o);
  sw.mark("stats");
  const b = await stampPositionGroups(await stampCastProps(a));
  sw.mark("props");
  const c = await stampProjections(b);
  sw.mark("proj");
  return c;
}

async function readyLeagueTimed(leagueId: string, state: LeagueState, o: { live?: boolean; at?: At }, sw: ReturnType<typeof stopwatch>): Promise<LeagueState> {
  await stampAirTimes(pool, state, leagueId);
  sw.mark("air");
  const next = await settleStamped(leagueId, state, sw);
  if (!next) return stamped(state, o, sw);
  await stampAirTimes(pool, next, leagueId);
  sw.mark("lock");
  return stamped(next, o, sw);
}

/** How a settle's write runs: at once, or after the writes queued before it (cards.ts settles a person's games' writes one at a time). */
export type Writes = <T>(write: () => Promise<T>) => Promise<T>;
const atOnce: Writes = (write) => write();

/** Writes that run one after another, whoever queues them: each starts once the one before has finished, failed or not. */
export function oneAtATime(): Writes {
  let last: Promise<unknown> = Promise.resolve();
  return (write) => {
    const next = last.then(write);
    last = next.catch(() => {});
    return next;
  };
}

/**
 * Whatever was waiting for a read (readyLeague's list), done: a card made on a miss settles its game this way first (cards.ts), so
 * whatever is due is still settled at the next look once looks read cards. Answers whether it wrote; `state` isn't changed. `writes`:
 * how the write runs, if one is due (whether one is, read first, never waits on it).
 */
export async function settleLeague(leagueId: string, state: LeagueState, writes: Writes = atOnce): Promise<boolean> {
  const s = copyState(state);
  await stampAirTimes(pool, s, leagueId);
  return !!(await settleStamped(leagueId, s, undefined, writes));
}

/** Whether a look would settle anything in this game now (settleLeague's check alone: reads only). The clock check's (cards-clock.js):
 *  nothing may come due before a card's next moment. */
export async function settleDue(leagueId: string, state: LeagueState): Promise<boolean> {
  const s = copyState(state);
  await stampAirTimes(pool, s, leagueId);
  return dueStamped(leagueId, s);
}

/** readyLeague's waiting work on a state with its air times stamped: the state after the write that did it, or null when none was due. */
async function settleStamped(leagueId: string, state: LeagueState, sw?: ReturnType<typeof stopwatch>, writes: Writes = atOnce): Promise<LeagueState | null> {
  if (!(await dueStamped(leagueId, state, sw))) return null;
  return writes(async () => {
    note("settled");
    const before = draftTurn(state);
    // A draft its set time has just opened is opened here, once, and its people told (lane 7 part 19: only a Start by hand told anyone).
    let opened = false;
    const next = await withLeagueLock(leagueId, (s) => {
      opened = StateLogic.DraftLogic.openByTime(s);
    });
    if (opened && !draftOver(copyState(next))) notifyDraftOpen(leagueId, next, null);
    else if (draftTurn(next) !== before) notifyDraftTurn(leagueId, next, null);
    // A blind draft that closed, an auction that settled or a draw whose time came, with nobody's tap to say so.
    else if (!draftOver(copyState(state))) notifyDraftDone(leagueId, next, null);
    return next;
  });
}

/** Whether readyLeague's waiting work has anything due, on a state with its air times stamped (reads only). */
async function dueStamped(leagueId: string, state: LeagueState, sw?: ReturnType<typeof stopwatch>): Promise<boolean> {
  const waiverStepDue = !!StateLogic.WaiverLogic.due(state, Date.now());
  // A draw whose scheduled time has come (step A10 part 3): withLeagueLock draws it.
  const drawDue = StateLogic.DrawLogic.due(state);
  // A draft its set time has opened that nobody has been told of (lane 7 part 19): withLeagueLock opens it, and its people hear.
  const openDue = StateLogic.DraftLogic.openDue(state);
  // An auction whose bidding has closed (step A10 part 3b): withLeagueLock settles it.
  const auctionDue = StateLogic.AuctionLogic.due(state, Date.now());
  // Keepers whose draft has started (step A10 part 4): withLeagueLock locks them.
  // And a pool on part of a game picked in private whose part has begun (Make a game's): withLeagueLock reveals it (blind-draft.ts
  // revealAtClose), so its table counts the picks without anyone writing after the part's first play.
  const keepersDue = StateLogic.KeeperLogic.due(state) || StateLogic.BlindDraftLogic.dueAtClose(state, Date.now());
  // A squares game whose first episode has locked (its deal) or an episode whose digits are drawn (L3 part 2e): withLeagueLock keeps them.
  const squaresDue = StateLogic.SquaresLogic.due(state);
  // A team sport's game at its own pace with a seat the next game's start has passed (step 2.6: stampAirTimes stamped its floor):
  // withLeagueLock moves it on.
  // A game at its own pace whose results arrive with no write (a sport's finals, stamped: stampStats), with a seat they leave behind:
  // withLeagueLock's settlePace makes it catch up (step 2.6 found a sport's own-pace seat shown a week it hadn't watched, as live).
  // Worked out on the finals alone, and only for a game at its own pace that's scored by stats.
  // And one whose week has begun with a seat that shows scores short of it (lane 6 part 59: sport-pace.ts seatsShowing).
  const paceDue =
    StateLogic.GhostLogic.paceDue(state) ||
    (await seatsShowing(pool, leagueId, state)).length > 0 ||
    (StateLogic.GhostLogic.ownPace(state) && StateLogic.StatsLogic.on(state) && StateLogic.GhostLogic.settlePace(await stampStats(copyState(state))));
  // Computer players' answers or a turn to host that came due with no write (E1b: a card that came out, a window the clock opened).
  const botsWaiting = () =>
    botsDue(pool, leagueId, state).catch((e) => {
      console.error(`[league-read] couldn't tell whether bots have something due in ${leagueId}:`, e);
      return false;
    });
  // Somebody left an episode that has closed since, in a game that guesses for them (guesses.ts).
  const guessWaiting = () =>
    guessesDue(pool, leagueId, state).catch((e) => {
      console.error(`[league-read] couldn't tell whether a guess is due in ${leagueId}:`, e);
      return false;
    });
  // An award show's films nobody dealt before it started (award-hands.ts).
  const handsWaiting = () =>
    handsDue(pool, leagueId, state).catch((e) => {
      console.error(`[league-read] couldn't tell whether films are due in ${leagueId}:`, e);
      return false;
    });
  // A sport's game whose latest episode's results arrive with no write (its finals, stamped on the read: stampStats): its next episode
  // is made once they're in, as a write's would be (withLeagueLock stamps them first). Before this a game nobody wrote to (every seat a
  // computer player, a Pick'em nobody touched that week) never got its next week (step 2.7's check found it). Asked only once the
  // latest has aired with no results of its own.
  const latest = state.episodes.reduce<LeagueState["episodes"][number] | null>((a, e) => (!a || e.number > a.number ? e : a), null);
  const nextDue = async () =>
    !!latest && !StateLogic.episodeHasResults(latest) && StateLogic.hasAired(latest) && StateLogic.ensureNextEpisode(await stampStats(copyState(state)));
  sw?.mark("pace");
  const quiet = !StateLogic.ensureNextEpisode(copyState(state)) && !Bots.hasWork(state) && !waiverStepDue && !drawDue && !openDue && !auctionDue && !keepersDue && !squaresDue && !paceDue && !(await botsWaiting()) && !(await guessWaiting()) && !(await handsWaiting()) && !(await nextDue());
  sw?.mark("due");
  return !quiet;
}
