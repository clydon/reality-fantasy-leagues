import { inOrder } from "@/lib/game/list-order";
import StateLogic from "@/lib/game/state-logic.js";
import { once } from "./request-once";
import * as Spec from "@/lib/game/game-spec/index.js";
import { draftKindOf } from "@/lib/game/action-items.js";
import { asItStands, finaleEpisode, keepsAnswers, leagueAnswers, storedAnswers, type AnswerRow } from "./answer-points";
import { sheetOf } from "./answers";
import { gameView, matchupsAt, weekProgress, type GameRefIn, type GameView, type UserOf, type WeekProgress } from "@/lib/game/game-view";
import type { MatchRead } from "@/lib/game/h2h/match";
import { glanceOf } from "@/lib/game/glance";
import { amountOf, glanceEnd } from "@/lib/game/modules";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "./auth-helpers";
import { leagueBingo } from "./bingo";
import { leagueCalls } from "./calls";
import { leaguePhases } from "./phase-starts";
import { HttpError, pool } from "./db";
import { EVERYTHING, seenThrough } from "./guard";
import { momentMarkOf, momentsKey, momentsWith, type At, type Moments } from "@/lib/sports/moment-read";
import { readyLeague, readyOnce } from "./league-read";
import { carriedTo, lateMarkOf } from "./late-join";
import { leagueStates, readStates } from "./league-states";
import { paceMarks, type MarkMemo } from "./own-pace-seats";
import type { ReadOnly } from "./read-only";
import { airsAhead } from "./air-times";
import { heldWeek } from "./sport-pace";
import { momentsIn } from "./sports/places";
import { gamesAhead } from "./sports/score";
import { scoreOpen } from "./sports/score-switch";
import { games, seasonHeaders, type Game } from "./show-space";
import { kindOf, spanName } from "@/lib/game/spans";
import { showWords } from "@/lib/game/show-words";
import { nobodyScored, wonOf, type Won } from "@/lib/game/whos-won";
import { wonInOfView, type WonView } from "./whos-won";
import { defaultNewMoments } from "@db/rulebooks.js";
import { moveLead } from "./pick-lead";
import { ALL, archiveCards, gamesCards, pageCards, type CardColumn, type HomeList, type Want } from "./cards";
import { seasonMarks } from "./marks";
import { seasonSchedules } from "./schedule";
import { copyState } from "@/lib/game/copy-state.js";
import { seasonPicks } from "@/lib/game/season-picks";

// Your games on a season, for the new design's show space (docs/PLAN-new-design.md step 1; GET
// /api/seasons/[id]/games): each one's moves, table, rules and cast as you may see them (game-view.ts), from your
// copy of the league at your mark. The writes go through the league routes the classic app uses (lineups, picks,
// predictions), so both designs play the same game.
//
// Spoiler-safe through guard.ts: your mark is the season's (seenThrough), or, for a late joiner catching up in a
// league, that league's own (their week), whichever is earlier. Not polled: read on opening the show and after a
// save. Each league's state comes through league-states.ts, so a second read costs a hash.

export interface Seat {
  playerId: string;
  marked: number | null;
}

/** Your seat in each of these leagues, and every seat's account (for faces). A team two people share (step A10 part 4b:
 *  shared-seats.ts) is its first account's, except to someone on it, who sees it as theirs. */
async function seatsIn(userId: string, leagueIds: string[]) {
  const { rows } = await pool.query(
    "SELECT league_id, user_id, player_id, results_seen_through FROM league_memberships WHERE league_id = ANY($1::uuid[]) ORDER BY seat_slot, created_at",
    [leagueIds]
  );
  const mine = new Map<string, Seat>();
  const users = new Map<string, Map<string, string>>(leagueIds.map((id) => [id, new Map()]));
  // Every seat's mark, for a game at your own pace (where the others are): a shared seat's is its lowest.
  const marks = new Map<string, Map<string, number | null>>(leagueIds.map((id) => [id, new Map()]));
  for (const r of rows) {
    const seats = users.get(r.league_id);
    if (r.player_id && seats && (!seats.has(r.player_id) || r.user_id === userId)) seats.set(r.player_id, r.user_id);
    if (r.user_id === userId && r.player_id) mine.set(r.league_id, { playerId: r.player_id, marked: r.results_seen_through });
    const m = marks.get(r.league_id);
    if (r.player_id && m) {
      const was = m.get(r.player_id);
      const now = r.results_seen_through as number | null;
      m.set(r.player_id, was === undefined ? now : was === null || now === null ? null : Math.min(was, now));
    }
  }
  return { mine, users, marks };
}

/**
 * A game at your own pace (docs/PLAN-own-pace-games.md): everyone else in it (not its computer players, which are never behind
 * anyone) and the episode they're on, null once they've finished. The words a strip and the reveal button make of it are the
 * sheet's (src/new/couch/pace.ts); nothing here locks.
 */
function othersIn(state: LeagueState, me: string, marks: Map<string, number | null> | undefined): { name: string; week: number | null }[] {
  const G = StateLogic.GhostLogic;
  return state.players
    .filter((p) => p.id !== me && !p.disabled && !p.automated && G.lateJoinOf(state, p.id))
    .map((p) => {
      const lj = G.lateJoinOf(state, p.id)!;
      const mark = marks?.get(p.id) ?? (Number.isInteger(lj.startEpisode) ? (lj.startEpisode as number) - 1 : 0);
      return { name: p.name, week: lj.catchingUp ? mark + 1 : null };
    });
}

/** A league's mark for this viewer: the season's, or a catching-up late joiner's own week if earlier. */
export function markFor(state: LeagueState, seat: Seat, seen: number): number | null {
  return markOver(lateOf(state, seat.playerId), seat, seen);
}

/** A seat's late join as a mark reads it (a card keeps it: cards.ts HomeList `ask.lj`). */
export interface LateJoin {
  catchingUp: boolean;
  startEpisode: number | null;
}
export function lateOf(state: LeagueState, playerId: string): LateJoin | null {
  const late = StateLogic.GhostLogic.lateJoinOf(state, playerId) as { catchingUp?: boolean; startEpisode?: unknown } | null;
  return late ? { catchingUp: !!late.catchingUp, startEpisode: Number.isInteger(late.startEpisode) ? (late.startEpisode as number) : null } : null;
}

/** markFor over a seat's late join, read from its state or its card. */
export function markOver(late: LateJoin | null, seat: Pick<Seat, "marked">, seen: number): number | null {
  if (late?.catchingUp) {
    const own = seat.marked ?? (late.startEpisode !== null ? late.startEpisode - 1 : 0);
    return Math.min(own, seen);
  }
  return seen === EVERYTHING ? null : seen;
}

/**
 * Whether a read of this game may count its games being played, their lines so far (docs/PLAN-sports-ready.md step 1.1, part 3):
 * only when the season shows this viewer everything (no mark: sports live, nobody hiding sports scores) and their seat isn't still
 * catching up (at its own pace, one whose people show scores keeps up with the week as it's played: sport-pace.ts). Anyone else's copy is built from the finals alone, and cut at their mark besides.
 */
function liveFor(state: LeagueState, seat: Seat, seen: number): boolean {
  return liveAt(state, seat.playerId, markFor(state, seat, seen));
}

/**
 * Lane 6 part 16's find (BACKLOG 590): a Squares game pays as its game goes (a quarter's end, the half), but a player hiding sports
 * scores reads it at their mark, with no game being played counted (liveFor), so the one who taps Show on its game (sports_shown, the
 * shield's Show the score: the only one a pay is told to, game-pushes.ts tellSquares) read no live score and no pay, on the page or in
 * the push. Its one game theirs to see (score-switch.ts scoreOpen) (every game of its episode, and there's one), it reads as everything: a Squares game rests on that
 * game alone. Not at its own pace (a seat's mark there is its game's), nor a late joiner's seat. One query, only for such a game.
 */
async function shownSquares(userId: string, seasonId: string, state: LeagueState, seat: Seat, seen: number): Promise<boolean> {
  if (!StateLogic.SquaresLogic.on(state) || StateLogic.GhostLogic.ownPace(state) || lateOf(state, seat.playerId) || markFor(state, seat, seen) === null) return false;
  const ep = StateLogic.startEpisode(state);
  if (ep === null) return false;
  const { rows } = await pool.query(
    `SELECT count(*)::int AS games,
            count(*) FILTER (WHERE ${scoreOpen("$1", "e.league", "e.event_id")})::int AS shown
       FROM season_events e WHERE e.season_id = $2 AND e.episode = $3`,
    [userId, seasonId, ep]
  );
  const r = rows[0] as { games: number; shown: number } | undefined;
  return !!r && r.games > 0 && r.shown === r.games;
}

/** A viewer's moment behind live on one of the season's games (lane 6 part 43): the moment (ms, the plays' wallclock) and the game. */
export interface Moment {
  at: number;
  event: string;
}

/**
 * Whether a game may be read at your moment on a game of its being played (`m`: the watch along's, on your own clock behind live), and
 * at what mark (null: everything); undefined when not. Its games being played are cut at the moment (live-lines.ts `at`), so nothing
 * past where you are is read: a categories week so far at your moment (lane 6 part 43). Someone the season shows everything to reads
 * as ever (their mark none). Someone hiding sports scores, only when that game's week is the one after their mark (every week before
 * it seen) and every other game of it begun is theirs to see (score-switch.ts scoreOpen): then at that week. Never at its own pace or for a late joiner (their
 * mark is their game's), nor for a game of a week ahead.
 */
async function momentMark(userId: string, seasonId: string, state: LeagueState, seat: Seat, seen: number, m: Moment): Promise<number | null | undefined> {
  if (liveFor(state, seat, seen)) return null;
  const ownMark = StateLogic.GhostLogic.ownPace(state) || !!lateOf(state, seat.playerId);
  const mark = markFor(state, seat, seen);
  if (ownMark || mark === null) return momentMarkOf({ everything: false, ownMark, mark, episode: null, unseen: 0 });
  const { rows } = await pool.query(
    `SELECT e.episode,
            count(o.event_id) FILTER (WHERE o.event_id <> $3 AND o.starts_at IS NOT NULL AND o.starts_at <= now()
                                        AND NOT ${scoreOpen("$1", "o.league", "o.event_id")})::int AS unseen
       FROM season_events e
       LEFT JOIN season_events o ON o.season_id = e.season_id AND o.episode = e.episode
      WHERE e.season_id = $2 AND e.event_id = $3
      GROUP BY e.episode`,
    [userId, seasonId, m.event]
  );
  const r = rows[0] as { episode: number; unseen: number } | undefined;
  return momentMarkOf({ everything: false, ownMark, mark, episode: r ? Number(r.episode) : null, unseen: r?.unseen ?? 0 });
}

