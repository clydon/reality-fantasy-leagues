import StateLogic from "@/lib/game/state-logic.js";
import { actionItems, asksOf, playsOn, resultsDueAt, runnerItems, type ActionItem } from "@/lib/game/action-items.js";
import { commissionerItems, type CommissionerItem } from "@/lib/game/commissioner-items";
import { copyState } from "@/lib/game/copy-state.js";
import { draftSoonOf, type DraftSoon } from "@/lib/game/draft-soon";
import { weekProgress, type SheetMove, type WeekProgress } from "@/lib/game/game-view";
import { stagedOf } from "@/lib/game/results-due";
import type { LeagueState } from "@/lib/game/types";
import { keepsAnswers } from "./answer-points";
import { askedAsCalls, finaleOn, homeSheetOf } from "./answers";
import type { SessionUser } from "./auth-helpers";
import type { Game } from "./show-space";
import { stampAirTimes } from "./air-times";
import { hasCalls } from "./calls";
import { versionsGeneration, versionsOn } from "./card-switch";
import { pool } from "./db";
import { oneAtATime, settleLeague } from "./league-read";
import { leagueStates } from "./league-states";
import { EVERYTHING, MEMBER_IMMEDIATE_SQL } from "./guard";
import { HttpError } from "./http-error";
import { finalStandingAt, movesOf, standingAt, type HubStanding } from "./hub-standing";
import { frozenForChecks } from "./request-once";
import { DEFAULT_RUNTIME_MIN, finalAtOf, LOOKAHEAD_MS, seasonSchedules, type SeasonSchedule } from "./schedule";
import { askOfState } from "./still-asking";
import { sportCard, type SportCard } from "./sports/results";
import { stampLineupDue } from "./sports/lineup-stamp";
import { partOf } from "./sports/score";
import { stampedLeague } from "./league-read";
import { gamesCard, lateOf, liveAt, markOver, standingHere, type GameHere, type GamesPart } from "./season-games";
import { seasonMarks } from "./marks";
import { episodesCard, type EpisodesPart } from "./season-episodes";
import type { AnswerRow } from "./answer-points";
import { once } from "./request-once";
import { backgroundNow, promote, yieldToLooks, type Background } from "./looks";
import { BALLOT_SQL, gameName } from "./league-season";
import { kindOf } from "@/lib/game/spans";
import { twistRows } from "./twists";

// Cards (docs/PLAN-settle-once.md step 3): what one game says to one seat at one mark, kept with the versions of what it was made from
// (migration 0480: the game's, its season's), so a look reads the answer instead of reading the game in full and working it out again.
// A card is served while its versions still match, its next moment (`next_at`, the clock) is still to come and what made it (the engine
// hash) is still what's running, or, to Home alone, it's final. Anything else is a miss, made the way today's reads make it and kept:
//   - the game settled first (league-read.ts settleLeague: a waiver week's step, a draw, the bots, the next episode: whatever readyLeague
//     does on a look), so whatever is due is still done at the next look once looks read cards;
//   - its parts made by the same engine calls today's routes make, on the state as they read it (with air times stamped, or not);
//   - its next moment the earliest instant still to come anywhere in what it was made from, or worked out from it as the engine works it
//     out by the clock (clockMoments: a results' turn, a waiver week's times, at your own pace the floor and the honour window, the
//     season's next game), and never more than six hours off while the game runs, so a moment nobody named heals itself;
//   - while a sports game on its season is being played, never kept with a part that reads it live (a viewer who sees scores has it
//     worked out as now), Home's alone kept (BACKLOG 515: homeList's `readsLive`);
//   - the viewer's own parts (their role, who holds a shared seat with them, a public pool's people) are added on the read, never kept.
// A card is made by one making at a time on this server, whichever request asks: another request that misses it waits for that making
// (madeShared). After a release the cards it made stale are made again in the background before anyone looks (cards-warm.ts).
//
// A seat is the player's id ('' for someone with no seat); a mark is what it's seen through (ALL: everything as it comes). The first part
// moved over is Home's (its moves, progress and results due: home-cards.ts), the second the hub's (each game's standing and Couch
// points' moves: couch-hub.ts, `hub`). A card's `list` holds what each screen needs of it, each screen's part made on that screen's own
// miss (partsFor) and kept with whatever other screens made of the same card (keptParts): Home asks at its seat's own mark (dueMoves'),
// the hub at the season's (seenThrough's), usually the same card.

/** The mark of someone who sees everything as it comes. */
export const ALL = 9999;

/** The mark Home reads a seat's card at for one account (due-moves.ts dueMoves' mark; home-cards.ts readHome): no seat, everything; a
 *  late joiner at their reveal mark, or before they've revealed anything the episode before their start; anyone else at their reveal
 *  mark, or everything where they see results straight away. */
export function homeMark(seat: { playerId: string | null; marked: number | null; immediate: boolean }, lj: HomeList["lj"]): number {
  if (!seat.playerId) return ALL;
  const seen = lj ? (seat.marked ?? (lj.start !== null ? lj.start - 1 : null)) : seat.immediate ? null : (seat.marked ?? 0);
  return seen ?? ALL;
}

/**
 * Bumped by hand when a fix changes what old cards say (as compare-totals.js is used): every card and kept mark (marks.ts) is made
 * again, final ones too. Kept and compared on its own: a final card is served to Home whatever engine made it, never whatever format.
 */
// 6: a sports result's `seats` (lane 6, 2026-12-20: the glance words' gap to the person ahead).
// 7: a sports categories game's `categories` on its view (lane 6 S4, 2026-12-20: each category's values).
// 8: a sports result's `cats` and head to head scored by records (lane 6 part 13: a categories game's glance words).
// 9: a sports squares game's `squares` on its view (lane 6 S5: the board, its digits and pays).
// 10: a sports result's `h2h` (a season game's latest week) and a squares game's board (lane 6 part 15: the week's push, the live square).
// 11: a sports result's `h2h.final` (lane 6 part 16: the championship named in the week's push).
// 12: rule 2 (lane 6 part 18): a sports lineup's `honour` gone, a seat behind's `sportLock` its kickoffs and its week never `toPlay`.
// 13: rule 2 for picks (lane 6 part 19): a sport's game never says "Reveal Episode N first" (revealFirst), its picks close at kickoff.
// 14: a sport's whole team (best ball, a game-night draft) by the engine's count (lane 6 part 20: each week's counted and missed).
// 15: rule 2 for a draft (lane 6 part 22): a one-game draft its kickoff closed (`draftShut`, never `drafting` after it).
// 16: several people named on one question (Pick a few, lane 6 part 23): a sport's result's picks one a name, each graded alone.
// 17: a bracket (lane 6 part 24): a sport's result's `bracket` (your champion and how your picks stand), never "No pick".
// 18: a tour's season (lane 6 part 25): an event with no teams named by its own name ("TOUR Championship", never "Game 1"), and an
// athlete's line led by the place that scored ("Won · 21 BIR").
// 19: a surname keeps its suffix (lane 6 part 26: "Cook III", as the page says it), in a sport's matchup and result names.
// 20: a squares game's pays' rule (lane 6 part 32: `squares.rule`), so the watch along pays the board at your own moment.
// 21: a sports lineup due by the live week's one rule (lane 6 part 57: sports/lineup-due.js), its `needs` on the move and on its view.
// 22: a seat that can't score any more is asked for nothing (seat-done.js), and a pool's and couch teams' how at the end (lane 7 part 12).
// From 23 to 27 two branches counted apart, so each of those numbers was used by both. The sports lane's:
// 23: a sport's result's total asked as a question says so (`asked`, lane 6 part 59: "44 or fewer"), and an athlete's last name kept.
// 24: the redesign's 23 merged in (2026-12-21). 25: roto's points week by week (lane 6 part 61: `categories.rotoBy`), its season's graph.
// 26: production's fixes, a team's players and the mid-game calls merged in (2026-12-22).
// 27: a pick on a player's number says the stat and whose (lane 6 part 62: a list says it as it stands).
// The redesign's:
// 23: a game that ended before its season asks for nothing (tonight-motion); `plays` (Home's hero), and the standing's words' new facts
// (lane 7 part 13). 24: an auction's bids due, a secret draft's `draft.sealed` and an over or under's `line` (lane 7 part 15).
// 25: a game's own part over the season, for its page (grid-8: GameView.season: goals, a market's worth, what changed; lane 8 part 4).
// 26: a game's view names no moment that tells a still-in castaway's secret role (its weeks' moments and a starter's why).
// 27 to 29, on two branches at once. The redesign's: 27, the merge of release-2 (26) and grid-8 (25) into the redesign (24) raised it; 28, a
// couch team's place is among the teams, a market's night in its money (lane 7 part 16); 29, who's just above by their place ("3 points
// behind Riley in 2nd"), a lineup with no captain (`captainless`, a move due), the next episode that counts more (`counts`), and the watch
// along's moments at what they paid (lane 7 part 17). redesign-sports': 28, the redesign (27) merged into it (27); 29, a pick called off over
// a player who never got into the game says who (`sat`, lane 6 part 63).
// 30, on three branches: a cast member called by the nickname in quotes in their name ("CT", never "Chris"), and what they go by in the
// words a card is told in (release 4); a finished game keeps whose watching could still move it (`open`: still-to-watch.ts, lane 7 part 18);
// a week's picks made part-way leave out its games already begun (redesign-sports, the live test of 2026-12-22).
// 31, on two: two level on a game's number say what split them (`split`: level-split.ts), and the top scorer's twist is a move (lane 7 part
// 19); everyone in a game of some teams' players is only theirs, and who on a team never got in says so (redesign-sports, the same night).
// 32, on two branches too: release 4 (30), the redesign (31) and redesign-sports (29) as one (release 5); a guillotine says who the next cut
// would take by what it goes by, the points since the last one (`cut`: cut-stand.ts, lane 7 part 20).
// 33, on two branches again: those two as one; and who picked whom to win is counted only once that call has locked (`winners`:
// season-picks.ts), so no kept card says it early.
// 34, on two branches once more: all of it as one (release 5); and a sport's places that take a group ("Util", "G", "P") know who fits before
// its season has a game linked (position-groups.ts, lane 7 part 21).
// 35: above both, before they were one.
// 36: a sport's auction, the live test of 2026-12-22 and release 4.1 in release 5, once for the three, so a card made by any of them is made again.
// 37: whoever wins after a merge nobody recorded is named, never the tribe they started on, in the episodes a card keeps (the persona pass).
// 38: that and release 4.2 in release 5, so a card made by either alone is made again.
// 39: a captain in any team, always somebody (BACKLOG 1186: `twists.captain` says who was chosen, who it can be and in what order; `captainless` is gone).
export const CARDS_FORMAT = 39;

/** What made the cards and marks this server makes: the build's hash of the code (scripts/cards-engine.js, put in CARDS_ENGINE by
 *  next.config.ts at the build; under `next dev`, when the server started, so an edit to the engine keeps older cards until a restart).
 *  A script or test outside a build has none: its cards are "unbuilt". */
export const ENGINE = process.env.CARDS_ENGINE || "unbuilt";

export const SIX_HOURS = 6 * 3600_000;
const DAY = 24 * 3600_000;
/** How long after its last game a sport's game is at rest (atRest). */
const REST_AFTER = 2 * DAY;
/**
 * How long a card or a kept mark of something still running is served before it's made again whatever else, so a moment nobody named heals itself:
 * six hours, or a week for one at rest (`last`: when the last of its games started; null, something's still to come). Whatever is written there, a
 * correction or another game, moves its version and makes it stale at once.
 */
export const heldFor = (last: number | null, now: number) => (last !== null && last < now - REST_AFTER ? 7 * DAY : SIX_HOURS);
/**
 * When the last of a game's sports games started, once every one up to its end (its season's, with none of its own) is final or was called off; null
 * while one's still to come, or on a show. The state as it's stored can't say: a sport's finals are stamped on as it's read, so gameOver is false for
 * good, and a couch's one-week games were made again every six hours long after their week (19 of the user's 35 cards on nearly every first Home of
 * the week to December 23, 2026: 6 to 21 seconds each).
 */
export function atRest(clock: SeasonClock | undefined, end: number | null): number | null {
  const mine = (clock?.episodes ?? []).filter((e) => end === null || e.n <= end);
  return mine.length && mine.every((e) => !e.open) && (end === null || mine.some((e) => e.n === end)) ? Math.max(...mine.map((e) => e.last)) : null;
}
/**
 * Whether a game of its own is being played, where one of its season's is (cardContexts' `live`): not once every game up to its end is over, so its card's
 * kept while a later one's on. A week's picks from last week read nothing of tonight's game, and every look made them again all evening: 19 of the 20 on
 * the user's couch, 4 to 6 s for whoever opened the NFL's Games tab. cards-ended-live.js proves they say the same with the feed and without it. A game
 * scored by its players' stats stays as its season is: what it shows of a player isn't only its own weeks'.
 */
export const liveFor = (live: boolean, clock: SeasonClock | undefined, state: LeagueState) => live && (StateLogic.StatsLogic.on(state) || atRest(clock, StateLogic.endEpisode(state)) === null);
/** How soon a card one of whose parts threw is made again (homeList): a database blip heals, and a part that throws every time costs a
 *  making every ten minutes, not one a look. */
