import { draftSoonOf, type DraftSoon } from "./draft-soon";
import { categoriesOf, type CategoriesView } from "../sports/categories-view";
import { squaresOf, type SquaresView } from "../sports/squares-view";
import type { Castaway, LeagueState, ScoreRow } from "./types";
import { awayOf, type Away } from "./away";
import StateLogic from "./state-logic.js";
import { seatDone, type SeatDone } from "./seat-done.js";
import { othersCanSet, openSeats, type StillToWatch } from "./still-to-watch";
import * as Spec from "./game-spec/index.js";
import { copyJson } from "./copy-state.js";
import type { AskedNights } from "./asked-nights";
import type { AnswerLines, AnswerWalk, CoopWalk, HandicapView, MatchupView, TeamView } from "./state-logic.js";
import { castawayEventStats } from "./active-roster-rows";
import { castawayPoints, teamOrder } from "./classic-view";
import { latestScoredEpisode } from "./episode-team-summary";
import { fillWord } from "./waiver-sentences";
import { gameRules, gameWords } from "./game-rules";
import { compileGame, type GamePage } from "./game-page/compile";
import * as Explain from "./start-gallery/explain.js";
import { twistsOf, type GameTwists } from "./game-twists";
import { playsOf, type GamePlays, type RowPick } from "./game-plays";
import { lineupStatus } from "./lineup-view";
import { lineupNeeds, sportLineup, type LineupNeed } from "../sports/lineup-due";
import { called, calledOf } from "./cast-name.js";
import { shownGroups } from "./one-group";
import { pickWindow } from "./pool-view";
import { pointsPerLine } from "./bingo";
import { exitWord, finishOf, placeOf, publicMediaSrc, waitsAt, type Finish } from "./selectors";
import { nightItems, scoredEpisodes, teamEpisodeBreakdown } from "./team-episode-breakdown";
import { momentNamer, nightSays } from "./moment-names";
import { telling, toldItems } from "./episode-view";
import { pageSeasonOf, type PageSeason } from "./page-season";
import { inOrder, listed } from "./list-order";
import { castWeeks, leagueWeek, lockedMatchup, sideBetHistory, statWeeksOf, type CastWeeks, type SideBetHistory, type WeekGame } from "./week-view";
import { splitOf, type Split } from "./level-split";
import type { CapRead } from "./cap/page";
import { capOf } from "./cap/read";
import { h2hAt, h2hOf } from "./h2h/read";
import type { H2HRead, MatchRead } from "./h2h/match";
import { yardOf } from "./alone";
import { mostOf } from "./captain";

// One of your season games on a show, as the new design's show space reads it (docs/PLAN-new-design.md step 1):
// your moves for the next episode (the lineup, the pick), the game's table, its rules, its cast,
// and who's set this week. Built from the viewer's own copy of the league (GhostLogic.viewFor at their mark, which
// the server takes from guard.ts), so nothing past where they are is in it: standings stop at their episode,
// nobody they haven't seen leave is out, and nobody else's pick shows before it's decided. Pure, for the tests.

export interface CastFace {
  id: string;
  name: string;
  /** What they go by where it isn't their first name ("Kilby": cast-name.js); a show's cast only. */
  goesBy?: string;
  photo: string | null;
  /** Their group now, as far as you've seen. */
  tribe: { name: string; colour: string } | null;
  /** What qualifies them beside their name (the decision "A face carries its qualifier"): a sport's position ("WR", "1B"), a crew's
   *  role; filled on the phone from the season's roster (src/new/sports/faces.ts), absent where there's none. */
  role?: string | null;
  /** A sport's player's jersey number ("1", "00"), from his roster (stamped per read: server/cast-props.ts castNumbers). */
  number?: string;
  /** A sport's player's last name as the roster gives it ("Gyllenborg"; stamped per read: server/cast-props.ts castLast), for the
   *  surname a face shows (castName); absent where there's none. */
  last?: string;
  /** A sport's player's injury code as his roster has it now ("Q", "O", "IR": server/cast-props.ts castInjuries), so a lineup being set
   *  says who won't play (lane 6 part 58); absent when nothing's listed. */
  hurt?: string;
  /** Left the game, as far as you've seen (a finalist too: `knocked` says who was knocked out). */
  left: boolean;
  /** The show's winner (the Sole Survivor: out on the finale with a winner's exit), as far as you've seen: never "went home". */
  won?: boolean;
  /** How they finished where they left by reaching the end (selectors.ts finishOf); absent while in, or once knocked out. */
  finish?: Finish;
  /** There when a season nobody wins ended: how it ended for them, in the show's words (selectors.ts exitWord). */
  method?: string | null;
  knocked: boolean;
  /** The episode they left in, when known. */
  out: number | null;
  /** Somebody who's come back, as far as you've seen (away.ts): each time they were gone and back before how they stand now. */
  away?: Away[];
  /** Where they wait to come back, in the show's words (selectors.ts waitsAt); absent once they can't, and on most shows. */
  waits?: string;
  /** Where they finished, once out: each winner 1st; null on a show nobody wins. */
  place: number | null;
  /** Their points so far as this game counts them (Outlast: the boot order; Weekly Lineup: what they did). */
  points: number | null;
  /** BACKLOG 471, 10: a sport's player's newest counted game at this game's table, its stats that scored most first (up to three),
   *  a game being played's so far: "118 pass yds · 1 pass TD" beside their points. Absent for a show, or before their first line. */
  stats?: { key: string; value: number; points: number }[];
  /** Lane 6 part 7: the episode `stats` is from. */
  statsOf?: number;
  /** Lane 6 part 47: that line's points, all of it (`stats` keeps three parts): a week still being played has no week of points yet. */
  statsPoints?: number;
  /** On a team, and no line in the newest week with lines: he never got in it, or in football did nothing its box score counts. */
  didntPlay?: true;
  /** BACKLOG 471: their projected points for their next game (or the one being played) at this game's table, and its game's episode;
   *  absent when nobody projects them (server/sports/projections.ts). */
  projected?: number;
  /** Lane 6 part 6 (BACKLOG 472's Projected / Actual): their projected line's stats that score most (up to six: a pair shows the
   *  three that score most between them, lane 6 part 7), as `stats`. */
  projStats?: { key: string; value: number; points: number }[];
}

/** Lane 6 part 8: a week being played, as a matchup shows it: each side's points so far, each starter's game and points. */
export interface WeekLive {
  episode: number;
  you: number;
  them: number | null;
  /** By cast id, both sides' starters: "pre" (to come at `at`), "live", "final", "bye" (no game this week); points null until his game starts. */
  players: Record<string, { state: "pre" | "live" | "final" | "bye" | "held"; at: string | null; points: number | null }>;
  /** Theirs still to kick off and kept secret (settings.hideStartersUntilLock: lane 6 part 9), by count only. */
  theirsHidden?: number;
}

export interface TableRow {
  playerId: string;
  userId: string | null;
  name: string;
  you: boolean;
  /** "1", "T2": ties share a place. */
  rank: string;
  place: number;
  /** Outlast and Weekly Lineup: points. Survival Pool: the best streak, which it ranks by. */
  total: number;
  /** Weekly Lineup: what the latest scored episode earned. Survival Pool: the streak now. */
  week: number | null;
  /** Survival Pool: right picks' points, the tie-break. */
  points: number;
  /** Level with the next row down on the number shown, and what put this one above it (level-split.ts); absent otherwise. */
  split?: Split;
  /** Nobody else in the game: what its number is measured against (alone.ts yardOf), null where the game holds nothing. Absent with
   *  anyone beside them, and in co-op. */
  alone?: string | null;
  /** BACKLOG 471 (the user, 2026-12-13): a sport's seat's projected points for its next game or the one being played, at this game's
   *  table: who counts for it (the whole team, a lineup's starters), a captain's times. Absent when nobody's projected. */
  projected?: number | null;
  /** The team (castaway ids), still in first. */
  team: string[];
  /** Weekly Lineup: who started the latest scored episode. */
  last: string[];
  /** Survival Pool: picks oldest first. Only decided ones, except your own. Round 5: each with its night beyond right or wrong (a
   *  second pick, forgiven, bought back, skipped: game-plays.ts PickNight). */
  picks: RowPick[];
  /** A pool with lives (E3's Survival pool, 2026-12-08): lives left and the episode they went out in for good, as the engine's walk has
   *  them (a buyback brings someone back with a life after their lives ran out: never worked out from the picks alone); undefined in
   *  a game without lives. */
  lives?: number | null;
  outAt?: number | null;
  /** A computer player (bot-logic.js): a practice couch's. */
  bot: boolean;
  /** Somebody who's left the game: their place stands, by the name they played under. */
  left?: true;
  /** Round e3f: the episodes this seat still has to play at its own pace (aired, results in, not watched yet): its squares there are
   *  provisional. Absent when none. */
  toPlay?: number[];
  /** Calls that were right (Call it, step 12 part 2): a public pool's Who goes home? (settings.calls) or Weekly Calls'; else 0. */
  calls: number;
  /** Step A11 part 4: head to head's record (wins, losses, ties: what it ranks by, then the regular season's points), the playoff
   *  seed (null: not in them, or not seeded yet), still in them, the champion; null for any other game. */
  record: { wins: number; losses: number; ties: number; for: number; against: number; seed: number | null; alive: boolean; champion: boolean } | null;
  /** Step A11 part 5: teams of players, the team the seat plays for (its points and place: every member shares it; `now`, whether
   *  the seat is on it now); null for any other game, or a seat on no team. */
  side: { id: string; name: string | null; points: number; place: number; rank: string; now: boolean; out?: number | null } | null;
  /** Step A11 part 5b: a handicap's points so far (in `total` already), 0 for someone it doesn't name; null without one. */
  handicap: number | null;
  /** Weekly Lineup (and best ball): each scored episode as far as you've seen, oldest first (weeksOf); [] for any other game. */
  weeks: LineupWeek[];
}

/** One player's week in Weekly Lineup: what it earned, who started and the bench, each with their points that episode. */
export interface LineupWeek {
  episode: number;
  /** As the table's `week` counts it: the lineup's points plus that episode's predictions. */
  total: number;
  predictions: number;
  /** Biggest first; `why` names what scored, biggest first (the rulebook's labels, at most three). */
  started: { id: string; points: number; why: string[]; /** Each `why` label's points that episode, in `why`'s order (lane 7 part 7 (2): Final's Your team names
   *  the reason that scored most over the season). */ whyPts?: number[] }[];
  /** What each scored that episode, which didn't count. */
  bench: { id: string; points: number }[];
  /** Round 5 (B2): the captain that episode (one of `started`, their points already multiplied) and by how much; absent without one. */
  captain?: { id: string; times: number } | null;
  /** Lane 2 (l2-shape.md §G): the episode's own multiplier (double points), every line already multiplied by it; absent at 1. */
  times?: number;
  /** How many started that episode, where it's fewer than usual: never more than half of who's left. */
  plays?: number;
  /** Round 5 (B2): each group slot that episode (get.groups): its group's name, its people, how it stood and what it scored (why
   *  nothing, when it didn't). Absent in a game without slots. */
  slots?: { slot: number; status: "held" | "void" | "dropped" | "waiting" | "empty"; group: string | null; members: string[]; points: number; why: string[] }[];
}

export interface LineupMove {
  /** Set without spoilers (E3, the user 2026-12-08): the lineup open ahead of a seat's locked week, read on the team as the seat has
   *  seen it (who left since isn't shown, and can be started: their spot scores nothing, or the bench fills it where the game does). */
  blind?: boolean;
  /** Set without spoilers: the bench in the order they'd come in for a starter gone before the episode (ActiveRosterLogic.withBackups),
   *  as stored, else the whole bench in draft order (the default: nothing to do). */
  backups?: string[];
  epId: string;
  episode: number;
  airsAt: string | null;
  /** When it locks, where that isn't its air time: a sport's day's or week's first game played (StateLogic.lockAt; BACKLOG 81). */
  locksAt?: string | null;
  locked: boolean;
  /** How many start. */
  slots: number;
  /** Fewer start in this one than usual, never more than half of who's left: how many usually do, and how many are left. */
  fewer?: { usual: number; left: number };
  /** How many make it "set": fewer late in a season, once fewer are left than slots. */
  need: number;
  starters: string[];
  /** Your team: still in first, then who's out. */
  roster: string[];
  set: boolean;
  /** Not chosen for this episode, and the last lineup you set stands in (false when there's none to: a first week). */
  carried: boolean;
  /** BACKLOG 469 (h): filled from your draft (bot-logic.js draftFill), and you haven't changed it. */
  fromDraft?: boolean;
  /**
   * Locked before its own game begins, by its day's or its week's first game (a sport's game that closes daily or weekly:
   * closedForPlay's ep.locksAt): which. Null for an open lineup, and for one its own start or its results locked.
   */
  lockedBy: "day" | "week" | null;
  /**
   * A lineup that locks game by game (a sport's week of several games, the spec's closes 'game'): each player locks when their own
   * team's game starts, for the rest of that day, and the whole lineup at the week's last game (`until`). `locked`: who is locked
   * now (in or out of the lineup as they stand). Null for any other lineup, and once it's locked.
   */
  eachGame: { locked: string[]; until: string | null } | null;
  /**
   * Cast properties (chunk 5): a lineup's slots ("1 QB, 2 RB, 2 WR, 1 TE, 1 W/R/T"), each slot's label and how many values it takes
   * (a flex's several), and which of the slots each player on your team can fill, for the sheet to label and match as you edit
   * (src/lib/lineup-slots.ts). Null for a lineup without slots, or without the cast's properties to read.
   */
  lineupSlots: { labels: string[]; widths: number[]; fits: Record<string, number[]>; summary: string } | null;
  /**
   * Round e3n: a sport's week, each player's game in it as the lineup decides on it: the other side (`vs`, its name as the linked game
   * names it), its kickoff (`at`), whether it has kicked off (`locked`); `bye` for a player whose team has no game that week. Absent
   * for a game whose week isn't a sport's. In a week of several for his team (the NBA's) that's the first listed, and `due` is the one a
   * lineup is about now: today's once it's begun, else the next to come, else his last. `home`: whether his side's at home, when both are known.
   */
  games?: Record<string, { vs: string | null; at: string | null; locked: boolean; home?: boolean; bye: boolean; due?: { vs: string | null; at: string | null; locked: boolean; home?: boolean } }>;
  /** A sport's week (BACKLOG 469 f): what locks it for this seat, said whether or not its games are listed yet (a preseason draft's
   *  Week 1 has none until they're linked): `kickoff`, each player at his own game's, for everyone whatever their pace (rule 2,
   *  2026-12-20: StateLogic.GhostLogic.kicksOff); `results` only for a league going back over a season as a whole (its weeks'
   *  games shown without their locks: air-times.ts stampShownGames). Absent for a show's episode. */
  sportLock?: "kickoff" | "results";
}

export interface PickMove {
  epId: string;
  episode: number;
  airsAt: string | null;
  open: boolean;
  pick: string | null;
  /** How many you pick for this episode (the spec's get.each; 1 for a pool) and your whole pick, in order (C5; the gameplay
   *  bench's three-pick case, 2026-11-12). `pick` stays the first of them. */
  each: number;
  picks: string[];
  /** Leave it, and a guess goes in for you once it's closed (extras.forgot): said before. `guessed`: the one here is that guess. */
  guesses?: true;
  guessed?: true;
  /** Who you may pick. */
  available: string[];
  /** Still in, but not pickable this time, and why. */
  /** Step A11 part 2: "used", a pick that never repeats: picked before. */
  blocked: { id: string; episode: number; reason: "cycle" | "backToBack" | "used" }[];
  streak: number;
  /** BACKLOG 115: this pick is for the finale, where only the winner survives (PickEmLogic.finaleEpisode). Optional: older readers omit it. */
  finale?: boolean;
  /**
   * Round 5 (B2, Designs needed 27): a pool's second pick (get.second), beside the first and never the same person: who (null: none
   * yet), and whether it counts every night (`always`) or only on a night two or more go home. Null without one.
   */
  second: { id: string | null; always: boolean } | null;
  /** Picked without spoilers (E3's pool, the user 2026-12-09): the pick open ahead of a seat's locked week, offered from who the seat
   *  has seen still in, and its backups in order (who stands if the pick went home before the episode). */
  blind?: boolean;
  backups?: string[];
}