/**
 * Someone behind live on one of a season's games on their own clock (lane 6 part 64, BACKLOG 676; `m`: places.ts momentsIn), though the
 * season shows them everything. A game scored by a sport's stats is read at their moment (statsAt: its page counted that game as it
 * stood live, "72.6 so far" beside its "Score hidden"). Any other (picks, a Prop sheet, Squares) can't be told part-way, so it waits,
 * as it does for someone holding that week's scores (behindMark): the page of a game over live named everyone in the order they
 * finished, and a tap on one opened their right and wrong. Not at its own pace: its week waits already (heldWeek).
 */
const statsAt = (state: LeagueState, m: Moments | undefined): Moments | undefined => (m && StateLogic.StatsLogic.on(state) ? m : undefined);
export function behindMark(state: LeagueState, mark: number | null, m: Pick<Moments, "before"> | undefined): number | null {
  if (!m || StateLogic.StatsLogic.on(state) || StateLogic.GhostLogic.ownPace(state)) return mark;
  return mark === null ? m.before : Math.min(mark, m.before);
}

/** liveFor at a seat's mark there (null: everything), worked out already: a card's making's too (sports/results.ts sportCard). */
export function liveAt(state: LeagueState, playerId: string, mark: number | null): boolean {
  const lj = StateLogic.GhostLogic.lateJoinOf(state, playerId) as { catchingUp?: boolean } | null;
  // BACKLOG 471 (the user, 2026-12-13): at your own pace, a seat watching live (no mark of its own yet) or locked in by showing the
  // score (caught up through it: GhostLogic.watchedLive) counts the game as it goes too; one catching up never does.
  // Lane 6 part 59: so does a late joiner who's caught up in a live game (holding off waits for nothing).
  return mark === null && !lj?.catchingUp;
}

/**
 * Whether a game is over as far as `mark` has seen (null: everything), from its stored state alone, before it's read in full (E2: a
 * season of short games is mostly over, and the running games and the archive's page are all a read needs in full): true, false, or
 * null when the state alone can't say. What ends a game the state doesn't hold reads as null: Weekly Calls and bingo (their calls),
 * a game in stages (its stages'), a draft's own questions and a game of questions that races or knocks players out (their answers'
 * walk): a read reads those in full, so each lands where its view says (the review, E2). Otherwise it's over (StateLogic.gameOver: its
 * span's last episode in, or the season's finale for one to the end) and your mark at its last episode.
 */
export function overByMark(state: LeagueState, mark: number | null): boolean | null {
  const pieces = StateLogic.piecesOf(state);
  // A sport's game that reads its games (stats, squares, a question a game's final settles): their results are stamped on at read
  // time (StatsLogic.STAMPED) and never stored, so the stored state can't say (the review, B3).
  if (pieces.hasCalls || pieces.hasBingo || pieces.hasDraftQuestions || StateLogic.StageLogic.on(state) || Spec.answerParts(StateLogic.gameOf(state)) || StateLogic.StatsLogic.readsGames(state) || StateLogic.AnswerLogic.questions(state).some(Spec.isSee)) return null;
  if (!StateLogic.gameOver(state)) return false;
  return mark === null || mark >= endedOf(state);
}
/** The episode a game that's over ended: its last (a span's, or where it was won), else the season's last with results; never past
 *  the finale when the season ended first (a span set past the real end: the review, B3). */
const endedOf = (state: LeagueState): number => {
  const last = StateLogic.lastEpisode(state);
  const latest = StateLogic.SpoilerLogic.latestWithResults(state);
  return last === null ? latest : StateLogic.seasonEnded(state) ? Math.min(last, latest) : last;
};

/** One of your games on a season, ready to read: its state (league-read.ts), your seat, your mark there, faces. */
export interface GameHere {
  game: Game;
  ref: GameRefIn;
  state: LeagueState;
  playerId: string;
  /** Your mark for this league (markFor): null when you see everything. */
  mark: number | null;
  userOf: UserOf;
  /** Open read-only from the desk (read-only.ts): the couch's game with no seat of yours in it; `playerId` is "". */
  readOnly?: true;
  /** A couch member who plays none of it, opening its page (show games slice 3): read-only, and everything a player reads about it. */
  watcher?: true;
  /** Set without spoilers (E3): its lineup the one open ahead of your locked week, on the team as you've seen it. */
  aheadBlind?: boolean;
  /** Every seat's mark, by player (seatsIn): a game at your own pace says where the others are. */
  marks?: Map<string, number | null>;
  /** Your own membership's mark here (seatsIn's `marked`; null: none of your own): a reveal reads it (late-join.ts lateMark). */
  marked?: number | null;
  /** Read at your moment behind live on one of its season's games: which (moment-read.ts momentsKey), so what's worked out of it once a
   *  request is never another moment's. */
  at?: string;
  /** Step A11 part 2b: a game of questions that races or knocks players out, its answers, read once for its walk (answer-points.ts
   *  asItStands: `state` carries the league's as it stands) and reused by what reads it next; step C2 part 4c, a draft's own
   *  questions', for their lines. */
  answers?: AnswerRow[];
}

/** A league ready to read: a game of questions that races or knocks players out walked as it stands (step A11 part 2b). One that
 *  can't be walked (its answers unreadable) reads as it would without its knockouts, as any other reader without them does. Step A12
 *  part 4b: a game in stages' stage on another season at `userId`'s mark there. */
export async function standingHere(leagueId: string, ready: LeagueState, userId: string): Promise<{ state: LeagueState; answers?: AnswerRow[] }> {
  try {
    const { state, rows } = await asItStands(leagueId, ready, undefined, { userId });
    return { state, answers: rows };
  } catch (e) {
    console.error(`[season-games] walk ${leagueId}:`, e);
    return { state: ready };
  }
}

/**
 * Your games on a season (with `couchId`, that couch's that you play), each with its ready state and your mark, in
 * the couch's order; and your season mark (guard.ts). Read by /games, /episodes and the reveal. One league's
 * unreadable state costs that game, not the show space (`unread`: those games, for a write that names them: catchUpRevealMany).
 * `ro`: the one game open read-only instead, as its couch sees it. `only`: just that one (a game's questions, answers.ts). `whole`: a
 * game they're behind on counted as it stands live (the final's push, which decides itself what each is told: results.ts resultForGame).
 */
export async function gamesHere(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  ro: ReadOnly | null = null,
  only?: string | ReadonlySet<string>,
  o: { over?: "skip"; moment?: Moment; whole?: boolean } = {}
): Promise<{ seen: number; here: GameHere[]; unread?: string[] }> {
  if (ro) return readOnlyHere(user, seasonId, ro);
  const listed = await listHere(user, seasonId, couchId, only);
  // E2: a game over as far as you've seen, left out before it's read in full (its state says so: overByMark). B3: only a game with an
  // end of its own (a span: a night's game, Episodes 4 to 6), never a season-long game or a stage: those are few, and Tonight's own-pace
  // plate (See how you finished), a game's stages and Play it again on the next season read them once they're over.
  const stages = new Set(listed.list.filter((g) => g.stageOf).map((g) => g.leagueId));
  const skip = (state: LeagueState, mark: number | null, id: string) => o.over === "skip" && !stages.has(id) && StateLogic.endEpisode(state) !== null && overByMark(state, mark) === true;
  const unread: string[] = [];
  const here = await readHere(user, listed, (state, mark, id) => !skip(state, mark, id), unread, o.moment, o.whole);
  return { seen: listed.seen, here, unread };
}

/** Your games on a season before any is read in full (E2: a read chooses which to read from these): the listing, your season mark,
 *  each one's seats and accounts (seatsIn) and stored state (read only: league-states.ts readStates). */
interface Listed {
  seen: number;
  list: Game[];
  seats: Awaited<ReturnType<typeof seatsIn>>;
  states: Map<string, LeagueState>;
  /** Where you're behind live on this season's games, on your own clock (places.ts momentsIn). */
  behind?: Moments;
}
/** A sports game at its own pace, which moves its seats on by itself as the next game starts (listHere). */
const movesItself = (state: LeagueState | undefined) => !!state && StateLogic.GhostLogic.ownPace(state) && StateLogic.GhostLogic.kicksOff(state);
/** One game by its id: its state, its seats, where you are and your mark on its season, asked for while it's being looked up, and what it will ask of its
 *  season as soon as its state says which. One after another, a week's picks opened after twelve trips to the database in a row, and one of them was saved
 *  after twenty (2026-12-24). Nothing here is waited for unless the game's yours. */
function readAhead(userId: string, seasonId: string, leagueId: string) {
  const states = readStates([leagueId]);
  const [seats, behind] = [seatsIn(userId, [leagueId]), momentsIn(userId)];
  // (Not where a look moves the seats on first: your mark's read after it.)
  const seen = states.then((m) => {
    const state = m.get(leagueId);
    if (!state) return null;
    airsAhead(state, seasonId);
    gamesAhead(state);
    return movesItself(state) ? null : seenThrough(userId, seasonId);
  });
  for (const p of [states, seats, behind, seen]) p.catch(() => {});
  return { states, seats, behind, seen };
}
async function listHere(user: SessionUser, seasonId: string, couchId: string | null, only?: string | ReadonlySet<string>): Promise<Listed> {
  const wanted = (id: string) => !only || (typeof only === "string" ? id === only : only.has(id));
  // A call (BACKLOG 308) is a moment of its game's watch along: never one of the season's games here (its page is the call's), but
  // still itself when asked for by its id (its card's answers: answers.ts gameHere).
  const early = typeof only === "string" ? readAhead(user.id, seasonId, only) : null;
  const list = (await games(user.id, couchId ? { couchIds: [couchId], seasonId, withSolo: true } : { mine: true, seasonId })).filter((g) => g.yourRole && (!g.liveCall || typeof only === "string") && wanted(g.leagueId));
  const ids = list.map((g) => g.leagueId);
  // A sports game at its own pace (docs/PLAN-sports-ready.md step 2.6) moves its seats on by itself as the next game starts, and its
  // seats catch up as its finals arrive: readied first, so the marks read below are where that left them, not a read behind.
  if (!list.length) return { seen: await seenThrough(user.id, seasonId), list, seats: { mine: new Map(), users: new Map(), marks: new Map() } as Listed["seats"], states: new Map() };
  const before = await (early?.states ?? readStates(ids));
  let moved = false;
  for (const [id, st] of before) {
    if (!movesItself(st)) continue;
    moved = true;
    await readyLeague(id, copyState(st)).catch((e) => console.error(`[season-games] league ${id}:`, e));
  }
  // None of them readied (every show's games, and most of a sport's): the states just read are the ones, not read and copied again.
  const still = moved ? null : early;
  const [marked, seats, states, behind] = await Promise.all([still ? still.seen : seenThrough(user.id, seasonId), still ? still.seats : seatsIn(user.id, ids), moved ? readStates(ids) : before, early ? early.behind : momentsIn(user.id)]);
  return { seen: marked ?? (await seenThrough(user.id, seasonId)), list, seats, states, behind: behind.get(seasonId) };
}
/** The listed games `keep` keeps (from the stored state and your mark there), each read in full: ready (league-read.ts) and walked.
 *  One whose read throws is left out, its id added to `unread`. */