const PART_RETRY_MS = 10 * 60_000;
const MEMORY = 2000;
/** The Games tab's views remembered (12 to 35 KB of JSON each: a few MB at most on a 1 GB machine). */
const VIEWS = 200;
/** How long a finished game's card keeps its column (dropOldViews), in days. */
const VIEW_DAYS = 30;

/** What Home needs of a game for one seat at one mark (home-cards.ts reads it). */
export interface HomeList {
  /** The seat's late join, which decides its mark (due-moves.ts; season-games.ts markFor, the sports results'): its first episode and
   *  whether it's catching up, or null. */
  lj: { start: number | null; catchingUp: boolean } | null;
  /** Its moves (actionItems), and with the results item whoever runs it sees, where that differs. */
  moves: ActionItem[];
  movesRun?: ActionItem[];
  /** Whoever runs it's moves failed alone (dueMoves' catch): they get no moves and no to-dos. Only in a card that isn't kept. */
  runFailed?: true;
  /** At its own pace: the moves open late for the episode that aired, for a seat whose watch mark is `at` (only then: lateWindow).
   *  `failed`: working them out failed, which costs that seat (at that mark alone, as dueMoves reads it) its moves and to-dos. */
  late: { at: number; items: ActionItem[]; failed?: true } | null;
  /** The to-dos of whoever runs it. */
  commish: CommissionerItem[];
  /** Its draft before it starts, read as the list reads it and with air times stamped (the runner's plate), and the runner's moves. */
  draftSoon: DraftSoon | null;
  draftSoonStamped: DraftSoon | null;
  runner: ActionItem[];
  /** Whether it plays Weekly Calls. */
  calls: boolean;
  /** Whether it asks you something an episode (action-items.js asksOf): Home says "All set" only where it does. Absent on an older card. */
  asks?: "each" | "finale" | null;
  /** Whether it can still move for this seat at the card's mark (action-items.js playsOn), for Home's hero. Absent on an older card. */
  plays?: boolean;
  /** A sheet of questions: whether it keeps answers, a draft's finale predictions, and whether its questions are a fan's own calls. */
  sheet: { keeps: boolean; finale: boolean; call: boolean };
  /** Its sheet's move on Home (answers.ts homeSheetOf; null: none) at mark `at` (gameQuestions', ALL: everything), for a seat one account
   *  holds, where it has a sheet still to say (sheetPart) and saying it didn't throw; absent, or `at` not the mark Home's look would read
   *  it at, Home reads the sheet in full. */
  sheetMove?: { at: number; move: SheetMove | null };
  /** Whether anything's left to ask (still-asking.ts): over, at its own pace, going back over a season, and the seat's late join. */
  ask: { over: boolean; ownPace: boolean; replay: boolean; lj: { catchingUp: boolean; startEpisode: number | null } | null };
  /** The seat is catching up (a game you're catching up in reveals from its own strip). */
  catchingUp: boolean;
  /** Who's set for the next episode (a lineup's or a pool's), with each seat's holders in order (the viewer's own id goes on the read). */
  progress: { weekly: boolean; of: WeekProgress | null; holders: Record<string, string[]> };
  /** Its results: the last episode with any, and each episode's stage. */
  results: { latest: number; stages: Record<string, "early" | "final"> };
  /** The hub's (couch-hub.ts). Made only while CARDS_HUB isn't off, or for the hub's own miss (parts): absent, the hub's look is a miss. */
  hub?: HubPart;
  /** The sports results' (sports/results.ts), for a game on a sport's season; else null. Made only while CARDS_SPORTS isn't off, or for
   *  the sports results' own miss: absent, their look is a miss. */
  sport?: SportCard | null;
  /** The Games tab's, the archive's and a game's page's (season-games.ts gamesCard), for a seat; null for none. Made only while CARDS_GAMES
   *  or CARDS_PAGE isn't off, or for their own miss: absent, their look is a miss. The game's whole view is in the card's column
   *  (game_cards.view's `games`), never in the list. */
  games?: GamesPart | null;
  /** The episodes read's (season-episodes.ts episodesCard), for a seat; null for none. Made only while CARDS_EPISODES isn't off, or for
   *  its own miss. The episodes seen are in the card's column (game_cards.view's `episodes`). */
  episodes?: EpisodesPart | null;
}

/** A card's own column (game_cards.view), as JSON: the Games tab's view (without the listing's fields) and the episodes seen, each where
 *  its part says it's carded. Each read parses its own copy. */
export interface CardColumn {
  games?: Record<string, unknown>;
  episodes?: unknown[];
}

/** What the hub needs of a game for one seat at one season mark (hub-standing.ts makes it, for today's read too). */
export interface HubPart {
  /** Read today's way on the hub, never from the card: "stages", a game in stages (its standing reads its stages' games, a stage on
   *  another season at the viewer's mark there: answer-points.ts asItStands); "calls", Weekly Calls or Weekly Bingo (a talk show's
   *  calls, and a bank's bingo squares, are settled by what everyone on the couch says and shares, which moves only the games the one
   *  who said it plays: BACKLOG 507). Its moves are the card's all the same. "failed": making the part failed (logged): the game is
   *  read today's way, moves too, as if it had no card, and the card is kept for the other screens all the same. */
  today: "stages" | "calls" | "failed" | null;
  /** Its standing at the card's mark (null: read today's way, or making it failed, logged as the hub logs it: the hub leaves it out). */
  standing: HubStanding | null;
  /** A sport's game that reads its finals, stood up from them, for Who's won (hub-standing.ts finalStandingAt); absent for any other. */
  won?: HubStanding;
  /** Couch points' moves its state keeps: each account on a seat, in the order they first moved, with the times of their moves. */
  moves: [string, number[]][];
}

/** A card asked for: the game, the seat, and the mark that seat reads it at, given the seat's late join (it's in the game's state). */
export interface Want {
  leagueId: string;
  seat: string;
  markOf: (lj: HomeList["lj"]) => number;
  /** Made again whatever's kept (home-cards.ts sheetsKept: its sheet was said at a mark the account has moved from since). */
  remake?: boolean;
}

export interface Got {
  mark: number;
  list: HomeList;
  /** The card's column (game_cards.view: CardColumn's JSON), for a screen that reads it (COLUMN); null where it has none. */
  view?: string | null;
  /** Made on this read (a miss), not served from a kept card. */
  made: boolean;
  /** Made by another request's making (or the warm-up's) that this read waited on, rather than by its own (madeShared). */
  joined?: true;
  /** What a making made it of: its game's and season's versions then, and its next moment (a request that joins it checks them). */
  of?: { league_v: string; season_v: string; season_id: string | null; nextAt: number | null };
}

// Each server keeps the lists it has served by their card and when it was made, so a read asks the database for a card's list only when
// it's not one this server has (as league-states.ts does for states): what Neon sends back is mostly versions. A game's seat's lists at
// its two latest marks, whichever screen asked (the list is the same: the sports review's finding 8; Home and the hub can ask a seat at
// two marks, its own and the season's; a seat moves on, so an older mark is rarely asked again, and someone sharing the seat at another
// mark has theirs read again), for MEMORY seats at most (a few MB): the one least recently kept goes first. Production is a 1 GB machine.
// The cards' columns (the Games tab's views, 12 to 35 KB each, and the episodes seen), bigger, by card in their own memory of VIEWS.
// Let go whenever whether the versions are on changes (card-switch.ts): a list remembered from before they went off would be served
// against versions that didn't move while they were.
const memory = new Map<string, { mark: number; stamp: string; list: HomeList }[]>();
const views = new Map<string, { stamp: string; view: string }>();
let memoryOf = versionsGeneration();
function remember(pair: string, mark: number, stamp: string, list: HomeList, view?: string | null) {
  const had = (memory.get(pair) ?? []).filter((x) => x.mark !== mark);
  memory.delete(pair);
  memory.set(pair, [{ mark, stamp, list: frozenForChecks(list) }, ...had].slice(0, 2));
  if (memory.size > MEMORY) memory.delete(memory.keys().next().value!);
  if (view) {
    const card = `${pair}|${mark}`;
    views.delete(card);
    views.set(card, { stamp, view });
    if (views.size > VIEWS) views.delete(views.keys().next().value!);
  }
}
/** What this server remembers of a seat's card at this mark made at `stamp`: its list, and its view if it has that too. */
const recall = (pair: string, mark: number, stamp: string) => {
  const had = memory.get(pair)?.find((x) => x.mark === mark);
  if (!had || had.stamp !== stamp) return undefined;
  const v = views.get(`${pair}|${mark}`);
  return { list: had.list, view: v && v.stamp === stamp ? v.view : undefined };
};
/** How many lists this server remembers for a game's seat (at any mark), and in all (the checks'). */
export const remembered = (leagueId: string, seat: string) => ({
  seat: memory.get(pairKey(leagueId, seat))?.length ?? 0,
  all: [...memory.values()].reduce((n, xs) => n + xs.length, 0),
});

const pairKey = (leagueId: string, seat: string) => `${leagueId}|${seat}`;
/** The screens reading cards. */
export type Screen = "home" | "hub" | "sports" | "games" | "archive" | "page" | "episodes";

/** Each screen's setting, and the key of its part in a card's list (Home's parts are every card's: its late join decides every mark).
 *  The Games tab and the archive share theirs (CARDS_GAMES), and a game's page reads it too (CARDS_PAGE); the Games tab, a game's page
 *  and the episodes read fetch the card's column (COLUMN). */
const SCREENS: Record<Screen, { flag: string; part: keyof HomeList }> = {
  home: { flag: "CARDS_HOME", part: "moves" },
  hub: { flag: "CARDS_HUB", part: "hub" },
  sports: { flag: "CARDS_SPORTS", part: "sport" },
  games: { flag: "CARDS_GAMES", part: "games" },
  archive: { flag: "CARDS_GAMES", part: "games" },
  page: { flag: "CARDS_PAGE", part: "games" },
  episodes: { flag: "CARDS_EPISODES", part: "episodes" },
};
const COLUMN: ReadonlySet<Screen> = new Set(["games", "page", "episodes"]);

/** Whether a card served to this screen needs its column: the Games tab and a game's page its view where their part is carded, the
 *  episodes read its episodes seen where its part is carded and the game isn't left out (Weekly Calls, Weekly Bingo). */
function needsColumn(screen: Screen, list: HomeList): boolean {
  if (screen === "games" || screen === "page") return !!list.games && list.games.today === null;
  if (screen === "episodes") return !!list.episodes && list.episodes.today === null && !list.episodes.skip;
  return false;
}

/** What a screen's look reads besides its own part: every show tab asks the Games tab's and the episodes read together (Appendix B), so
 *  a miss of either makes both. */
const READ_WITH: Partial<Record<Screen, Screen[]>> = { games: ["episodes"], episodes: ["games"] };

/** The parts a card made for this screen's miss has (Home's, every card's, besides): its own, and those read with it whose setting isn't
 *  off. Never the others': each screen makes its own part on its own miss, and a card kept with other parts keeps them (keptParts), so a
 *  part is made only when it's read (production, 2026-12-18: every miss made every screen's part, so the hub's first look after a release
 *  made 25 cards' Games tab views, episodes and sports results too, 23 s on the micro). */
export function partsFor(screen: Screen): Set<Screen> {
  return new Set([screen, ...(READ_WITH[screen] ?? []).filter((s) => cardsFlag(SCREENS[s].flag) !== "off")]);
}

/** A game whose sheet Home's card says the move of (HomeList `sheetMove`): one that keeps answers and has something left to ask, not in
 *  stages (gameQuestions walks a stage on another season at the asking account's mark there, answer-points.ts asItStands; the card's
 *  game is walked as no one, so its sheet could say another move: the review of the CPU pass, finding 4). At its own pace it's said
 *  too, over or not (it asks each seat about the week after its own mark until they've watched it, and nobody else's mark is in that: the
 *  move is said at the seat's mark and served only there), but for a sport's week somebody's behind on live, which waits for them
 *  (season-games.ts heldWeek): home-cards.ts sheetsKept leaves that one to be read in full. */
const sheetPart = (state: LeagueState) =>
  keepsAnswers(state) && !StateLogic.StageLogic.on(state) && (StateLogic.GhostLogic.ownPace(state) || !StateLogic.gameOver(state));

/** Each screen's part in a card's list. */
const PART_KEYS = ["hub", "sport", "games", "episodes"] as const;

type Queryable = { query: typeof pool.query };

/** A kept card as homeCards weighs it: never its list. */
interface Kept {
  league_id: string;
  seat: string;
  mark: number;
  /** When it was made (microseconds), which names the list a server remembers. */
  stamp: string;
  lj: HomeList["lj"];
  next_at: Date | null;
  /** Its versions still match, it's of this format and this engine made it (or it's final and the asking screen is Home), and it has the
   *  asking screen's part. */
  current: boolean;
  /** Why it isn't, for the log (whyMade): the first of what doesn't hold; null while it does. */
  why: "another build" | "its game moved" | "its season moved" | "no such part" | null;
}

/** Why each of these seats' cards is about to be made, counted: "17 its season moved, 2 lapsed". Said once a read where it's several
 *  (cardsFor), so the server's own log tells what makes a first Home slow (BACKLOG 742): no copy of its database showed it. */