/**
 * Your calls in a game that reads them (Call it, src/lib/server/calls.ts; a person's, not the league's): a public pool's Who
 * goes home? (`call`, a castaway of the pool's, for the pick's episode; anyone still in) or Weekly Calls' two a show.
 */
export interface CallMove {
  epId: string;
  episode: number;
  airsAt: string | null;
  open: boolean;
  /** The pool's Who goes home?: whoever you called, and who you could. */
  call: string | null;
  available: string[];
  /** How many of the episode's calls you've made, of how many. */
  made: number;
  of: number;
  /** Calls of yours that were right so far. */
  right: number;
}

/** Weekly Bingo's card to hand (step 12 part 3; bingo.ts): the next episode you'd watch once it's aired, else the next to air. */
export interface BingoMove {
  episode: number;
  airsAt: string | null;
  /** It's aired: tick squares as it happens. */
  open: boolean;
  /** Squares you've ticked on it, and the lines they make. */
  ticked: number;
  lines: number;
  /** It's aired, and nobody's written squares to deal it from: a season's own come minutes after a game at your own pace is started on it. */
  none?: true;
}

/** A game's sheet of questions to answer now (step A4 part 2 of docs/PLAN-start-a-game-gpt.md; answers.ts sheetOf): a game of
 *  questions' this week (and its own), or a draft's finale predictions. */
export interface SheetMove {
  /** It asks one thing, a trivia round: played, not answered (lane 7 part 17). */
  trivia?: boolean;
  /** docs/PLAN-story-games.md: it asks an episode's five questions: how many, and how many you've said. */
  see?: { of: number; said: number; /** They're a ceremony's awards: in with one pick, and the rest guessed till they're picked. */ ballot?: true; /** ...or played with films dealt out of a hat: none said till they've been dealt, and then how many awards yours are up for. */ films?: true };
  /** How many that round asks. */
  round?: number;
  /** The episode this week's questions are for, or null (only the game's own). */
  episode: number | null;
  /** Questions you can answer now, and how many of them you have. */
  of: number;
  answered: number;
  /** The soonest of their locks, when it's known. */
  closesAt: string | null;
  /** One still to answer is for an episode that has aired and you haven't watched: yours until you do. */
  late?: true;
  /** A question waits until you've seen this episode (it says who's still in), or null. */
  behind: number | null;
  /** A draft's finale predictions, not a game of questions (nor, step C2 part 4c, a draft's own questions beside them). */
  finale: boolean;
  /** U1 step 2: the question's own words when exactly one is open ("Who goes home?"), for the game page's strip; else null. */
  ask?: string | null;
  /** Round e3o: when exactly one is open, what it's worth (`+3`) and, once you've named someone, their name (`Your call: Joe`). */
  points?: number | null;
  called?: string | null;
  /** Lane 5 (C37): the one open question is a ranking ("Rank who goes home"); every open one is asked once, before the start (season
   *  calls: "Make your 3 season calls"). */
  rank?: boolean;
  once?: boolean;
  /** A question about each game of the episode (a slate's week): its first game's start and its last's, for the strip ("Under way ·
   *  last game Mon 8:15 PM": BACKLOG 382), and the next of them still to start (null once none is); absent otherwise. `due`: the
   *  next still to start without your pick (lane 6 part 11: "Pick 3 more" locks when the first of those three does, not the week's
   *  first game you've picked). */
  games?: { first: string; last: string; next: string | null; due?: string | null } | null;
  /** A question about each game of the episode: its games still to pick from (not started, not called off) and how many of them
   *  have your pick. The sheet is done when every one has (one pick of seven isn't the week picked: the user, 2026-12-06). */
  picks?: { of: number; picked: number } | null;
  /** It asks one thing, who outlasts whom: how many pairs, and how many have your pick. Done when every one has. */
  pairs?: { of: number; picked: number };
  /** One of them picked and no more, or only Christmas's, of a week of more than four; or a night's in a league with games most nights: never a move on Home
   *  or the bell (answers.ts sheetMoves). */
  one?: true;
  /** Round e3b, a bank's bets: one move, done once any stake is placed (every bet, the ticket too, is optional): your bank and what
   *  you've staked on these. Absent for a game without a bank. */
  bank?: { balance: number; staked: number; bonus?: number; /** The bonus bets still to place (each held to the most on one bet). */ left?: number } | null;
}

/** What a game reads of its players' calls or bingo cards (they aren't in its state): each one's right calls (Weekly Bingo: lines
 *  that count), your move, and (Weekly Calls, Weekly Bingo) the episode its table is through and whether the season's over. */
/** What each player has (calls, lines, points), which a table ranks by. `level`: what puts one of two people level on it ahead, where anything does (rank.level; a ballot's last award: awards/ballot.js
 *  levelBy), a key to compare in order and each part's name. It goes wherever the points go. */
export type Right = ((playerId: string) => number) & { level?: { on: string[]; /** Each part is a thing that happened, so it's said to have settled it: an award. */ settles?: true; key: (playerId: string) => number[] } };

export interface GameCalls {
  right: Right;
  move: CallMove | null;
  bingo?: BingoMove | null;
  through?: number;
  ended?: boolean;
  /** Weekly Bingo, over for you: who still has to watch it (lib/server/still-to-watch.ts; [] once the last of you has). */
  waiting?: StillToWatch[];
  /** Step A11 part 2b: a game of questions' walk on this viewer's own copy (answer-points.ts walked): who's out, where it ended. */
  walk?: AnswerWalk | null;
  /** Step C2 part 4c: a draft's own questions' lines on this viewer's own copy (answer-points.ts walked): its table and series add them. */
  lines?: AnswerLines | null;
  /** Step A14 part 2: how the couch did against the bot, on a game whose questions are played against it (answer-points.ts botLine). */
  bot?: BotLine | null;
  /** U1 step 2b: what each episode added for each seat, by player id (a game of questions' points, right calls, bingo lines at the
   *  game's points), as far as this viewer has seen: the season grid's squares (game-plays.ts). */
  episodes?: Map<string, Map<number, number>> | null;
  /** docs/PLAN-story-games.md: the episodes nobody's said yet what happened in, on a game that asks nothing else: no number there, never 0. */
  open?: number[];
  /** And the last one you've seen, where it's one of those: what there is to get, and how many it asked. */
  toGet?: { episode: number; of: number };
  /** U1 step 2b: the next episode's questions, whose answers are in (who, never what), for the grid's next column. */
  next?: { episode: number; set: Record<string, boolean | null> } | null;
  /** A game of questions, each settled night of each seat's answers (asked-nights.ts): the card's picture. */
  asked?: AskedNights | null;
  /** Weekly Bingo: each seat's card each episode it played, by player id (the card's picture). */
  cards?: Record<string, BingoNight[]> | null;
}

/** A bingo card as it ended: the squares ticked, and those of its lines that count (indexes into its nine). */
export interface BingoNight {
  episode: number;
  ticked: number[];
  counted: number[];
}

/** Step A14 part 2: a game of questions played against the bot's own call, as far as you've seen: the windows its call is settled on,
 *  how many it got right, and each seat's record against it (beat: windows you scored on, right where it wasn't; beaten: windows it
 *  was right on and you scored nothing, of those you answered). Never a seat on the table, nor a place on it. */
export interface BotLine {
  called: number;
  right: number;
  vs: Record<string, { beat: number; beaten: number; level?: number }>;
}

export interface WeekProgress {
  label: "lineups set" | "picked";
  episode: number;
  done: number;
  of: number;
  people: { playerId: string; userId: string | null; name: string; done: boolean; /** They left it, and it closed with the app's guess in (extras.forgot): not theirs, so not done. */ guessed?: true }[];
}

export interface GameRefIn {
  leagueId: string;
  name: string;
  gameType: string;
  gameName: string;
  yourRole: string | null;
  /** A game on no couch (step 9 part 3): a season's public pool, or your practice couch against computer players. */
  solo?: "public" | "practice" | null;
  /** Archived (step 10 part 2b): its table as it stood; nothing scores it. */
  archived?: boolean;
  /** A game at your own pace (docs/PLAN-own-pace-games.md): Tonight shows it as one plate (Pick · Watch · Reveal). */
  ownPace?: boolean;
  /** A refill at a later stage (Outlast's "Refill at the merge": nobody's replaced till a phase, then everybody fills their team up), as far as you've seen:
   *  the episode it opens at (null until known) and whether it's still to come (or open now), so no screen calls a team a lost cause before it (round e3o).
   *  `word`: "the merge"; `waits`: it hasn't started, as far as you've seen. */
  refill?: { /** Null: after `episode`, halfway. */ phase: string | null; word: string; episode: number | null; waits: boolean; pending: boolean } | null;
  /** It replaces as you go (StateLogic.AsYouGoLogic): somebody of yours is out, you pick someone new there and then, and there's no Waivers page. */
  asYouGo?: boolean;
  /** One-of-a-kind teams at your own pace: somebody new can be on two of them (MidSeasonLogic.bothGet), so yours says who else has them. */
  bothGet?: boolean;
  /** U1 step 2: a stage of a game in stages (step A12: leagues.stage_of, its parent's league id), else null. */
  stageOf?: string | null;
  /** Who runs it: its Commissioners' seats (show-space.ts games), for "Waiting for Riley to start the draft". */
  runnerIds?: string[];
  /** When a moment the show adds mid-season counts, if the game hasn't chosen: the show's default (season-games.ts reads it), for
   *  How it plays (BACKLOG 243). */
  newMoments?: "start" | "next";
}

/** A public pool's table: the top ten, you and whoever's either side of you (it can hold hundreds). */
export const POOL_TOP = 10;