async function readHere(
  user: SessionUser,
  listed: Listed,
  keep: (state: LeagueState, mark: number | null, leagueId: string) => boolean,
  unread?: string[],
  moment?: Moment,
  whole = false
): Promise<GameHere[]> {
  const { seen, list, states } = listed;
  const { mine, users, marks } = listed.seats;
  const behind = whole ? undefined : listed.behind;
  // Each game read side by side, in the listing's order (BACKLOG 475: one after another, each a few hundred ms on production).
  const read = await Promise.all(
    list.map(async (g): Promise<GameHere | null> => {
      const seat = mine.get(g.leagueId);
      const state = states.get(g.leagueId);
      if (!seat || !state || !keep(state, behindMark(state, markFor(state, seat, seen), behind), g.leagueId)) return null;
      try {
        // Once a request (request-once.ts): the screen's parts that read your games in full read each once.
        // Lane 6 part 18: a Squares game whose game you've shown reads as everything, its game counted as it goes (shownSquares).
        // Lane 6 part 59: showing scores, but watching the week's game behind live: at its own pace the week waits for them (heldWeek).
        // (Asked only of someone with a game of this season's to be behind on: five trips in a row for each such game of everyone else's.)
        const held = g.seasonId && seen === EVERYTHING && listed.behind ? await heldWeek(user.id, g.seasonId, state) : null;
        const shown = !liveFor(state, seat, seen) && (!!g.seasonId && (await shownSquares(user.id, g.seasonId, state, seat, seen)));
        // Lane 6 part 43: read at your moment behind live on its game (`moment`), when you may be (momentMark), its mark there.
        const atMark = moment && g.seasonId && held === null ? await momentMark(user.id, g.seasonId, state, seat, seen, moment) : undefined;
        // Lane 6 part 64: behind live on one of the season's games, a picks game waits for you, and a stats game counts it at your moment.
        const waits = !shown && behindMark(state, null, behind) !== null;
        const live = held === null && !waits && (shown || liveFor(state, seat, seen) || atMark !== undefined);
        const yours = live ? statsAt(state, behind) : undefined;
        const at: At | undefined = atMark !== undefined ? momentsWith(moment!.at, moment!.event, yours ?? null) : yours;
        const { ready, walked, answers } = await once(`here:${user.id}:${g.leagueId}:${live ? 1 : 0}${at !== undefined ? `@${momentsKey(at)}` : ""}`, async () => {
          const ready = await readyOnce(g.leagueId, state, { live, ...(at !== undefined ? { at } : {}) });
          return { ready, ...(await standingHere(g.leagueId, ready, user.id).then((r) => ({ walked: r.state, answers: r.answers }))) };
        });
        return {
          game: g,
          ref: refOf(g),
          state: held === null ? walked : StateLogic.GhostLogic.heldAt(walked, seat.playerId, held),
          playerId: seat.playerId,
          mark: held !== null ? held : shown ? null : atMark !== undefined ? atMark : behindMark(ready, markFor(ready, seat, seen), behind),
          userOf: (p) => users.get(g.leagueId)?.get(p) ?? null,
          marks: marks.get(g.leagueId),
          marked: seat.marked,
          ...(at !== undefined ? { at: momentsKey(at) } : {}),
          ...(answers ? { answers } : {}),
        };
      } catch (e) {
        console.error(`[season-games] league ${g.leagueId}:`, e);
        unread?.push(g.leagueId);
        return null;
      }
    })
  );
  return read.filter((h): h is GameHere => !!h);
}

/** How a couch game with no seat of yours is read: your mark, whether its games being played count, and where you're behind on one. */
async function watcherAt(userId: string, seasonId: string, state: LeagueState, seen: number): Promise<{ at?: Moments; mark: number | null; live: boolean }> {
  const behind = (await momentsIn(userId)).get(seasonId);
  const mark = behindMark(state, seen === EVERYTHING ? null : seen, behind);
  return { mark, live: mark === null, at: mark === null ? statsAt(state, behind) : undefined };
}

/** A couch game with no seat of yours in it, at your own mark. `page`: its own page, where a member who plays none of it reads what a player does. */
async function watchedHere(user: SessionUser, seasonId: string, g: Game, state: LeagueState, seen: number, users: Map<string, string> | undefined, page: boolean): Promise<GameHere> {
  const { at, mark, live } = await watcherAt(user.id, seasonId, state, seen);
  const ready = await readyOnce(g.leagueId, state, { live, ...(at ? { at } : {}) });
  const { state: walked, answers } = await standingHere(g.leagueId, ready, user.id);
  return { game: g, ref: refOf(g), state: walked, playerId: "", mark, userOf: (p) => users?.get(p) ?? null, readOnly: true, ...(page ? { watcher: true as const } : {}), ...(answers ? { answers } : {}) };
}

/** One of the couch's games, whoever on it is looking: yours as you play it, else as somebody watching it reads it, at your own mark (its settings: game-board.ts). Null where it isn't the
 *  couch's, or can't be read. */
export async function gameHere(user: SessionUser, seasonId: string, couchId: string, leagueId: string): Promise<GameHere | null> {
  const { seen, here } = await gamesHere(user, seasonId, couchId, null, leagueId);
  if (here[0]) return here[0];
  const g = (await games(user.id, { couchIds: [couchId], seasonId, withSolo: true })).find((x) => x.leagueId === leagueId);
  if (!g) return null;
  const [{ users }, states] = await Promise.all([seatsIn(user.id, [leagueId]), readStates([leagueId])]);
  const state = states.get(leagueId);
  return state ? watchedHere(user, seasonId, g, state, seen, users.get(leagueId), true) : null;
}

/** Head to head: every game of Episode `n` whole, yours first, for its page's arrows and anybody else's game. The league's read as its page's is (yours, or its couch's
 *  for somebody watching), and the games come out of that same read at your mark: who anybody starts stays out until it locks (game-view.ts matchupsAt). */
export async function matchups(user: SessionUser, seasonId: string, couchId: string | null, leagueId: string, n: number, ro: ReadOnly | null = null): Promise<MatchRead[]> {
  const h = ro || !couchId ? (await gamesHere(user, seasonId, couchId, ro, leagueId)).here[0] : await gameHere(user, seasonId, couchId, leagueId);
  if (!h || h.game.leagueId !== leagueId) throw new HttpError(404, "No such game");
  const memo: MarkMemo = new Map();
  const view = await viewWithCalls(user, seasonId, h, memo);
  // (Nobody's mark known: everybody's still theirs to change, so nothing's shown that could be.)
  const marks = await paceMarks(leagueId, h.state, undefined, memo).catch(() => undefined);
  return matchupsAt(h.state, h.readOnly ? null : h.playerId, h.mark, view, marks, n);
}

/** The game open read-only (read-only.ts), at your own mark: no seat, so no late joiner's week of yours either. */
async function readOnlyHere(user: SessionUser, seasonId: string, ro: ReadOnly): Promise<{ seen: number; here: GameHere[] }> {
  const [[g], seen] = await Promise.all([games(user.id, { leagueId: ro.leagueId, seasonId }), seenThrough(user.id, seasonId)]);
  if (!g) return { seen, here: [] };
  const [{ users }, states] = await Promise.all([seatsIn(user.id, [g.leagueId]), leagueStates([g.leagueId])]);
  const state = states.get(g.leagueId);
  if (!state) return { seen, here: [] };
  try {
    const { at, mark, live } = await watcherAt(user.id, seasonId, state, seen);
    const ready = await readyLeague(g.leagueId, state, { live, ...(at ? { at } : {}) });
    const { state: walked, answers } = await standingHere(g.leagueId, ready, user.id);
    return {
      seen,
      here: [{ game: g, ref: refOf(g), state: walked, playerId: "", mark, userOf: (p) => users.get(g.leagueId)?.get(p) ?? null, readOnly: true, ...(answers ? { answers } : {}) }],
    };
  } catch (e) {
    // As gamesHere: an unreadable state costs that game, not the show space (the Games tab says it can't be read).
    console.error(`[season-games] league ${g.leagueId}:`, e);
    return { seen, here: [] };
  }
}

/**
 * Your games on a season as you may see them (the Games tab). E2 (docs/PLAN-start-a-game-redo.md, "Short games at scale"):
 * `o.running`, only those not over as far as you've seen (the Games tab of Round 3's design, which holds what's on; the rest are the
 * archive's: seasonArchive). A game over for you reads without its sheet or the others' marks (nothing's open, nobody's waited on).
 */
export async function seasonGames(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  ro: ReadOnly | null = null,
  o: { running?: boolean; only?: ReadonlySet<string>; ahead?: boolean; moment?: Moment } = {}
): Promise<{ seenThrough: number | null; games: GameView[] }> {
  const { seen, out } = await seasonViews(user, seasonId, couchId, ro, o);
  // One game read alone can't say which others its reveal carries (the third review, finding 6: it said none): left out, as unknown.
  if (!ro && !o.only) await revealAlong(user, seasonId, out);
  return { seenThrough: Number.isFinite(seen) ? seen : null, games: out.map(({ view }) => view) };
}