function whyMade(missed: Want[], rows: Kept[], now: number): string {
  const by = new Map<string, number>();
  for (const w of missed) {
    const r = rows.find((x) => x.league_id === w.leagueId && x.seat === w.seat && w.markOf(x.lj) === x.mark);
    const why = !r ? (rows.some((x) => x.league_id === w.leagueId && x.seat === w.seat) ? "at another mark" : "never made") : (r.why ?? (r.next_at !== null && new Date(r.next_at).getTime() <= now ? "lapsed" : "asked again"));
    by.set(why, (by.get(why) ?? 0) + 1);
  }
  return [...by].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(", ");
}
/** As many made in one read as is worth a line. */
const SAY_FROM = 5;
/** Whether the first Home since the start has been said. */
let firstSaid = false;

/** These seats' kept cards, each with whether it still holds for this screen (the clock aside: `next_at`). A seat's other marks come too.
 *  A final card outlives the engine that made it for Home alone, whose list is small and read on every visit; every other screen's part
 *  (the Games tab's whole view, the episodes seen, the hub's and the sports results' standings) is made again after a deploy that changes
 *  the engine, as a running game's is, rather than served from an older engine for as long as the game is kept (the release review's
 *  finding 5). The card made again is kept with this engine: one making a finished game's seat and mark, a deploy. */
export async function keptCards(pairs: { leagueId: string; seat: string }[], db: Queryable = pool, screen: Screen = "home"): Promise<Kept[]> {
  const { rows } = await db.query(
    `SELECT c.league_id, c.seat, c.mark, (extract(epoch FROM c.made_at) * 1000000)::bigint::text AS stamp, c.list->'lj' AS lj, c.next_at,
            (c.league_v = COALESCE(lv.v, 0) AND c.season_v = COALESCE(sv.v, 0) AND c.format = $4 AND ((c.final AND $6) OR c.engine = $3)
             AND (c.list -> $5::text) IS NOT NULL) AS current,
            CASE WHEN c.format <> $4 OR NOT ((c.final AND $6) OR c.engine = $3) THEN 'another build' WHEN c.league_v <> COALESCE(lv.v, 0) THEN 'its game moved'
                 WHEN c.season_v <> COALESCE(sv.v, 0) THEN 'its season moved' WHEN (c.list -> $5::text) IS NULL THEN 'no such part' END AS why
       FROM unnest($1::uuid[], $2::text[]) AS k(league_id, seat)
       JOIN game_cards c ON c.league_id = k.league_id AND c.seat = k.seat
       LEFT JOIN league_versions lv ON lv.league_id = c.league_id
       LEFT JOIN season_versions sv ON sv.season_id = c.season_id`,
    [pairs.map((w) => w.leagueId), pairs.map((w) => w.seat), ENGINE, CARDS_FORMAT, SCREENS[screen].part, screen === "home"]
  );
  return rows as Kept[];
}

/** How a read may write. `readOnly`: an admin looking as someone (Act as them): a miss is made of the game as it stands, never settled
 *  first nor kept. Not read only for all that, as today's read isn't: making the card stamps air times (homeList), which deal a secret
 *  role and file a host's card or a twist that's come due (air-times.ts), and their marks are worked out by seenThrough (marks.ts), which
 *  moves a follow that keeps up by itself (keep-up.ts advanceAuto). Making the look truly read only: BACKLOG 505. A read-only miss makes
 *  only the asking screen's part (and Home's, which every card has): another screen's would write what that screen's read writes (the
 *  Games tab's view moves the others' follows through their marks and can file an odds line: sheetOf), which this screen's read never
 *  wrote, and the card isn't kept for that screen to read anyway (the Games tab's review, finding 1). */
export interface Reading {
  readOnly?: boolean;
}

/** Home's cards for these seats (cardsFor). */
export const homeCards = (wants: Want[], o: Reading = {}) => cardsFor(wants, o, "home");

/** The hub's cards for these seats (cardsFor), each at the season's mark. */
export const hubCards = (wants: Want[], o: Reading = {}) => cardsFor(wants, o, "hub");

/** The sports results' cards for these seats (cardsFor), each at the seat's mark (season-games.ts markFor). */
export const sportsCards = (wants: Want[], o: Reading = {}) => cardsFor(wants, o, "sports");

/** The Games tab's cards for these seats (cardsFor), each with its view, at the seat's mark (the sports results' too). */
export const gamesCards = (wants: Want[], o: Reading = {}) => cardsFor(wants, o, "games");

/** A game's page's cards: the Games tab's (the same view at the same mark). */
export const pageCards = (wants: Want[], o: Reading = {}) => cardsFor(wants, o, "page");

/** The episodes read's cards for these seats (cardsFor), each with its episodes seen, at the seat's mark (the Games tab's). */
export const episodesCards = (wants: Want[], o: Reading = {}) => cardsFor(wants, o, "episodes");

/** The archive's cards for these seats (cardsFor), the Games tab's without their views. */
export const archiveCards = (wants: Want[], o: Reading = {}) => cardsFor(wants, o, "archive");

/**
 * A screen's cards for these seats: each served from a kept card that still holds, else made and kept. By league and seat. A game that
 * doesn't exist has none.
 */
export async function cardsFor(wants: Want[], o: Reading, screen: Screen): Promise<Map<string, Got>> {
  const out = new Map<string, Got>();
  if (!wants.length) return out;
  if (memoryOf !== versionsGeneration()) {
    memory.clear();
    views.clear();
    memoryOf = versionsGeneration();
  }
  const pairs = [...new Map(wants.map((w) => [pairKey(w.leagueId, w.seat), w])).values()];
  // When this read looked at the kept cards: a making that kept one after that (madeShared's `raced`) is read again rather than made.
  const readAt = Date.now();
  const { out: kept, missed } = await fromKept(pairs, screen);
  for (const [k, got] of kept) out.set(k, got);
  if (missed.length) for (const [k, got] of await madeOnce(missed, o, screen, readAt)) out.set(k, got);
  return out;
}

/** These seats' cards served from kept cards that still hold (fromKept's `out`), and the rest (`missed`), for a screen. */
async function fromKept(pairs: Want[], screen: Screen): Promise<{ out: Map<string, Got>; missed: Want[] }> {
  const out = new Map<string, Got>();
  // A Games tab card is served with its view (and the episodes read's with its episodes seen), which a card whose part reads the game
  // today's way doesn't have.
  const viewed = COLUMN.has(screen);
  const needsView = (list: HomeList) => needsColumn(screen, list);
  // Which cards hold, without their lists: a seat's other marks (kept a week) and the lists this server has already cost nothing.
  const rows = await keptCards(pairs, pool, screen);
  const now = Date.now();
  const hits = new Map<Want, { mark: number; stamp: string }>();
  for (const w of pairs) {
    const hit = !w.remake && rows.find((r) => r.league_id === w.leagueId && r.seat === w.seat && r.current && (r.next_at === null || new Date(r.next_at).getTime() > now) && w.markOf(r.lj) === r.mark);
    if (hit) hits.set(w, { mark: hit.mark, stamp: hit.stamp });
  }
  // The lists of the hits this server doesn't have (after a restart, or a card made by another), and the views the Games tab needs that
  // it doesn't: asked for by card and when it was made.
  const ask = [...hits].filter(([w, h]) => {
    const had = recall(pairKey(w.leagueId, w.seat), h.mark, h.stamp);
    return !had || (needsView(had.list) && !had.view);
  });
  if (ask.length) {
    const { rows: lists } = await pool.query(
      `SELECT c.league_id, c.seat, c.mark, (extract(epoch FROM c.made_at) * 1000000)::bigint::text AS stamp, c.list, CASE WHEN $4 THEN c.view::text END AS view
         FROM unnest($1::uuid[], $2::text[], $3::int[]) AS k(league_id, seat, mark)
         JOIN game_cards c ON c.league_id = k.league_id AND c.seat = k.seat AND c.mark = k.mark`,
      [ask.map(([w]) => w.leagueId), ask.map(([w]) => w.seat), ask.map(([, h]) => h.mark), viewed]
    );
    for (const r of lists) remember(pairKey(r.league_id, r.seat), r.mark, r.stamp, r.list as HomeList, r.view as string | null);
  }
  const missed: Want[] = [];
  for (const w of pairs) {
    const h = hits.get(w);
    const had = h ? recall(pairKey(w.leagueId, w.seat), h.mark, h.stamp) : undefined;
    // A card remade between the two reads is a miss this time: its list isn't the one whose versions held. So is a Games tab card with
    // no view to serve.
    if (!h || !had || (needsView(had.list) && !had.view)) {
      missed.push(w);
      continue;
    }
    out.set(pairKey(w.leagueId, w.seat), { mark: h.mark, list: had.list, ...(viewed ? { view: had.view ?? null } : {}), made: false });
  }
  // What a release cost whoever came first (BACKLOG 890): once a start, a person's own look, whether or not there was anything to make.
  if (screen === "home" && pairs.length && !firstSaid && !backgroundNow()) {
    firstSaid = true;
    console.log(`[cards] the first Home after the start, ${Math.round(process.uptime())} s on: ${missed.length} of ${pairs.length} cards to make`);
  }
  if (missed.length >= SAY_FROM) console.log(`[cards] ${screen}: ${missed.length} of ${pairs.length} to make: ${whyMade(missed, rows, now)}`);
  return { out, missed };
}

/**
 * The misses made (makeCards), once a request for each game's seat: the show's screen batch asks the Games tab and the episodes read in
 * one request, and after results land both miss the same cards; the second to ask waits for the first's making (request-once, by game
 * and seat), which has its part too (partsFor: both settings on). One made without it (its setting was off then) or at another mark is
 * made again here. One the first making left out (no such game, or its making threw: logged) is left out here too: making it again
 * would only fail again, twice the work (the review of `episodes` and a game's page, finding 4); a first making that failed whole is
 * tried again. Across requests, madeShared.
 */
async function madeOnce(wants: Want[], o: Reading, screen: Screen, readAt: number): Promise<Map<string, Got>> {
  const out = new Map<string, Got>();
  const mine: Want[] = [];
  const theirs: [Want, Promise<Got | undefined | "failed">][] = [];
  let settle!: (made: Map<string, Got>) => void;
  let fail!: (e: unknown) => void;
  const making = new Promise<Map<string, Got>>((res, rej) => {
    settle = res;
    fail = rej;
  });
  // Never left unhandled: a failure reaches whoever waits on it, and this read's own caller below.
  making.catch(() => {});
  for (const w of wants) {
    let first = false;
    const got = once(`card-made:${o.readOnly ? "ro" : "rw"}:${pairKey(w.leagueId, w.seat)}`, () => {
      first = true;
      return making.then((m) => m.get(pairKey(w.leagueId, w.seat)));
    });
    if (first) mine.push(w);
    else theirs.push([w, got]);
  }
  try {
    settle(mine.length ? await madeShared(mine, o, screen, readAt) : new Map());
  } catch (e) {
    fail(e);
    throw e;
  }
  for (const [k, got] of await making) out.set(k, got);
  const again: Want[] = [];
  for (const [w, p] of theirs) {
    const got = await p.catch(() => "failed" as const);
    if (got === undefined) continue;
    if (got !== "failed" && fitsWant(w, got, screen)) out.set(pairKey(w.leagueId, w.seat), got);
    else again.push(w);
  }
  if (again.length) for (const [k, got] of await madeShared(again, o, screen, Date.now())) out.set(k, got);
  return out;
}

/** A card made for another read that serves this one: it has this screen's part (and its column where the screen needs it) and is at the
 *  mark this seat reads it at. */
const fitsWant = (w: Want, got: Got, screen: Screen) => got.list[SCREENS[screen].part] !== undefined && w.markOf(got.list.lj) === got.mark && (!needsColumn(screen, got.list) || !!got.view);

/** A making in flight (makeCards), as another request may join it: its cards when made, the parts it makes, and the background work it
 *  runs under (cards-warm.ts), if any. */
interface Making {
  made: Promise<Map<string, Got>>;
  parts: ReadonlySet<Screen>;
  bg?: Background;
}

// The makings in flight on this server, by what each card is made for (read only or not) and its game and seat: production's first looks
// after a release (2026-12-18 10:09 PM, one person) had four requests making the same 29 Home cards side by side, three the hub's 39 and
// three the sports results' 16, a minute each on the micro's eighth of a core, the phone giving up on some and asking again, and the
// server making them a fourth time. A card is made by one making at a time now: a request that misses a card being made waits for that
// making (madeShared). One server process: a map in memory is enough. A second server would need the same across processes: a lock the
// database holds by game and seat (pg_advisory_xact_lock of their hash, taken around the making, the card read again once it's held), or
// a row of makings in flight the others wait on. Kept on the process itself (globalThis), not this module: a production build bundles
// instrumentation.ts (which starts the warm-up, cards-warm.ts) apart from the routes, each with its own copy of this module, and a look
// must find the warm-up's makings and the warm-up the looks' (the cold-start proof's first runs: neither saw the other's).
// When each card's last making finished, by the same key (`finished`): a request whose look at the kept cards came just before a making
// kept its card reads them again, rather than making it a second time (madeShared's `raced`). And when each card was last kept, by that
// key and its mark, with the parts it was kept with (`keptAt`, stamped by keepCards): a seat is made at two marks (Home's own, the
// season's), and the warm-up asks whether its card at one was kept since with the parts it would make (warmCard; a making that wasn't
// kept, or kept with Home's part alone, leaves it to the warm-up: the second review of the rebuild fix, finding 1). The oldest of each
// let go past FINISHED.
const shared = ((globalThis as { __gysMakings?: { makings?: Map<string, Making>; finished?: Map<string, number>; keptAt?: Map<string, { at: number; parts: string[] }> } }).__gysMakings ??= {});
const makings = (shared.makings ??= new Map());
const finished = (shared.finished ??= new Map());
const keptAt = (shared.keptAt ??= new Map());
const FINISHED = 5000;
/** How many cards are being made now (the checks'). */
export const makingNow = () => makings.size;
/** What a screen's `[timing]` line says of its cards: how many this read made, and how many another's making made while it waited. */
export function madeOf(cards: Map<string, Got>): string {
  const got = [...cards.values()];
  const joined = got.filter((c) => c.joined).length;
  return `${got.filter((c) => c.made && !c.joined).length} made${joined ? `, ${joined} joined` : ""}`;
}