export interface GameView extends GameRefIn {
  playerId: string;
  /** Standings are through this episode: they move when you reveal. */
  through: number;
  /** The first episode this game counts for you (its start, or yours as a late joiner): standings mean something once
   *  `through` reaches it. Null while a game that starts when a phase of the season does waits for it (step A3). */
  from: number | null;
  /** The phase of the season it starts at, by name ("Merged"), or null: it starts at an episode. Filled in by the server
   *  (season-games.ts), which reads the league's rulebook. */
  phase: string | null;
  /** A game over a span (docs/PLAN-sports-data.md step 6): its last episode; null to the season's end. */
  to: number | null;
  /** Round e3x: the episode it plays through as the data has it (StateLogic.lastEpisode: its end, else a sport's season's last once
   *  that's known), so a page never promises a game after it ("Waiting for Game 2" on a one-game draft). */
  last?: number | null;
  /** BACKLOG 471, 10: the episode counted so far while its game is being played (a sport's live lines, early: StatsLogic's
   *  statEarly), for this viewer; null when none is. Its points are in the totals, provisional until its final. */
  early?: number | null;
  /** Its draft before it starts (draft-soon.ts): when it starts by itself, why it can't yet, who starts it, whether that's due. */
  draftSoon: DraftSoon | null;
  /** Round e3n: a snake draft under way (its picks being made): nobody has a team yet, the draft is the move. */
  drafting: boolean;
  /** Rule 2 for a draft (lane 6 part 22): a one-game draft its game's kickoff closed with picks unmade: when, and how many of yours
   *  it made (`of` each team's size; `made` 0 for everyone: it never got going). Null for any other game, or one drafted in full. */
  draftShut?: { at: string; mine: number; of: number; made: number } | null;
  /** It's over as far as you've seen: its season, or its span's last episode (StateLogic.gameOver). */
  over: boolean;
  /** Your seat can't score any more, as far as you've seen (seat-done.js): the page asks it for nothing and says how its season went.
   *  Absent while it can, and on a read kept from before it. */
  done?: SeatDone;
  /** Decided as far as you've watched, but someone in it still has episodes to watch that can move it (still-to-watch.ts: a game at your
   *  own pace, a late joiner catching up, Bingo; E3's pool, the user 2026-12-09): not over yet (no champion), who leads, and who still has
   *  which episodes (a name "" is someone who doesn't share where they are). Null otherwise. */
  waitingOn?: { leaders: string[]; seats: StillToWatch[] } | null;
  table: TableRow[];
  you: TableRow | null;
  /** Lane 6 S4: a sport's categories game, each category's values (head to head's weeks, roto's ranks); absent for any other game. */
  categories?: CategoriesView;
  /** Lane 6 S5: a squares game's board, digits and pays as far as you've seen; absent for any other game. */
  squares?: SquaresView;
  /** Lane 6 S6: best ball's n (each week's best n of a team count, nobody set); absent for any other game. */
  best?: number;
  /** Everyone on the table, when `table` is a public pool's top and you (else table.length). */
  players: number;
  rules: string[];
  /** U1: the game's own page, compiled from its spec (game-page/compile.ts: what goes where), and its short line (describe.js). */
  page: GamePage;
  /** How it plays in Start a game's pictures (explain.js beatsOf on the game's spec: how you get them, the move, what scores, how
   *  you win), for the page's before-start card (lane 1 part 5). Absent on a read kept from before it. */
  how?: Explain.Beat[];
  short: string;
  /** The game in one plain sentence, the engine's (B1: the game page's title card says it until you've made a move). */
  sentence: string;
  /** Step C5, a game ranked by weeks won: each seat's weeks won (a split one's share), by player id; null for any other game. */
  weeksWon: Record<string, number> | null;
  /** U1 step 2: the game's twists as you may see them (game-twists.ts): your captain, a pool's lives, your group slots, the next
   *  cut and who's out, the next episode that multiplies, bounties, budgets. */
  twists: GameTwists;
  /** U1 step 2b: each person's plays by episode (game-plays.ts), for the season grid and the person sheet. */
  plays: GamePlays;
  cast: CastFace[];
  /** Lane 6 part 6: the week a sport's projections (each CastFace's `projected`) are for, so a matchup shows them only on it. */
  projFor?: number | null;
  lineup: LineupMove | null;
  /** A sport's season lineup only: what the week still open needs of you, by the one rule Home and the reminder read
   *  (sports/lineup-due.js), wherever your mark is (rule 2); null when it's fine, or for any other game. Never a result. */
  lineupDue: { episode: number; needs: LineupNeed[] } | null;
  /** A seat behind in a game played together whose own week has locked while a later episode's lineup is still open (E3, BACKLOG 448:
   *  "Ep 6 · Locked" hid the Ep 8 move): that episode, when it locks, and whether any lineup stands for it. Spoiler-safe: never who's in
   *  it or who's still in (opening it is the seat's choice: GET .../games?only=&ahead=1). */
  ahead?: { episode: number; locksAt: string | null; has: boolean } | null;
  /** Cast properties (chunk 5): the game's lineup slots and which each castaway can fill (everyone's: a matchup pairs both sides
   *  slot by slot), or null without slots. */
  slotPlan: LineupMove["lineupSlots"];
  pick: PickMove | null;
  /** The number that leads this game's pick or lineup (docs/PLAN-player-stats.md: src/lib/stats/lead.ts, from its spec and its
   *  rulebook's moments), filled in by the server (season-games.ts); absent where nothing informs it or nobody's picking. */
  lead?: import("@/lib/stats/table").TableCol | null;
  call: CallMove | null;
  /** Weekly Bingo's card to hand (step 12 part 3). */
  bingo: BingoMove | null;
  /** Weekly Bingo's points per line (step A9; 1 unless it says), so its table's totals are said as points when a line is worth
   *  more; null for any other game. */
  linePoints: number | null;
  /** A sheet of questions to answer now (step A4 part 2): filled in by the server (season-games.ts), which reads the answers. */
  sheet: SheetMove | null;
  /** Lane 5, C13: a game of season calls only, your own calls by question id (season-games.ts); absent elsewhere. */
  calls?: Record<string, unknown> | null;
  /** Lane 5's end: a game of season calls past its lock, who the couch picked to win and how many each, the most first (season-games.ts),
   *  for a watcher's plate before a point. */
  winners?: { id: string; name: string; n: number }[] | null;
  /** Round 3's night row: the seats that have answered the sheet's episode (season-games.ts), never what they answered. */
  sheetIn?: string[] | null;
  /** docs/PLAN-story-games.md: "What happens next?": the last episode you've seen, while nobody's said yet what happened in it, and how many it asked. Its answers are what's next to get. */
  toGet?: { episode: number; of: number };
  progress: WeekProgress | null;
  /** Results you haven't revealed stand in the way of this week's lineup or pick: the first of them. */
  revealFirst: number | null;
  /** Round 5 (B2, BACKLOG 47): why no lineup or pick is yours to make (knocked out, a race won, head to head's final played:
   *  KnockoutLogic.moveProblem), or null. Your moves leaves such a game out. */
  blocked?: string | null;
  /** A late joiner playing their own season (GhostLogic): their week is the episode after their mark. */
  catchingUp: boolean;
  /** Catching up (step 9): the episode they're on (their week), and the latest the game has results for ("Episode 2 of 4"). `along`:
   *  your other games a reveal of that week carries with it (its linked games in step: late-join.ts carriedTo, season-games.ts
   *  revealAlong), for its Reveal's ask; [] for none. Absent where the read can't say (a game's read alone): unknown, never none. */
  catchUp: { week: number; latest: number; along?: string[] } | null;
  /** You play this live game at your own pace (docs/PLAN-own-pace-games.md, the Commissioner's switch) and an episode has aired
   *  that you haven't watched: its moves are still open to you (the lineup's and pick's episode is it) until you watch it or the
   *  next one airs (`until`, its air time; null: not known). Only while you're one behind (further back, you reveal first). */
  late: { episode: number; until: string | null } | null;
  /** Further back than one behind with that window open: the episode it's on, the one to have watched before your move for it opens, and
   *  whether a lineup or a pick stands for it already. Absent on an older card. */
  lateNext?: { episode: number; after: number; has: boolean } | null;
  /** The episode you've said you're watching (the episode-night strip's Lock in: StateLogic.GhostLogic.lockIn) while you're one
   *  behind it: its moves closed for you, as watching closes them (no `late` for it). Null otherwise; optional: older readers omit it. */
  watching?: number | null;
  /** Whoever the couch is waiting on, playing at their own pace with nothing set yet for the episode that aired (head to head's
   *  "Waiting on Joanna's lineup"). The server reads their marks; empty without them. */
  waiting: { playerId: string; name: string; episode: number }[];
  /** A game at your own pace (docs/PLAN-own-pace-games.md): everyone else in it (not its computer players) and the episode
   *  they're on, null once they've finished; the season's last episode. The server fills it (season-games.ts); null otherwise. */
  pace: {
    others: { name: string; week: number | null }[];
    last: number;
    /** A game with teams where yours isn't picked yet (part 3a): how many, from whom (castaway ids of `cast`, who was in before
     *  your start). `budget`: under a salary cap or with a market's money, what there is to spend and what each costs then; absent elsewhere. `captain`: what the
     *  first of them scores, times over, in a game with one (BACKLOG 1186). */
    team: { need: number; pool: string[]; captain?: number | null; budget?: { total: number; price: Record<string, number> } } | null;
    /** Exclusive teams, drafted together at the start (sync point 1), while that draft isn't done: waiting, or on. `by`: how it goes (in turns, out
     *  of a hat, by bids; absent on an older read), and `yours`: an auction's, that your bids are in. */
    draft: "waiting" | "live" | null;
    by?: "turns" | "hat" | "bids" | null;
    yours?: boolean;
  } | null;
  /** Step A11 part 3: a co-op game's lives (the couch's together) and its result, won or lost by all, as far as you've seen (its
   *  walk on your copy); null for any other game. What it shows is U1's. */
  coop: CoopWalk | null;
  /** A game of secret roles, once they're out at your mark (never before: the viewer's copy carries no stamp till then): the role's name,
   *  who had it and what it paid each of them over the season. Absent otherwise. */
  roles?: { name: string; holders: { playerId: string; points: number }[] };
  /** Step A11 part 4: head to head, as far as you've seen: your record, this week's matchup and the last one, the playoffs (the
   *  seeds, the bracket so far, the champion); null for any other game, or with no seat. What it shows is U1's. */
  matchups: MatchupView | null;
  /** Head to head between two lineups (or best fews) on a show: everybody's every game, where everybody stands, and your next and last whole (h2h/read.ts). Null for any
   *  other game, head to head or not. */
  h2h: H2HRead | null;
  /** Step A11 part 5: teams of players, as far as you've seen: how they're made and scored, whether they're set, yours, and each
   *  team (its members now, its points, its place); null for any other game. What it shows is U1's. */
  teams: TeamView | null;
  /** Step A11 part 5b: a handicap, as far as you've seen: its points an episode, what newcomers are new to, who it names, whether
   *  you're one and whether that's kept yet; null for any other game. What it shows is U1's. */
  handicap: HandicapView | null;
  /** Step A14 part 2: a game played against the bot, how the couch did against it as far as you've seen; null (or left out) for any
   *  other game. What it shows is U1's. */
  bot?: BotLine | null;
  /**
   * Round 5 (B2, Designs needed 30): a draft by an auction (get.order 'auction'), once its bids are settled: the budget each had, what
   * each castaway went for (`filled`: a place nobody's bids filled, at the lowest price) and what each seat spent. Null otherwise.
   */
  prices?: { budget: number; paid: Record<string, { price: number; filled: boolean }>; spent: Record<string, number> } | null;
  /** A draft under a salary cap: the cap, and what each person on a team who's still in costs now, by castaway id (a price moves with
   *  their points). Absent for any other game (an auction's are `prices`). */
  costs?: { cap: number; price: Record<string, number> } | null;
  /** A game where what you paid is what they cost ("Three people for $100. Change one each episode."), for its page: what everybody paid, what everybody has cost, and
   *  what's yours to do (cap/read.ts). Absent for any other game, a budget at today's prices too. */
  cap?: CapRead;
  /** A game of questions, night by night as far as you've seen (asked-nights.ts); absent for any other game. */
  asked?: AskedNights | null;
  /** Weekly Bingo's cards, each seat's by episode as far as you've seen; absent for any other game. */
  cards?: Record<string, BingoNight[]> | null;
  /** A game ranked by worth (a stock market, part 3c): each castaway's price now and after the episode before, by id, so a row says
   *  its money ("$38 · ▲$4 Ep 5") where a points game says points (lane 3 part 5). Null for any other game. */
  market?: { through: number; price: Record<string, { now: number; was: number | null }> } | null;
  /** Lane 3 (docs/design-round/l3-shape.md §A): the draft as it was made, kept once it's done: the seats in draft order and each
   *  pick (the draft's log: its number, a price, a draw; a keeper first in its seat's column; `dropped`, the episode its drafter let
   *  it go). `logged` false: a draft from before the log, each seat's picks in no known order. Null for a game with no draft of its
   *  own (a blind or shared draft, a pool) or one under way. */
  board?: DraftBoard | null;
  /** Lane 3 (l3-shape.md §F): the first episode played after the merge, as far as you've seen (the season's turn: a quiet tag on its
   *  episode); null before it, or on a show without one. */
  merge?: number | null;
  /** BACKLOG 607 (week-view.ts): the side bets a game had before they were dropped, as history (each episode's points from them,
   *  in the totals; null: none), and both sides of your matchup once its episode's lineups have locked, before its results (null
   *  otherwise). Optional: older readers omit them. */
  bets?: SideBetHistory | null;
  locked?: { episode: number; mine: string[]; theirs: string[] | null; open?: boolean; hidden?: number; captains?: { mine: string | null; theirs: string | null } } | null;
  /** Lane 6 part 8: your matchup's week while it's played and counted for you (weekLiveOf); null otherwise. */
  weekLive?: WeekLive | null;
  /** Lane 6 part 8: your matchup's week begun but held for you, its games begun (weekBegunOf); null otherwise. */
  weekBegun?: { episode: number; events: string[]; later?: string[] } | null;
  /** Step 2b: the league's games for the week about to be played (week-view.ts leagueWeek); null outside head to head. */
  games?: { episode: number; games: WeekGame[] } | null;
  /** Step 2c: every player's points each week at this game's scoring (week-view.ts castWeeks); null before any results. */
  castWeeks?: CastWeeks | null;
  /** A sport's game scored by its players' stats: what each is worth there, by the sport's keys ("RYDS": 0.1), so a player's card can say
   *  what made a game's points (src/new/face/athlete.ts). Absent for any other, and on a read kept from before it. */
  scoring?: Record<string, number>;
  /** A game played on a card of objectives (score.only 'card': objectives, weeks won): each episode's card as it scores, the one
   *  you'd pick for next and every one played as far as you've seen (docs/design-round/objectives-page.md). Absent otherwise. */
  card?: { next: CardDay | null; days: CardDay[] } | null;
  /** What the game's own rule did over the season (page-season.ts, lane 8 part 4): goals and who hit them, a market's worth by episode,
   *  what changed, whose place a face fills. Absent for a game with none, and on a read kept from before it. */
  season?: PageSeason | null;
  /** Tonight's night (docs/design-round/tonight-night-spec.md): each seat's place before the latest counted episode (`through`), by
   *  player id, from the engine's own table at the mark before it; null before a second episode, or for a game the server ranks
   *  outside its state (calls, bingo, a game of questions: Tonight works theirs out from `plays`). */
  was?: Record<string, number> | null;
}

/** Whose user a seat is, for faces. */
export type UserOf = (playerId: string) => string | null;

/**
 * The game as `playerId` may see it. `full`: the league's state with air times stamped; `seen`: their mark for
 * this league (null: they see results straight away). `playerId` null: no seat (the desk's Open it read-only,
 * docs/PLAN-desk-parity.md part 6c): the table as anyone on its couch sees it, nobody marked "you", no moves and nothing
 * to reveal; its `playerId` is "".
 */