/** seasonGames' reads, each game with what it was read from (revealAlong reads both; so does the cards' way, seasonGamesViaCards). */
async function seasonViews(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  ro: ReadOnly | null,
  o: { running?: boolean; only?: ReadonlySet<string>; ahead?: boolean; moment?: Moment }
): Promise<{ seen: number; out: { h: GameHere; view: GameView }[] }> {
  // `moment` (lane 6 part 43): one game alone, read at your moment behind live (momentMark), never with `ahead` or read-only.
  const moment = o.moment && o.only?.size === 1 && !o.ahead && !ro ? o.moment : undefined;
  const got = await gamesHere(user, seasonId, couchId, ro, o.only, { ...(o.running ? { over: "skip" as const } : {}), ...(moment ? { moment } : {}) });
  const seen = got.seen;
  // `ahead` (E3, BACKLOG 448; the user 2026-12-08): one game at your mark as always, its lineup the one open ahead of the week that's
  // locked for you, on the team as you've seen it (set without spoilers: gameView's aheadBlind). Never past your mark, never read-only.
  const here = o.ahead && o.only && !ro ? got.here.map((h) => ({ ...h, aheadBlind: true })) : got.here;
  // B3: the running read leaves out a finished game with an end of its own (the state can't always say: then its view does).
  const out = (await viewsOf(user, seasonId, here)).filter(({ h, view }) => !o.running || !view.over || view.to === null || !!h.game.stageOf);
  return { seen, out };
}

/**
 * A game you're catching up in, at your own pace or live (a late joiner's catch-up: the review of the final fixes, 2026-12-19): your
 * other games here that a reveal of its week carries with it (`catchUp.along`), by the rule revealAcrossGroup moves them by (late-join.ts
 * carriedTo: linked to it, in step, a team picked, the episode's results in), from where the reveal has you (lateMark). Its Reveal's ask
 * counts them (the second review, 2026-12-18: it counted every game of yours catching up on the episode, linked or not); a game linked
 * to none carries none ([]). A finished game the running read leaves out has nothing left to play there. `others`: the games it could
 * carry into, each read (by default the views' own; the cards' way adds the linked games it read today's way for it).
 */
async function revealAlong(user: SessionUser, seasonId: string, views: { h: GameHere; view: GameView }[], others: GameHere[] = views.map(({ h }) => h)): Promise<void> {
  const G = StateLogic.GhostLogic;
  if (!views.some(({ view }) => view.catchUp)) return;
  // Where the show has you, read once and only for a seat with no mark of its own in a game at its own pace (lateMarkOf).
  let show: Promise<number | null> | null = null;
  const showMark = () =>
    (show ??= pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [user.id, seasonId]).then((r) => r.rows[0]?.seen_through ?? null));
  const markOf = async (h: GameHere): Promise<number | null> => {
    const late = G.lateJoinOf(h.state, h.playerId);
    if (!late?.catchingUp || !Number.isInteger(late.startEpisode)) return null;
    const own = Number.isInteger(h.marked) || !G.ownPace(h.state);
    return lateMarkOf(h.state, late.startEpisode as number, h.marked, own ? null : await showMark());
  };
  for (const { h, view } of views) {
    if (!view.catchUp) continue;
    const along: string[] = [];
    const prev = h.game.groupId ? await markOf(h) : null;
    const n = view.catchUp.week;
    // Only a reveal the write takes: the episode after where it has you.
    if (prev !== null && n === prev + 1) {
      for (const o of others) {
        if (o.game.leagueId === h.game.leagueId || o.readOnly || o.game.groupId !== h.game.groupId) continue;
        if (carriedTo(o.state, o.playerId, o.marked, await markOf(o), prev, n, false) !== null) along.push(o.game.leagueId);
      }
    }
    view.catchUp.along = along;
  }
}

/** Each game's view, the people's marks read once for all of them (paceMarks, E2); one that can't be read costs only itself. */
async function viewsOf(user: SessionUser, seasonId: string, here: GameHere[], memo: MarkMemo = new Map()): Promise<{ h: GameHere; view: GameView }[]> {
  // Side by side, in the games' order (docs/PLAN-speed.md step 3: ten games one after another were forty of a Games read's sixty waits).
  const read = await Promise.all(
    here.map((h) =>
      viewWithCalls(user, seasonId, h, memo).then(
        // The view is the request's, every part's that asks for it; what a reveal of it carries (revealAlong) is written on this read's own.
        (view) => ({ h, view: view.catchUp ? { ...view, catchUp: { ...view.catchUp } } : view }),
        (e) => {
          console.error(`[season-games] league ${h.game.leagueId}:`, e);
          return null;
        }
      )
    )
  );
  return read.filter((x) => x !== null);
}

/** One finished game, kept small for the archive (E2): its name and kind, the episodes it ran, who won it and your place, as far as
 *  you've seen (only a game over by your mark is in it). */
export interface ArchivedGame {
  leagueId: string;
  name: string;
  gameName: string;
  /** What kind of game it is, by its name (spans.ts kindOf): the archive's chips and its row's label. */
  kind: string;
  from: number | null;
  /** Its span's last episode, or null: to the season's end. */
  to: number | null;
  /** The episode it ended (where it was won, or its span's or the season's last): the archive's order, and its `before` cursor. */
  ended: number;
  players: number;
  /** Who won it (ties share it): their names, faces (a user's id, else the seat's) and whether one is you or a computer player. */
  winners: { name: string; you: boolean; id: string; bot: boolean }[];
  /** Everyone level at the end (nobody won outright), and whether nobody scored at all (Round 3: "Nobody scored", never a win). */
  level: boolean;
  nobody: boolean;
  /** How it was won, where something says more than the winner's name (modules.ts glanceHow: "won by 6 points", "reached 50 first",
   *  "won · last one standing"), and a game won or lost together said whole ("The couch won with 1 life left"). Null: nothing does. */
  wonBy: string | null;
  wonTogether: string | null;
  /** Your place and total, or null when you didn't play it (read-only). */
  you: { rank: string; place: number; total: number } | null;
}

type How = Pick<ArchivedGame, "wonBy" | "wonTogether"> & { /** What whoever shared it was level on ("level on 52 points"). */ levelOn: string | null };
/** How a finished game was won, one won together said whole, and what a shared one was level on: from its view, or as its card kept them. `away`: put away
 *  before its end, and over where it stood. A game whose words can't be made is still a finished game, only without them. */
function howWon(g: GameView, away = false): How {
  const kept = g as GameView & Partial<How>;
  if (kept.wonBy !== undefined) return { wonBy: kept.wonBy, wonTogether: kept.wonTogether ?? null, levelOn: kept.levelOn ?? null };
  if ((!g.over && !away) || !g.page) return { wonBy: null, wonTogether: null, levelOn: null };
  try {
    const gl = glanceOf(g);
    const { how, together: wonTogether } = glanceEnd(gl, g);
    const top = gl.byPlace.filter((p) => p.place === 1);
    const level = top.length > 1 && gl.design.value === "total" && !g.teams?.set && !g.coop && top[0].value;
    return { wonBy: how, wonTogether, levelOn: level ? `level on ${amountOf(top[0].value, g.page.facts.bank != null ? "bank" : "points")}` : null };
  } catch (e) {
    console.error(`[season-games] how league ${g.leagueId} was won:`, e);
    return { wonBy: null, wonTogether: null, levelOn: null };
  }
}

/** A finished game kept small (the archive's row, the reveal's night beat): from its view at your mark. */
export function archivedOf(g: GameView, ended: number): ArchivedGame {
  const top = g.table.filter((r) => r.place === 1);
  const mine = g.table.find((r) => r.you);
  // In the order its card's come back in, so the archive reads the same byte for byte either way (cards-misses.js).
  const { wonBy, wonTogether } = howWon(g);
  return {
    leagueId: g.leagueId,
    name: g.name,
    gameName: g.gameName,
    kind: kindOf(g.name),
    from: g.from,
    to: g.to,
    ended,
    players: g.players,
    winners: top.map((r) => ({ name: r.name, you: r.you, id: r.userId ?? r.playerId, bot: !!r.bot })),
    level: g.table.length > 1 && top.length === g.table.length,
    nobody: nobodyScored(g.table.map((r) => ({ place: r.place, scored: !!r.total || !!r.record?.wins }))),
    wonBy,
    wonTogether,
    you: mine ? { rank: mine.rank, place: mine.place, total: mine.total } : null,
  };
}

/**
 * The archive (E2; Round 3's design shows it: B3): your games on a season that are over as far as you've seen, newest first (by the
 * episode each ended), a page at a time: `before` an episode (the last page's oldest `to`), `limit` of them (20 by default, 50 at
 * most; a page ends on a whole episode, so it can hold a few more), and whether there are more. Spoiler-safe as the Games tab is: each read at your mark, so a game whose end you haven't seen
 * isn't in it yet (it's on the Games tab, running for you). Each read in full and kept small here: a finished game costs about 10 ms
 * (no sheet, no marks), so nothing is stored for it (the plan's E2 notes why).
 */
export type Archive = { seenThrough: number | null; games: ArchivedGame[]; more: boolean; next: number | null; /** Who's won each of them, whole (whos-won.ts). */ won?: Won };
export type ArchiveAsk = { before?: number | null; limit?: number; record?: boolean };

export async function seasonArchive(user: SessionUser, seasonId: string, couchId: string | null, o: ArchiveAsk = {}): Promise<Archive> {
  return archiveFrom(todaySource(user, seasonId, await listHere(user, seasonId, couchId)), o);
}

/** What the archive reads of your games on a season: the listing, your season mark, each game's word on whether it's over as far as
 *  you've seen (from its state as stored: overByMark, endedOf) and, for those it asks, each one read in full (in the listing's order). */
interface ArchiveSource {
  seasonId: string;
  seen: number;
  list: Game[];
  /** Whether a game is over at your mark from its stored state, and where it ended; undefined for one you've no seat in or no state of. */
  said(leagueId: string): { over: boolean | null; ended: number } | undefined;
  /** These games read in full, in the listing's order: each one's view and where its walked state ended. One that can't be read isn't. */
  views(ids: ReadonlySet<string>): Promise<{ id: string; view: GameView; ended: number }[]>;
}