/** How many times madeShared may make a card again that a making it joined didn't serve (failed, moved, another mark): past it, it makes
 *  the card itself without looking for a making in flight. Waiting on a making of another part (a card each screen makes its own part of,
 *  one after the other: Home's, then the Games tab's, then sports results') isn't a round: each wait ends with a making done. */
const ROUNDS = 3;

/**
 * The misses made, each card by one making on this server at a time (`makings`), whichever request asks:
 *   - one being made for this screen's part (or Home's, which every making makes) is joined: this read waits for that making and takes its
 *     card, if it fits (fitsWant: the part, the mark, the column) and what it was made of still holds (its game's and season's versions
 *     now, its next moment still to come: a write landing after that making read the game moves them, and this read makes it again, so a
 *     look after your own move never shows the game before it);
 *   - one being made without this screen's part is waited for, then made with it (keptParts carries the other's into it), never made
 *     beside it: as soon as that making ends, while this read waits on the rest;
 *   - the rest are made here (makeCards), and registered before this read waits on anything (nothing between its look at the makings and
 *     its own making's start waits), so a request after it (a second tab, the phone asking again after it gave up, another waiting on the
 *     same making) joins them. One whose making finished after this read looked at the kept cards (`raced`) is looked for there again first,
 *     inside that making, and made only if it isn't kept. A making that fails is let go, so the next look tries again; whoever waited on
 *     it makes theirs. One a making left out (no such game, or making it threw: logged) is left out of the reads that joined it too.
 * Background work (cards-warm.ts) joined or waited on is promoted: it pauses for looks no more.
 */
async function madeShared(wants: Want[], o: Reading, screen: Screen, readAt: number, round = 0): Promise<Map<string, Got>> {
  const out = new Map<string, Got>();
  const kind = o.readOnly ? "ro" : "rw";
  const keyOf = (w: Want) => `${kind}|${pairKey(w.leagueId, w.seat)}`;
  const part = SCREENS[screen].part;
  const makes = (m: Making) => part === "moves" || [...m.parts].some((s) => SCREENS[s].part === part);
  // From here to the making's start nothing waits, so no other request can come between a look at the makings and this one's own.
  const joined: [Want, Making][] = [];
  const blocked: Want[] = [];
  const blockers: Promise<unknown>[] = [];
  const mine: Want[] = [];
  const raced: Want[] = [];
  for (const w of wants) {
    const m = round < ROUNDS ? makings.get(keyOf(w)) : undefined;
    if (!m) {
      mine.push(w);
      if ((finished.get(keyOf(w)) ?? -Infinity) >= readAt) raced.push(w);
    } else {
      promote(m.bg);
      if (makes(m)) joined.push([w, m]);
      else {
        blocked.push(w);
        blockers.push(m.made.catch(() => {}));
      }
    }
  }
  const parts = o.readOnly ? new Set<Screen>([screen]) : partsFor(screen);
  const made = mine.length
    ? startMaking(
        mine,
        keyOf,
        async () => {
          const kept = raced.length ? (await fromKept(raced, screen)).out : new Map<string, Got>();
          const rest = mine.filter((w) => !kept.has(pairKey(w.leagueId, w.seat)));
          const got = rest.length ? await makeCards(rest, o, parts, screen === "home" ? "home" : "kept") : new Map<string, Got>();
          for (const [k, g] of kept) got.set(k, g);
          return got;
        },
        parts
      )
    : null;
  // What was waited for, made (or joined) once what it waited on ends and this read's own making has made its cards: never once that
  // making has failed (the read fails with it, and nothing would serve what this made: the second review of the rebuild fix, finding 4).
  // On one core the makings take turns anyway, so starting it after its own costs the read nothing.
  const later = blocked.length ? Promise.all([...blockers, made]).then(() => madeShared(blocked, o, screen, readAt, round)) : null;
  later?.catch(() => {}); // awaited below; a failure surfaces there
  const again: Want[] = [];
  if (made) for (const [k, got] of await made) out.set(k, got);
  const check: [Want, Got][] = [];
  for (const [w, m] of joined) {
    const got = await m.made.then(
      (r) => r.get(pairKey(w.leagueId, w.seat)),
      () => "failed" as const
    );
    if (got === undefined) continue;
    if (got === "failed" || !fitsWant(w, got, screen)) again.push(w);
    else check.push([w, got]);
  }
  for (const [w, got] of await stillHolds(check)) {
    if (got) out.set(pairKey(w.leagueId, w.seat), { ...got, joined: true });
    else again.push(w);
  }
  if (later) for (const [k, got] of await later) out.set(k, got);
  // Round again: what didn't fit, failed or moved is made (or joined, if another request started it meanwhile).
  if (again.length) for (const [k, got] of await madeShared(again, o, screen, readAt, round + 1)) out.set(k, got);
  return out;
}

/**
 * One kept card made again as a look would make it, with these parts (cards-warm.ts: the cards a release made stale, before anyone looks):
 * at its own mark, settled first, its sheet said where it's kept, and kept. Registered as any making is, so a look that asks for it while
 * it's made waits for it (and promotes it, cards-warm.ts runs it as background work) rather than making it beside it; "busy" where a look
 * was making the seat's card and kept it at this mark with these parts (waited for), "fresh" where one was kept so at or after `since`
 * (the warm-up's look at whether it's still stale), "left out" where it couldn't be made (logged, as a look's making logs it); "kept" where
 * it was made and kept, "made" where it was made and not kept (its settle failed, a part caught, or a part reads a game being played: the
 * next look makes it again; the third review of the rebuild fix, finding 3).
 */
export async function warmCard(leagueId: string, seat: string, mark: number, parts: ReadonlySet<Screen>, since = Infinity): Promise<"kept" | "made" | "busy" | "fresh" | "left out"> {
  const key = `rw|${pairKey(leagueId, seat)}`;
  // A look making this seat's card now may be making it at another mark (Home's own, the season's: the review of the first look after a
  // release, finding 6): waited for, then this mark's looked for.
  let waited = false;
  for (let m = makings.get(key); m; m = makings.get(key)) {
    waited = true;
    await m.made.catch(() => {});
  }
  const kept = keptAt.get(`${key}|${mark}`);
  if (kept && kept.at >= since && [...parts].every((s) => kept.parts.includes(SCREENS[s].part))) return waited ? "busy" : "fresh";
  const w: Want = { leagueId, seat, markOf: () => mark };
  const started = Date.now();
  const made = await startMaking([w], () => key, () => makeCards([w], {}, parts, "kept", true), parts);
  if (!made.has(pairKey(leagueId, seat))) return "left out";
  return (keptAt.get(`${key}|${mark}`)?.at ?? -1) >= started ? "kept" : "made";
}

/** `make()` started as the making of these cards, registered in `makings` till it settles (and its end said in `finished`). */
function startMaking(wants: Want[], keyOf: (w: Want) => string, make: () => Promise<Map<string, Got>>, parts: ReadonlySet<Screen>): Promise<Map<string, Got>> {
  const m: Making = { made: make(), parts, bg: backgroundNow() };
  for (const w of wants) makings.set(keyOf(w), m);
  const end = () => {
    const at = Date.now();
    for (const w of wants) {
      const k = keyOf(w);
      if (makings.get(k) === m) makings.delete(k);
      finished.delete(k);
      finished.set(k, at);
    }
    while (finished.size > FINISHED) finished.delete(finished.keys().next().value!);
  };
  m.made.then(end, end);
  return m.made;
}

/** Each card another making made, or null where its game's or season's version has moved since that making read them, or its next moment
 *  has passed: a write after it, or the clock. One that making served from a kept card (`raced`) held when it was read: as it is. Where
 *  the versions can't be read (logged), null for each made one: made again here, rather than the screen failing for a card already made
 *  (the review of the first look after a release, finding 3). */
async function stillHolds(made: [Want, Got][]): Promise<[Want, Got | null][]> {
  const ask = made.filter(([, g]) => g.made);
  if (!ask.length) return made;
  let rows: { league_id: string; league_v: string; season_v: string }[];
  try {
    ({ rows } = await pool.query(
      `SELECT k.league_id, COALESCE(lv.v, 0)::text AS league_v, COALESCE(sv.v, 0)::text AS season_v
         FROM unnest($1::uuid[], $2::uuid[]) WITH ORDINALITY AS k(league_id, season_id, i)
         LEFT JOIN league_versions lv ON lv.league_id = k.league_id LEFT JOIN season_versions sv ON sv.season_id = k.season_id
        ORDER BY k.i`,
      [ask.map(([w]) => w.leagueId), ask.map(([, g]) => g.of?.season_id ?? null)]
    ));
  } catch (e) {
    console.error("[cards] reading the versions of cards another making made:", e);
    return made.map(([w, got]) => [w, got.made ? null : got]);
  }
  const now = Date.now();
  const read = new Map(ask.map(([w], i) => [w, rows[i] as (typeof rows)[number] | undefined]));
  return made.map(([w, got]) => {
    if (!got.made) return [w, got];
    const v = read.get(w);
    const of = got.of;
    const holds = !!of && !!v && v.league_id === w.leagueId && v.league_v === of.league_v && v.season_v === of.season_v && (of.nextAt === null || of.nextAt > now);
    return [w, holds ? got : null];
  });
}

/** A card to keep, as the insert reads it. */
export type Keep = { league_id: string; seat: string; mark: number; season_id: string | null; league_v: string; season_v: string; next_at: string | null; final: boolean; list: string; view?: string | null };

/** The misses, made and kept: each league settled once, then each of its seats' cards made from the state it's left in (read only:
 *  neither, `Reading`), with `parts` (madeShared's: the asking screen's part and what's read with it, kept or not: a card that won't be
 *  kept, its settle failed or a part reads a game being played, is served to this look alone, and anything more it made would be made
 *  again every look, production's hub, 2026-12-18: three such cards, every part each, 16 s on the micro; anything less, the screen read
 *  with it would make the card again in the same request, the review of the CPU pass, finding 3: the show tab's Games tab and episodes
 *  reads; a read-only look's, its own screen's alone; the warm-up's, the parts the card had, less what
 *  reads a game being played: `leaveLive`) and its sheet said as `sheet` says (CardOf).
 *  Run as background work (cards-warm.ts), it pauses between its steps while a request is answered (looks.ts yieldToLooks). */
async function makeCards(wants: Want[], o: Reading, parts: ReadonlySet<Screen>, sheetFor: "home" | "kept", leaveLive = false): Promise<Map<string, Got>> {
  const out = new Map<string, Got>();
  const byLeague = new Map<string, Want[]>();
  for (const w of wants) byLeague.set(w.leagueId, [...(byLeague.get(w.leagueId) ?? []), w]);
  const leagues = [...byLeague.keys()];
  await yieldToLooks();
  // An account's season mark, once a making (a sheet's mark: homeList), as the look's own read keeps it (marks.ts).
  const marksRead = new Map<string, Promise<number>>();
  const seasonMark = (userId: string, seasonId: string) => {
    const k = `${userId}|${seasonId}`;
    if (!marksRead.has(k)) marksRead.set(k, seasonSchedules([seasonId]).then((s) => seasonMarks(userId, [seasonId], s)).then((m) => m.get(seasonId) ?? 0));
    return marksRead.get(k)!;
  };
  // Whatever is due, done first (a look today does it), so the card is of the game as the next look leaves it. Never in a deleted game:
  // nobody can see it, so its bots, its next episode, its waivers and its draft's pushes wait (today's reads only read it). Its card is
  // made of it as it stands, as they read it, and a restore moves its version (0480), so the next look after one settles it.
  // A read-only look (an admin's, as someone) settles nothing either.
  const { rows: open } = o.readOnly ? { rows: [] } : await pool.query("SELECT id FROM leagues WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL", [leagues]);
  const before = await leagueStates(open.map((r) => r.id as string));
  // A game whose settle failed: its cards are made of it as it stands (a look's read goes on after one: readHere's catch) but never kept,
  // so the next look settles it again, as the next look at the game does today, rather than a kept card holding till its next moment.
  // Whether each has anything due is read side by side; the writes that do it go one at a time: two of them at once could each hold a
  // row the other waits for (two own-pace sports games on a season moving the same people's seats: sport-pace.ts), and Postgres would
  // fail one, someone's look with it.
  const unsettled = new Set<string>();
  const writes = oneAtATime();
  await yieldToLooks();
  await Promise.all(
    [...before].map(([id, state]) =>
      settleLeague(id, state, writes).catch((e) => {
        console.error(`[cards] settling ${id}:`, e);
        unsettled.add(id);
      })
    )
  );
  await yieldToLooks();
  // Versions before the state: a write landing between them leaves a card with older versions than what it holds, made again next time.
  const vs = await cardContexts(leagues);
  const states = await leagueStates(leagues);
  const keep: Keep[] = [];
  await Promise.all(
    [...vs.values()].map(async (v) => {
      const state = states.get(v.id);
      if (!state) return;
      const live = liveFor(v.live, v.of.clock, state);
      for (const w of byLeague.get(v.id) ?? []) {
        const now = Date.now();
        let made: Awaited<ReturnType<typeof homeList>>;
        try {
          await yieldToLooks();
          const sheet = o.readOnly ? false : sheetFor === "home" ? "home" : unsettled.has(v.id) ? false : "kept";
          made = await homeList(v.id, state, w.seat, w.markOf, { ...v.of, now, parts, sheet, live, leaveLive, seasonMark, was: before.get(v.id) });
        } catch (e) {
          // A card that can't be made is left out (logged), as dueMoves leaves out a game it can't read: the others are made and kept.
          // Home then shows nothing of that game's moves, progress or results, where today's read catches what it catches (homeList
          // does the same) and fails whole for the rest.
          console.error(`[cards] making ${v.id} seat ${w.seat || "-"}:`, e);
          continue;
        }
        out.set(pairKey(w.leagueId, w.seat), {
          mark: made.mark,
          list: frozenForChecks(made.list),
          view: made.view,
          made: true,
          of: { league_v: v.league_v, season_v: v.season_v, season_id: v.season_id, nextAt: made.nextAt },
        });
        // Each card made, by id, seat, mark and parts alone, for a check that counts makings (CARDS_LOG_MAKINGS=1; never on production).
        if (process.env.CARDS_LOG_MAKINGS === "1") console.log(`[cards] made game=${v.id} seat=${w.seat || "-"} mark=${made.mark === ALL ? "all" : made.mark} parts=${[...parts].sort().join("+") || "home"}${backgroundNow() ? " background" : ""}`);
        // While a game of its own is being played, only a card that reads nothing of it live is kept (BACKLOG 515: Home's).
        if ((live && made.readsLive) || !made.kept || unsettled.has(v.id)) continue;
        keep.push({ league_id: v.id, seat: w.seat, mark: made.mark, season_id: v.season_id, league_v: v.league_v, season_v: v.season_v, next_at: made.nextAt === null ? null : new Date(made.nextAt).toISOString(), final: made.final, list: JSON.stringify(made.list), view: made.view });
      }
    })
  );
  if (keep.length && !o.readOnly) {
    await keptParts(keep, out);
    await keepCards(keep, out, pool);
  }
  if (!o.readOnly) dropDaily();
  return out;
}