export function gameView(game: GameRefIn, full: LeagueState, playerId: string | null, seen: number | null, userOf: UserOf, calls?: GameCalls, own?: OwnPace): GameView {
  // Playing at your own pace (docs/PLAN-own-pace-games.md): the episode that aired while you haven't watched it is still open in
  // your copy, as it is on the server (GhostLogic.lateWindow, the moves' applyAs late), while you're one behind.
  const now = own?.now ?? Date.now();
  const window = playerId !== null && seen !== null ? StateLogic.GhostLogic.lateWindow(full, playerId, seen, now) : null;
  const late = window && seen === window.episode - 1 ? { episode: window.episode, until: window.until } : null;
  const lateNext = window && !late ? { episode: window.episode, after: window.episode - 1, has: StateLogic.activeRosterLineupFor(full, window.epId, playerId!).length > 0 || !!StateLogic.pickEmPickFor(full, window.epId, playerId!) } : null;
  // A game over a span (settings.endEpisode) as it stood at its last episode, however far past it you are. Step A11 part 2b: a game
  // of questions' walk on your copy (answer-points.ts), so it ends, and knocks anyone out, only as far as you've seen; step C2 part
  // 4c, a draft's own questions' lines on it, so its table counts them as far as you've seen.
  const seenView = late ? openLate(StateLogic.GhostLogic.viewFor(full, playerId, seen), late.episode) : StateLogic.GhostLogic.viewFor(full, playerId, seen);
  const carried = calls?.walk ? StateLogic.AnswerLogic.withWalk(seenView, calls.walk) : calls?.lines ? StateLogic.AnswerLogic.withLines(seenView, calls.lines) : seenView;
  const view = StateLogic.spanView(carried);
  const pieces = StateLogic.piecesOf(view);
  const me = playerId ?? "";
  const seat = playerId !== null;
  // What a seat reads about the game, not about its own move: a watcher reads it too (OwnPace.watcher).
  const reads = seat || !!own?.watcher;
  // Whether the game names people at all (Spec.needsPeople): a Pick'em or an over/under doesn't, and sends no roster.
  const people = Spec.needsPeople(StateLogic.gameOf(full));
  const catchingUp = seat && StateLogic.GhostLogic.isCatchingUp(full, me) && Number.isInteger(seen);
  // Where the game ends as this viewer may know it (BACKLOG 61: an end a phase of the season set stays out of their copy until
  // they've seen its last episode, SpoilerLogic.spanAhead); what's left to reveal below still goes by the game as it stands.
  const end = StateLogic.endEpisode(view);
  // Results after its last episode aren't this game's to reveal (step A11 part 1: nor after a race won or one left).
  const last = StateLogic.lastEpisode(full);
  const hidden = StateLogic.SpoilerLogic.hiddenEpisodes(full, seen).filter((e) => last === null || e.number <= last);
  const isPublic = game.solo === "public";
  // Weekly Lineup's weeks, for the table's episode views and each player's sheet (not a public pool: no lineups there).
  const weekly = (pieces.hasActiveRoster || pieces.hasBestBall) && !isPublic;
  // Picks scored by what they do (two picks an episode, objectives, weeks won): each episode's picks and what each scored, as a lineup's
  // weeks, so Scores and Tonight show everyone's picks (the census, 2026-12-02: they read "No lineup").
  const pickWeekly = !weekly && !!pieces.hasWeeklyPicks && StateLogic.PickEmLogic.byMoments(view) && !isPublic;
  const everyone = tableOf(view, me, userOf, calls?.right).map((r) => (weekly ? { ...r, weeks: weeksOrLines(view, r.playerId) } : pickWeekly ? { ...r, weeks: pickWeeksOf(view, r.playerId) } : r));
  const table = isPublic ? poolTop(everyone) : everyone;
  const catchUp = catchingUp ? { week: (seen as number) + 1, latest: StateLogic.SpoilerLogic.latestWithResults(full) } : null;
  // Round e3n: while a snake draft is under way nobody has a team yet: no lineup to set (the draft is the move).
  const drafting = draftingNow(full);
  // A seat catching up at its own pace reads its week's games from the whole game (its copy stops at what it has seen), shown and never
  // locked: the week stays open until it shows the results (round e3n).
  // A seat that starts further on than the week its game is on (joined at your own pace, further ahead than whoever made it) has nothing
  // to do for the weeks before its own.
  const mine = <M extends { episode: number }>(m: M | null): M | null => (m && StateLogic.GhostLogic.ownPace(full) && (StateLogic.GhostLogic.startFor(full, me) ?? 0) > m.episode ? null : m);
  const lineup = seat && pieces.hasActiveRoster && !drafting ? mine(lineupOf(view, me, now, catchingUp ? full : undefined)) : null;
  const pick0 = seat && pieces.hasWeeklyPicks ? mine(pickOf(view, me, now)) : null;
  // A pool's pick open ahead of the week the seat is on, the same way (E3's pool, the user 2026-12-09).
  const ahead0 =
    lineup && lineup.locked && (sportLineup(full) || !StateLogic.GhostLogic.ownPace(full))
      ? aheadOf(full, me, lineup.episode, now)
      : !lineup && pick0 && !pick0.open && !StateLogic.GhostLogic.ownPace(full)
        ? aheadPickOf(full, me, pick0.episode, now)
        : null;
  // Set without spoilers: that lineup, on the team as this seat has seen it, in place of the locked week's (asked for by the seat).
  // A sport's is the open week's lineup as it stands (rule 2): nobody goes home there, so who's on your team gives nothing away.
  const blind = ahead0 && own?.aheadBlind && lineup ? (sportLineup(full) ? lineupOf(full, me, now) : blindLineupOf(view, full, me, now)) : null;
  const due0 = seat && !drafting ? lineupNeeds(full, me, now ?? Date.now(), seen) : null;
  const ahead = ahead0;
  // Or that pick, from who the seat has seen still in.
  const pick = ahead0 && own?.aheadBlind && !lineup ? (blindPickOf(view, full, me, now) ?? pick0) : pick0;
  const next = lineup?.episode ?? pick?.episode ?? StateLogic.SpoilerLogic.latestWithResults(view) + 1;
  const through = pieces.hasCalls || pieces.hasBingo ? (calls?.through ?? 0) : StateLogic.SpoilerLogic.latestWithResults(view);
  // A game of questions' last night is its answers' points that episode (kept outside the state: calls.episodes; a bank's, what its
  // bets did with the bonus bets' cover in). tableOf reads a team's night, so Tonight's row and the Games card said "0 pts" whatever
  // the night did (the review of 2026-12-12: 19 screens).
  // Bingo's lines and Weekly Calls' too, which its state doesn't hold either ("Ep 13: No lines" on a night with four: lane 7 part 18).
  if ((pieces.hasQuestions || pieces.hasBingo || pieces.hasCalls) && calls?.episodes && through >= 1) for (const r of everyone) r.week = calls.episodes.get(r.playerId)?.get(through) ?? 0;
  const progress = catchingUp ? null : weekProgress(full, playerId, userOf, { counts: isPublic });
  const over0 = pieces.hasCalls || pieces.hasBingo ? !!calls?.ended : StateLogic.gameOver(view);
  // A pool whose seats still standing haven't all played to here (behind, at their own pace) isn't decided yet: no champion until
  // they have (E3's pool: the Fan crowned on everyone else's screens, then out when they caught up).
  // Every game at its own pace (round e3f): an episode counts for a seat once it has played it (watched it), so the season isn't
  // decided while someone still standing has episodes to play; a pool with lives reads its own picks (stillToPlay).
  // A pool with lives keeps its own rule (stillToPlay: a seat out of lives has nothing left to play, and a pick square is never
  // dashed): no to-play episodes, so no dashed key under its grid and no "to play" beside its reveal's table (the e3-fast merge's check).
  const livesPool = pieces.hasWeeklyPicks && !!StateLogic.PickEmLogic.parts(view)?.lives;
  // Bingo keeps no lineup of an episode, so its seats' marks come with its lines (calls.waiting), only once it's over for you.
  const toPlay = own && !catchingUp && !livesPool && !pieces.hasBingo ? toPlayOf(full, view, own.marks, through, over0) : new Map<string, number[]>();
  const waitingOn = !over0
    ? null
    : calls?.waiting
      ? calls.waiting.length
        ? { leaders: leadersOf(view, everyone), seats: calls.waiting }
        : null
      : livesPool
        ? stillToPlay(view)
        : toPlay.size
          ? waitingOf(view, toPlay, everyone)
          : null;
  const over = over0 && !waitingOn;
  // The grid's next column: whose lineup or pick is in (weekProgress), or whose answers are (the server's); never what.
  // Before anyone has a team (a draft not started, or a blind draft not revealed) there's no lineup to set: no next column, never
  // "Set" for a seat with nobody to start (round 5 of the game preview: the stage a game in stages leads with before its draft).
  const teamsYet = !StateLogic.piecesOf(view).hasRoster || (full.castaways.some((c) => (c.ownerIds ?? []).length > 0) && !draftingNow(full));
  const nextIn = over || !teamsYet
    ? null
    : progress && progress.episode > through && !isPublic
      ? { episode: progress.episode, set: Object.fromEntries(progress.people.map((p) => [p.playerId, p.done])) }
      : (calls?.next ?? null);
  // (Knocked out, Round 5's BACKLOG 47: no move is theirs, so the grid's next square says nothing.)
  if (nextIn && StateLogic.KnockoutLogic.on(view)) for (const id of StateLogic.KnockoutLogic.outs(view).keys()) if (id in nextIn.set) nextIn.set[id] = null;
  const waiting = own
    ? StateLogic.GhostLogic.lateWaiting(full, own.marks, now).map((w) => ({ ...w, name: everyone.find((r) => r.playerId === w.playerId)?.name ?? "someone" }))
    : [];
  const plays = playsOf(view, { rows: table, through, outside: calls?.episodes ?? null, open: calls?.open, next: nextIn, coop: calls?.walk?.coop ?? null });
  for (const [pid, eps] of toPlay) {
    for (const sq of plays.rows[pid] ?? []) if (eps.includes(sq.episode)) sq.provisional = true;
    for (const r of everyone) if (r.playerId === pid) r.toPlay = eps;
  }
  // A week's best waits until everyone has played that week (e3f's check: Ep 12 outlined while the Fan's Ep 12 could still change).
  const open = new Set([...toPlay.values()].flat());
  for (const squares of Object.values(plays.rows)) for (const sq of squares) if (open.has(sq.episode)) sq.best = false;
  // Head to head: a matchup that waits on someone's late move isn't final yet, on either side of it: its squares say so, and
  // its result (played on the lineup they carried in) is left out of both records until it's set. The order stays the engine's.
  const matchups = seat ? StateLogic.MatchupLogic.view(view, me) : null;
  const castWks = reads && people ? castWeeks(view) : null;
  const canChange = (id: string, n: number) => othersCanSet(full, own?.marks, seat ? me : null, id, n, now);
  // Every game of it worked out once (h2h/read.ts), which the page, its rows and the season read.
  const h2h = reads && !isPublic && !drafting
    ? h2hOf(view, {
        me: seat ? me : null, set: nextIn?.set ?? null, castWeeks: castWks, now,
        canChange,
        open: (n) => (lineup?.episode === n ? !lineup.locked : null),
      })
    : null;
  for (const w of waiting) {
    for (const [pid, squares] of Object.entries(plays.rows)) {
      const sq = squares.find((x) => x.episode === w.episode);
      if (!sq?.result || (pid !== w.playerId && sq.result.against !== w.playerId)) continue;
      sq.waiting = true;
      const row = everyone.find((r) => r.playerId === pid);
      if (row?.record) row.record = withoutResult(row.record, sq.result);
      if (pid === me && matchups) matchups.record = withoutResult(matchups.record, sq.result);
    }
  }
  if (h2h) unsettled(everyone, plays, matchups, h2h);
  return {
    ...game,
    playerId: me,
    through,
    from: StateLogic.GhostLogic.startFor(view, me),
    phase: null,
    to: end,
    last,
    early: earlyOf(view),
    over,
    ...((d) => (d ? { done: d } : {}))(seat ? seatDone(view, me) : null),
    waitingOn,
    // A draft that hasn't started (docs/design-round/draft-start-spec.md): the strip's "Waiting for Riley to start the draft".
    draftSoon: draftSoonOf(full, game.runnerIds),
    drafting,
    draftShut: draftShutOf(full, seat ? me : null),
    table,
    you: table.find((r) => r.you) ?? null,
    ...((c) => (c ? { categories: c } : {}))(categoriesOf(view)),
    ...((q) => (q ? { squares: q } : {}))(squaresOf(view, full, me)),
    ...((n) => (n ? { best: n } : {}))(StateLogic.ActiveRosterLogic.bestOf(view)),
    players: everyone.length,
    rules: gameRules(view, undefined, game.newMoments),
    page: compileGame(StateLogic.gameOf(view) as unknown as Record<string, unknown>),
    how: Explain.beatsOf(StateLogic.gameOf(view) as unknown as Parameters<typeof Explain.beatsOf>[0]),
    refill: refillOf(view),
    ...(StateLogic.AsYouGoLogic.on(view) ? { asYouGo: true } : {}),
    ...(StateLogic.MidSeasonLogic.bothGet(view) ? { bothGet: true } : {}),
    ...gameWords(view),
    weeksWon: StateLogic.gameOf(view).rank.by === "weeks" ? Object.fromEntries(StateLogic.computeScores(view).map((r) => [r.playerId, r.weeks?.won ?? 0])) : null,
    // A game that needs no people (a Pick'em, an over/under: Spec.needsPeople) sends none: an NFL game's was 834 of its 837 KB, every
    // player of the league for a game that never names one (docs/PLAN-settle-once.md step 1).
    cast: people ? castOf(view) : [],
    ...(people ? { projFor: Object.values((view as { castProjections?: Record<string, { episode: number }> }).castProjections ?? {})[0]?.episode ?? null } : {}),
    plays,
    twists: twistsOf(view, me, next, new Map(everyone.map((r) => [r.playerId, r.team])), end ?? Math.max(0, ...(full.episodes ?? []).map((e) => e.number))),
    // The season's last episode played by this seat: nothing left to set (e3f's check: "No one left to start · Fill it in Waivers" on
    // an Ep 13 lineup that had scored), the lineup as it played.
    lineup: (() => {
      const l = blind ?? lineup;
      const last = end ?? StateLogic.lastEpisode(full);
      return l && last != null && l.episode <= last && seen !== null && seen >= last ? { ...l, locked: true } : l;
    })(),
    ahead,
    lateNext,
    lineupDue: due0?.needs.length && !over0 ? { episode: due0.episode, needs: due0.needs } : null,
    slotPlan: pieces.hasActiveRoster || pieces.hasBestBall ? slotsOf(view, view.castaways.map((c) => c.id)) : null,
    pick,
    call: calls?.move ?? null,
    bingo: calls?.bingo ?? null,
    linePoints: pieces.hasBingo ? pointsPerLine(view) : null,
    sheet: null,
    ...(calls?.toGet && !over ? { toGet: calls.toGet } : {}),
    progress,
    // Playing at your own pace with the aired episode still open to you: its results don't stand in the way of its own move.
    // Set without spoilers: the seat chose to set it without revealing, so no "Reveal Ep N first" stands in its way.
    // A sport's game never (rule 2, lane 6 part 19: nobody goes home, so a reveal decides nothing about who can start, and its moves
    // lock at kickoff for everyone; the mid-week sheet said "Reveal Episode 9 first" to every seat).
    revealFirst: hidden.length && !catchingUp && seat && !late && !blind && !pick?.blind && !StateLogic.GhostLogic.kicksOff(full) ? hidden[0].number : null,
    blocked: seat ? (() => { const ep = StateLogic.currentEpisode(view); return ep ? StateLogic.KnockoutLogic.moveProblem(view, me, ep.number) : null; })() : null,
    catchingUp,
    catchUp,
    late,
    watching: seat && seen !== null ? StateLogic.GhostLogic.lockedInFor(full, me, seen) : null,
    waiting,
    pace: null,
    coop: calls?.walk?.coop ?? null,
    ...rolesOut(view),
    matchups,
    // The teams as the table ranked them (each row's side), not worked out again.
    teams: StateLogic.TeamLogic.view(view, seat ? me : null, everyone.map((r) => ({ playerId: r.playerId, total: r.points, team: r.side }))),
    handicap: StateLogic.HandicapLogic.view(view, seat ? me : null),
    bot: calls?.bot ?? null,
    prices: pricesOf(view),
    ...((c) => (c ? { costs: c } : {}))(costsOf(view)),
    ...((c) => (c ? { cap: c } : {}))(reads && !isPublic ? capOf(view, full, { me: seat ? me : null, seen, through, over: over0, now }) : null),
    ...(calls?.asked && !isPublic ? { asked: calls.asked } : {}),
    ...(calls?.cards && !isPublic ? { cards: calls.cards } : {}),
    market: marketOf(view),
    // The viewer's copy (release 1's review): the full state's draft log and moves would tell a seat behind who made a later start's
    // draft, or who was dropped in an episode they haven't seen (SpoilerLogic.unsettle and WaiverLogic.redact keep them from the copy).
    board: drafting ? null : boardOf(view),
    merge: [...view.episodes].sort((a, b) => a.number - b.number).find((e) => (e as { postMerge?: boolean }).postMerge && e.number <= through)?.number ?? null,
    bets: reads ? sideBetHistory(view, through) : null,
    locked: seat && pieces.hasActiveRoster ? lockedMatchup(view, me, matchups?.next, now, canChange) : null,
    weekLive: seat && pieces.hasActiveRoster ? weekLiveOf(view, me, matchups?.next ?? null, now) : null,
    weekBegun: seat && pieces.hasActiveRoster ? weekBegunOf(view, matchups?.next ?? null, now) : null,
    castWeeks: castWks,
    h2h,
    ...((s) => (s.by === "stats" && s.points ? { scoring: s.points } : {}))(StateLogic.gameOf(view).score as { by?: string; points?: Record<string, number> }),
    card: cardDays(view, pick?.episode ?? null),
    season: reads && !isPublic ? pageSeasonOf(view, me) : null,
    games: matchups && pieces.hasActiveRoster && !isPublic ? leagueWeek(view, everyone.map((r) => r.playerId), nextIn?.set ?? null, now, canChange) : null,
    was: reads && !isPublic && !pieces.hasCalls && !pieces.hasBingo && !calls?.walk && !calls?.lines ? (pieces.hasQuestions ? placesFromPlays(plays, through) : placesBefore(full, me, through, userOf)) : null,
  };
}

/** Each seat's place at the mark before episode `n` (the reveal's "before", revealIn): the engine's table on that copy. Null when
 *  nothing had counted before it. */
/** Round e3b: a game of questions' places before episode n, from each seat's running total there (its graded answers: `tableOf` on the
 *  view before has none, so every seat read level and every arrow pointed down). A bank's start is everyone's, so the order holds. */
function placesFromPlays(plays: GamePlays, n: number): Record<string, number> | null {
  if (n < 2) return null;
  const totals = Object.entries(plays.rows).map(([pid, sq]) => [pid, sq.find((s) => s.episode === n - 1)?.total ?? 0] as const);
  return Object.fromEntries(totals.map(([pid, t]) => [pid, 1 + totals.filter(([, u]) => u > t).length]));
}
function placesBefore(full: LeagueState, me: string, n: number, userOf: UserOf): Record<string, number> | null {
  if (n < 2) return null;
  const before = StateLogic.spanView(StateLogic.GhostLogic.viewFor(full, me, n - 1));
  if (StateLogic.SpoilerLogic.latestWithResults(before) < 1) return null;
  return Object.fromEntries(tableOf(before, me, userOf).map((r) => [r.playerId, r.place]));
}

/** The seats playing at their own pace's marks (the server's: own-pace-seats.ts paceMarks), and the clock (tests). */
export interface OwnPace {
  marks: Map<string, number>;
  now?: number;
  /** A couch member who plays none of it, reading its page (show games slice 3): no seat, but everything a player reads about the
   *  game (each castaway's weeks, the places before the latest episode, the side bets), under the same lock and mark rules. */
  watcher?: boolean;
  /** The lineup open ahead of the seat's locked week, on the team as the seat has seen it (GET .../games?only=&ahead=blind). */
  aheadBlind?: boolean;
}

/** Head to head: every game of one episode whole, as the same person reads them: from their copy of the league, by the rules their view was made by (`got`: gameView's, of
 *  that copy), so nothing it holds back is said here. */
export function matchupsAt(full: LeagueState, playerId: string | null, seen: number | null, got: GameView, marks: Map<string, number> | undefined, n: number, now = Date.now()): MatchRead[] {
  if (!got.h2h) return [];
  const view = StateLogic.spanView(StateLogic.GhostLogic.viewFor(full, playerId, seen)) as LeagueState;
  return h2hAt(view, {
    me: playerId, set: got.plays.next?.set ?? null, castWeeks: got.castWeeks ?? null, now, canChange: (id, k) => othersCanSet(full, marks, playerId, id, k, now),
    open: (k) => (got.lineup?.episode === k ? !got.lineup.locked : null),
  }, n);
}