/** Two listings as one (listHere's: the second's season mark, read after the first's), in `order`'s order (the listing both came from). */
function joined(a: Listed, b: Listed, order: Game[]): Listed {
  const listed = new Map([...a.list, ...b.list].map((g) => [g.leagueId, g]));
  return {
    seen: b.seen,
    list: order.flatMap((g) => listed.get(g.leagueId) ?? []),
    seats: {
      mine: new Map([...a.seats.mine, ...b.seats.mine]),
      users: new Map([...a.seats.users, ...b.seats.users]),
      marks: new Map([...a.seats.marks, ...b.seats.marks]),
    },
    states: new Map([...a.states, ...b.states]),
    behind: b.behind,
  };
}

/** The archive's source read today's way, from your games listed (listHere). One marks memo across its views (the review, B3: each
 *  account's mark read once). */
function todaySource(user: SessionUser, seasonId: string, listed: Listed): ArchiveSource {
  const memo: MarkMemo = new Map();
  return {
    seasonId,
    seen: listed.seen,
    list: listed.list,
    said: (id) => {
      const seat = listed.seats.mine.get(id);
      const state = listed.states.get(id);
      return seat && state ? { over: overByMark(state, behindMark(state, markFor(state, seat, listed.seen), listed.behind)), ended: endedOf(state) } : undefined;
    },
    views: async (ids) =>
      (await viewsOf(user, seasonId, await readHere(user, listed, (_s, _m, id) => ids.has(id)), memo)).map(({ h, view }) => ({ id: h.game.leagueId, view, ended: endedOf(h.state) })),
  };
}

async function archiveFrom(src: ArchiveSource, o: ArchiveAsk): Promise<Archive> {
  const limit = Math.max(1, Math.min(50, Number.isInteger(o.limit) ? (o.limit as number) : 20));
  const { seen, list } = src;
  const nameOf = new Map(src.list.map((g) => [g.leagueId, g.name]));
  // Which games are over for you, and where each ended, from their states (overByMark); those the state can't settle read in full.
  const over: { id: string; name: string; ended: number; view?: GameView }[] = [];
  const unsure = new Set<string>();
  // Put away before its end: over where it stood, for whoever has seen that far (couch-hub.ts counts it so; it has no page of results here).
  const away = new Map<string, number>();
  for (const g of list) {
    const said = src.said(g.leagueId);
    if (!said) continue;
    if (said.over === true) over.push({ id: g.leagueId, name: g.name, ended: said.ended });
    else if (said.over === null) unsure.add(g.leagueId);
    else if (g.archived && said.ended > 0) away.set(g.leagueId, said.ended);
  }
  if (unsure.size) {
    for (const { id, view, ended } of await src.views(unsure)) {
      if (view.over) over.push({ id, name: nameOf.get(id) ?? "", ended, view });
    }
  }
  const page0 = over.filter((x) => o.before == null || x.ended < o.before).sort((a, b) => b.ended - a.ended || a.name.localeCompare(b.name));
  // A page ends on a whole episode (its last episode's other games come with it), so the next page's `before` misses none.
  let n = Math.min(limit, page0.length);
  while (n < page0.length && page0[n].ended === page0[n - 1].ended) n++;
  const page = page0.slice(0, n);
  const toRead = new Set(page.filter((x) => !x.view).map((x) => x.id));
  const read = toRead.size ? await src.views(toRead) : [];
  const viewOf = new Map<string, GameView>([...page.filter((x) => x.view).map((x) => [x.id, x.view as GameView] as const), ...read.map(({ id, view }) => [id, view] as const)]);
  const games: ArchivedGame[] = [];
  for (const x of page) {
    const g = viewOf.get(x.id);
    if (!g || !g.over) continue;
    games.push(archivedOf(g, x.ended));
  }
  const out: Archive = {
    seenThrough: Number.isFinite(seen) ? seen : null,
    games,
    more: page0.length > n,
    // The next page's `before`: the page's oldest episode, whether or not each of its games could be read (the review, B3).
    next: page0.length > n && n > 0 ? page0[n - 1].ended : null,
  };
  // Who's won each of them (the archive's first page asks): every game over for you, read in full, as Who's won counts a couch's (whos-won.ts).
  if (o.record) {
    const rest = new Set([...over.filter((x) => !viewOf.has(x.id) && !x.view).map((x) => x.id), ...away.keys()]);
    const [more, headers, schedules] = await Promise.all([rest.size ? src.views(rest) : [], seasonHeaders([src.seasonId]), seasonSchedules([src.seasonId])]);
    const all = new Map<string, GameView>([...viewOf, ...over.filter((x) => x.view).map((x) => [x.id, x.view as GameView] as const), ...more.map(({ id, view }) => [id, view] as const)]);
    const header = headers.get(src.seasonId);
    const listed = new Map(list.map((g) => [g.leagueId, g]));
    const airs = new Map((schedules.get(src.seasonId)?.episodes ?? []).map((e) => [e.number, e.airAt]));
    const w = showWords(header?.show.terms);
    const part = { singular: w.episode.toLowerCase(), plural: w.episodes.toLowerCase() };
    const people = new Map<string, string>();
    const said = [...over, ...[...away].map(([id, ended]) => ({ id, ended }))].flatMap(({ id, ended }) => {
      const g = all.get(id);
      const here = listed.get(id);
      if (!g || !here || !header || !g.you || g.table.length < 2 || (away.has(id) ? g.through < ended : !g.over)) return [];
      for (const r of g.table) if (r.userId && !r.left) people.set(r.userId, r.name);
      const how = howWon(g, away.has(id));
      return [wonInOfView({ ...g, wonBy: how.wonBy ?? how.levelOn } as WonView, header, { ended, airAt: airs.get(ended) ?? null, madeAt: here.madeAt, what: here.on?.what, span: here.span ? spanName(here.span.from, here.span.to, part) : null })];
    });
    out.won = wonOf(said, [...people].map(([userId, name]) => ({ userId, name })));
  }
  return out;
}

/**
 * The couch's games here that you don't play (the castaway sheet's In the couch's games: the user, 2026-11-17, "couch games that
 * are still active"), each read only at your own mark as the desk's read-only view reads one (readOnlyHere), and only while it's
 * on: not archived, not over by your mark. Asked for by the sheet alone (`?others=1`), so Tonight, the Games tab and every move
 * stay about your own games.
 */
export async function couchOthers(user: SessionUser, seasonId: string, couchId: string, opts: { only?: string; over?: boolean } = {}): Promise<{ games: GameView[] }> {
  const [list, seen] = await Promise.all([games(user.id, { couchIds: [couchId], seasonId }), seenThrough(user.id, seasonId)]);
  // `only`: one couch game's page, for a member who plays none of it (show games slice 3, BACKLOG 319): a watcher's read, kept once over,
  // and once archived (lane 1 part 5: the look-in, never Join).
  const theirs = list.filter((g) => !g.yourRole && (!g.archived || !!opts.only) && !g.solo && !g.liveCall && (!opts.only || g.leagueId === opts.only));
  if (!theirs.length) return { games: [] };
  const ids = theirs.map((g) => g.leagueId);
  const [{ users }, states] = await Promise.all([seatsIn(user.id, ids), leagueStates(ids)]);
  const out: GameView[] = [];
  const memo: MarkMemo = new Map();
  for (const g of theirs) {
    const state = states.get(g.leagueId);
    if (!state) continue;
    try {
      const view = await viewWithCalls(user, seasonId, await watchedHere(user, seasonId, g, state, seen, users.get(g.leagueId), !!opts.only), memo);
      // `over`: Tonight's board keeps a game that ended until it's archived (BACKLOG 576 (f): a watcher sees who won, as a player does).
      if (opts.only || opts.over || !view.over) out.push(view);
    } catch (e) {
      console.error(`[season-games] couch game ${g.leagueId}:`, e);
    }
  }
  return { games: out };
}

/** A season's default for a moment its show adds mid-season (db/rulebooks.js defaultNewMoments: its format, its seasons here), read
 *  once a season for ten minutes: every game's view on a busy season asks it. */
const NEW_MOMENTS = new Map<string, { at: number; rule: Promise<"start" | "next"> }>();
export function showNewMoments(seasonId: string): Promise<"start" | "next"> {
  const had = NEW_MOMENTS.get(seasonId);
  if (had && Date.now() - had.at < 600_000) return had.rule;
  const rule = (defaultNewMoments(pool, seasonId) as Promise<"start" | "next">).catch(() => "next" as const);
  NEW_MOMENTS.set(seasonId, { at: Date.now(), rule });
  return rule;
}

/** The same read now, for a card's making (gamesCard, which passes readViewWithCalls its `caught`): a card is kept on versions that move
 *  when this default does (0482's cards_show_seasons on a season added or taken, 0480's on a show's format), and ten minutes of an older
 *  answer would outlive them, up to six hours on a running game's card and for good on a finished one's (the release review's finding
 *  1). What it reads is remembered for today's reads too, so the two say the same; one it can't read is caught (the card isn't kept). */
async function freshNewMoments(seasonId: string, caught: () => void): Promise<"start" | "next"> {
  try {
    const rule = (await defaultNewMoments(pool, seasonId)) as "start" | "next";
    NEW_MOMENTS.set(seasonId, { at: Date.now(), rule: Promise.resolve(rule) });
    return rule;
  } catch (e) {
    console.error(`[season-games] new moments ${seasonId}:`, e);
    caught();
    return "next";
  }
}

/** One of your games as you may see it, with the calls or bingo cards it reads (step 12: a pool's Who goes home?, Weekly Calls,
 *  Weekly Bingo), or a game of questions' answers (step A4). */
export function viewWithCalls(user: SessionUser, seasonId: string, h: GameHere, memo?: MarkMemo): Promise<GameView> {
  // Once a request (request-once.ts): Tonight's parts each ask for your games' views.
  const key = `view:${user.id}:${seasonId}:${h.game.leagueId}:${h.playerId}:${h.mark ?? "all"}:${h.aheadBlind ? 1 : 0}:${h.readOnly ? 1 : 0}${h.at !== undefined ? `@${h.at}` : ""}`;
  return once(key, () => readViewWithCalls(user, seasonId, h, memo));
}