/**
 * The parts other screens made of a card that's being made again, kept in it: where the kept card at that game, seat and mark holds
 * (made of the same versions as this making, by this format and engine, its next moment still to come), each part it has and this
 * making didn't make (the hub's, the sports results', the Games tab's with its view, the episodes read's with its episodes seen) goes
 * into this one, whose next moment is then the earlier of the two and final only if both were. So each screen makes only its own part
 * and none undoes another's: Home's miss after the hub's keeps the hub's part. Two makings at once may each keep only theirs: the other
 * screen's next look makes its part again. A card that can't be read is kept as made (logged).
 */
export async function keptParts(keep: Keep[], out: Map<string, Got>) {
  try {
    const { rows } = await pool.query(
      `SELECT c.league_id, c.seat, c.mark, c.list, c.view::text AS view, c.next_at, c.final
         FROM json_to_recordset($1::json) AS x(league_id UUID, seat TEXT, mark INT, league_v BIGINT, season_v BIGINT)
         JOIN game_cards c ON c.league_id = x.league_id AND c.seat = x.seat AND c.mark = x.mark
        WHERE c.league_v = x.league_v AND c.season_v = x.season_v AND c.format = $2 AND c.engine = $3 AND (c.next_at IS NULL OR c.next_at > $4)`,
      [JSON.stringify(keep.map(({ league_id, seat, mark, league_v, season_v }) => ({ league_id, seat, mark, league_v, season_v }))), CARDS_FORMAT, ENGINE, new Date()]
    );
    for (const r of rows) {
      const k = keep.find((x) => x.league_id === r.league_id && x.seat === r.seat && x.mark === r.mark);
      if (!k) continue;
      const list = JSON.parse(k.list) as HomeList;
      const had = r.list as HomeList;
      const add = PART_KEYS.filter((p) => list[p] === undefined && had[p] !== undefined);
      if (!add.length) continue;
      const merged: HomeList = { ...list };
      for (const p of add) (merged as unknown as Record<string, unknown>)[p] = had[p];
      // The column's parts likewise: the Games tab's view goes with its part, the episodes seen with theirs.
      const cols = add.filter((p): p is "games" | "episodes" => p === "games" || p === "episodes");
      if (cols.length && r.view) {
        const column = (k.view ? JSON.parse(k.view) : {}) as Record<string, unknown>;
        const old = JSON.parse(r.view) as Record<string, unknown>;
        for (const p of cols) if (old[p] !== undefined) column[p] = old[p];
        k.view = Object.keys(column).length ? JSON.stringify(column) : null;
      }
      k.list = JSON.stringify(merged);
      const was = r.next_at === null ? null : new Date(r.next_at).getTime();
      const now = k.next_at === null ? null : Date.parse(k.next_at);
      k.next_at = was === null ? k.next_at : now === null || was < now ? new Date(was).toISOString() : k.next_at;
      k.final = k.final && r.final;
      // What it was made of, with the merged card's next moment: a request that joined this making checks that one (stillHolds), not the
      // made part's alone (the second review of the rebuild fix, finding 2: a lock of the kept part's could pass while it waited).
      const first = out.get(pairKey(r.league_id, r.seat));
      const of = first?.of && { ...first.of, nextAt: k.next_at === null ? null : Date.parse(k.next_at) };
      out.set(pairKey(r.league_id, r.seat), { mark: k.mark, list: frozenForChecks(merged), view: k.view ?? null, made: true, ...(of ? { of } : {}) });
    }
  } catch (e) {
    console.error("[cards] reading kept parts:", e);
  }
}

/** A game as a card's making reads it beside its state, with its versions then: whether a sports game on its season is being played,
 *  and homeList's `o` but the moment. */
export interface CardContext {
  id: string;
  season_id: string | null;
  league_v: string;
  season_v: string;
  live: boolean;
  of: Omit<CardOf, "now">;
}

/** What a card's making reads of each of these games beside its state (those that exist), in one read: the checks' too (cards-clock.js).
 *  Its moment is this process's (`now`), as the rest of the making's is (homeList's): production's clocks agree, and a check's process
 *  clock (sim-clock.js: the NFL slate fixture's Sunday) is the one its games are being played by. */
export async function cardContexts(leagueIds: string[], now = new Date()): Promise<Map<string, CardContext>> {
  const { rows } = await pool.query(
    `SELECT l.id, l.name, l.settings->>'leagueTypeId' AS type_id, ss.id AS season_id, l.couch_id, l.created_at, l.solo, s.kind = 'sport' AS sport, s.kind = 'awards' AS awards, ${BALLOT_SQL} AS ballot, COALESCE((SELECT v FROM league_versions WHERE league_id = l.id), 0)::text AS league_v,
            COALESCE((SELECT v FROM season_versions WHERE season_id = ss.id), 0)::text AS season_v,
            -- A game being played as the sports read knows it (live-lines.ts beingPlayed, within its 8 hours) or nearly: begun in the last
            -- 12 hours (or with no start, said to be on), and neither kept final with its lines nor over without a final.
            EXISTS (SELECT 1 FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
                     WHERE e.season_id = ss.id
                       AND ((e.starts_at <= $2 AND e.starts_at > $2 - interval '12 hours') OR (f.starts_at <= $2 AND f.starts_at > $2 - interval '12 hours')
                            OR (COALESCE(f.starts_at, e.starts_at) IS NULL AND f.state = 'in'))
                       AND NOT (COALESCE(f.final, false) AND f.lines IS NOT NULL) AND NOT COALESCE(f.state = 'post' AND NOT COALESCE(f.final, false), false)) AS live,
            ARRAY(SELECT rm.player_id FROM league_memberships rm WHERE rm.league_id = l.id AND rm.role = 'commissioner' AND rm.player_id IS NOT NULL ORDER BY rm.player_id) AS runner_ids,
            COALESCE((SELECT json_agg(json_build_array(m.player_id, m.user_id, m.results_seen_through, ${MEMBER_IMMEDIATE_SQL}) ORDER BY m.seat_slot, m.created_at)
                        FROM league_memberships m LEFT JOIN user_settings us ON us.user_id = m.user_id
                       WHERE m.league_id = l.id AND m.player_id IS NOT NULL), '[]') AS holders
       FROM leagues l LEFT JOIN shows s ON s.slug = l.settings->>'showId'
       LEFT JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.id = ANY($1::uuid[])`,
    [leagueIds, now]
  );
  const clocks = await seasonClocks([...new Set(rows.map((v) => v.season_id as string | null).filter((id): id is string => !!id))], pool, now);
  const out = new Map<string, CardContext>();
  for (const v of rows) {
    const holders: Record<string, string[]> = {};
    const marked: Record<string, number | null> = {};
    const immediate: Record<string, boolean> = {};
    for (const [p, u, m, now] of v.holders as [string, string, number | null, boolean][]) {
      if (!holders[p]) {
        marked[p] = m;
        immediate[p] = now === true;
      }
      (holders[p] ??= []).push(u);
    }
    out.set(v.id, {
      id: v.id,
      season_id: v.season_id,
      league_v: v.league_v,
      season_v: v.season_v,
      live: v.live,
      of: {
        version: v.league_v,
        runnerIds: v.runner_ids ?? [],
        holders,
        marked,
        immediate,
        clock: v.season_id ? clocks.get(v.season_id) : undefined,
        seasonId: v.season_id,
        couchId: v.couch_id,
        since: new Date(v.created_at).getTime(),
        sport: v.sport ? { solo: v.solo ?? null } : null,
        name: v.name,
        solo: v.solo ?? null,
        // As the listing names its kind (show-space.ts games): a sport's by the name it was given, a show's by its type's.
        gameType: v.type_id || "classic-draft",
        gameName: v.sport ? kindOf(v.name as string) : gameName(v.type_id, !!v.awards, v.ballot),
      },
    });
  }
  return out;
}

/** What homeList reads of a game beside its state: who runs it, who holds each seat (in order: seat_slot, then when they joined), the
 *  moment it's made at and its season's clock; and for the hub's part, its season, its couch and when it was made (Couch points count
 *  no move before it). */
export interface CardOf {
  runnerIds: string[];
  holders: Record<string, string[]>;
  /** Each seat's own reveal mark (its first account's results_seen_through), for the mark a sheet is read at (markOver). */
  marked?: Record<string, number | null>;
  /** And whether that account sees results straight away (guard.ts MEMBER_IMMEDIATE_SQL), for the mark Home reads the seat at (homeMark). */
  immediate?: Record<string, boolean>;
  /** How far an account is on a season (marks.ts seasonMarks: seenThrough's, kept), for a sheet's mark; the making's, once each. */
  seasonMark?: (userId: string, seasonId: string) => Promise<number>;
  now: number;
  clock?: SeasonClock;
  /** The game's version, read before its state: for what's kept by it (hub-standing.ts finalStandingAt). */
  version?: string;
  seasonId: string | null;
  couchId: string | null;
  since: number;
  /** A game on a sport's season: whether it's a season's public pool (its table, the top and you: game-view.ts poolTop). */
  sport: { solo: "public" | "practice" | null } | null;
  /** Its name and whether it's on no couch, as the listing has them (show-space.ts games): the Games tab's view is made with them. */
  name: string;
  solo: "public" | "practice" | null;
  /** Its type and the kind it's called by, as the listing has them: the episodes' lines are made with them. */
  gameType: string;
  gameName: string;
  /** The screens whose parts to make (partsFor); every one when not said (the checks'). Home's are made whatever it says. */
  parts?: ReadonlySet<Screen>;
  /** Whether to say a sheet's move (HomeList `sheetMove`): "home" when Home asked (its look reads it now), "kept" only where the card will
   *  be kept (another screen's miss: its look never reads the sheet, so saying it there pays off only at Home's next look, from the kept
   *  card: the review of the CPU pass, finding 2), never (false, or not said) for an admin's look as someone, whose Home reads sheets in
   *  full, nor where the game's settle failed. */
  sheet?: "home" | "kept" | false;
  /** A sports game on its season is being played (cardContexts' `live`): the card is kept only where none of the parts made reads the
   *  live feed (the `readsLive` homeList answers). */
  live?: boolean;
  /** The warm-up's (cards-warm.ts): while `live`, the parts that read the live feed are left out, so the card is kept. */
  leaveLive?: boolean;
  /** The game's state before this making settled it (makeCards), when it did: today's read works out whether a seat sees games being
   *  played, and whether a game is over, from the state it finds, before it readies it (the sports review's finding 5). */
  was?: LeagueState;
}

/** The cards made, kept (each of a game that still exists: one hard-deleted since its state was read has none) and remembered. A failure
 *  to keep them is logged and leaves them unkept: they were made and are served, and the next look makes them again. In one order, by
 *  game, seat and mark, the rows written and the old ones let go alike: two loads of one person's Home (two tabs, or Home and Back to it)
 *  that miss the same games make them in whatever order their settles finish, and taking the same rows in opposite orders would deadlock
 *  (one waits a second, deadlock_timeout, and keeps nothing). `db`: the checks' (card-deadlocks.js). */