/** A game isn't a win until both have watched it (h2h/read.ts `soFar`): while one of them still can change theirs, it's on neither record, its squares say it waits, and
 *  the table is in the order the records come to. Nothing of the league's own moves: it's how it's told to somebody who's ahead. */
function unsettled(table: TableRow[], plays: GamePlays, matchups: MatchupView | null, h: H2HRead): void {
  const open = h.weeks.flatMap((w) => w.games.filter((g) => g.soFar).flatMap((g) => [g.a, g.b].filter((id): id is string => !!id).map((id) => [id, w.n] as const)));
  if (!open.length) return;
  for (const [id, n] of open) { const sq = plays.rows[id]?.find((x) => x.episode === n); if (sq?.result) sq.waiting = true; }
  const at = new Map(h.rows.map((r, i) => [r.id, { ...r, i }]));
  for (const r of table) {
    const x = at.get(r.playerId);
    if (!x || !r.record || x.place === null) continue;
    r.record = { ...r.record, wins: x.rec.won, losses: x.rec.lost, ties: x.rec.tied, for: x.points };
    r.place = x.place;
    r.rank = `${h.rows.filter((y) => y.place === x.place).length > 1 ? "T" : ""}${x.place}`;
    delete r.split;
    if (r.you && matchups) matchups.record = { ...matchups.record, wins: x.rec.won, losses: x.rec.lost, ties: x.rec.tied, for: x.points };
  }
  table.sort((a, b) => (at.get(a.playerId)?.i ?? 1e9) - (at.get(b.playerId)?.i ?? 1e9));
}

/** A head-to-head record without one matchup's result (one that waits on a late move). */
function withoutResult<R extends { wins: number; losses: number; ties: number; for: number; against: number }>(rec: R, res: { r: "W" | "L" | "T"; us: number; them: number | null }): R {
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    ...rec,
    wins: rec.wins - (res.r === "W" ? 1 : 0),
    losses: rec.losses - (res.r === "L" ? 1 : 0),
    ties: rec.ties - (res.r === "T" ? 1 : 0),
    for: round(rec.for - res.us),
    against: round(rec.against - (res.them ?? 0)),
  };
}

/** Your copy with episode `n` still open (it aired; you haven't watched it): its lineups and picks as they were at airtime. */
function openLate(view: LeagueState, n: number): LeagueState {
  const s = copyJson(view);
  const ep = s.episodes.find((e) => e.number === n);
  if (ep) {
    ep.openPastAir = true;
    ep.lineupsLocked = false;
  }
  return s;
}

/** A public pool's rows: the top POOL_TOP, then you and your neighbours when you're further down. */
export function poolTop(rows: TableRow[]): TableRow[] {
  const i = rows.findIndex((r) => r.you);
  return rows.filter((r, j) => j < POOL_TOP || (i >= POOL_TOP && Math.abs(j - i) <= 1));
}

/** `right`: each player's right calls (Call it), for Weekly Calls' table and a pool's "N called", or their lines (Weekly Bingo's
 *  table); none read, none counted. */
export function tableOf(view: LeagueState, me: string, userOf: UserOf, right: Right = () => 0): TableRow[] {
  const pieces = StateLogic.piecesOf(view);
  const knocks = StateLogic.KnockoutLogic.on(view);
  // C5: a pick scored by what they do has a week as a lineup does (its picks' points that episode), not a pool's.
  const byMoments = !!pieces.hasWeeklyPicks && StateLogic.PickEmLogic.byMoments(view);
  // An Outlast (score.by place): a seat's week is what the last boot added for its castaways (a point for each still in after it).
  const placeCW = (StateLogic.gameOf(view) as { score?: { by?: string } }).score?.by === "place" ? castWeeks(view) : null;
  const placeWeek = (playerId: string) => {
    const i = placeCW ? placeCW.episodes.length - 1 : -1;
    if (i < 0) return null;
    return StateLogic.roundPoints(view.castaways.filter((c) => (c.ownerIds ?? []).includes(playerId)).reduce((t, c) => t + (placeCW!.points[c.id]?.[i] ?? 0), 0));
  };
  const pool = pieces.hasWeeklyPicks && !byMoments;
  // Weekly Calls, Weekly Bingo and a game of questions (A4) rank by what `right` counts: calls, lines, points.
  const callsGame = !!pieces.hasCalls || !!pieces.hasBingo || !!pieces.hasQuestions;
  const calls = StateLogic.pickEmCallsOn(view) || callsGame;
  const bots = new Set(view.players.filter((p) => p.automated).map((p) => p.id));
  // Somebody who's left keeps their place, by the name they played under (the seat's is "disabled_player_4821": state-logic.js disablePlayer).
  const left = new Map(view.players.filter((p) => p.disabled).map((p) => [p.id, p.formerName ?? p.name]));
  // The engine's own order (StateLogic.rankKey): a pool with lives by who's still standing (step A10 part 2), else its streak; a
  // stock market ranked by worth (part 3c), cash plus the team at today's prices; else the points.
  const worth = !pool && !callsGame && StateLogic.gameOf(view).rank.by === "worth";
  // C2 part 4b: a pool ranked by its points (or head to head on them) shows its points, not its streak.
  const rankBy = StateLogic.gameOf(view).rank.by;
  const streak = pool && (rankBy === "streak" || rankBy === "standing");
  // Step A11 part 2b: a game of questions that races or knocks players out ranks as the engine does, its rows carrying its walk
  // (who's out, their points frozen there).
  const walked = !!StateLogic.AnswerLogic.walkOf(view);
  const key = (r: ScoreRow): number[] => (callsGame && !walked ? [right(r.playerId), ...(right.level?.key(r.playerId) ?? [])] : StateLogic.rankKey(view, r));
  const rows = [...StateLogic.computeScores(view)].sort((a, b) => StateLogic.PickEmScoringStrategy.compareKeys(key(b), key(a)));
  // A pool's seasons, read once (step A11 part 2: a pool that walks everyone together walks once for the table).
  const histories = pool ? StateLogic.PickEmLogic.histories(view) : null;
  // C2 part 4b: a pool ranked by its points, its week the latest episode it decided: that pick's points (a second's that counted, less
  // what a buyback cost).
  const poolWeek = (playerId: string): number => {
    const row = [...(histories?.get(playerId)?.rows ?? [])].reverse().find((x) => x.correct !== null || x.skipped);
    return row ? row.points + (row.second?.points ?? 0) - (row.boughtBack ?? 0) : 0;
  };
  const rawKeys = rows.map(key);
  const keys = rawKeys.map((k) => k.join(","));
  // Step A11 part 5b: a handicap's points on each row (read once a table).
  const handicapOn = StateLogic.HandicapLogic.on(view);
  // Best ball (step A9 part 2) has a week as a lineup does; its "last" is who counted, as it has no lineups.
  const lastEp = pieces.hasActiveRoster || pieces.hasBestBall || byMoments ? latestScoredEpisode(view) : null;
  const lastOf = (playerId: string) =>
    !lastEp
      ? []
      : pieces.hasBestBall || byMoments
        ? StateLogic.ActiveRosterLogic.episodeScore(view, lastEp, playerId).lines.filter((l) => l.counted).map((l) => l.castawayId)
        : StateLogic.activeRosterLineupFor(view, lastEp.id, playerId);
  // BACKLOG 471: each seat's projected points for the game the projections are for (the whole team, a lineup's starters; a captain's
  // times), from each holding's projected line at this game's table.
  const proj = (view as { castProjections?: Record<string, { episode: number }> }).castProjections;
  const projEp = proj ? view.episodes.find((e) => e.number === Object.values(proj)[0]?.episode) : undefined;
  // Lane 6 part 10 (the part 9 check: the table's "of 126.6" against the head's "97.6 proj"): a holding with no game that week (a
  // bye) projects nothing, as the matchup's head counts it.
  type WeekGames = { gameStarts?: Record<string, unknown>; holdingGames?: Record<string, string[]>; shownGames?: { gameStarts?: Record<string, unknown>; holdingGames?: Record<string, string[]> } };
  const wk = projEp as (typeof projEp & WeekGames) | undefined;
  const held = wk ? (wk.gameStarts && Object.keys(wk.gameStarts).length ? wk : wk.shownGames) : undefined;
  const idle = (id: string) => !!held?.gameStarts && Object.keys(held.gameStarts).length > 0 && !held.holdingGames?.[id]?.length;
  const projectedOf = (pid: string): number | null => {
    if (!proj || !projEp) return null;
    const A = StateLogic.ActiveRosterLogic;
    const ids = (StateLogic.StatsLogic.wholeTeam(view) ? A.teamFor(view, projEp, pid) : pieces.hasActiveRoster ? StateLogic.activeRosterLineupFor(view, projEp.id, pid) : []).filter((id) => !idle(id));
    const cap = A.captainTimes(view) ? A.captainFor(view, projEp.id, pid) : null;
    let sum = 0;
    let any = false;
    // A draft where everyone counts, with one of the three projected, isn't the team's projection (lane 6 part 59's critique: "4.4" for
    // one defense beside 10.5 scored): said only when all of them are.
    const whole = StateLogic.StatsLogic.wholeTeam(view) && !pieces.hasBestBall;
    for (const id of ids) {
      const p = StateLogic.StatsLogic.projectedPoints(view, id);
      if (p === null && whole) return null;
      if (p === null) continue;
      any = true;
      sum += p * (id === cap ? A.captainTimes(view) : 1);
    }
    return any ? Math.round(sum * 10) / 10 : null;
  };
  // One seat and nobody beside it (lane 7 part 19): the one thing the game measures it against.
  const spec = StateLogic.gameOf(view) as { rank: { by: string; race?: { to?: number } | null }; score: { by: string; bank?: { start?: number } | null } };
  const furthest = (r: ScoreRow) => {
    const last = StateLogic.gameOver(view) ? [...r.roster].filter((c) => placeOf(view, c) !== null).sort((a, b) => b.placementOrder! - a.placementOrder!)[0] : null;
    return last ? { name: calledOf(last), place: placeOf(view, last)! } : null;
  };
  const yardstick = (r: ScoreRow, value: number): string | null => {
    const wk = pieces.hasActiveRoster && !pieces.hasBestBall && !worth ? weeksOf(view, r.playerId) : [];
    const slots = wk.length ? StateLogic.ActiveRosterLogic.activeSlots(view) : 0;
    const got = wk.map((w) => w.started.reduce((t, x) => t + x.points, 0));
    const decided = pool ? (histories?.get(r.playerId)?.rows ?? []).filter((p) => p.correct !== null && !p.skipped) : [];
    return yardOf({
      value,
      over: StateLogic.gameOver(view),
      raceTo: spec.rank.race?.to ?? null,
      bank: spec.score.bank ? (spec.score.bank.start ?? null) : null,
      budget: worth ? (StateLogic.PriceLogic.config(view)?.total ?? null) : null,
      lineup: wk.length ? { got: got.reduce((t, x) => t + x, 0), best: wk.reduce((t, w, i) => t + Math.max(mostOf(w, slots), got[i]), 0), started: wk.some((w) => w.started.length > 0) } : null,
      team: placeCW && r.roster.length ? { still: r.roster.filter((c) => c.status === "active").length, of: r.roster.length, best: furthest(r) } : null,
      picks: decided.length ? { right: decided.filter((p) => p.correct).length, of: decided.length } : null,
    });
  };
  return rows.map((r, i) => {
    const first = keys.indexOf(keys[i]);
    const tied = keys.lastIndexOf(keys[i]) !== first;
    const you = r.playerId === me;
    const below = rows[i + 1];
    // (Couch teams share their team's place, by its own number.)
    const split = below && !r.team && !below.team && keys[i] !== keys[i + 1] ? splitOf(StateLogic.gameOf(view) as Parameters<typeof splitOf>[0], { row: r, key: rawKeys[i] }, { row: below, key: rawKeys[i + 1] }, callsGame && !walked ? right.level?.on : undefined, right.level?.settles) : null;
    return {
      ...(split ? { split: { ...split, over: below!.playerId === me ? "you" : called(left.get(below!.playerId) ?? below!.name) } } : {}),
      ...(rows.length === 1 && spec.rank.by !== "coop" ? { alone: yardstick(r, callsGame ? right(r.playerId) : streak ? (r.longestStreak ?? 0) : worth ? (r.worth ?? 0) : r.total) } : {}),
      playerId: r.playerId,
      userId: userOf(r.playerId),
      name: left.get(r.playerId) ?? r.name,
      ...(left.has(r.playerId) ? { left: true as const } : {}),
      you,
      rank: `${tied ? "T" : ""}${first + 1}`,
      place: first + 1,
      total: callsGame ? right(r.playerId) : streak ? (r.longestStreak ?? 0) : worth ? (r.worth ?? 0) : r.total,
      week: streak ? (r.currentStreak ?? 0) : pool ? poolWeek(r.playerId) : placeCW ? placeWeek(r.playerId) : lastEp ? (byMoments ? StateLogic.ActiveRosterLogic.episodeScore(view, lastEp, r.playerId).total : teamEpisodeBreakdown(view, lastEp.id, r.playerId).total) : null,
      points: r.total,
      ...(proj ? { projected: projectedOf(r.playerId) } : {}),
      team: pieces.hasRoster ? teamOrder(r.roster).map((c) => c.id) : [],
      last: lastOf(r.playerId),
      // Someone else's pick stays theirs until it's decided.
      picks: pool
        ? (histories?.get(r.playerId) ?? StateLogic.pickEmHistory(view, r.playerId))
            .rows.filter((p) => you || p.correct !== null || p.skipped)
            .map(rowPick)
        : [],
      ...(pool && r.lives !== undefined ? { lives: r.lives ?? null, outAt: r.out ?? null } : {}),
      // Lane 3 part 3 (W17): a seat a cut (or a race, or one left) knocked out is out on every view, as a pool's is: the Games sheet,
      // the watch along and the pushes read `outAt` ("Still in · 4 left" counted the cut).
      ...(!pool && knocks && StateLogic.KnockoutLogic.isOut(view, r.playerId) ? { outAt: StateLogic.KnockoutLogic.outOf(view, r.playerId) as number } : {}),
      bot: bots.has(r.playerId),
      calls: calls ? right(r.playerId) : 0,
      record: r.matchups ? { wins: r.matchups.wins, losses: r.matchups.losses, ties: r.matchups.ties, for: r.matchups.for, against: r.matchups.against, seed: r.matchups.seed, alive: r.matchups.alive, champion: r.matchups.champion } : null,
      side: r.team ? { ...r.team } : null,
      handicap: handicapOn ? (r.handicap ?? 0) : null,
      weeks: [],
    };
  });
}

/** A pool's history row as the table carries it (Round 5: with its night beyond right or wrong, game-plays.ts PickNight). */
/** GameView.roles: the secret roles as this copy has them, nothing until they're revealed in it. */
function rolesOut(view: LeagueState): Pick<GameView, "roles"> {
  const R = StateLogic.SecretRoleLogic;
  const cfg = R.of(view);
  const known = cfg ? R.known(view) : null;
  return cfg && known ? { roles: { name: cfg.name, holders: known.holders.map((id) => ({ playerId: id, points: R.pointsOf(view, id, known.holders) })) } } : {};
}