async function readViewWithCalls(user: SessionUser, seasonId: string, h: GameHere, memo?: MarkMemo, caught?: () => void): Promise<GameView> {
  // Read-only: the couch's calls and lines, and no card, call or sheet of yours (none is dealt).
  const o = { state: h.state, couchId: h.game.couchId, seasonId, playerId: h.readOnly ? null : h.playerId, userId: user.id, mark: h.mark, userOf: h.userOf };
  // Step R1 part 2: which it reads is in the game's pieces (how it scores: its answers, bingo lines or the show's calls).
  const pieces = StateLogic.piecesOf(h.state);
  // A game of questions (step A4) ranks by its answers' points, graded at your mark (answer-points.ts); its answers are
  // read once for its table and its sheet. Step C2 part 4c: a draft's own questions, graded the same way, a line of its table.
  const asks = keepsAnswers(h.state);
  const rows = asks ? (h.answers ?? (await storedAnswers(h.game.leagueId).catch(() => undefined))) : undefined;
  const calls = await (asks ? leagueAnswers({ ...o, leagueId: h.game.leagueId, rows }) : pieces.hasBingo ? leagueBingo(o) : leagueCalls(o)).catch((e) => {
    console.error(`[season-games] calls ${h.game.leagueId}:`, e);
    caught?.();
    return null;
  });
  // Anyone playing it at their own pace (docs/PLAN-own-pace-games.md): their marks, for whoever the couch is waiting on; a game over
  // for you too (someone else's late move can still change it: lateWaiting). Each account's read once across a read (memo, E2).
  const marks = await paceMarks(h.game.leagueId, h.state, undefined, memo).catch(() => {
    caught?.();
    return new Map<string, number>();
  });
  // How it plays says when a moment the show adds counts (BACKLOG 243): the game's choice, else the show's default (read now for a card).
  const ref = h.state.settings.rulebook && !h.state.settings.newMoments ? { ...h.ref, newMoments: await (caught ? freshNewMoments(seasonId, caught) : showNewMoments(seasonId)) } : h.ref;
  const view = gameView(ref, h.state, h.readOnly ? null : h.playerId, h.mark, h.userOf, calls ?? undefined, { marks, watcher: !!h.watcher, aheadBlind: !!h.aheadBlind });
  // A game at your own pace: where the others are, for its plate and its reveal button, and the season's last episode
  // (docs/PLAN-own-pace-games.md).
  if (!h.readOnly && StateLogic.GhostLogic.ownPace(h.state)) {
    const G = StateLogic.GhostLogic;
    const start = G.lateJoinOf(h.state, h.playerId)?.startEpisode;
    const pool = G.needsTeam(h.state, h.playerId) && Number.isInteger(start) ? inOrder(h.state, G.draftPool(h.state, start as number, !G.sharedJoin(h.state))) : null;
    const draft = G.draftsTogether(h.state) && !G.draftDone(h.state) ? (StateLogic.DraftLogic.isStarted(h.state) ? "live" : "waiting") : null;
    const kind = draft ? draftKindOf(h.state) : null;
    view.pace = {
      others: othersIn(h.state, h.playerId, h.marks),
      last: Math.max(0, ...h.state.episodes.map((e) => e.number)),
      team: pool ? { need: Math.min(G.teamSize(h.state), pool.length), pool, captain: StateLogic.ActiveRosterLogic.captainTimes(h.state) || null, ...teamBudget(h.state, start as number, pool) } : null,
      draft,
      ...(draft ? { by: kind === "draw" ? "hat" : kind === "auction" ? "bids" : "turns" } : {}),
      ...(kind === "auction" ? { yours: StateLogic.AuctionLogic.hasLocked(h.state, h.playerId) } : {}),
    };
  }
  // A game that starts when a phase does (step A3 of docs/PLAN-start-a-game-gpt.md): the phase by name, from its rulebook.
  const phase = StateLogic.startPhase(h.state);
  if (phase) view.phase = (await leaguePhases(pool, h.game.leagueId, seasonId, undefined, h.mark ?? Infinity)).find((p) => p.id === phase)?.name ?? "a later part of the season";
  // The number that leads a pick or a lineup (docs/PLAN-player-stats.md 1.3): from the spec and the game's rulebook, the server's choice.
  if (!h.readOnly && ((view.pick && view.pick.open) || view.lineup))
    view.lead = await moveLead(h.game.leagueId, h.state, view.name, h.mark ?? Infinity).catch(() => {
      caught?.();
      return null;
    });
  // A sheet of questions to answer now (step A4 part 2): a game of questions', or a draft's finale predictions (answers.ts), or
  // (step C2 part 4c) its own questions. None once it's over as far as you've seen (nothing's open: sheetOf says null; E2).
  if (!h.readOnly && !view.over && (asks || StateLogic.finaleOfGame(h.state))) {
    view.sheet = await sheetOf(user, seasonId, h, undefined, rows).catch((e) => {
      console.error(`[season-games] sheet ${h.game.leagueId}:`, e);
      caught?.();
      return null;
    });
    // Round 3's night row: who has answered this episode's questions (a seat with any answer for it), never what they answered.
    const ep = view.sheet?.episode ?? (view.from !== null && view.from === view.to ? view.from : null);
    if (rows && ep != null) view.sheetIn = [...new Set(rows.filter((r) => r.episode === ep).map((r) => r.playerId))];
  }
  // Lane 5, C13: a game of season calls only (every question asked once): your own calls by question, for its lead before a point
  // ("Your winner: Sharonda · still in"). Yours only; everyone's show on Calls after the lock, from the answers read.
  const qs = view.page?.questions ?? [];
  if (rows && h.playerId && qs.length && qs.every((q) => q.section === "once"))
    view.calls = Object.fromEntries(rows.filter((r) => r.playerId === h.playerId && r.episode === 0).map((r) => [r.question, r.answer]));
  // Who the couch picked to win, for a watcher's plate ("Sharonda and Mike picked to win · 2 each"), once this viewer has seen the episode
  // that locks that very call: "Seal your winner" can change until the finale, so its count is a secret till then (season-picks.ts).
  const winQ = qs.length && qs.every((q) => q.section === "once") ? qs.find((q) => q.control === "person" && q.pick <= 1 && /\bwin/i.test(q.ask)) : null;
  if (rows && winQ && view.through >= Math.max(1, view.from ?? 1)) {
    const finale = finaleEpisode((await seasonSchedules([seasonId])).get(seasonId))?.number ?? null;
    const picked = seasonPicks({ state: h.state, question: winQ.id, through: view.through, finale, rows, nameOf: (id) => view.cast.find((c) => c.id === id)?.name ?? "Someone" });
    if (picked) view.winners = picked;
  }
  return view;
}

/** What a team to pick has to spend, and what each of `pool` costs then: the prices as they stood before `start`, by the check the pick is held to
 *  (GhostLogic.teamAt). Nothing for a game that prices nobody. */
function teamBudget(state: LeagueState, start: number, pool: string[]): { budget?: { total: number; price: Record<string, number> } } {
  if (!StateLogic.BudgetLogic.priced(state)) return {};
  const then = StateLogic.SpoilerLogic.viewThrough(state, Math.max(0, start - 1));
  const total = StateLogic.BudgetLogic.cap(then);
  if (total === null) return {};
  const prices = StateLogic.PriceLogic.prices(then);
  return { budget: { total, price: Object.fromEntries(pool.map((id) => [id, prices.get(id) ?? 0])) } };
}

function refOf(g: Game): GameRefIn {
  return { leagueId: g.leagueId, name: g.name, gameType: g.gameType, gameName: g.gameName, yourRole: g.yourRole, solo: g.solo, archived: g.archived, ownPace: g.ownPace, stageOf: g.stageOf, runnerIds: g.runnerIds };
}

// The Games tab and the archive through cards (docs/PLAN-settle-once.md step 3, "the Games tab and the archive"; CARDS_GAMES): a card's
// `games` part (cards.ts HomeList) keeps what their reads take of a game at a seat and mark, and its whole view goes in the card's own
// column (game_cards.view), without the listing's fields: the read puts them back in front, in refOf's order, so the answer is today's
// byte for byte. A game read today's way, the card saying so or the read: anyone at their own pace, in stages, Weekly Calls, Weekly
// Bingo or a pool settled by calls, a part that failed; a seat you share whose first account isn't you (the view's sheet, trivia plays
// and faces are its first account's); a game with no card. Today's way is today's code (gamesHere with `only` set to those games).

/** What the Games tab and the archive take of a game at one seat and mark, besides its view (cards.ts HomeList `games`). */
export interface GamesPart {
  /** Read today's way, never from the card: "pace", a game at its own pace (its view waits on the others' marks, which move only their
   *  own person: BACKLOG 508; and the listing readies a sport's such game before it reads your mark); "stages", a game in
   *  stages (its stages' games); "calls", Weekly Calls, Weekly Bingo or a pool settled by calls (settled by what the couch says: BACKLOG
   *  507); "failed", making it failed (logged): read today's way, as if it had no card. */
  today: "pace" | "stages" | "calls" | "failed" | null;
  /** The listing's fields the view was made with (the name leads a move, a public pool's table is its top, who runs it names the draft's
   *  wait): the read reads the game today's way where its listing says otherwise. */
  made: { name: string; solo: GameRefIn["solo"]; runnerIds: string[] } | null;
  /** From the state as stored, at the card's mark: whether it's over (overByMark), whether it has a span, where it ended (endedOf). */
  over: boolean | null;
  span: boolean;
  ended: number;
  /** What the running filter and the archive read of the view, kept small. */
  seen: SeenView | null;
  /** Who a live game's view says it's waiting on (gameView's `waiting`: a seat behind the latest aired episode with no move for it), the
   *  one place the others' marks reach it (their spoiler settings and the games they've shown move only their own person): each seat
   *  that could be, with that episode (`could`: as if everyone were behind), and those that were (`were`). The Games tab's read checks
   *  each one's mark says the same (cardsHere), else reads the game today's way. */
  waits: { could: [string, number][]; were: string[] } | null;
}

/** A game's view as the running filter, the archive's rows and its record read it (archivedOf, seasonArchive's record), and where its
 *  walked state ended. */
export interface SeenView {
  over: boolean;
  from: number | null;
  to: number | null;
  through: number;
  players: number;
  ended: number;
  table: { place: number; rank: string; total: number; you: boolean; name: string; userId: string | null; playerId: string; bot: boolean; wins: number; left?: true; side?: { id: string; place: number; points: number } }[];
  you: { rank: string; place: number; total: number } | null;
  coop?: { result: "won" | "lost" | null };
  /** How it was won (howWon's), once it's over or put away. */
  wonBy: string | null;
  wonTogether: string | null;
  levelOn: string | null;
}