export async function keepCards(keep: Keep[], out: Map<string, Got>, db: Queryable = pool) {
  try {
    // The view goes in as the text it was made as (json keeps it verbatim), so the Games tab reads back what it would have served.
    const { rows } = await db.query(
      `INSERT INTO game_cards AS c (league_id, seat, mark, engine, format, season_id, league_v, season_v, next_at, final, list, view, made_at)
       SELECT x.league_id, x.seat, x.mark, $2, $3, x.season_id, x.league_v, x.season_v, x.next_at, x.final, x.list::json, x.view::json, clock_timestamp()
         FROM json_to_recordset($1::json) AS x(league_id UUID, seat TEXT, mark INT, season_id UUID, league_v BIGINT, season_v BIGINT, next_at TIMESTAMPTZ, final BOOLEAN, list TEXT, view TEXT)
         JOIN leagues l ON l.id = x.league_id
        ORDER BY x.league_id, x.seat COLLATE "C", x.mark
       ON CONFLICT (league_id, seat, mark) DO UPDATE SET engine = EXCLUDED.engine, format = EXCLUDED.format, season_id = EXCLUDED.season_id,
         league_v = EXCLUDED.league_v, season_v = EXCLUDED.season_v, next_at = EXCLUDED.next_at, final = EXCLUDED.final, list = EXCLUDED.list, view = EXCLUDED.view,
         made_at = EXCLUDED.made_at
       RETURNING league_id, seat, mark, (extract(epoch FROM made_at) * 1000000)::bigint::text AS stamp`,
      [JSON.stringify(keep), ENGINE, CARDS_FORMAT]
    );
    const viewOf = new Map(keep.map((k) => [`${k.league_id}|${k.seat}|${k.mark}`, k.view ?? null]));
    // Each card kept, when and with which parts (merged: keptParts), for the warm-up (warmCard). A read-only look keeps nothing.
    const at = Date.now();
    for (const r of rows) {
      const list = out.get(pairKey(r.league_id, r.seat))?.list;
      if (!list) continue;
      const k = `rw|${pairKey(r.league_id, r.seat)}|${r.mark}`;
      keptAt.delete(k);
      keptAt.set(k, { at, parts: ["moves", ...PART_KEYS.filter((p) => list[p] !== undefined)] });
    }
    while (keptAt.size > FINISHED) keptAt.delete(keptAt.keys().next().value!);
    // Not the warm-up's (cards-warm.ts): it runs in instrumentation.ts's bundle, whose copy of this module no look reads, and what it
    // remembered there would only take memory (the review of the first look after a release, finding 5). A look reads the card kept.
    if (!backgroundNow())
      for (const r of rows) {
        const got = out.get(pairKey(r.league_id, r.seat));
        if (got) remember(pairKey(r.league_id, r.seat), r.mark, r.stamp, got.list, viewOf.get(`${r.league_id}|${r.seat}|${r.mark}`));
      }
    // A seat's cards at marks it's moved past, a week old: let go (storage: about one card a seat). A fresh one is left, for someone
    // sharing the seat at another mark, and so is one that still holds (its versions, format and engine as keptCards weighs them, its
    // next moment still to come or none): a seat is read at two marks (Home at its own, the hub and the Games tab at the season's), and a
    // card that holds is never made again (a final one, or one at your own pace with nothing to come), so its made_at says nothing of
    // whether it's still read (the review of `episodes` and a game's page, finding 3). A mark moving moves the game's version (0480), so
    // only cards of a finished game at marks still read hold: a few a seat, their columns let go after VIEW_DAYS (dropOldViews). Taken
    // in the same order first.
    await db.query(
      `DELETE FROM game_cards d WHERE (d.league_id, d.seat, d.mark) IN (
         SELECT c.league_id, c.seat, c.mark FROM game_cards c JOIN json_to_recordset($1::json) AS x(league_id UUID, seat TEXT, mark INT)
             ON c.league_id = x.league_id AND c.seat = x.seat AND c.mark <> x.mark
           LEFT JOIN league_versions lv ON lv.league_id = c.league_id
           LEFT JOIN season_versions sv ON sv.season_id = c.season_id
          WHERE c.made_at < now() - interval '7 days'
            AND NOT (c.league_v = COALESCE(lv.v, 0) AND c.season_v = COALESCE(sv.v, 0) AND c.format = $2 AND (c.final OR c.engine = $3)
                     AND (c.next_at IS NULL OR c.next_at > now()))
          ORDER BY c.league_id, c.seat COLLATE "C", c.mark FOR UPDATE OF c)`,
      [JSON.stringify(keep.map(({ league_id, seat, mark }) => ({ league_id, seat, mark }))), CARDS_FORMAT, ENGINE]
    );
  } catch (e) {
    console.error("[cards] keeping:", e);
  }
}

/**
 * The columns of finished games' cards made more than VIEW_DAYS ago, let go (BACKLOG 511): a final card is never made again while its
 * versions hold, so its view and episodes seen (12 to 35 KB a game, seat and mark) would be kept for good. Its list stays, for the
 * screens that read only that; a screen that needs the column (needsColumn) finds none, misses, and makes the card again, kept with a
 * column and made_at now. This server's memory of those columns goes too, so it misses the same way. Rows taken in the order keepCards
 * takes them, a row being kept right now skipped (it's being made again anyway), so it never waits on a keep. `leagues`: the checks'
 * own games, never anyone else's. Answers how many it let go.
 */
export async function dropOldViews(o: { db?: Queryable; days?: number; leagues?: string[] } = {}): Promise<number> {
  const { rows } = await (o.db ?? pool).query(
    `UPDATE game_cards c SET view = NULL
       FROM (SELECT league_id, seat, mark FROM game_cards
              WHERE final AND view IS NOT NULL AND made_at < now() - make_interval(days => $1) AND ($2::uuid[] IS NULL OR league_id = ANY($2::uuid[]))
              ORDER BY league_id, seat COLLATE "C", mark FOR UPDATE SKIP LOCKED) d
      WHERE c.league_id = d.league_id AND c.seat = d.seat AND c.mark = d.mark
      RETURNING c.league_id, c.seat, c.mark`,
    [o.days ?? VIEW_DAYS, o.leagues ?? null]
  );
  for (const r of rows) views.delete(`${pairKey(r.league_id, r.seat)}|${r.mark}`);
  return rows.length;
}

/** dropOldViews once a day on a production server, after a making's keep (the database is awake then: it wakes nothing), and once after
 *  each start. Never awaited: a look never waits on it. A check calls dropOldViews itself, on its own games. */
let droppedAt = 0;
function dropDaily() {
  if (process.env.NODE_ENV !== "production" || Date.now() - droppedAt < 24 * 3600_000) return;
  droppedAt = Date.now();
  dropOldViews().then(
    (n) => n && console.log(`[cards] let go of ${n} finished games' columns`),
    (e) => console.error("[cards] letting go of finished games' columns:", e)
  );
}

/**
 * One seat's Home list, made from the game's state as the routes read it: unstamped where they read it so (the home's own list of
 * states, progressOf), and with air times stamped where they stamp first (dueMoves, the runner's moves). Its mark, its next moment
 * and whether it's final come with it, whether it may be kept (not when it caught a failure), and whether a part made reads the live
 * feed (`readsLive`: no such card is kept while a sports game on its season is being played).
 */