function rowPick(p: { episode: number; castawayId: string | null; correct: boolean | null; second?: { castawayId: string; correct: boolean | null; void?: boolean; forgiven?: boolean; lifeLost?: boolean }; forgiven?: boolean; lifeLost?: boolean; boughtBack?: number; skipped?: boolean ; leftAnyway?: string; lives?: number; guessed?: true }): RowPick {
  const out: RowPick = { episode: p.episode, castawayId: p.castawayId, correct: p.correct };
  if (p.second) out.second = { id: p.second.castawayId, correct: p.second.void ? null : p.second.correct, void: !!p.second.void };
  if (p.forgiven || p.second?.forgiven) out.forgiven = true;
  if (p.lifeLost || p.second?.lifeLost) out.lifeLost = true;
  if (typeof p.boughtBack === "number") out.boughtBack = p.boughtBack;
  if (p.skipped) out.skipped = true;
  if (p.leftAnyway) out.leftAnyway = p.leftAnyway;
  if (typeof p.lives === "number") out.lives = p.lives;
  if (p.guessed) out.guessed = true;
  return out;
}

export interface DraftBoard {
  order: string[];
  picks: { n: number; playerId: string; castawayId: string; price?: number; kept?: boolean; drawn?: boolean; dropped?: number }[];
  logged: boolean;
  dealt: boolean;
}

/** The draft kept (GameView.board): from its log, else each seat's first picks (originalDraftPicks) in no known order. */
function boardOf(state: LeagueState): DraftBoard | null {
  const get = StateLogic.gameOf(state).get as { by?: string; own?: string; order?: string };
  if (get.by !== "draft" || get.own === "shared") return null;
  const s = state as LeagueState & { draftOrder?: string[]; draftLog?: { n: number; playerId: string; castawayId: string; price?: number; drawn?: boolean }[] };
  const order = (s.draftOrder ?? []).filter((id) => state.players.some((p) => p.id === id));
  if (!order.length) return null;
  const kept = (state.castaways ?? []).filter((c) => (c as { acquiredVia?: string }).acquiredVia === "keeper");
  const keeps = order.flatMap((id) => kept.filter((c) => (c.ownerIds ?? []).includes(id)).map((c) => ({ n: 0, playerId: id, castawayId: c.id, kept: true })));
  // A pick its drafter let go (a trade, a swap, an add/drop; not a replacement for one who went home): the episode it went.
  const moves = ((state as LeagueState & { midSeason?: { log?: { type?: string; episode?: number; playerId?: string; droppedCastawayId?: string }[] } }).midSeason?.log ?? []).filter((t) => t.type !== "replenish" && t.droppedCastawayId);
  const dropped = (playerId: string, castawayId: string) => {
    const t = moves.find((x) => x.playerId === playerId && x.droppedCastawayId === castawayId);
    return t && typeof t.episode === "number" ? { dropped: t.episode } : {};
  };
  const log = (s.draftLog ?? []).filter((e) => order.includes(e.playerId));
  if (log.length)
    return {
      order,
      picks: [
        ...keeps,
        ...[...log].sort((a, b) => a.n - b.n).map((e) => ({ n: e.n, playerId: e.playerId, castawayId: e.castawayId, ...(typeof e.price === "number" ? { price: e.price } : {}), ...(e.drawn ? { drawn: true } : {}), ...dropped(e.playerId, e.castawayId) })),
      ],
      logged: true,
      dealt: log.every((e) => e.drawn),
    };
  const picks = order.flatMap((id) => StateLogic.originalDraftPicks(state, id).filter((c) => !kept.includes(c)).map((c) => ({ n: 0, playerId: id, castawayId: c.id, ...dropped(id, c.id) })));
  return picks.length ? { order, picks: [...keeps, ...picks], logged: false, dealt: get.order === "draw" } : null;
}

/** A market's prices (GameView.market): each castaway's at the latest results and the episode before; null unless ranked by worth. */
function marketOf(view: LeagueState): GameView["market"] {
  if (StateLogic.gameOf(view).rank.by !== "worth") return null;
  const through = StateLogic.PriceLogic.latest(view);
  if (!through) return null;
  const now = StateLogic.PriceLogic.prices(view, through) as Map<string, number>;
  const was = through > 1 ? (StateLogic.PriceLogic.prices(view, through - 1) as Map<string, number>) : null;
  const price: Record<string, { now: number; was: number | null }> = {};
  now.forEach((v, id) => (price[id] = { now: v, was: was?.get(id) ?? null }));
  return { through, price };
}

/** What the people on teams under a salary cap cost, as the cap itself counts them (BudgetLogic, PriceLogic). None where what you paid is what they
 *  cost (PaidLogic): today's price on somebody you already have would be a second number that means nothing. It's in `cap`, where you're choosing. */
function costsOf(view: LeagueState): GameView["costs"] {
  const cap = StateLogic.MarketLogic.on(view) || StateLogic.PaidLogic.on(view) ? null : StateLogic.BudgetLogic.cap(view);
  if (cap === null) return null;
  const prices = StateLogic.PriceLogic.prices(view);
  const held = listed(view).filter((c) => (c.ownerIds ?? []).length > 0 && c.status !== "eliminated");
  return held.length ? { cap, price: Object.fromEntries(held.map((c) => [c.id, prices.get(c.id) ?? 0])) } : null;
}

/** An auction's prices (GameView.prices): from the draft's log, once its bids are settled; null for any other game. */
function pricesOf(view: LeagueState): GameView["prices"] {
  const get = StateLogic.gameOf(view).get as { by?: string; order?: string; budget?: { total?: number } };
  if (get.by !== "draft" || get.order !== "auction" || typeof get.budget?.total !== "number") return null;
  const log = ((view as { draftLog?: { playerId: string; castawayId: string; price?: number; filled?: boolean }[] }).draftLog ?? []).filter((e) => typeof e.price === "number");
  if (!log.length) return null;
  const paid: Record<string, { price: number; filled: boolean }> = {};
  const spent: Record<string, number> = {};
  for (const e of log) {
    paid[e.castawayId] = { price: e.price as number, filled: !!e.filled };
    spent[e.playerId] = (spent[e.playerId] ?? 0) + (e.price as number);
  }
  return { budget: get.budget.total, paid, spent };
}

/**
 * One player's weeks in Weekly Lineup (or best ball, whose starters are who counted), oldest first: each episode scored as far
 * as this copy goes, with what it earned, who started and the bench. Only scored episodes, so nobody's lineup shows before its
 * episode has results (a lineup is private until it locks, and results come after).
 */
/** A seat's weeks: a show's from its events; a sport's from its stat lines when it has no events (BACKLOG 74). */
function weeksOrLines(view: LeagueState, playerId: string): LineupWeek[] {
  const w = weeksOf(view, playerId);
  return w.length ? w : statWeeksOf(view, playerId);
}

export function weeksOf(view: LeagueState, playerId: string): LineupWeek[] {
  // The why (and its points) names nothing that tells a still-in castaway's secret role (toldItems); the points stay the game's own.
  const tells = telling(view);
  return [...scoredEpisodes(view)]
    .sort((a, b) => a.number - b.number)
    .map((ep) => {
      const b = teamEpisodeBreakdown(view, ep.id, playerId);
      const week: LineupWeek = {
        episode: ep.number,
        total: b.total,
        predictions: b.predictions,
        started: b.started.map((l) => { const items = toldItems(l.items, (t) => tells(l.c, t)); const why = whyOf(items); return { id: l.c.id, points: l.points, why, whyPts: why.map((w) => items.filter((i) => i.label === w).reduce((t, i) => t + i.points, 0)) }; }),
        bench: b.benched.map((l) => ({ id: l.c.id, points: l.points })),
      };
      if (b.captain && b.started.some((l) => l.c.id === b.captain)) week.captain = { id: b.captain, times: b.captainTimes };
      if (b.times !== 1) week.times = b.times;
      const plays = StateLogic.ActiveRosterLogic.activeSlots(view, ep.number);
      if (plays < StateLogic.ActiveRosterLogic.activeSlots(view)) week.plays = plays;
      if (b.slots.length) week.slots = b.slots.map((x) => ({ slot: x.slot, status: x.status, group: x.group, members: x.members.map((c) => c.id), points: x.points, why: x.why }));
      return week;
    });
}

/** An episode's card: its objectives in the card's order, each in the show's words and what ticking it is worth then. */
export interface CardDay {
  episode: number;
  /** Empty: a card the bot or a host chooses, not chosen yet. */
  moments: { id: string; label: string; worth: number }[];
}

/** The cards of a game played on one (objectives, weeks won), from the engine's draw (ActiveRosterLogic.cardAt): the next episode's,
 *  and each scored one's. Null for any other game. */
function cardDays(view: LeagueState, next: number | null): { next: CardDay | null; days: CardDay[] } | null {
  const at = (n: number) => StateLogic.ActiveRosterLogic.cardAt(view, n) as { id: string; worth: number }[] | null;
  if (at(1) === null) return null;
  const nameOf = momentNamer(view);
  const day = (n: number): CardDay => ({ episode: n, moments: (at(n) ?? []).map((m) => ({ id: m.id, label: nameOf(m.id), worth: m.worth })) });
  return { next: next ? day(next) : null, days: [...scoredEpisodes(view)].sort((a, b) => a.number - b.number).map((e) => day(e.number)) };
}

/** A seat's weeks in a game of picks scored by what they do: each scored episode's picks (the engine's episodeScore: what each
 *  earned, and why), oldest first. Only scored episodes, so nobody's picks show before their episode has results. */
function pickWeeksOf(view: LeagueState, playerId: string): LineupWeek[] {
  const nameOf = momentNamer(view);
  const says = nightSays(view);
  const tells = telling(view);
  const held = (id: string) => { const c = view.castaways.find((x) => x.id === id); return (type: string) => !!c && tells(c, type); };
  return [...scoredEpisodes(view)]
    .sort((a, b) => a.number - b.number)
    .map((ep) => {
      const sc = StateLogic.ActiveRosterLogic.episodeScore(view, ep, playerId) as { total: number; lines: { castawayId: string; points: number }[] };
      const evs = StateLogic.ActiveRosterLogic.episodeEvents(view, ep) as { castawayId?: string; type: string }[];
      const why = (id: string) => whyOf(toldItems(nightItems(evs.filter((e) => e.castawayId === id), says, (e) => ({ type: e.type, label: nameOf(e.type), points: StateLogic.ActiveRosterLogic.eventPoints(view, e, ep.number) as number })), held(id)));
      return { episode: ep.number, total: sc.total, predictions: 0, started: sc.lines.map((l) => ({ id: l.castawayId, points: l.points, why: why(l.castawayId) })), bench: [] };
    })
    .filter((w) => w.started.length > 0);
}

/** What scored for a castaway in an episode, biggest first, each label once. */
function whyOf(items: { label: string; points: number }[]): string[] {
  const labels = [...items].filter((i) => i.points !== 0).sort((a, b) => Math.abs(b.points) - Math.abs(a.points)).map((i) => i.label);
  return labels.filter((l, i) => labels.indexOf(l) === i).slice(0, 3);
}

/**
 * Each athlete's points so far in a game scored by a sport's stats: their stat lines at the game's table (StatsLogic.scored: a
 * line's points for everyone the league has, held or not), over the episodes the game plays, as far as this copy goes.
 */
function athletePoints(view: LeagueState): Map<string, number> {
  const out = new Map<string, number>();
  for (const ep of view.episodes) {
    if (!StateLogic.inPlay(view, ep.number)) continue;
    for (const m of StateLogic.StatsLogic.scored(view, ep) ?? []) out.set(m.castawayId, StateLogic.roundPoints((out.get(m.castawayId) ?? 0) + m.points));
  }
  return out;
}

/** Lane 6 part 8 (S3's live week, l6-p6-s3-shape.md): your matchup's week while it's played and counted for you (its lines early:
 *  a held copy never has them), each starter's game (to come with its kickoff, live, final; a bye) and points so far, both sides'. */
function weekLiveOf(view: LeagueState, me: string, next: { episode: number; opponent: string | null } | null, now?: number): WeekLive | null {
  if (!next || !StateLogic.StatsLogic.on(view)) return null;
  const ep = view.episodes.find((e) => e.number === next.episode);
  if (!ep || !(ep.statEarly === true && !!ep.statLines)) return null;
  const e = ep as typeof ep & { shownGames?: { gameStarts?: Record<string, { at: string }>; holdingGames?: Record<string, string[]> } };
  const starts = e.gameStarts ?? e.shownGames?.gameStarts ?? {};
  const holding = e.holdingGames ?? e.shownGames?.holdingGames ?? {};
  const states = e.statGameStates ?? {};
  const players: WeekLive["players"] = {};
  // Lane 6 part 9: a game keeping starters secret till they lock names none of theirs before his kickoff, only how many.
  const secret = !!view.settings?.hideStartersUntilLock;
  let theirsHidden = 0;
  const side = (pid: string) => {
    let total = 0;
    for (const id of StateLogic.activeRosterLineupFor(view, ep.id, pid) as string[]) {
      const event = (holding[id] ?? [])[0] ?? null;
      const st = event ? states[event] : null;
      const at = event ? (starts[event]?.at ?? null) : null;
      // Kicked off but not counted for you (a game begun after you showed the week, its score still hidden): "held", no points.
      const begun = !!at && Date.parse(at) <= (now ?? Date.now());
      if (secret && pid !== me && !begun) {
        theirsHidden++;
        continue;
      }
      const state: WeekLive["players"][string]["state"] = !event ? "bye" : st === "final" || st === "off" ? "final" : st === "in" ? "live" : begun ? "held" : "pre";
      const none = state === "pre" || state === "bye" || state === "held";
      const line = none ? null : (StateLogic.StatsLogic.lineOf(view, ep, id) as { points: number } | null);
      const points = none ? null : StateLogic.roundPoints(line?.points ?? 0);
      players[id] = { state, at, points };
      total += points ?? 0;
    }
    return StateLogic.roundPoints(total);
  };
  const you = side(me);
  const them = next.opponent ? side(next.opponent) : null;
  return { episode: ep.number, you, them, players, ...(theirsHidden ? { theirsHidden } : {}) };
}

/** Lane 6 part 8: your matchup's week once its first game has kicked off while it isn't counted for you (held: the spoiler shield,
 *  or your own pace), its games begun by id (a kickoff passed is no spoiler), for one Show of the week. Null otherwise. */
function weekBegunOf(view: LeagueState, next: { episode: number } | null, now?: number): { episode: number; events: string[]; later: string[] } | null {
  if (!next || !StateLogic.StatsLogic.on(view)) return null;
  const ep = view.episodes.find((e) => e.number === next.episode);
  if (!ep || (ep.statEarly !== true && StateLogic.episodeHasResults(ep))) return null;
  const e = ep as typeof ep & { shownGames?: { gameStarts?: Record<string, { at: string }> } };
  const starts = e.gameStarts ?? e.shownGames?.gameStarts ?? {};
  const t = now ?? Date.now();
  // Counted for you (the week shown), only its games begun since and not counted: each still held.
  const counted = ep.statEarly === true ? (ep.statGameStates ?? {}) : {};
  const events = Object.entries(starts).filter(([id, g]) => !!g?.at && Date.parse(g.at) <= t && !["in", "final", "off"].includes(counted[id] ?? "")).map(([id]) => id);
  // Lane 6 part 9 (the main session's call): a week's Show is "show me this week": it covers the games still to kick off too.
  const later = Object.entries(starts).filter(([, g]) => !!g?.at && Date.parse(g.at) > t).map(([id]) => id);
  return events.length ? { episode: ep.number, events, later } : null;
}

/** The episode a sport's game counts so far (its lines early, a game being played), as this copy has it, else null. */
function earlyOf(view: LeagueState): number | null {
  if (!StateLogic.StatsLogic.on(view)) return null;
  const ep = view.episodes.filter((e) => e.statEarly === true && !!e.statLines && StateLogic.inPlay(view, e.number)).sort((a, b) => b.number - a.number)[0];
  return ep ? ep.number : null;
}

/** Each player's newest counted line at the game's table (early or final), its parts that scored most first, up to three; in a categories
 *  game, his counts in its categories. */