/** Why a game is read today's way on the Games tab and the archive, from its state (GamesPart `today`); null: it's carded. */
function gamesToday(state: LeagueState): GamesPart["today"] {
  const G = StateLogic.GhostLogic;
  const pieces = StateLogic.piecesOf(state);
  if (G.ownPace(state)) return "pace";
  if (StateLogic.StageLogic.on(state)) return "stages";
  // viewWithCalls' calls: a game of questions' answers; else bingo's, or the show's calls (Weekly Calls, or a pool settled by them).
  if (!keepsAnswers(state) && (pieces.hasBingo || pieces.hasCalls || StateLogic.pickEmCallsOn(state))) return "calls";
  return null;
}

/** The listing's fields (refOf's), which a card's view leaves out and the read puts back in front. */
const REF_KEYS = new Set(Object.keys(refOf({} as Game)));

/**
 * A card's part for the Games tab and the archive (cards.ts homeList), for one seat at one mark (null: everything): from the state as
 * stored (`state`; where the card's making settled it, `was`, the state today's read finds, and then `caught`), and the view their read
 * makes (readViewWithCalls) of the game readied and walked (`ready`, shared with the sports results' part), with the listing's fields
 * placeholders but those it reads (its name, solo and who runs it, as the listing has them), for the seat's first account (`holders`, in
 * seatsIn's order: its sheet, its trivia plays, its face on the table). The view goes back as its JSON without the listing's fields.
 */
export async function gamesCard(
  leagueId: string,
  state: LeagueState,
  seat: string,
  mark: number | null,
  o: {
    seasonId: string | null;
    couchId: string | null;
    name: string;
    solo: GameRefIn["solo"];
    runnerIds: string[];
    holders: Record<string, string[]>;
    ready: () => Promise<{ state: LeagueState; answers?: AnswerRow[] }>;
    was?: { state: LeagueState; mark: number | null };
  }
): Promise<{ part: GamesPart; view: string | null; caught: boolean }> {
  let caught = false;
  const storedOf = (s: LeagueState, m: number | null) => ({ over: overByMark(s, m), span: StateLogic.endEpisode(s) !== null, ended: endedOf(s) });
  let stored = storedOf(state, mark);
  if (o.was) {
    const w = storedOf(o.was.state, o.was.mark);
    if (w.over !== stored.over || w.span !== stored.span || w.ended !== stored.ended) {
      stored = w;
      caught = true;
    }
  }
  const holder = o.holders[seat]?.[0];
  const today = gamesToday(state) ?? (o.seasonId && holder ? null : "failed");
  if (today) return { part: { today, made: null, ...stored, seen: null, waits: null }, view: null, caught };
  let walked: { state: LeagueState; answers?: AnswerRow[] };
  try {
    walked = await o.ready();
  } catch (e) {
    console.error(`[season-games] league ${leagueId}:`, e);
    return { part: { today: "failed", made: null, ...stored, seen: null, waits: null }, view: null, caught: true };
  }
  const made = { name: o.name, solo: o.solo, runnerIds: o.runnerIds };
  const ref: GameRefIn = { leagueId, name: o.name, gameType: "", gameName: "", yourRole: null, solo: o.solo, runnerIds: o.runnerIds };
  const h: GameHere = {
    game: { leagueId, couchId: o.couchId, name: o.name } as Game,
    ref,
    state: walked.state,
    playerId: seat,
    mark,
    userOf: (p) => o.holders[p]?.[0] ?? null,
    ...(walked.answers ? { answers: walked.answers } : {}),
  };
  const view = await readViewWithCalls({ id: holder } as SessionUser, o.seasonId as string, h, undefined, () => (caught = true));
  // Who it could be waiting on: lateWaiting as gameView asks it, with every seat behind (a later mark only closes a seat's window).
  const behind = new Map((walked.state.players ?? []).map((p) => [p.id, -1]));
  const could = StateLogic.GhostLogic.lateWaiting(walked.state, behind, Date.now()).map((w: { playerId: string; episode: number }) => [w.playerId, w.episode] as [string, number]);
  const waits = { could, were: (view.waiting ?? []).map((w) => w.playerId) };
  const seen: SeenView = {
    over: view.over,
    from: view.from,
    to: view.to,
    through: view.through,
    players: view.players,
    ended: endedOf(walked.state),
    table: view.table.map((r) => ({ place: r.place, rank: r.rank, total: r.total, you: r.you, name: r.name, userId: r.userId ?? null, playerId: r.playerId, bot: !!r.bot, wins: r.record?.wins ?? 0, ...(r.left ? { left: true as const } : {}), ...(r.side ? { side: { id: r.side.id, place: r.side.place, points: r.side.points } } : {}) })),
    you: view.you ? { rank: view.you.rank, place: view.you.place, total: view.you.total } : null,
    ...(view.coop ? { coop: { result: view.coop.result ?? null } } : {}),
    ...howWon(view, !!walked.state.settings.archivedAt),
  };
  const rest = Object.fromEntries(Object.entries(view).filter(([k]) => !REF_KEYS.has(k)));
  return { part: { today: null, made, ...stored, seen, waits }, view: JSON.stringify(rest), caught };
}

/** How the Games tab or the archive reads cards: `readOnly` for an admin looking as someone (cards.ts Reading), and `where`, filled with
 *  each game's card as the shadow's log names it ("game=… seat=… mark=…"). */
export interface GamesVia {
  readOnly?: boolean;
  where?: Map<string, string>;
}

/** A game served from its card: its mark, its part, and its view (the Games tab's and a game's page's, from the card's column). */
interface Carded {
  mark: number;
  part: GamesPart & { seen: SeenView };
  view: Record<string, unknown> | null;
}

/** Your games on a season as the Games tab, the archive and the episodes read list them (listHere's: a call left out), and those at their
 *  own pace (`paced`: read today's way, never from a card). `only`: just those (a game's page). */
export async function listedOnly(user: SessionUser, seasonId: string, couchId: string | null, only?: ReadonlySet<string>): Promise<{ list: Game[]; paced: Set<string> }> {
  const [all, behind] = await Promise.all([games(user.id, couchId ? { couchIds: [couchId], seasonId, withSolo: true } : { mine: true, seasonId }), momentsIn(user.id)]);
  const list = all.filter((g) => g.yourRole && !g.liveCall && (!only || only.has(g.leagueId)));
  // Lane 6 part 64: behind live on one of the season's games, a card says it as it stands live: every game here is read at your moment.
  const yours = behind.has(seasonId);
  return { list, paced: new Set(list.filter((g) => yours || g.ownPace).map((g) => g.leagueId)) };
}

/** Your seat in each of these games (seatsIn's: the last of yours), your season mark (kept marks: marks.ts, as the hub's), and the cards
 *  to ask for, each at the seat's own mark (markFor's). */
export async function wantsHere(user: SessionUser, seasonId: string, list: Game[], via: GamesVia): Promise<{ seat: Map<string, Seat>; seen: number; wants: Want[] }> {
  const ids = list.map((g) => g.leagueId);
  const [seated, marks] = await Promise.all([
    ids.length
      ? pool.query("SELECT league_id, player_id, results_seen_through FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 ORDER BY seat_slot, created_at", [ids, user.id])
      : { rows: [] },
    seasonMarks(user.id, [seasonId], seasonSchedules([seasonId]), { readOnly: via.readOnly }),
  ]);
  const seat = new Map<string, Seat>();
  for (const r of seated.rows) if (r.player_id) seat.set(r.league_id, { playerId: r.player_id, marked: r.results_seen_through });
  const seen = marks.get(seasonId) ?? 0;
  const wants = list
    .filter((g) => seat.has(g.leagueId))
    .map((g) => {
      const mine = seat.get(g.leagueId)!;
      return { leagueId: g.leagueId, seat: mine.playerId, markOf: (lj: HomeList["lj"]) => markOver(lj && { catchingUp: lj.catchingUp, startEpisode: lj.start }, mine, seen) ?? ALL };
    });
  return { seat, seen, wants };
}

/** These games' cards for you, at your marks (wantsHere), and which of them is served from its card (the rest read today's way). */
async function cardsHere(user: SessionUser, seasonId: string, list: Game[], via: GamesVia, screen: "games" | "archive" | "page") {
  const { seat, seen, wants } = await wantsHere(user, seasonId, list, via);
  const cards = await (screen === "games" ? gamesCards : screen === "page" ? pageCards : archiveCards)(wants, { readOnly: via.readOnly });
  const viewed = screen !== "archive";
  const carded = new Map<string, Carded>();
  for (const g of list) {
    const mine = seat.get(g.leagueId);
    const c = mine ? cards.get(`${g.leagueId}|${mine.playerId}`) : undefined;
    const p = c?.list.games;
    if (!mine || !c || !p || p.today || !p.made || !p.seen) continue;
    // A seat you share whose first account isn't you: its view is theirs.
    const holders = c.list.progress.holders[mine.playerId];
    if (holders && holders[0] !== user.id) continue;
    if (p.made.name !== g.name || p.made.solo !== g.solo || JSON.stringify(p.made.runnerIds) !== JSON.stringify(g.runnerIds)) continue;
    const view = viewed && c.view ? ((JSON.parse(c.view) as CardColumn).games ?? null) : null;
    if (viewed && !view) continue;
    carded.set(g.leagueId, { mark: c.mark, part: p as Carded["part"], view });
  }
  // The Games tab and a game's page: a game its card says could be waiting on someone is served from it only while each such seat's mark
  // (the lowest of its accounts', paceMarks', read as today's read reads it: seenThrough, each account once) says what it said; else
  // today's way.
  if (viewed) {
    const asked = [...carded].filter(([, c]) => c.part.waits?.could.length);
    if (asked.length) {
      const pairs = asked.flatMap(([id, c]) => c.part.waits!.could.map(([p]) => [id, p] as const));
      const { rows } = await pool.query(
        "SELECT m.league_id, m.player_id, m.user_id FROM league_memberships m JOIN unnest($1::uuid[], $2::text[]) AS k(league_id, player_id) ON k.league_id = m.league_id AND k.player_id = m.player_id",
        [pairs.map(([id]) => id), pairs.map(([, p]) => p)]
      );
      // Each account's mark read once, all of them side by side (the Games tab's review, finding 2).
      const users = [...new Set(rows.map((r) => r.user_id as string))];
      const markOf = new Map(await Promise.all(users.map(async (u) => [u, await seenThrough(u, seasonId)] as const)));
      for (const [id, c] of asked) {
        const now: string[] = [];
        for (const [p, ep] of c.part.waits!.could) {
          const accounts = rows.filter((r) => r.league_id === id && r.player_id === p).map((r) => markOf.get(r.user_id as string)!);
          const mark = accounts.length ? Math.min(...accounts) : EVERYTHING;
          if (mark < ep) now.push(p);
        }
        if (JSON.stringify(now) !== JSON.stringify(c.part.waits!.were)) carded.delete(id);
      }
    }
  }
  if (via.where) for (const [id, c] of carded) via.where.set(id, `game=${id} seat=${seat.get(id)!.playerId} mark=${c.mark === ALL ? "all" : c.mark}`);
  return { seat, seen, carded };
}