export async function homeList(
  leagueId: string,
  state: LeagueState,
  seat: string,
  markOf: Want["markOf"],
  o: CardOf
): Promise<{ list: HomeList; view: string | null; mark: number; nextAt: number | null; final: boolean; kept: boolean; readsLive: boolean }> {
  const s0 = copyState(state);
  let s1 = copyState(state);
  // Air times that can't be stamped: dueMoves leaves the moves out (its catch, below), the runner's moves go on without them (the home's
  // own `.catch(() => {})`).
  const unstamped = await stampAirTimes(pool, s1, leagueId).then(
    () => null,
    (e: unknown) => e ?? new Error("air times")
  );
  const player = seat || null;
  const late = player ? (s1.players?.find((p: { id: string }) => p.id === player) as { lateJoin?: { startEpisode?: unknown; catchingUp?: unknown } } | undefined)?.lateJoin : null;
  const lj = late ? { start: Number.isInteger(late.startEpisode) ? (late.startEpisode as number) : null, catchingUp: !!late.catchingUp } : null;
  const mark = markOf(lj);
  const seen = mark === ALL ? null : mark;
  const G = StateLogic.GhostLogic;

  // What today's reads catch, caught here part by part the same way and logged as they log it, so a game that fails in one of them
  // shows on Home as it does today. A card that caught anything isn't kept: the next look makes it again, as today's read reads again.
  // Air times that can't be stamped are caught whoever it's for: the runner's moves and draft are worked out on the state half stamped.
  let caught = !!unstamped;
  let moves: ActionItem[] = [];
  let movesRun: ActionItem[] | undefined;
  let runFailed = false;
  let lateMoves: HomeList["late"] = null;
  let commish: CommissionerItem[] = [];
  if (player) {
    // dueMoves' catch: its air times, the seat's moves and its late window, then whoever runs it's to-dos. Moves that fail leave the
    // seat none, and its runner none of the to-dos either (read after them there; and its runner's own moves read the seat's, so they'd
    // fail with them). Whoever runs it's moves can fail alone (the results item is theirs only): they get nothing, the player's stand.
    // To-dos that fail leave the moves. Whoever runs it's parts are worked out only for a seat someone running it holds, as dueMoves
    // works them out for a commissioner alone: a seat nobody runs never fails or logs on them.
    const failed = (e: unknown) => {
      console.error(`[actions] league ${leagueId}:`, e);
      caught = true;
    };
    const runs = o.runnerIds.includes(player);
    try {
      if (unstamped) throw unstamped;
      s1 = await stampLineupDue(s1); // as dueMoves (sports/lineup-due.js)
      const tw = await twistRows(pool, s1, leagueId);
      moves = actionItems(s1, player, seen, { commissioner: false, ...tw });
      if (runs) {
        try {
          const run = actionItems(s1, player, seen, { commissioner: true, ...tw });
          if (JSON.stringify(run) !== JSON.stringify(moves)) movesRun = run;
        } catch (e) {
          failed(e);
          runFailed = true;
        }
      }
      // At your own pace (due-moves.ts): the episode that aired is open late only to a seat whose watch mark is the one before it.
      // dueMoves works its moves out only for that mark, so a failure working them out costs the seat its moves and to-dos there alone.
      if (G.playsOwnPace(s1, player)) {
        const w = G.lateWindow(s1, player, -1, o.now);
        if (w) {
          const at = w.episode - 1;
          const weekly = (it: { kind: string }) => it.kind === "lineup" || it.kind === "pick";
          try {
            const items = actionItems(G.lateCopy(s1, w.episode), player, at).filter((it) => weekly(it) && it.episode === w.episode);
            lateMoves = { at, items: items.map((it) => ({ ...it, deadline: w.until, late: true }) as ActionItem) };
          } catch (e) {
            failed(e);
            lateMoves = { at, items: [], failed: true };
          }
        }
      }
      if (runs && !runFailed) {
        try {
          commish = commissionerItems(s1);
        } catch (e) {
          failed(e);
        }
      }
    } catch (e) {
      failed(e);
      moves = [];
      movesRun = undefined;
      runFailed = false;
      lateMoves = null;
    }
  }

  const scores = StateLogic.piecesOf(s0).scores;
  const weekly = scores === "moments" || scores === "survive";
  let progress: WeekProgress | null = null;
  if (weekly) {
    // progressOf's catch (season-games.ts).
    try {
      progress = weekProgress(s0, player, (id) => o.holders[id]?.[0] ?? null, { counts: false });
    } catch (e) {
      console.error(`[cards] progress ${leagueId}:`, e);
      caught = true;
    }
  }
  const results = resultsOf(s0);
  const asked = askOfState(s0);
  // What reads the live feed (live-lines.ts: the lines so far of a game being played, which no version moves), so a card with it isn't
  // kept while a sports game on its season is being played (BACKLOG 515: every card on such a season was made on every look). The sports
  // results', the Games tab's and the episodes read's parts read the game readied with it. A part of a game's questions are graded on it
  // whoever asks (answer-points.ts sportsGamesFor), so the hub's standing and the sheet of such a game read it too; and a game scored by a
  // sport's stats readied for a seat that sees everything has its lines so far stamped (sports/score.ts stampStats: any other game's stamp
  // is its finals alone, the same live or not). Home's own parts read the game as stored: kept, each game's start among their moments
  // (the season's next game's, clockMoments) and anything stored of a game (its state, its final) moving the season's version.
  const fedLive = !!partOf(s0);
  const readsFeed = (s: Screen) =>
    (s === "sports" && !!o.sport) || (!!player && (s === "games" || s === "archive" || s === "page" || s === "episodes")) || (s === "hub" && !!o.seasonId && fedLive);
  const wanted = o.parts ?? new Set<Screen>(Object.keys(SCREENS) as Screen[]);
  // The warm-up's making (`leaveLive`) leaves out what reads it while a game is played: made, the card wouldn't be kept (the review of the
  // first look after a release, finding 2: a sheet's hub part, graded on the live feed, threw the warm-up's work away).
  const parts = o.leaveLive && o.live ? new Set([...wanted].filter((s) => !readsFeed(s))) : wanted;
  // Each other screen's part is its own: what throws in one is logged, marked `failed` (that screen reads the game today's way, which
  // logs it as it does today) and costs neither Home's parts nor the card; what fails in Home's costs the card, and each other screen
  // then reads the game today's way (the hub's review, finding 1: neither screen may depend on the other's code). A card with a part that
  // threw (`partFailed`) is kept, but never final, and made again within PART_RETRY_MS (the release review's finding 3): kept final, a
  // one-off database error left that screen on today's read for good; not kept at all, a part that throws every time would make the card
  // again on every look of every screen (the hub's review, finding 3). What a part
  // catches as today's read catches it (a sheet's nights, a box score, the state a settle changed under it: `made.caught`) is marked
  // `failed` the same way, but the card isn't kept, as Home's own catches aren't: the next look makes it again, as today's read reads
  // again, rather than a finished game's card kept failed for good (the review of `episodes` and a game's page, finding 2).
  // The season's schedule, read once for whatever needs it: the hub's part, and the card's next moment (scheduleMoments) wherever a part
  // reads the season's airings or grades answers by them (the hub's, the sports results', the Games tab's and the episodes read's: an
  // episode fact research isn't sure of is pending until the episode's final results, episode-facts.ts). Home's parts alone read neither.
  let partFailed = false;
  let scheduled: Promise<SeasonSchedule | undefined> | undefined;
  const scheduleOf = () => (scheduled ??= o.seasonId ? seasonSchedules([o.seasonId]).then((m) => m.get(o.seasonId!)) : Promise.resolve(undefined));
  // The hub's part (hub-standing.ts), on the state as the hub reads it (unstamped), after Home's parts: the same calls as the hub's own
  // read.
  let hub: HubPart | undefined;
  // Background work (cards-warm.ts) pauses between parts while a request is answered.
  await yieldToLooks();
  if (parts.has("hub")) {
    hub = { today: null, standing: null, moves: [] };
    if (o.seasonId) {
      try {
        const onSeat = (p: string) => o.holders[p] ?? [];
        const schedule = await scheduleOf();
        const pieces = StateLogic.piecesOf(s0);
        hub.today = StateLogic.StageLogic.on(s0) ? "stages" : !pieces.hasQuestions && (pieces.hasCalls || pieces.hasBingo) ? "calls" : null;
        if (!hub.today) {
          const at = { who: (p: string) => onSeat(p)[0] ?? null, onSeat, seasonId: o.seasonId, couchId: o.couchId, schedule, version: o.version };
          hub.standing = await standingAt(leagueId, s0, player, mark === ALL ? EVERYTHING : mark, at);
          const won = await finalStandingAt(leagueId, s0, player, mark === ALL ? EVERYTHING : mark, at);
          if (won) hub.won = won;
        }
        hub.moves = movesOf(s0, schedule, o.since, onSeat);
      } catch (e) {
        console.error(`[cards] the hub's part of ${leagueId}:`, e);
        hub = { today: "failed", standing: null, moves: [] };
        partFailed = true;
      }
    }
  }
  // The game readied and walked as a read readies it (season-games.ts readHere), once for the parts that read it so (the sports results'
  // and the Games tab's), on a copy of the state as it was read: stamped, not settled again (league-read.ts stampedLeague: the making
  // settled it first). The games being played count for a seat that sees everything (liveAt), worked out as today's read works it out,
  // from the state it finds before it readies it: where this making's settle changed that, the state before it, and the card isn't kept
  // (the next look's read finds the settled state). Only where a part that reads it readied is made (`partReaders`): a card of Home's parts
  // and the hub's alone readies nothing, so the change costs it nothing (the release review's finding 4).
  const gamesOn = parts.has("games") || parts.has("archive") || parts.has("page");
  const liveOf = (s: LeagueState) => {
    const l = lateOf(s, player ?? "");
    const m = markOf(l && { start: l.startEpisode, catchingUp: l.catchingUp });
    return liveAt(s, player ?? "", m === ALL ? null : m);
  };
  const live = player ? liveOf(o.was ?? state) : false;
  // The sheet's, worked out where it's said (its own mark can count games being played where the card's doesn't: a stats game's lines
  // so far are stamped only for a mark that counts them).
  let sheetReadsLive = false;
  const partsLive = [...parts].some(readsFeed);
  // Home's sheet move reads it too, for a game with a sheet still to say (sheetPart), for the seat's first account: where Home asked, or
  // where the card will be kept (another screen's miss: never on a card that reads the live feed while a game is played, nor one that
  // caught a failure already) at the mark Home reads the seat at (the hub's and the Games tab's cards are at the season's mark, which
  // Home, at its own, never reads where they differ: the review of the speed fixes, finding 2). Never one that reads the live feed while
  // a game is played, below.
  // A seat one account holds: the account a look at it is from (a seat two share is read in full, as each one's sheet is their own).
  const atHome = player && o.immediate ? homeMark({ playerId: player, marked: o.marked?.[player] ?? null, immediate: o.immediate[player] ?? false }, lj) : mark;
  const sayIt = o.sheet === "home" || (o.sheet === "kept" && !caught && !(o.live && partsLive) && atHome === mark);
  const sheetHolder = sayIt && o.seasonMark && player && o.seasonId && o.holders[player]?.length === 1 && sheetPart(s0) ? o.holders[player][0] : null;
  // The sheet checks its own (below): it may read the game at another mark, or not be said at all (one that reads a game being played,
  // while one is), so it's counted for the copies alone, never for this (the second review of the rebuild fix, finding 3: Home's own
  // making caught a card for a sheet it then left out).
  const partReaders = [parts.has("sports") && !!o.sport, gamesOn, parts.has("episodes")].filter(Boolean).length;
  const readers = partReaders + (sheetHolder ? 1 : 0);
  if (player && o.was && partReaders && live !== liveOf(state)) caught = true;
  let readied: Promise<{ state: LeagueState; answers?: AnswerRow[] }> | undefined;
  const ready0 = () => (readied ??= stampedLeague(leagueId, copyState(state), { live }).then((r) => standingHere(leagueId, r, "")));
  // Each part reads its own copy where more than one is made (none may depend on what another's reading does to it).
  const ready = readers > 1 && !!player ? () => ready0().then((r) => ({ ...r, state: copyState(r.state) })) : ready0;
  // The sports results' part (sports/results.ts sportCard), made as their own read makes it: the game readied and walked, its view at the
  // mark, your answers graded. What it catches makes it `failed`.
  let sport: SportCard | null | undefined;
  await yieldToLooks();
  if (parts.has("sports")) {
    sport = null;
    if (o.sport) {
      try {
        const made = await sportCard(leagueId, state, player, mark === ALL ? null : mark, { solo: o.sport.solo, holders: o.holders, ready });
        sport = made.caught ? { today: "failed", part: null } : made.card;
        if (made.caught) caught = true;
      } catch (e) {
        console.error(`[cards] the sports results' part of ${leagueId}:`, e);
        sport = { today: "failed", part: null };
        partFailed = true;
      }
    }
  }
  // The Games tab's and the archive's part (season-games.ts gamesCard): the view their read makes, at the seat's mark, for its first
  // account (the read serves it to that account alone). What it catches makes it `failed`.
  let games: GamesPart | null | undefined;
  let view: string | null = null;
  const was = o.was && player ? { state: o.was, mark: ((m) => (m === ALL ? null : m))(markOf(((l) => l && { start: l.startEpisode, catchingUp: l.catchingUp })(lateOf(o.was, player)))) } : undefined;
  await yieldToLooks();
  if (gamesOn) {
    games = null;
    if (player) {
      try {
        const made = await gamesCard(leagueId, s0, player, seen, { seasonId: o.seasonId, couchId: o.couchId, name: o.name, solo: o.solo, runnerIds: o.runnerIds, holders: o.holders, ready, was });
        games = made.caught ? { ...made.part, today: "failed" } : made.part;
        view = made.caught ? null : made.view;
        if (made.caught) caught = true;
      } catch (e) {
        console.error(`[cards] the Games tab's part of ${leagueId}:`, e);
        games = { today: "failed", made: null, over: null, span: false, ended: 0, seen: null, waits: null };
        partFailed = true;
      }
    }
  }
  // The episodes read's part (season-episodes.ts episodesCard): each episode seen at the seat's mark, its results and who's still in. What
  // it catches makes it `failed`.
  let episodes: EpisodesPart | null | undefined;
  let seenJson: string | null = null;
  await yieldToLooks();
  if (parts.has("episodes")) {
    episodes = null;
    if (player) {
      try {
        const made = await episodesCard(leagueId, s0, player, seen, { gameType: o.gameType, gameName: o.gameName, name: o.name, ready });
        episodes = made.caught ? { ...made.part, today: "failed" } : made.part;
        seenJson = made.caught ? null : made.seen;
        if (made.caught) caught = true;
      } catch (e) {
        console.error(`[cards] the episodes' part of ${leagueId}:`, e);
        episodes = { today: "failed", skip: false, made: null, moments: false, catchingUp: false, results: { latest: 0, stages: {} }, stillIn: null };
        partFailed = true;
      }
    }
  }
  // Home's sheet move (home-cards.ts sheetMovesOf; today's: answers.ts questionMoves), made as today's makes it from gameQuestions: the
  // game readied and walked, at the mark gameQuestions reads it at (markOver, from the seat's late join, its own reveal mark and its
  // account's season mark: not always the card's, which is dueMoves'; kept with the sheet, and served only while it's still the one),
  // its questions read for the seat's account (their trivia plays: 0482 moves the card on one) and summed up as sheetMoves sums them.
  // One that throws is left unsaid (Home reads that sheet in full, logging what it logs), and the card is made again within ten minutes.
  let sheetMove: HomeList["sheetMove"];
  await yieldToLooks();
  if (sheetHolder) {
    try {
      const at = markOver(lateOf(s1, player!), { marked: o.marked?.[player!] ?? null }, await o.seasonMark!(sheetHolder, o.seasonId!));
      // Readied counting games being played as gameQuestions counts them at its mark (liveAt, from the state before this making's settle):
      // the card's readied game where that's the card's mark's way (`live`), else a copy of its own (your season mark can count them where
      // the card's doesn't: every held game of a sport's season shown, your mark everything, Home's card at its seat's; said nowhere, that
      // sheet was read in full on every look: the review of the CPU pass, finding 5). Where this making's settle changed it, the card
      // isn't kept, as for the card's own.
      const sheetLive = liveAt(o.was ?? state, player!, at);
      const reads = fedLive || (sheetLive && StateLogic.StatsLogic.on(s0));
      // While a sports game on its season is being played, a sheet that reads it isn't said: the card is kept without it, Home reads that
      // sheet in full, and the rest of Home's card is served (said, the card wasn't kept, and every look made it again whole: the review
      // of the speed fixes, finding 1).
      if (!(o.live && reads)) {
        sheetReadsLive = reads;
        if (o.was && liveAt(state, player!, at) !== sheetLive) caught = true;
        const walked = sheetLive === live ? await ready() : await stampedLeague(leagueId, copyState(state), { live: sheetLive }).then((r) => standingHere(leagueId, r, ""));
        const h: GameHere = {
          game: { leagueId, couchId: o.couchId, name: o.name } as Game,
          ref: { leagueId, name: o.name, gameType: o.gameType, gameName: o.gameName, yourRole: null, solo: o.solo, runnerIds: o.runnerIds },
          state: walked.state,
          playerId: player!,
          mark: at,
          userOf: (p) => o.holders[p]?.[0] ?? null,
          ...(walked.answers ? { answers: walked.answers } : {}),
        };
        sheetMove = { at: at ?? ALL, move: await homeSheetOf({ id: sheetHolder } as SessionUser, o.seasonId!, h, new Date(o.now)) };
      }
    } catch (e) {
      console.error(`[cards] the sheet's move of ${leagueId}:`, e);
      partFailed = true;
    }
  }
  // The card's column (CardColumn), as the texts each part was made as.
  const column = view !== null || seenJson !== null ? `{${[view !== null ? `"games":${view}` : "", seenJson !== null ? `"episodes":${seenJson}` : ""].filter(Boolean).join(",")}}` : null;
  const list: HomeList = {
    lj,
    moves,
    ...(movesRun ? { movesRun } : {}),
    ...(runFailed ? { runFailed: true as const } : {}),
    late: lateMoves,
    commish,
    draftSoon: draftSoonOf(s0, o.runnerIds),
    draftSoonStamped: draftSoonOf(s1, o.runnerIds),
    runner: runnerItems(s1),
    // What today's Weekly Calls, sheet and still-asking reads take of a state, by their own readers (BACKLOG 506).
    calls: hasCalls(s0),
    asks: asksOf(s0),
    ...(player ? { plays: playsOn(s0, player, seen) } : {}),
    sheet: { keeps: keepsAnswers(s0), finale: finaleOn(s0), call: askedAsCalls(s0) },
    ...(sheetMove !== undefined ? { sheetMove } : {}),
    ask: { over: asked.over(), ownPace: asked.ownPace(), replay: asked.replay(), lj: player ? asked.late(player) : null },
    catchingUp: !!G.isCatchingUp(s0, player),
    progress: { weekly, of: progress, holders: Object.fromEntries(Object.entries(o.holders).filter(([, us]) => us.length > 1)) },
    results,
    ...(hub ? { hub } : {}),
    ...(sport !== undefined ? { sport } : {}),
    ...(games !== undefined ? { games } : {}),
    ...(episodes !== undefined ? { episodes } : {}),
  };
  const running = !StateLogic.gameOver(s0);
  // The instants the engine works out from these by the clock, which neither holds (clockMoments). One it can't work out is caught: the
  // card isn't kept, rather than kept past a moment it missed. The schedule's only up to the game's end (the sports review's finding 6:
  // a span that ended isn't made again at every airing after it).
  // The schedule's, wherever a part read the season's airings (the review of `episodes` and a game's page, finding 1: with CARDS_HUB off,
  // a finished game's card was kept final with an answer pending for good). A schedule that can't be read is caught the same way.
  const airings = hub !== undefined || sport !== undefined || games !== undefined || episodes !== undefined || sheetMove !== undefined;
  let worked: number[] = [];
  try {
    const schedule = airings ? await scheduleOf() : undefined;
    // The season's next game isn't one of a game's own once its own are all over (liveFor): made again at every kickoff since, whoever opened the NFL's
    // Games tab at 8:16 waited 9 s for last week's. (At your own pace a seat moves on by the season's games, its own or not.)
    const over = !StateLogic.StatsLogic.on(s0) && !G.ownPace(s0) && atRest(o.clock, StateLogic.endEpisode(s0)) !== null;
    worked = [...clockMoments(s1, o.clock && over ? { ...o.clock, next: null } : o.clock), ...clockMoments(s0), ...scheduleMoments(schedule, StateLogic.endEpisode(s0) ?? (running ? null : StateLogic.lastEpisode(s0)))];
  } catch (e) {
    console.error(`[cards] moments ${leagueId}:`, e);
    caught = true;
  }
  // The view's own instants too (each question's lock, each game's start: the sheet and the lineup read them).
  const moment = nextMoment([s1, s0, list, worked, column ? JSON.parse(column) : null], o.now);
  // Never more than six hours off while the game runs (a week once a sport's game is at rest: atRest), nor ten minutes where a part threw, and never final then.
  const cap = partFailed ? PART_RETRY_MS : running ? heldFor(atRest(o.clock, StateLogic.endEpisode(s0)), o.now) : null;
  const nextAt = cap === null ? moment : Math.min(moment ?? Infinity, o.now + cap);
  const final = cap === null && moment === null && !list.ask.ownPace && !Object.values(results.stages).includes("early");
  return { list, view: column, mark, nextAt, final, kept: !caught, readsLive: partsLive || (sheetMove !== undefined && sheetReadsLive) };
}