function athleteLines(view: LeagueState): Map<string, { key: string; value: number; points: number }[]> & { ep?: Map<string, number>; pts?: Map<string, number> } {
  const out: Map<string, { key: string; value: number; points: number }[]> & { ep?: Map<string, number>; pts?: Map<string, number> } = new Map();
  // Lane 6 part 7: which week each line is from (a matchup sheet says a played week's line only on that week); part 47: its points.
  out.ep = new Map();
  out.pts = new Map();
  const eps = view.episodes.filter((e) => !!e.statLines && StateLogic.inPlay(view, e.number)).sort((a, b) => b.number - a.number);
  // A place that scored leads (lane 6 part 25: a golf season by place, "Won · 21 BIR"), whatever the counts beside it scored.
  const byPlace = ((StateLogic.gameOf(view) as { score?: { byPlace?: Record<string, unknown> } } | null)?.score?.byPlace ?? {}) as Record<string, unknown>;
  const placeFirst = (x: { stat: string }) => (Object.prototype.hasOwnProperty.call(byPlace, x.stat) ? 0 : 1);
  // A categories game scores no points (lane 6 part 64: its players had no line on any screen): his counts in the game's categories, in
  // their order, a share of them (FG%) aside.
  const cats = StateLogic.StatsLogic.categories(view) as { categories?: string[] } | null;
  const defs = ((view as { statDefs?: Record<string, { parts?: unknown }> }).statDefs ?? {}) as Record<string, { parts?: unknown }>;
  const counts = cats?.categories?.filter((k) => !defs[k]?.parts) ?? null;
  for (const c of view.castaways) {
    if (counts) {
      const ep = eps.find((e) => e.statLines?.[c.id]);
      const said = ep ? counts.flatMap((k) => ((v) => (v ? [{ key: k, value: v, points: 0 }] : []))(Number(ep.statLines![c.id][k]) || 0)) : [];
      if (ep && said.length) {
        out.set(c.id, said);
        out.ep!.set(c.id, ep.number);
      }
      continue;
    }
    for (const ep of eps) {
      const line = StateLogic.StatsLogic.lineOf(view, ep, c.id) as { parts: { stat: string; value: number; points: number }[]; points?: number } | null;
      if (!line) continue;
      const parts = line.parts.filter((x) => x.points && x.value).sort((a, b) => placeFirst(a) - placeFirst(b) || Math.abs(b.points) - Math.abs(a.points)).slice(0, 3);
      if (parts.length) out.set(c.id, parts.map((x) => ({ key: x.stat, value: x.value, points: StateLogic.roundPoints(x.points) })));
      if (parts.length) out.ep!.set(c.id, ep.number);
      if (parts.length && typeof line.points === "number") out.pts!.set(c.id, StateLogic.roundPoints(line.points));
      break;
    }
  }
  return out;
}

/** Every castaway as this copy of the league shows them (the waivers' faces too, waiver-view.ts). */
export function castOf(view: LeagueState): CastFace[] {
  const pieces = StateLogic.piecesOf(view);
  // A game scored by a sport's stats: an athlete's points are their stat lines', not a show's moments (they have none: every
  // athlete read "0 pts" on the lineup sheet; found by the gameplay explorer, 2026-11-14, BACKLOG 74).
  const stats = StateLogic.StatsLogic.on(view) ? athletePoints(view) : null;
  const lines = stats ? athleteLines(view) : null;
  const projected = (id: string) => (stats ? StateLogic.StatsLogic.projectedPoints(view, id) : null);
  const projParts = (id: string) => {
    const line = StateLogic.StatsLogic.projectedLine(view, id);
    const parts = (line?.parts ?? []).filter((x) => x.points && x.value).sort((a, b) => Math.abs(b.points) - Math.abs(a.points)).slice(0, 6);
    return parts.length ? { projStats: parts.map((x) => ({ key: x.stat, value: x.value >= 10 ? Math.round(x.value) : Math.round(x.value * 10) / 10, points: StateLogic.roundPoints(x.points) })) } : {};
  };
  // A sport's newest played week, for who on a team never got in it (the live test of 12-22: a coach's decision read as a bare 0).
  const played = stats ? view.episodes.filter((e) => !!e.statLines && Object.keys(e.statLines).length > 0 && StateLogic.inPlay(view, e.number)).sort((a, b) => b.number - a.number)[0]?.statLines : null;
  const episode = new Map(view.episodes.map((e) => [e.id, e.number]));
  // Their groups as they're shown: one group once the merge's phase has begun, whatever was recorded (one-group.ts).
  const shown = shownGroups(view);
  const tribes = new Map((shown.tribes || []).map((t) => [t.id, t]));
  const groupIn = new Map(shown.castaways.map((c) => [c.id, c.tribeId]));
  // Best ball has no lineups but scores by moments, as a lineup does (lane 3 part 2: its cast read each still-in castaway's Outlast
  // points, "6 points" each on W5's board).
  const moments = pieces.hasActiveRoster || pieces.hasBestBall;
  const outlast = pieces.hasRoster && !moments;
  // A crew's job (the season's main cast property, stamped per read: server/cast-props.ts), as a sport's position is.
  const props = (view as { castProps?: Record<string, Record<string, string>>; castPropDefs?: { key: string; main: boolean }[] }).castProps;
  const defs = (view as { castPropDefs?: { key: string; main: boolean }[] }).castPropDefs ?? [];
  // Never gender, unless a rulebook marks it main: every season has it (cast properties), and a sport's face says its position.
  const mainKey = (defs.find((d) => d.main) ?? defs.find((d) => d.key !== "gender"))?.key;
  const numbers = (view as { castNumbers?: Record<string, string> }).castNumbers;
  const lasts = (view as { castLast?: Record<string, string> }).castLast;
  const injuries = (view as { castInjuries?: Record<string, { code: string }> }).castInjuries;
  return listed(view).map((c: Castaway) => {
    const tribe = tribes.get(groupIn.get(c.id) ?? "");
    const left = c.status === "eliminated";
    const finish = finishOf(view, c);
    const p = props?.[c.id];
    const role = (p && ((mainKey && p[mainKey]) || p.position)) || null;
    return {
      id: c.id,
      name: c.name,
      // A crew's job isn't a sport's position: their short name stays the first (moves.ts nameForms reads a role as an athlete's).
      ...(c.goesBy ? { goesBy: c.goesBy } : role && !p?.position ? { goesBy: calledOf(c) } : {}),
      photo: publicMediaSrc(c.photoUrl),
      tribe: tribe ? { name: tribe.name, colour: tribe.color } : null,
      ...(role ? { role } : {}),
      ...(numbers?.[c.id] ? { number: numbers[c.id] } : {}),
      ...(lasts?.[c.id] ? { last: lasts[c.id] } : {}),
      ...(injuries?.[c.id]?.code ? { hurt: injuries[c.id].code } : {}),
      left,
      ...(finish === "won" ? { won: true } : {}),
      ...(finish ? { finish } : {}),
      ...(finish === "end" ? { method: exitWord(view, c) } : {}),
      knocked: left && !finish,
      out: left && c.exitEpisodeId ? (episode.get(c.exitEpisodeId) ?? null) : null,
      ...(c.stints ? { away: awayOf(view, c) } : {}),
      ...(waitsAt(view, c) ? { waits: waitsAt(view, c)! } : {}),
      place: placeOf(view, c),
      // Round e3x: a sport's stats first (a draft where everyone counts read a show's place points: "1" beside each player).
      points: stats ? (stats.get(c.id) ?? 0) : outlast ? castawayPoints(view, c) : moments ? castawayEventStats(view, c.id).total : null,
      ...(lines?.get(c.id) ? { stats: lines.get(c.id), statsOf: lines.ep?.get(c.id), ...(lines.pts?.has(c.id) ? { statsPoints: lines.pts.get(c.id) } : {}) } : {}),
      ...(played && !played[c.id] && c.ownerIds?.length ? { didntPlay: true } : {}),
      ...(projected(c.id) !== null ? { projected: projected(c.id)!, ...projParts(c.id) } : {}),
    };
  });
}

/** A refill at a later stage (nobody's replaced till a phase starts), as this seat has seen it: still to come while the phase hasn't started or its
 *  first turn is open (WaiverLogic.waiting, AsYouGoLogic.fills). */
function refillOf(view: LeagueState): GameView["refill"] {
  const W = StateLogic.WaiverLogic;
  const at = W.startsAt(view);
  if (!at) return null;
  const n = StateLogic.SpoilerLogic.latestWithResults(view);
  const cur = W.current(view);
  // (Replacing as you go, it's open from its first episode's results till the next one's: StateLogic.AsYouGoLogic.fills.)
  const now = StateLogic.AsYouGoLogic.kind(view) ? at.at === n && !StateLogic.gameOver(view) : !!cur && cur.phase === "open" && cur.episode === at.at;
  const waits = StateLogic.AsYouGoLogic.fills(view) !== null && W.waiting(view, n);
  return { phase: at.phase, word: fillWord(view, at), episode: at.at, waits, pending: waits || now };
}

/** The lineup still open past a behind seat's own (locked) week, on the game as it stands: its episode, its lock, whether a lineup
 *  stands for it (carried or set; counting who's still in would give away who went home). Null when there's none. */
function aheadOf(full: LeagueState, me: string, own: number, now: number): GameView["ahead"] {
  const l = lineupOf(full, me, now);
  if (!l || l.locked || l.episode <= own) return null;
  return { episode: l.episode, locksAt: l.locksAt ?? l.airsAt, has: StateLogic.activeRosterLineupFor(full, l.epId, me).length > 0 };
}

/** The lineup open ahead of a seat's locked week as it can set it without spoilers: the episode, its lock and slots from the game as
 *  it stands, the team and who's in it from the seat's own view (someone who left since still shows, and stays in the lineup if
 *  they're in it: nothing here may give it away). */
function blindLineupOf(view: LeagueState, full: LeagueState, me: string, now: number): LineupMove | null {
  const l = lineupOf(full, me, now);
  if (!l || l.locked) return null;
  const mine = view.castaways.filter((c) => c.ownerIds.includes(me));
  const known = new Set(mine.filter((c) => c.status !== "eliminated").map((c) => c.id));
  // Its starters, never from the game as it stands (a carried lineup there has already dropped whoever went home: a clue). In order:
  // the choice made without spoilers for this episode, else the last one made for an earlier episode, else the lineup of the week the
  // seat is on as it sees it (its own view); only those it knows are still in.
  type Blind = { number: number; id: string; lineupsBlind?: Record<string, string[]>; lineupBackups?: Record<string, { order: string[] }> };
  const eps = (full.episodes ?? []) as unknown as Blind[];
  const here = eps.find((e) => e.id === l.epId);
  const earlier = eps.filter((e) => e.number < l.episode && e.lineupsBlind?.[me]).sort((a, b) => b.number - a.number)[0];
  const ownWeek = (view.episodes ?? []).filter((e) => e.number < l.episode).sort((a, b) => b.number - a.number)[0];
  const seen = here?.lineupsBlind?.[me] ?? earlier?.lineupsBlind?.[me] ?? (ownWeek ? StateLogic.activeRosterLineupFor(view, ownWeek.id, me) : []);
  const starters = seen.filter((id) => known.has(id)).slice(0, l.slots);
  // Backups: as stored for this episode (else the last made), then anyone else on the bench as known, in draft order (teamOrder).
  const bench = teamOrder(mine).map((c) => c.id).filter((id) => known.has(id) && !starters.includes(id));
  const lastBackups = here?.lineupBackups?.[me]?.order ?? eps.filter((e) => e.number < l.episode && e.lineupBackups?.[me]).sort((a, b) => b.number - a.number)[0]?.lineupBackups?.[me]?.order ?? [];
  const stored = lastBackups.filter((id) => bench.includes(id));
  const backups = [...stored, ...bench.filter((id) => !stored.includes(id))];
  const need = Math.min(l.slots, known.size);
  return { ...l, blind: true, backups, need, starters, roster: teamOrder(mine).map((c) => c.id), set: starters.length >= need, carried: false, lineupSlots: slotsOf(view, mine.map((c) => c.id)) };
}

/** Seats still standing in a pool that haven't played to the latest decided episode (their own pace), and who leads: null when
 *  everyone still standing has. */
function stillToPlay(view: LeagueState): GameView["waitingOn"] {
  const through = StateLogic.SpoilerLogic.latestWithResults(view);
  const all = StateLogic.PickEmLogic.histories(view);
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? "";
  const seats = view.players
    .filter((p) => !p.ghost && p.active !== false)
    .map((p) => {
      const h = all.get(p.id);
      const played = Math.max(0, ...((h?.rows ?? []).filter((r) => r.correct !== null || r.skipped).map((r) => r.episode)));
      return { id: p.id, out: h?.out ?? null, played };
    })
    .filter((x) => x.out == null && x.played < through);
  if (!seats.length) return null;
  const rows = StateLogic.computeScores(view);
  const top = rows.length ? JSON.stringify(StateLogic.rankKey(view, rows[0])) : null;
  const leaders = rows.filter((r) => JSON.stringify(StateLogic.rankKey(view, r)) === top).map((r) => name(r.playerId));
  return { leaders, seats: seats.map((x) => ({ name: name(x.id), from: x.played + 1, to: through })) };
}

/** Round e3f: each seat at its own pace and the aired episodes with results it hasn't played yet (after its mark, not locked in, not
 *  locked by hand), through what this view has; knocked-out seats have nothing left to play. */
function toPlayOf(full: LeagueState, view: LeagueState, marks: Map<string, number>, through: number, over: boolean): Map<string, number[]> {
  const out = new Map<string, number[]>();
  // Which seats and episodes can still move it: still-to-watch.ts, the one rule (a sport's game, whose lineups lock at each kickoff for
  // everyone, has none). At live pace only a late joiner catching up holds its end, so only its end asks (lateWaiting has the week's window).
  if (!over && !StateLogic.GhostLogic.ownPace(full)) return out;
  for (const [id, s] of openSeats(full, view, through)) {
    // A seat behind is catching up (its copy at its mark: lateJoinOf); one up to date has its mark in the season's (paceMarks).
    const mark = s.at ?? marks.get(id);
    if (typeof mark !== "number") continue;
    const eps = s.episodes.filter((n) => n > mark);
    if (eps.length) out.set(id, eps);
  }
  return out;
}

/** Round e3f: the season as far as everyone else has played, waiting on those still to play (the pool's waiting line for every game). */
function waitingOf(view: LeagueState, toPlay: Map<string, number[]>, table?: GameView["table"]): GameView["waitingOn"] {
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? "";
  return { leaders: leadersOf(view, table), seats: [...toPlay].map(([id, eps]) => ({ name: name(id), from: eps[0], to: eps[eps.length - 1] })) };
}

/** Who leads. Round e3b: from the game's own table where it has one (a game of questions' points are its graded answers, which
 *  computeScores doesn't carry: a bank's leaders all read as level on 0); by the engine's rank otherwise. */
function leadersOf(view: LeagueState, table?: GameView["table"]): string[] {
  if (table && table.length) {
    const firstPlace = Math.min(...table.map((r) => r.place));
    return table.filter((r) => r.place === firstPlace).map((r) => r.name);
  }
  const rows = StateLogic.computeScores(view);
  const top = rows.length ? JSON.stringify(StateLogic.rankKey(view, rows[0])) : null;
  return rows.filter((r) => JSON.stringify(StateLogic.rankKey(view, r)) === top).map((r) => view.players.find((p) => p.id === r.playerId)?.name ?? "");
}

/** A pool's pick open ahead of a seat's locked week (its view's pick episode `own`), as aheadOf says a lineup's. */
function aheadPickOf(full: LeagueState, me: string, own: number, now: number): GameView["ahead"] {
  const { ep, open } = pickWindow(full, now);
  if (!ep || !open || ep.number <= own) return null;
  if (StateLogic.KnockoutLogic.moveProblem(full, me, ep.number)) return null;
  return { episode: ep.number, locksAt: ep.airsAt ?? null, has: !!StateLogic.pickEmPickFor(full, ep.id, me) };
}