/**
 * The Games tab through cards (seasonGames' answer, `running` as it asks): your games on the season, each served from its card's view
 * with the listing's fields put back, or read today's way (seasonGames with `only` set to them): those at their own pace (a sport's
 * first: the listing readies it before it reads your mark), then the others the cards say. The running read's choice made as
 * gamesHere's and seasonGames' are, from the card: a finished game with a span of its own left out by its stored state (a stage never),
 * then by its view (`over`, `to`).
 */
export async function seasonGamesViaCards(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  o: { running?: boolean; only?: ReadonlySet<string> },
  via: GamesVia
): Promise<{ seenThrough: number | null; games: GameView[] }> {
  const { list, paced } = await listedOnly(user, seasonId, couchId, o.only);
  const own = paced.size ? seasonViews(user, seasonId, couchId, null, { running: o.running, only: paced }) : null;
  own?.catch(() => {}); // awaited below
  // A sport's first: its listing moves its seats on before your mark is read. A show's beside the cards.
  if (list.some((g) => paced.has(g.leagueId) && g.on)) await own;
  const rest = list.filter((g) => !paced.has(g.leagueId));
  const [first, { seat, seen, carded }] = await Promise.all([own, cardsHere(user, seasonId, rest, via, o.only ? "page" : "games")]);
  const todays = new Set(rest.filter((g) => seat.has(g.leagueId) && !carded.has(g.leagueId)).map((g) => g.leagueId));
  const then = todays.size ? await seasonViews(user, seasonId, couchId, null, { running: o.running, only: todays }) : null;
  const pairs = [...(first?.out ?? []), ...(then?.out ?? [])];
  const read = new Map(pairs.map(({ view }) => [view.leagueId, view]));
  const out: GameView[] = [];
  for (const g of list) {
    const had = read.get(g.leagueId);
    if (had) {
      out.push(had);
      continue;
    }
    const c = carded.get(g.leagueId);
    if (!c || !c.view) continue;
    if (o.running && !g.stageOf && c.part.span && c.part.over === true) continue;
    if (o.running && c.part.seen.over && c.part.seen.to !== null && !g.stageOf) continue;
    out.push({ ...refOf(g), ...c.view } as GameView);
  }
  // As seasonGames: a whole read says which games a catch-up's reveal carries (`catchUp.along`); a game's page alone leaves it out.
  if (!o.only) await alongViaCards(user, seasonId, couchId, pairs, list, out, via);
  return { seenThrough: Number.isFinite(seen) ? seen : null, games: out };
}

/**
 * revealAlong for the Games tab through cards (the review of the final fixes, 2026-12-19: the reads of `only` those at their own pace
 * left it out, so a game page's ask named its game alone while the reveal moved its linked games too). A game you're catching up in
 * (at its own pace, read today's way; or live, a late joiner's catch-up, served from its card) and the games linked to it need their
 * reads: one served from its card is read today's way for it, as today's read reads every game. A game linked to none carries none.
 * An admin's look as someone reads none (it settles nothing: cards.ts Reading): there a linked game's `along` is left out, as unknown,
 * never a short list. A view served from its card gets its own catchUp to write on, never the card's.
 */
async function alongViaCards(user: SessionUser, seasonId: string, couchId: string | null, pairs: { h: GameHere; view: GameView }[], list: Game[], out: GameView[], via: GamesVia): Promise<void> {
  const heads = out.filter((v) => v.catchUp);
  if (!heads.length) return;
  const groupOf = new Map(list.map((g) => [g.leagueId, g.groupId ?? null]));
  const groups = new Set(heads.map((v) => groupOf.get(v.leagueId)).filter((x): x is string => !!x));
  const had = new Map(pairs.map(({ h }) => [h.game.leagueId, h]));
  const need = out.filter((v) => groups.has(groupOf.get(v.leagueId) ?? "") && !had.has(v.leagueId)).map((v) => v.leagueId);
  const more = need.length && !via.readOnly ? (await gamesHere(user, seasonId, couchId, null, new Set(need))).here : [];
  const read = new Map([...had, ...more.map((h) => [h.game.leagueId, h] as const)]);
  // A group with a game left unread (Act as them, or a read that failed) can't be said whole: its catch-ups' `along` stays out.
  const whole = (g: string) => out.every((v) => groupOf.get(v.leagueId) !== g || read.has(v.leagueId));
  const known: { h: GameHere; view: GameView }[] = [];
  for (const view of heads) {
    if (!had.has(view.leagueId)) view.catchUp = { ...view.catchUp! };
    const g = groupOf.get(view.leagueId);
    if (!g) view.catchUp!.along = [];
    else if (whole(g)) known.push({ h: read.get(view.leagueId)!, view });
  }
  // In the listing's order, as today's read says them.
  await revealAlong(user, seasonId, known, out.flatMap((v) => read.get(v.leagueId) ?? []));
}

/**
 * The archive through cards (seasonArchive's answer): each game's word on whether it's over, where it ended and its view kept small from
 * its card, or read today's way (listHere with `only` set to them): those at their own pace first, then the others the cards say.
 */
export async function seasonArchiveViaCards(user: SessionUser, seasonId: string, couchId: string | null, o: ArchiveAsk, via: GamesVia): Promise<Archive> {
  // An admin's look as someone (Act as them) reads the archive today's way (the release review's finding 2): a read-only miss makes the
  // asking screen's part, and the archive's is the Games tab's view, made for every game on the season, running ones too, whose making
  // moves the others' follows through their marks (paceMarks) and can file an odds line (sheetOf): today's archive reads only the games
  // over, and the card isn't kept for anyone to read anyway.
  if (via.readOnly) return seasonArchive(user, seasonId, couchId, o);
  const { list, paced } = await listedOnly(user, seasonId, couchId);
  const first = paced.size ? await listHere(user, seasonId, couchId, paced) : null;
  const { seat, seen, carded } = await cardsHere(user, seasonId, list.filter((g) => !paced.has(g.leagueId)), via, "archive");
  const todays = new Set(list.filter((g) => paced.has(g.leagueId) || (seat.has(g.leagueId) && !carded.has(g.leagueId))).map((g) => g.leagueId));
  // Those at their own pace were readied by the first listing; the second lists only the rest, and the two are read as one (the Games
  // tab's review, finding 3: never readied twice).
  const others = new Set([...todays].filter((id) => !paced.has(id)));
  const second = others.size ? await listHere(user, seasonId, couchId, others) : null;
  const today = todays.size ? todaySource(user, seasonId, first && second ? joined(first, second, list) : (first ?? second)!) : null;
  const byId = new Map(list.map((g) => [g.leagueId, g]));
  const viewOf = (g: Game, c: Carded): GameView =>
    ({
      leagueId: g.leagueId,
      name: g.name,
      gameName: g.gameName,
      from: c.part.seen.from,
      to: c.part.seen.to,
      through: c.part.seen.through,
      players: c.part.seen.players,
      over: c.part.seen.over,
      table: c.part.seen.table.map(({ wins, ...r }) => ({ ...r, record: { wins } })),
      you: c.part.seen.you,
      ...(c.part.seen.coop ? { coop: c.part.seen.coop } : {}),
      wonBy: c.part.seen.wonBy ?? null,
      wonTogether: c.part.seen.wonTogether ?? null,
      levelOn: c.part.seen.levelOn ?? null,
    }) as unknown as GameView;
  return archiveFrom(
    {
      seasonId,
      seen,
      list,
      said: (id) => {
        const c = carded.get(id);
        return c ? { over: c.part.over, ended: c.part.ended } : today?.said(id);
      },
      views: async (ids) => {
        const rest = new Set([...ids].filter((id) => !carded.has(id)));
        const read = new Map(rest.size && today ? (await today.views(rest)).map((r) => [r.id, r]) : []);
        const out: { id: string; view: GameView; ended: number }[] = [];
        for (const g of list) {
          if (!ids.has(g.leagueId)) continue;
          const c = carded.get(g.leagueId);
          if (c) out.push({ id: g.leagueId, view: viewOf(byId.get(g.leagueId)!, c), ended: c.part.seen.ended });
          else if (read.has(g.leagueId)) out.push(read.get(g.leagueId)!);
        }
        return out;
      },
    },
    o
  );
}

/**
 * Who's set for the next episode in each of these games with a weekly move (a lineup or a pick), by league, for the
 * moves on Home (/api/me/home). Nothing about results; the states are the ones the home's moves just read, so each
 * costs a hash.
 */
export async function progressOf(user: SessionUser, these: Game[]): Promise<Map<string, WeekProgress>> {
  const out = new Map<string, WeekProgress>();
  if (!these.length) return out;
  const states = await leagueStates(these.map((g) => g.leagueId));
  // Step R1: a lineup's or a pool's (a game scored by moments, or by who survives: its spec's score.by), never a type compared by name.
  const weekly = these.filter((g) => {
    const s = states.get(g.leagueId);
    const scores = s ? StateLogic.piecesOf(s).scores : null;
    return scores === "moments" || scores === "survive";
  });
  if (!weekly.length) return out;
  const { mine: seats, users } = await seatsIn(user.id, weekly.map((g) => g.leagueId));
  for (const g of weekly) {
    const state = states.get(g.leagueId);
    if (!state) continue;
    try {
      const p = weekProgress(state, seats.get(g.leagueId)?.playerId ?? null, (id) => users.get(g.leagueId)?.get(id) ?? null, { counts: g.solo === "public" });
      if (p) out.set(g.leagueId, p);
    } catch (e) {
      console.error(`[season-games] progress ${g.leagueId}:`, e);
    }
  }
  return out;
}