/** A game's results as a card keeps them: read as results-due.ts reads a state (stagedOf), so the two say the same: the last episode
 *  with any, and each episode number's stage (its first episode's, stage or not). */
export function resultsOf(state: LeagueState): HomeList["results"] {
  const staged = stagedOf(state);
  const stages: Record<string, "early" | "final"> = {};
  for (const n of new Set(state.episodes.map((ep) => ep.number))) {
    const st = staged.stage(n);
    if (st) stages[n] = st;
  }
  return { latest: staged.latest, stages };
}

/** A season's sports games' starts, for the moments a card's next moment works out from them: each episode's first and last start (of
 *  every game, and of those played: a game called off is no start to sports/pace.ts), and the season's next game. And each episode's last start,
 *  and whether any of its games is still to be final (`open`). */
export interface SeasonClock {
  next: number | null;
  firsts: number[];
  lasts: number[];
  episodes?: { n: number; last: number; open: boolean }[];
}

/** The clocks of these seasons (a season with no sports games has none), in one read, at `now` (cardContexts'). */
export async function seasonClocks(seasonIds: string[], db: Queryable = pool, now = new Date()): Promise<Map<string, SeasonClock>> {
  const out = new Map<string, SeasonClock>();
  if (!seasonIds.length) return out;
  const { rows } = await db.query(
    `WITH g AS (
       SELECT e.season_id, e.episode, e.starts_at, NOT COALESCE(f.state = 'post' AND NOT f.final, false) AS played,
              NOT COALESCE(f.final OR f.state = 'post', false) AS open
         FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
        WHERE e.season_id = ANY($1::uuid[]) AND e.starts_at IS NOT NULL
     )
     SELECT season_id, episode, bool_or(open) AS open, extract(epoch FROM min(starts_at)) * 1000 AS first, extract(epoch FROM max(starts_at)) * 1000 AS last,
            extract(epoch FROM min(starts_at) FILTER (WHERE played)) * 1000 AS played_first,
            extract(epoch FROM max(starts_at) FILTER (WHERE played)) * 1000 AS played_last,
            extract(epoch FROM min(starts_at) FILTER (WHERE starts_at > $2)) * 1000 AS next
       FROM g GROUP BY season_id, episode`,
    [seasonIds, now]
  );
  const ms = (x: unknown) => (x === null || x === undefined ? null : Number(x));
  for (const r of rows) {
    const c = out.get(r.season_id) ?? { next: null, firsts: [], lasts: [], episodes: [] };
    for (const f of [ms(r.first), ms(r.played_first)]) if (f !== null) c.firsts.push(f);
    for (const l of [ms(r.last), ms(r.played_last)]) if (l !== null) c.lasts.push(l);
    const last = ms(r.last);
    if (last !== null) c.episodes!.push({ n: Number(r.episode), last, open: !!r.open });
    const next = ms(r.next);
    if (next !== null && (c.next === null || next < c.next)) c.next = next;
    out.set(r.season_id, c);
  }
  return out;
}

/**
 * The moments the engine reads by the clock that no state holds, worked out from one (stamped, with its season's clock, or as stored)
 * as the engine works them out, so a card's next moment never passes one (the fourth review's):
 *   - the season's next game's start (a card isn't kept while a sports game is on);
 *   - at your own pace (sports/pace.ts paceFloor, stamped by air-times.ts stampPaceFloor; league-read.ts settles a seat behind it):
 *     each episode's first start, and its last plus the sport's honour window (state.paceHours); a seat behind's players lock at their
 *     kickoffs as everyone's do (rule 2: GhostLogic.kicksOff), at the season's next game's start above;
 *   - an episode with no end of its own ends an hour after it airs (hasEnded), and its results are its runner's at their turn
 *     (action-items.js resultsDueAt: the end, or our bot's turn after it where research answers);
 *   - a twist's choice and a host's card close hours before an episode airs (TwistLogic, HostLogic closesAt);
 *   - a waiver week's times, worked out from the air times as WaiverLogic.due works them out (what's stored can be behind them).
 */
export function clockMoments(s: LeagueState, clock?: SeasonClock): number[] {
  const out: number[] = [];
  const pace = s as LeagueState & { paceHours?: number };
  const hours = typeof pace.paceHours === "number" && pace.paceHours > 0 ? pace.paceHours * 3600_000 : null;
  if (clock) {
    if (clock.next !== null) out.push(clock.next);
    if (StateLogic.GhostLogic.ownPace(s)) {
      out.push(...clock.firsts);
      if (hours !== null) out.push(...clock.lasts.map((t) => t + hours));
    }
  }
  // Whether it has twists or a host at all, asked once (each asks the game's spec).
  const twists = !!StateLogic.TwistLogic.of(s);
  const hosts = !!StateLogic.HostLogic.of(s);
  for (const ep of s.episodes ?? []) {
    if (ep.airsAt && !ep.endsAt) out.push(Date.parse(ep.airsAt) + 3600_000);
    const due = resultsDueAt(s, ep);
    if (due !== null) out.push(due);
    const twist = twists ? StateLogic.TwistLogic.closesAt(s, ep.number) : null;
    if (twist !== null) out.push(twist);
    const host = hosts ? StateLogic.HostLogic.closesAt(s, ep.number) : null;
    if (host !== null) out.push(host);
  }
  // (A story's last episode still open: the game's over then, whatever's in.)
  if (s.storyWaits) out.push(s.storyWaits.until);
  const W = StateLogic.WaiverLogic;
  const week = W.enabled(s) ? W.current(s) : null;
  if (week) {
    const { processAt, closesAt } = W.schedule(s, week);
    out.push(Date.parse(processAt));
    if (closesAt) out.push(Date.parse(closesAt));
  }
  return out.filter(Number.isFinite);
}

/**
 * The moments a season's schedule (schedule.ts seasonSchedules) moves by the clock, which a card's parts read through it (all but Home's):
 * each episode's airing (latestAired: Weekly Calls and Bingo count through the latest aired; a round's lock), its end, and its final
 * results' turn (noon the next day: a fact research isn't sure of reads pending until then, episode-facts.ts); and, for a season with no
 * episode count still on the air, when its listing reaches one more episode (it lists a week ahead).
 */
export function scheduleMoments(schedule: SeasonSchedule | undefined, upTo: number | null = null): number[] {
  if (!schedule) return [];
  const out: number[] = [];
  const finalAt = finalAtOf(schedule);
  for (const e of schedule.episodes) {
    if (!e.airAt || (upTo !== null && e.number > upTo)) continue;
    const at = Date.parse(e.airAt);
    out.push(at, at + (e.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000);
    const final = finalAt(e.number);
    if (final) out.push(Date.parse(final));
  }
  const last = schedule.episodes[schedule.episodes.length - 1];
  if (upTo === null && !schedule.episodeCount && schedule.release !== "binge" && last?.airAt) out.push(Date.parse(last.airAt) - LOOKAHEAD_MS);
  return out.filter(Number.isFinite);
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
// Epoch milliseconds from 2017 to 2100: a number in that range in a game's state is a time.
const MS_FROM = 1.5e12;
const MS_TO = 4.1e12;

/** The earliest instant after `now` anywhere in these (an ISO time, or epoch milliseconds), or null when there's none. */
export function nextMoment(things: unknown[], now: number): number | null {
  let best = Infinity;
  const walk = (x: unknown) => {
    if (typeof x === "string") {
      if (x.length >= 16 && x.length <= 40 && ISO.test(x)) {
        const t = Date.parse(x);
        if (t > now && t < best) best = t;
      }
    } else if (typeof x === "number") {
      if (x > MS_FROM && x < MS_TO && x > now && x < best) best = x;
    } else if (Array.isArray(x)) {
      for (const y of x) walk(y);
    } else if (x && typeof x === "object") {
      for (const y of Object.values(x)) walk(y);
    }
  };
  for (const t of things) walk(t);
  return Number.isFinite(best) ? best : null;
}

/** A screen's setting (CARDS_HOME and the ones after it): "on" reads cards, "shadow" reads today's way and checks cards beside it. */
export function cardsFlag(name: string): "on" | "shadow" | "off" {
  const v = (process.env[name] ?? "").trim().toLowerCase();
  return v === "on" ? "on" : v === "shadow" ? "shadow" : "off";
}

/** A screen's setting as it may be served: cardsFlag's, but "off" while 0480's versions are off (card-switch.ts: CARDS_VERSIONS=off, or
 *  its triggers turned off by hand), since a card can't tell then that it's stale. Shadow too: it would keep such cards and log
 *  differences that aren't. Reads the database at most once a minute, and not at all for a screen that's off. */
export async function cardsMode(name: string): Promise<"on" | "shadow" | "off"> {
  const flag = cardsFlag(name);
  return flag !== "off" && (await versionsOn()) ? flag : "off";
}

/** A screen's cards read that failed, as its route takes it (the hub's review, finding 2): a refusal (an HttpError under 500: not on the
 *  couch, no such game) is the answer whichever way the screen is read, so it's thrown on; anything else is logged as `what` and answers
 *  null, for today's read to answer. */
export function fallBack(what: string) {
  return (e: unknown): null => {
    if (e instanceof HttpError && e.status < 500) throw e;
    console.error(what, e);
    return null;
  };
}

/** Whether this read is one the shadow checks: one in CARDS_SHADOW_EVERY (twenty). */
export function shadowNow(): boolean {
  const every = Number(process.env.CARDS_SHADOW_EVERY) || 20;
  return Math.random() * every < 1;
}

/**
 * Where two answers differ, as paths ("shows[1].results.reveal"), each with the game, seat and mark of the card it came from where the
 * path is inside one game's part (`where`: a game's id to its "game=… seat=… mark=…"). Paths and ids only, never a value: the log never
 * carries a person's data. Compared as they're served: a value with its own JSON (a Date) by that, so two Dates differ by their time.
 */
export function differences(a: unknown, b: unknown, where: Map<string, string>, path = "", game = ""): string[] {
  const at = (p: string, g: string) => `path=${p || "(top)"}${g ? ` ${where.get(g) ?? `game=${g}`}` : ""}`;
  const served = (x: unknown) => (x && typeof x === "object" && typeof (x as { toJSON?: unknown }).toJSON === "function" ? (x as { toJSON: () => unknown }).toJSON() : x);
  a = served(a);
  b = served(b);
  if (a === b) return [];
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return [at(path, game)];
  if (Array.isArray(a) !== Array.isArray(b)) return [at(path, game)];
  const ga = (x: unknown) => (x && typeof x === "object" && typeof (x as { leagueId?: unknown }).leagueId === "string" ? (x as { leagueId: string }).leagueId : "");
  if (Array.isArray(a)) {
    const bs = b as unknown[];
    if (a.length !== bs.length) return [at(`${path}.length`, game)];
    return a.flatMap((x, i) => differences(x, bs[i], where, `${path}[${i}]`, ga(x) || ga(bs[i]) || game));
  }
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(ao), ...Object.keys(bo)])];
  return keys.flatMap((k) => (ao[k] === undefined && bo[k] === undefined ? [] : differences(ao[k], bo[k], where, path ? `${path}.${k}` : k, game)));
}