/** That pick as the seat can make it without spoilers: the episode and its lock from the game as it stands, who it may pick from its
 *  own view (someone who went home since is still offered: nothing here may give it away), its pick and backups as chosen. */
function blindPickOf(view: LeagueState, full: LeagueState, me: string, now: number): PickMove | null {
  const { ep, open } = pickWindow(full, now);
  if (!ep || !open) return null;
  const seen = (view.episodes ?? []).find((e) => e.id === ep.id);
  if (!seen) return null;
  const el = StateLogic.pickEmEligibility(view, ep.id, me);
  if (el.out != null) return null;
  // As chosen (never the pick that would stand: that tells who's gone).
  const mine = (ep.picks ?? []).find((pk) => pk.playerId === me) ?? null;
  const base = pickOf(view, me, now);
  return {
    epId: ep.id,
    episode: ep.number,
    airsAt: ep.airsAt ?? null,
    open: true,
    pick: mine?.castawayId ?? null,
    each: 1,
    picks: mine ? [mine.castawayId] : [],
    ...(StateLogic.GuessLogic.on(full) ? { guesses: true as const } : {}),
    available: inOrder(full, el.available),
    blocked: Object.entries(el.blocked).map(([id, b]) => ({ id, ...b })),
    streak: base?.streak ?? 0,
    finale: StateLogic.PickEmLogic.finaleEpisode(full) === ep.number,
    second: null,
    blind: true,
    backups: (mine?.backups ?? []).filter((id) => el.available.includes(id)),
  };
}

function lineupOf(view: LeagueState, me: string, now?: number, whole?: LeagueState): LineupMove | null {
  const ep = StateLogic.currentEpisode(view);
  if (!ep) return null;
  // BACKLOG 47 (Round 5, B2): someone knocked out (a cut, a race won, one left) has no lineup to set: the server refuses it.
  if (StateLogic.KnockoutLogic.moveProblem(view, me, ep.number)) return null;
  const AR = StateLogic.ActiveRosterLogic;
  const mine = view.castaways.filter((c) => c.ownerIds.includes(me));
  const stillIn = new Set(mine.filter((c) => c.status !== "eliminated").map((c) => c.id));
  // The same "set" as the home's moves (action-items.js): every slot you could fill, filled with someone still in.
  const starters = StateLogic.activeRosterLineupFor(view, ep.id, me).filter((id) => stillIn.has(id));
  const { activeSlots, need } = lineupStatus(view, ep, me);
  const locked = AR.isLineupLocked(view, ep.id, now);
  // Locked by its day or its week while its own game is still to come (BACKLOG 76: the page said "Locked at airtime").
  const closes = StateLogic.gameOf(view).closes;
  const early = locked && (closes === "daily" || closes === "weekly") && !ep.lineupsLocked && !!ep.airsAt && (now ?? Date.now()) < Date.parse(ep.airsAt) && !StateLogic.episodeHasResults(ep);
  // Game by game (the week's games stamped: air-times.ts stampGameLocks): who is locked now, and the week's last start.
  const last = !locked && AR.eachGame(view, ep) ? AR.lastStartOf(ep) : null;
  const eachGame = last !== null ? { locked: mine.map((c) => c.id).filter((id) => AR.heldLocked(ep, id, now)), until: new Date(last).toISOString() } : null;
  return {
    epId: ep.id,
    episode: ep.number,
    airsAt: ep.airsAt ?? null,
    locksAt: ep.locksAt && ep.locksAt !== ep.airsAt ? ep.locksAt : null,
    locked,
    lockedBy: early ? (closes === "daily" ? "day" : "week") : null,
    eachGame,
    slots: activeSlots,
    ...(activeSlots < AR.activeSlots(view) ? { fewer: { usual: AR.activeSlots(view), left: StateLogic.AnswerLogic.goingInto(view, ep.number).of } } : {}),
    need,
    starters,
    roster: teamOrder(mine).map((c) => c.id),
    set: starters.length >= need,
    // Only when something stands in: a first week (or a lineup whose every starter has gone) carries nothing in.
    carried: AR.lineupIsCarried(view, ep.id, me) && starters.length > 0,
    fromDraft: !!ep.draftFilled?.[me],
    // Every owned player's (round e3n: the matchup sheet labels the other side's nine by their slots too, in one order).
    lineupSlots: slotsOf(view, [...new Set([...mine.map((c) => c.id), ...view.castaways.filter((c) => (c.ownerIds ?? []).length > 0).map((c) => c.id)])]),
    ...((() => {
      // Rule 2: a seat behind's copy keeps the week's kickoffs (GhostLogic.rewindTo), so its own games are the week's as everyone's.
      const own = gamesOf(view, ep, mine, now);
      const games = own ?? (whole ? shownGamesOf(whole, ep.number, mine, now) : null);
      // A sport's week whose games aren't listed yet is still a sport's (its rows, its words), each player's game to come.
      const sport = StateLogic.StatsLogic.on(view) && StateLogic.gameOf(view).closes === "game";
      if (!games && !sport) return {};
      const e = ep as typeof ep & { shownGames?: unknown; gameStarts?: Record<string, unknown> };
      const replay = !!e.shownGames && !(e.gameStarts && Object.keys(e.gameStarts).length);
      return { games: games ?? {}, sportLock: replay ? ("results" as const) : ("kickoff" as const) };
    })()),
  };
}

/** Rule 2 for a draft (lane 6 part 22): a draft shut at its game's kickoff before every pick was made (GameView.draftShut). */
function draftShutOf(state: LeagueState, me: string | null): GameView["draftShut"] {
  const at = StateLogic.DraftLogic.shut(state) ? StateLogic.DraftLogic.shutsAt(state) : null;
  if (!at) return null;
  const s = state as LeagueState & { draftOrder?: string[]; draftPicksMade?: number };
  const of = StateLogic.rosterSize(state);
  const made = s.draftPicksMade ?? 0;
  if (made >= (s.draftOrder?.length ?? 0) * of) return null;
  const mine = me ? StateLogic.originalDraftPicks(state, me).length : 0;
  return { at, mine, of, made };
}

/** Round e3n: a snake draft still to come or under way: no pick made and nobody with a team yet, or its picks made fewer than every
 *  seat's roster. */
function draftingNow(state: LeagueState): boolean {
  const s = state as LeagueState & { draftOrder?: string[]; draftPicksMade?: number };
  if ((StateLogic.gameOf(state).get as { order?: string } | undefined)?.order !== "snake") return false;
  // Rule 2 for a draft (lane 6 part 22): shut at its game's kickoff, it's over (draftShutOf says what it left).
  if (StateLogic.DraftLogic.shut(state)) return false;
  if (!s.draftPicksMade) return !(state.castaways ?? []).some((c) => (c.ownerIds ?? []).length > 0);
  return !!s.draftOrder?.length && s.draftPicksMade < s.draftOrder.length * StateLogic.rosterSize(state);
}

/** Of a player's games in a week, the one his lineup is about now: today's once it's begun (till its day's over), else the next to come, else his last. */
export function dueGame(events: string[], starts: Record<string, { at: string; until?: string }>, now: number): string | null {
  const known = events.filter((e) => starts[e]).sort((a, b) => Date.parse(starts[a].at) - Date.parse(starts[b].at));
  const left = known.filter((e) => Date.parse(starts[e].until ?? starts[e].at) > now);
  return left.filter((e) => Date.parse(starts[e].at) <= now).at(-1) ?? left[0] ?? known.at(-1) ?? null;
}

/** Round e3n: each of your players' game this week (LineupMove.games), from the week's stamped games (air-times.ts: gameStarts,
 *  holdingGames, gameTeams, byeTeams); null for a week with none (a show's episode). */
function gamesOf(view: LeagueState, ep: LeagueState["episodes"][number], mine: LeagueState["castaways"], now?: number): LineupMove["games"] | null {
  type Games = { gameStarts?: Record<string, { at: string; until?: string }>; holdingGames?: Record<string, string[]>; gameTeams?: Record<string, string[]>; byeTeams?: string[] };
  const own = ep as typeof ep & Games & { shownGames?: Games };
  // A seat catching up sees the week's games without their locks (air-times.ts stampShownGames): open until it shows the results.
  const shown = !own.gameStarts || !Object.keys(own.gameStarts).length;
  const e: Games = shown ? (own.shownGames ?? {}) : own;
  if (!e.gameStarts || !Object.keys(e.gameStarts).length) return null;
  const byes = new Set((e.byeTeams ?? []).map((t) => t.toLowerCase()));
  const teamOf = new Map((view.tribes ?? []).map((t) => [t.id, t.name]));
  const t = now ?? Date.now();
  const out: NonNullable<LineupMove["games"]> = {};
  for (const c of mine) {
    const events = e.holdingGames?.[c.id] ?? [];
    const event = events[0];
    const team = (c.tribeId ? teamOf.get(c.tribeId) : null) ?? null;
    if (!event) {
      out[c.id] = { vs: null, at: null, locked: false, bye: !!team && byes.has(team.toLowerCase()) };
      continue;
    }
    const starts = e.gameStarts;
    const said = (id: string) => {
      const at = starts[id]?.at ?? null;
      const sides = e.gameTeams?.[id] ?? [];
      const mine = (s: string) => !!team && s.toLowerCase() === team.toLowerCase();
      const vs = sides.find((s) => !mine(s)) ?? null;
      // (A linked game keeps its home side first, as its provider lists it.)
      return { vs, at, locked: !shown && !!at && Date.parse(at) <= t, ...(sides.length === 2 && sides.some(mine) ? { home: mine(sides[0]) } : {}) };
    };
    const due = events.length > 1 ? dueGame(events, starts, t) : null;
    out[c.id] = { ...said(event), bye: false, ...(due ? { due: said(due) } : {}) };
  }
  return out;
}

/** Round e3n: a week's games as a seat catching up sees them, from the whole game's same week (its copy has none of its own: a game
 *  that isn't a sport's lineup game), who each player faces and a bye, each locked at its kickoff as everyone's (rule 2). */
function shownGamesOf(whole: LeagueState, n: number, mine: LeagueState["castaways"], now?: number): LineupMove["games"] | null {
  const ep = whole.episodes.find((e) => e.number === n);
  return ep ? gamesOf(whole, ep, mine, now) : null;
}

/** A lineup's slots as the sheet reads them (LineupMove.lineupSlots), or null. */
function slotsOf(view: LeagueState, ids: string[]): LineupMove["lineupSlots"] {
  const SL = StateLogic.SlotLogic;
  if (!SL.on(view)) return null;
  const slots = SL.assignment(view, []);
  const fits = Object.fromEntries(ids.map((id) => [id, slots.map((s, i) => (fitsOne(view, id, s) ? i : -1)).filter((i) => i >= 0)]));
  return { labels: slots.map((s) => s.label), widths: slots.map((s) => s.values.length), fits, summary: SL.summary(view) };
}
/** Whether a slot takes someone: StateLogic.SlotLogic.fits's rule (a value they count as, a sport's position group, or a position
 *  their league lets them fill: step 2.3's state.castEligible). */
function fitsOne(view: LeagueState, id: string, s: { of: string; values: string[] }): boolean {
  return s.values.some((v) => StateLogic.CastPropLogic.matches(view, id, s.of, v) || (s.of === "position" && StateLogic.SlotLogic.positionFits(view, id, v)));
}

function pickOf(view: LeagueState, me: string, now?: number): PickMove | null {
  const { ep, open } = pickWindow(view, now);
  if (!ep) return null;
  // BACKLOG 47 (Round 5, B2): nor a pick once you're out of a game that knocks people out.
  if (StateLogic.KnockoutLogic.moveProblem(view, me, ep.number)) return null;
  const el = StateLogic.pickEmEligibility(view, ep.id, me);
  // Nor once you're out of a pool with lives, or the pool has ended (E3: "No pick yet · Pick" for someone who can pick nobody, and
  // the own-pace Reveal asked for that pick before it would play).
  if (el.out != null || el.ended != null) return null;
  const { available, blocked } = el;
  const mine = StateLogic.pickEmPickFor(view, ep.id, me);
  const parts = StateLogic.PickEmLogic.parts(view);
  return {
    epId: ep.id,
    episode: ep.number,
    airsAt: ep.airsAt ?? null,
    open,
    pick: mine?.castawayId ?? null,
    each: (() => { const get = StateLogic.gameOf(view).get; return Math.max(1, "each" in get && typeof get.each === "number" ? get.each : 1); })(),
    picks: StateLogic.PickEmLogic.picked(mine),
    ...(StateLogic.GuessLogic.on(view) ? { guesses: true as const } : {}),
    ...(mine?.guessed ? { guessed: true as const } : {}),
    available: inOrder(view, available),
    blocked: Object.entries(blocked).map(([id, b]) => ({ id, ...b })),
    streak: StateLogic.pickEmHistory(view, me).currentStreak,
    finale: StateLogic.PickEmLogic.finaleEpisode(view) === ep.number,
    second: parts?.second ? { id: (mine as { second?: string } | null)?.second ?? null, always: parts.second.fallback === "counts" } : null,
  };
}

/**
 * A public pool's Who goes home? for the pick's episode (closed with the pick, anyone still in): `mine` is your call there as
 * one of the pool's castaways, from your Call it (the server maps the season's cast to the pool's).
 */
export function poolCallOf(view: LeagueState, mine: string | null, right: number): CallMove | null {
  const { ep, open } = pickWindow(view);
  if (!ep) return null;
  const available = listed(view).filter((c) => c.status === "active").map((c) => c.id);
  const call = mine && available.includes(mine) ? mine : null;
  return { epId: ep.id, episode: ep.number, airsAt: ep.airsAt ?? null, open, call, available, made: call ? 1 : 0, of: 1, right };
}

/**
 * Who's set for this week's move: lineups set (Weekly Lineup) or picks made (Survival Pool), counted over the
 * league's own players (no late joiner it can't see). Nothing about results, so it reads the real state; null for
 * a game with no weekly move. Also a move's on Home (/api/me/home). `counts`: the numbers only, nobody named (a public
 * pool, where the people are strangers and can be hundreds).
 */
export function weekProgress(full: LeagueState, viewerId: string | null, userOf: UserOf, opts: { counts?: boolean } = {}): WeekProgress | null {
  const s = StateLogic.GhostLogic.viewFor(full, viewerId, null);
  const pieces = StateLogic.piecesOf(s);
  const players = s.players.filter((p) => p.active !== false && !p.disabled && !p.ghost);
  const people = (done: (id: string) => boolean) => players.map((p) => ({ playerId: p.id, userId: userOf(p.id), name: p.name, done: done(p.id) }));
  let label: WeekProgress["label"];
  let episode: number;
  let list: WeekProgress["people"];
  if (pieces.hasActiveRoster) {
    const ep = StateLogic.currentEpisode(s);
    if (!ep) return null;
    label = "lineups set";
    episode = ep.number;
    list = people((id) => lineupStatus(s, ep, id).set);
  } else if (pieces.hasWeeklyPicks) {
    const { ep } = pickWindow(s);
    if (!ep) return null;
    label = "picked";
    episode = ep.number;
    const guessed = (id: string) => !!StateLogic.pickEmPickFor(s, ep.id, id)?.guessed;
    list = people((id) => !!StateLogic.pickEmPickFor(s, ep.id, id) && !guessed(id)).map((p) => (guessed(p.playerId) ? { ...p, guessed: true as const } : p));
  } else return null;
  return { label, episode, done: list.filter((p) => p.done).length, of: list.length, people: opts.counts ? [] : list };
}
