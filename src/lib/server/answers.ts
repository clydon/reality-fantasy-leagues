import { calledOf } from "@/lib/game/cast-name.js";
import { askNow, askThen } from "@/lib/game/does-what.js";
import { momentName } from "@/lib/game/moment-names";
import { finishOf, placeOf } from "@/lib/game/selectors";
import Bots from "@/lib/game/bot-logic.js";
import StateLogic from "@/lib/game/state-logic.js";
import { seatDone, type SeatDone } from "@/lib/game/seat-done.js";
import { ownKindOf } from "@/lib/sports/own-calls";
import { withLeft } from "@/lib/game/awards/ballot.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import * as Wallet from "@/lib/game/wallet/index.js";
import { asKnown } from "./known-rules";
import { moveMoment } from "./air-times";
import { surname } from "@/lib/sports/matchup-game";
import { satNames, satWords } from "@/lib/sports/play-name";
import type { AnswerFacts, FormatGroups, Question, SpecContext, SportsGameFacts, Verdict } from "@/lib/game/game-spec/index.js";
import type { BracketField, BracketStanding } from "@/lib/game/sequence/bracket";
import Bracket from "@/lib/game/sequence/bracket.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { goneIds } from "@/lib/game/formats/story-moments.js";
import type { LeagueState } from "@/lib/game/types";
import type { CallBook } from "@/lib/game/calls";
import { contextOf } from "@/lib/game/question-choices";
import type { SheetMove } from "@/lib/game/game-view";
import { publicMediaSrc } from "@/lib/game/selectors";
import { isUuid, type SessionUser } from "./auth-helpers";
import { toldTo } from "./award-night";
import { HttpError, pool, withLeagueLock } from "./db";
import { seasonSchedules, type SeasonSchedule } from "./schedule";
import { finaleEpisode, keepsAnswers, readsTimeline, storedAnswers, walked, type AnswerRow } from "./answer-points";
import type { AnswerLines, AnswerWalk, CoopWalk } from "@/lib/game/state-logic.js";
import { seasonBook } from "./calls";
import { gamesHere, type GameHere } from "./season-games";
import type { RevealAnswer } from "@/lib/game/episode-view";
import type { AskedNight, FactAsk, FactSaid } from "@/lib/game/reveal-facts";
import { WE_GUESSED } from "@/lib/game/due-words.js";
import { playedInSheet, triviaWritten } from "./trivia-key";
import { pastOf } from "@/lib/game/story-rules";
import { factContextForSeason } from "./episode-facts";
import { chancesSaid, fromBook, tvmazeLinked, worksIn } from "./outside-numbers";
import { drawNow, sidesFor } from "./sports/score";
import { keepLines } from "./question-lines";
import { PLAYOFFS } from "@/lib/sports/playoffs";
import { picked as hasPick, picksRight } from "@/lib/sports/week-pick";
import { askCast } from "@/lib/sports/game-asks";
import { pickStats, type PickStats } from "./pick-stats";
import { choicesOf, keysOf, type ChoiceView } from "./story-key";
import type { Asked } from "@/lib/game/story-shapes";
import { leadContext, questionLead } from "./pick-lead";
import type { LeadContext } from "@/lib/stats/lead";
import type { TableCol } from "@/lib/stats/table";
import { rightIds } from "@/lib/game/right-ids";
import { groupRecords, type GroupRecord } from "@/lib/stats/groups";

/** Each game's lead context, read once a request (its rulebook), by its state. */
const leadCtx = new WeakMap<object, Promise<LeadContext | null>>();
/** A season's sport league ("football/nfl"), or null for a show's: asked once a season a minute (BACKLOG 350: a sport's question
 *  naming players reads the league's numbers in the player picker). */
const sportLeagues = new Map<string, { at: number; league: Promise<string | null> }>();
function sportLeagueOf(seasonId: string): Promise<string | null> {
  const hit = sportLeagues.get(seasonId);
  if (hit && Date.now() - hit.at < 60_000) return hit.league;
  const league = pool
    .query("SELECT league FROM season_events WHERE season_id = $1 AND league IS NOT NULL LIMIT 1", [seasonId])
    .then((x) => (x.rows[0]?.league as string | undefined) ?? null)
    .catch(() => null);
  sportLeagues.set(seasonId, { at: Date.now(), league });
  return league;
}
import { sportsGameNames } from "./sports/game-names";
import { providersFor, sportsProviders } from "./sports/index";
import { momentsOn, seenTo } from "./sports/places";
import { toldTill } from "./sports/here";
import { hadAt } from "./sports/reaches";
import { type Down, heldAfter } from "@/lib/game/chips";
import { countPairs, pairNights } from "@/lib/game/outlast";
import { cameIn, LATE_MS, lateWords, tapOf, toldFirst } from "@/lib/sports/late";
import { lateMoment, tooLate, type Tap } from "./late-pick";
import { showWords, type GameLabel } from "@/lib/game/show-words";
import { fewPicked } from "@/lib/sports/big-days";
import { cadenceWord } from "@/lib/sports/slate";
import { ask } from "./ask";
import { inRequest, noted, sharing, wrote } from "./request-once";
import { someNamed } from "@/lib/game/people-named";
import { startWord } from "@/lib/sports/make-game";

// A game's questions (docs/PLAN-start-a-game-gpt.md step A4; migration 0200 game_answers):
//   GET  /api/seasons/[id]/answers?league=&episode=   the game's questions as you may see them: this week's (asked each
//        episode) and the game's own (asked once), yours, how many have answered; once one locks, everyone's answers, and how
//        it stands as far as you've seen
//   POST /api/seasons/[id]/answers?league=            { episode?, answers: { [question]: answer | null } } before each locks
// The tables' points are answer-points.ts's (leagueAnswers, answerStanding).
//
// The questions are the game's spec's `ask` (StateLogic.AnswerLogic): a game of questions' own, whose answers live in
// game_answers, and a draft's finale predictions, whose answers stay in its state (state.finalePredictions, where classic's
// finale panel writes them), and (step C2 part 4c) a draft's own questions after them, in game_answers as a game of questions'
// are. Weekly Calls' are Call it's (calls.ts). A question locks as a lineup does, at the start of the
// episode that closes it (closedForPlay: whoever runs the game can keep it open or lock it early), once it has results or
// data has settled it; finale predictions when the season's last episode starts. Nobody else's answer leaves the server
// before then, only how many have answered (C1: but a side asked with `shown: 'picked'`, a rivalry's public sides, as it's given). Graded on read from the league's results at your mark (the spoiler guard's view
// of the state, as every table is), never stored. Nothing polls (docs/HOSTING.md).

export interface QuestionFace {
  id: string;
  name: string;
  /** What they go by where it isn't their first name (cast-name.js). */
  goesBy?: string;
  photo: string | null;
  /** A draft of teams nobody shares (Outlast): whose team they're on as you've seen it ("Yours", "Drive-by's", "Free"): in Outlast
   *  that's what a call on them stakes (round e3o). Absent elsewhere. */
  team?: string;
  /** An athlete's jersey number, where a reader has it from the game's own cast (lane 6 part 32: a closed question carries no pick
   *  stats, so "Travis" stood for Kelce #87): the words then name them by surname and number. Absent from the route. */
  number?: string | null;
  /** An athlete's last name as their roster gives it (stamped per read: cast-props.ts castLast; lane 6 part 53), for their surname. */
  last?: string | null;
}

/** The castaways a trivia question's options name, by option; null unless every one is (a number, a place). */
function peopleNamed(options: string[], cast: { id: string; name: string }[]): Map<string, string> | null {
  const by = new Map(options.map((o) => [o, cast.find((c) => c.name === o)?.id ?? null]));
  return options.length && [...by.values()].every((id) => !!id) ? (by as Map<string, string>) : null;
}

/** A13: one question of a trivia round (its key's, the bot's trivia research), as the round shows it: the right answer, why and its
 *  page only once it's graded as far as you've seen. */
export interface TriviaRoundItem {
  id: string;
  /** Its options' photos, where they're all people on the show. */
  photos?: Record<string, string | null>;
  /** The episode it's about (the one before the round's, or earlier). */
  episode: number;
  kind: "cast" | "number" | "text";
  question: string;
  options: string[];
  /** You've played it in the trivia sheet, where you saw its answer: an answer here can't be given or changed. */
  played: boolean;
  answer: string | null;
  why: string | null;
  source: string | null;
}

/** docs/PLAN-story-games.md: one of an episode's questions, as the sheet and the page after it show it: its answer only for an episode you've seen. */
export interface SeeItem {
  id: string;
  /** "Who goes home?" (story-rules.ts pastOf, once it's been). */
  question: string;
  shape: Asked["shape"] | null;
  /** What there is to pick from. */
  choices: ChoiceView[];
  /** What a right one's worth. */
  points: number;
  /** Who's in its picture (their name), and that picture, on one from before questions named nobody; null: the show's own art. */
  who: string | null;
  photo: string | null;
  book: boolean;
  /** The choices that were right, by key; none: nobody did. Null: still open. */
  right: string[] | null;
  why: string | null;
  by: "results" | "gpt" | "couch" | "people" | "hand" | null;
  /** This game couldn't settle it: it counts for nobody. */
  none?: true;
  /** An award's: what each of them is worth, by key. */
  worth?: Record<string, number>;
}

export interface QuestionPerson {
  playerId: string;
  /** Their account, for their face (null: a seat with none). */
  userId: string | null;
  name: string;
  you: boolean;
  answer: unknown;
  /** Null while it's still to be settled (as far as you've seen). */
  right: boolean | null;
  earned: number;
  /** It came late, tapped in time with no signal (a call on a part of a game). */
  late?: true;
  /** An award they left, on a ballot they'd picked others on: who it was filled in with, which is what paid or didn't. `answer` is null. */
  left?: string;
  /** On a whole ballot: every award they left, and who each was filled in with (awards/ballot.js withLeft). */
  filled?: Record<string, string>;
  /** They left it: a guess put in for them (game-spec extras.forgot), nothing they said. */
  guessed?: true;
}

export interface QuestionView {
  /** Leave it, and a guess goes in for you once it's closed (extras.forgot): the page says so before, and `guessed` marks one put in for you after. */
  guesses?: true;
  guessed?: true;
  /** A ranking nobody's touched comes filled in, and with this: the guess that goes in if they leave it (bot-logic.js guessAhead). */
  filled?: string[];
  id: string;
  /** A question of a trivia round that's been graded: the round it's of (lane 7 part 17). */
  round?: string;
  ask: string;
  answer: Question["answer"];
  /** What settles it (the results' who went home or won, a moment): the screen's words for what was right. */
  settle: Question["settle"];
  points: number;
  asked: Question["asked"];
  closes: "start" | "finale";
  pick: number | null;
  from: "cast" | "team" | null;
  /** An over/under's line: its own, or (L3 part 3b) on the game's own line the one kept when it opened (null: none out yet). */
  line: number | null;
  options: string[] | null;
  /** A8: an order's places off that still score; chips to spread; a wager's most stake; who outlasts whom, the pairs (each its
   *  key and its faces, two or three, answered { key: castawayId }). */
  within: number | null;
  chips: number | null;
  /** A9: "total", any of your points (`stakeMost` is how many that is for you now; step C6, beside a bank, any stake's most). */
  wager: number | "total" | null;
  /** Step C6: what a right stake pays: even money, or a share of the pool (the window's wrong stakes); null without a wager. Round
   *  e3b: or a number, a fixed payout: what a right stake returns, times (3: the stake back and twice it won). */
  odds: "even" | "pool" | number | null;
  /** A yes or no paying by how likely it is: what each returns, times (bet-times.ts reads it; anybody by name pays `odds`, the same whoever it is). */
  oddsOf?: Record<string, number>;
  /** A split bet (the user, 2026-12-12: "Can't decide? Pick two."): up to `most` picks sharing the stake, a pile on each, each right one
   *  returning `odds` times its share, at least `least` on each, in `step`s; null when it can't be split. */
  split: { most: number; odds: number; least: number; step: number } | null;
  /** Set by the sheet, never the server: the game has bonus bets each episode and this is one of its bets (its stake says what it wins
   *  and never what it loses: the night's bonus bets cover the night's losing stakes first). */
  bonusBets?: boolean;
  /** Set by the sheet with `bonusBets`: Add from your bank is off and the bank has room tonight (what a stake at nothing can say). */
  bankCanAdd?: boolean;
  /** Step C6 part 2, a ticket: the questions it's built from, how many legs it takes, and its stake's winnings for each number of
   *  legs right from its least (answered { legs: [question ids], stake }, each leg your own answer to it there); null for any other. */
  ticket: { of: string[]; min: number; max: number; pays: number[]; /** What its parts pay, multiplied: no `pays` of its own. */ likely?: true; /** At the most, times what's on it. */ most?: number } | null;
  /** Step C7, a line of the game's card (a question on it, asked for each of its lines: `<id>.<n>`): the question it's from, and the
   *  moment it's about this window, in the league's rules' words; null for any other question. */
  /** Step C7 part 2: `waiting`, a card the bot chooses that isn't out yet (its moment and label null till then). */
  card: { from: string; moment: string | null; label: string | null; waiting?: true; sitOut?: true } | null;
  pairs: { key: string; faces: QuestionFace[] }[] | null;
  /** A9: how its points combine. share: split (a pot split between everyone right) or only (only the only right one scores);
   *  rollover: a window nobody earns anything on carries its points into the next (`jackpot`: what's carried into this one, once
   *  the windows before it are settled as far as you've seen); shrink: a call whose points shrink with each episode that's
   *  started when it's made, or each change once the game's on (`worth`: what yours is worth, or one made now). */
  share: "split" | "only" | null;
  rollover: boolean;
  jackpot: number | null;
  shrink: { points: number; per: "episode" | "change" } | null;
  worth: number | null;
  stakeMost: number | null;
  /** Beside a bank (or a wager of any of your points), what's left of it for this stake before any wager's own cap: the sheet takes
   *  off the stakes typed into its other questions, not saved yet, so a slider never goes past what you have (the user, 2026-12-03). */
  stakeRoom?: number | null;
  /** "person": asked about each person still in (A6), answered { castawayId: answer } for any of `faces`. L3 part 2f part 2:
   *  "game", asked of each game of the episode, answered { eventId: answer } for any of `games` (ranked by confidence: each
   *  { answer, confidence }), each pick locking as its own game starts. */
  each: "person" | "game" | null;
  /** L3 part 2f part 2, a question about each game: whether its picks are ranked by confidence (1 to the episode's games). */
  confidence: boolean;
  /** C1: its answers show as they're given (a rivalry's public sides): `people` holds them before the lock, none settled. */
  shown: boolean;
  /** L3 part 2f part 2, a question about each game: the episode's games as linked, in the order they start, each with its sides
   *  (a side answer's faces: the teams by name) and whether it's started (its pick locked, kept as it was); null for any other. */
  games: { id: string; league: string | null; name: string | null; startsAt: string | null; started: boolean; sides: QuestionFace[]; line: number | null; called: "postponed" | "canceled" | null; /** Picked on its own line, and none's out yet: no pick to make. */ waits?: true }[] | null;
  /** The episode it's answered for (asked each), or null (the game's own). */
  episode: number | null;
  /** open: yours to answer; behind: see Episode `catchUp` first (it says who's still in), or catch up on the game first (null);
   *  waiting (L3 part 3b): an over/under on the game's own line before there's one ("Line coming"), opening once it's read;
   *  later: a call open only for the finale's last episodes (`opens`), before you've seen the episode it opens after
   *  (`opensAfter`); closed: locked. */
  status: "open" | "behind" | "waiting" | "later" | "closed";
  /** A call open only for the last episodes before the finale (`opens`): the episode it opens once you've seen; null otherwise. */
  opensAfter: number | null;
  catchUp: number | null;
  /** When it locks (the closing episode's air time), when that's known. */
  closesAt: string | null;
  /** Its episode has aired and you haven't watched it, in a game played live: still yours until you do (GhostLogic.lateWindow). */
  late?: true;
  /** Who a person answer can name: who's still in as far as you've seen (or, from your own team, yours); a group answer, the groups
   *  someone still in is on; a question about each person, who it asks about. */
  faces: QuestionFace[] | null;
  /** A person a sport's stat settles ("Who throws for the most yards?"): each face's numbers for the pick table (pick-stats.ts), while
   *  it's open; null otherwise. */
  stats: PickStats | null;
  /** A sport's question naming players that no stat settles: the season's league, so the pick reads its numbers (the player picker,
   *  BACKLOG 350); absent otherwise. */
  league?: string | null;
  /** docs/PLAN-player-stats.md: the number that leads a question naming the show's people (lead.ts leadOfQuestion: the moment it
   *  asks about, who's in danger for who goes home), and the season whose stats table it reads; absent where nothing informs it. */
  lead?: TableCol | null;
  /** A question about a moment (yes or no, how many): that moment's column, for its track record (how often it's happened). */
  track?: TableCol | null;
  /** A group answer's record on the lead's moment (src/lib/stats/groups.ts): by group id, in how many episodes, of how many. */
  groupRecord?: Record<string, GroupRecord> | null;
  seasonId?: string;
  /** L3 part 2e: a bracket's draw as listed (sports/score.ts drawNow), the draw as it was made and nothing it's played since (no
   *  spoiler): how many rounds it is (`first`, the first round's distance from the final), its first round's matches, and who's in
   *  it, each with the round they enter in (a seed with a bye later). Null for any other question, a draw not listed yet, or while
   *  you're behind. */
  draw: { first: number; matches: [QuestionFace, QuestionFace][]; entrants: (QuestionFace & { enters: number })[] } | null;
  /** Lane 6 part 24 (S8): a bracket once it's locked, how yours stands on the draw as it's been played (sequence/bracket.js
   *  bracketStanding), with a face for everyone it names; your champion always (your own pick spoils nothing), the standing only once
   *  you've seen the event (your mark past it: the spoiler shield's Show, or your pace), else `held`. Null for any other question or
   *  before the lock. */
  /** A bracket's worth by round: each round worth double the one before ("double", the default), or the same. */
  rounds?: "double" | "same";
  bracket?: { champion: QuestionFace | null; held: boolean; standing: BracketStanding | null; faces: Record<string, QuestionFace> } | null;
  /** F3 part 2: why a group question has nothing to pick this episode on a season played in pairs (who is with whom going in
   *  isn't sure, or nobody is in a group): it doesn't count either way. A13: why a trivia round has none (yet). Null otherwise. */
  offWhy: string | null;
  /** A13: a trivia question's round, answered { [id]: option } for any of them; null for any other question, or while you're behind
   *  (see the episode before it first: the round is about it). */
  trivia: TriviaRoundItem[] | null;
  /** docs/PLAN-story-games.md: an episode's questions, answered { [id]: "yes" | "no" } for any of them ([]: nobody's written them yet); absent for any
   *  other question, or while you haven't seen the episode before. */
  see?: SeeItem[];
  /** They're a ceremony's awards (docs/PLAN-award-shows.md, section 6): one pick is a ballot, and the awards somebody leaves are filled in for them. */
  ballot?: true;
  /** ...played with films and not with picks (awards/works.js): yours are said as whichever of each award's nominees they're up for it with, and nobody answers. */
  films?: true;
  mine: unknown;
  /** How many have answered: a count, nobody named. */
  answered: number;
  /** Once it's closed: how it stands as far as you've seen (still to settle, off, or what was right). */
  verdict: Verdict | null;
  /** A call's (Make a game step 5): when its part was decided (ms, the game's timeline), so someone behind live sees it settle only
   *  once they're past it (BACKLOG 308); null while it isn't, or for any other question. */
  settledAt: number | null;
  /** Once it's closed: everyone's answers, you first, and how each did as far as you've seen. */
  people: QuestionPerson[];
  /** Step A14 part 2: a question played against the bot's own call: whether the bot has made its call on this window (before it
   *  locks for you, nothing of what it is), and once it's closed for you, its call and whether it was right as far as you've seen
   *  (null: still to settle, or void); null for any other question. The bot is never one of `people`. */
  bot: { called: boolean; answer: unknown; right: boolean | null } | null;
}

export interface GameQuestions {
  leagueId: string;
  /** The episode this week's questions are for (the one lineups and picks are for), or null. */
  episode: number | null;
  questions: QuestionView[];
  /** Your points from them so far, as far as you've seen. */
  points: number;
  /** Every castaway by id, name and face (no status: who's still in is `faces`), for the answers and what was right. */
  cast: QuestionFace[];
  /** Every group (tribe, team) by id and name, for a group answer's answers and what was right (A6). */
  groups: QuestionFace[];
  /** Where you are (the last episode you've seen), or null when you see results as they come: a locked question past it says
   *  "once you've seen it", not "waiting". */
  mark: number | null;
  /** At your own pace: no clock closes these questions, you do by starting the episode (the sheet says "until you start watching"). */
  untilWatching?: boolean;
  /** Step A11 part 2b: in a game that knocks players out, the last episode that counted for you once you're out (as far as you've
   *  seen), else null: you answer nothing more. */
  out: number | null;
  /** You can't score any more, as far as you've seen (seat-done.js: a head to head's playoffs too): its sheet is no move. */
  done: SeatDone | null;
  /** You came for the game itself, never onto it by a winner tapped somewhere (types.ts Player): from your first pick the rest is yours to make. */
  came?: true;
  /** Where the game ended early (a race won, one left; step A11 part 3: a co-op game's last life lost; part 4b: head to head's
   *  final played), as far as you've seen, else null: nothing after it is asked. */
  ended: number | null;
  /** Step A11 part 3: a co-op game's lives (the couch's together) and its result, won or lost by all, as far as you've seen; null
   *  for any other game. */
  coop: CoopWalk | null;
  /** A team's season: each game's name by episode ("Week 11 at Bengals": sports/game-names.ts), else null ("Episode 4"). */
  names: Record<number, GameLabel> | null;
  /** The season's word for an episode ("Episode", "Game"; a slate's "Week": BACKLOG 382), for a name `names` doesn't give. */
  word: string;
  /** Step C6, a bank (score.bank), as you've seen it (round e3b: one set of numbers every surface reads): what everyone started with,
   *  your balance, what's on the line (your stakes still to settle for you), what's left to stake, and each episode you've seen settle
   *  from the first: what you staked, what the bank did (`net`) and where it stood after. Null for a game without a bank. */
  bank: BankView | null;
  /** Bonus bets (score.bank.bonus): what each seat's covered of its losing stakes in this read's episode, by player id (only seats
   *  with something covered, as far as you've seen); null for a game without them. Each bet's own line keeps what it did by itself
   *  (−60), so the lines and this add up to the night. */
  covered?: Record<string, number> | null;
}

export interface BankView {
  start: number;
  balance: number;
  /** The bank's own chips at risk: your stakes still to settle for you, less what their episodes' bonus bets cover. */
  onLine: number;
  left: number;
  /** Bonus bets (the user, 2026-12-11: score.bank.bonus): how many each episode, and for the episode the open bets are for, what
   *  your saved stakes come to there and how many bonus bets that leaves; null for a bank without them. */
  bonus: { each: number; episode: number | null; staked: number; left: number; /** The most bonus bets on one bet; null: any. */ one: number | null } | null;
  /** The most an episode may draw from the bank (score.bank.most), null for no limit. */
  most: number | null;
  /** The most that episode's bets can draw from your bank in all (the limit, or what's free of the bank if that's less). */
  room: number;
  /** What your saved stakes for that episode draw from your bank (what they come to past the bonus bets). */
  fromBank: number;
  /** Each episode you've seen settle: `covered`, what its bonus bets covered of its losing stakes (in `net` already); `lapsed`,
   *  the bonus bets it never used. */
  nights: { episode: number; staked: number; net: number; covered: number; lapsed: number; after: number }[];
}


/** Whether a question's answers are a draft's finale predictions (kept in its state), not game_answers'. A draft's own questions
 *  (step C2 part 4c) take other ids (schema.js), so they're game_answers', as a game of questions' are. */
const inState = (state: LeagueState, q: Question) => !!StateLogic.finaleOfGame(state) && (q.id === "top3" || q.id === "winner");

/** The questions answered here: the spec's, less Weekly Calls' (Call it's, calls.ts), each as it's asked before it's been, whenever its words were made (does-what.js). */
const questionsOf = (state: LeagueState): Question[] => StateLogic.AnswerLogic.questions(state).flatMap((q) => (Spec.isCalls(q) ? [] : [((ask) => (ask === q.ask ? q : { ...q, ask }))(askNow(q))]));

/** Whether a question's answers name someone still in, or ask about each of them (A6): what you can answer depends on who's still in
 *  (and on what group), so it waits until you've seen the episode before it. */
const namesSomeone = (q: Question) => Spec.NAMES.includes(q.answer) || Spec.RANKS.includes(q.answer) || q.answer === "chips" || q.answer === "pairs" || q.each === "person";

/** L3 part 2f part 2: whether a game of an episode has started (its listing's start passed; a game with none, once it's on). L3 part
 *  3b: or it's called off (postponed, cancelled): nothing to pick for it from then. */
/** Whether a sport's game has started: the engine's (game-spec answers.js gameStarted), shared with computer players. */
const gameStarted = (g: SportsGameFacts, now: number) => Spec.gameStarted(g, now);

/** L3 part 3b: an over/under on a game's own line, the games it's on at a window (each its kept line's event: an episode's one
 *  game '', each game its own id): a question about each game, the episode's; any other, its window's game (asked once: the game's
 *  first episode's). */
function lineGames(facts: AnswerFacts, q: Question, ep: number): [string, SportsGameFacts][] {
  if (q.each === "game") return [...(facts.slate?.get(ep) ?? [])];
  const n = q.asked === "once" ? facts.from : ep;
  const g = n === null ? undefined : facts.games?.get(n);
  return g ? [["", g]] : [];
}

/** L3 part 3b: the line kept for a question's game at a window (an episode's one game: ''), or null while none is. */
const keptLine = (facts: AnswerFacts, q: Question, ep: number, event: string) => facts.lines?.get(Spec.lineKey(q, ep, event)) ?? null;

/**
 * L3 part 3b: an over/under on a game's own line as it opens (not closed): each of its games still to start with a line read and
 * none kept yet takes the latest one (the listing's), kept for good (question-lines.ts), and the facts carry what's kept now.
 */
async function openLines(r: Read, q: Question, ep: number): Promise<void> {
  await openLinesFor(r.h.game.leagueId, r.facts, q, ep, r.now.getTime());
}
/** openLines on a game's facts (E1e: a computer player's read keeps a line as it opens, as a person's does), `facts.lines` updated. */
export async function openLinesFor(leagueId: string, facts: AnswerFacts, q: Question, ep: number, now: number, db?: { query: typeof pool.query }): Promise<void> {
  if (q.line !== Spec.LINE_GAME) return;
  const due = lineGames(facts, q, ep).filter(([event, g]) => keptLine(facts, q, ep, event) === null && !gameStarted(g, now) && typeof g.listing?.line === "number");
  if (!due.length) return;
  facts.lines = await keepLines(leagueId, due.map(([event, g]) => ({ question: q.id, window: ep, event, line: g.listing!.line!, readAt: g.listing?.lineAt ?? null })), db);
}

/** L3 part 2f part 2: a question about each game closes as its episode's last game starts (each pick at its own game's start before
 *  then): that start, or null when a game's start isn't known (the episode's own lock, then). */
function lastStartOf(facts: AnswerFacts, ep: number): string | null {
  const games = facts.slate?.get(ep);
  if (!games?.size) return null;
  let last: string | null = null;
  for (const g of games.values()) {
    const at = g.listing?.startsAt;
    if (!at) return null;
    if (last === null || Date.parse(at) > Date.parse(last)) last = at;
  }
  return last;
}

/** L3 part 2f part 2: a question about each game's games at a window, as the view lists them (QuestionView.games). */
/** A side's faces (one game's two teams, by name), as a question about each game's are. */
const sideFaces = (g: SportsGameFacts | undefined): QuestionFace[] | null =>
  g ? (g.listing?.sides ?? g.sides.map((x) => ({ id: x.id, name: null }))).map((x) => ({ id: x.id, name: x.name ?? "A team", photo: null })) : null;

function gamesView(facts: AnswerFacts, q: Question, ep: number, now: number): NonNullable<QuestionView["games"]> {
  const waits = (id: string) => q.line === Spec.LINE_GAME && keptLine(facts, q, ep, id) === null;
  return [...(facts.slate?.get(ep) ?? new Map<string, SportsGameFacts>())]
    .map(([id, g]) => ({
      id,
      league: g.listing?.league ?? null,
      name: g.listing?.name ?? null,
      startsAt: g.listing?.startsAt ?? null,
      started: gameStarted(g, now),
      sides: sideFaces(g)!,
      // L3 part 3b: an over/under on each game's own line, the one kept when its pick opened (null: none out yet: no pick for it).
      line: q.line === Spec.LINE_GAME ? keptLine(facts, q, ep, id) : null,
      called: g.status === "off" ? (g.called ?? null) : null,
      ...(waits(id) ? { waits: true as const } : {}),
    }))
    .sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? "") || a.id.localeCompare(b.id));
}

/** Whether a question's faces come from the server's facts (factFaces): about each game, a trivia round, a side, a bracket. */
export const fromFacts = (q: Question) => Spec.fromFacts(q);
/**
 * The faces an answer is checked against that come from the server's facts, as answerQuestions checks a person's and bots.ts a
 * computer player's (E1b): a question about each game, each of the window's games by event id with its sides; a trivia round (A13),
 * each of its questions' "id:option"; a side (L3 part 1), its game's teams (a question asked once: the game's first's); a bracket
 * (L3 part 2e), its draw as listed now (who's in it, its matches so far). Null when there's none yet.
 */
export async function factFaces(state: LeagueState, q: Question, ep: number, facts: AnswerFacts): Promise<Set<string> | Map<string, Set<string>> | BracketField | null> {
  if (q.each === "game") return gameFaces(facts, ep);
  if (Spec.isTrivia(q)) return new Set((facts.trivia?.get(ep) ?? []).flatMap((t) => t.options.map((o) => `${t.id}:${o}`)));
  if (Spec.isSee(q)) return new Set((facts.see?.get(ep) ?? []).flatMap((t) => keysOf(t).map((k) => `${t.id}:${k}`)));
  const at = ep || (StateLogic.startEpisode(state) ?? 1);
  if (q.answer === "side") return sidesFor(state, at, facts.games);
  if (q.answer === "bracket") return drawNow(state, at, (q.settle as { of?: string }).of ?? "", { games: facts.games, playoffs: facts.playoffs ?? null });
  return null;
}

/** L3 part 2f part 2: a question about each game's faces at a window, each game by event id with its sides. */
function gameFaces(facts: AnswerFacts, ep: number): Map<string, Set<string>> {
  return new Map([...(facts.slate?.get(ep) ?? new Map<string, SportsGameFacts>())].map(([id, g]) => [id, new Set(g.sides.map((x) => x.id))]));
}

/**
 * L3 part 2f part 2: an answer to a question about each game with each started game's pick kept as it was (a pick there left out
 * stays; one there for a game that started with none, or changed, is refused); taken back (null), only the games still to start.
 * Null when nothing's left.
 */
function keepStarted(r: Read, q: Question, ep: number, value: unknown): unknown {
  const games = r.facts.slate?.get(ep);
  if (!games?.size) return value;
  const given = value === null ? {} : value;
  if (!given || typeof given !== "object" || Array.isArray(given)) return value;
  const before = (r.rows.find((a) => a.playerId === r.h.playerId && a.question === q.id && a.episode === ep)?.answer ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...(given as Record<string, unknown>) };
  const now = r.now.getTime();
  for (const [id, g] of games) {
    const named = g.listing?.name ?? "That game";
    if (!gameStarted(g, now)) {
      // L3 part 3b: an over/under on each game's own line, a game's pick only once its line is kept.
      if (q.line === Spec.LINE_GAME && Object.prototype.hasOwnProperty.call(given, id) && out[id] != null && keptLine(r.facts, q, ep, id) === null) throw new HttpError(409, `No line for ${named} yet: pick it once there is one`);
      continue;
    }
    const had = Object.prototype.hasOwnProperty.call(before, id);
    if (Object.prototype.hasOwnProperty.call(given, id) && (!had || JSON.stringify(out[id]) !== JSON.stringify(before[id]))) {
      // L3 part 3b: called off (its picks don't count), or under way.
      if (g.status === "off") throw new HttpError(409, `${named} was ${g.called === "canceled" ? "cancelled" : "postponed"}: its pick doesn't count either way`);
      throw new HttpError(409, `${named} has started: its pick is locked`);
    }
    if (had) out[id] = before[id];
    else delete out[id];
  }
  return value === null && !Object.keys(out).length ? null : out;
}

/** A ballot's picks with every award somebody's been told left as it was. */
function keepTold(value: unknown, had: unknown, told: "all" | Set<string>): unknown {
  const [now, was] = [value, had].map((v) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {}));
  const shut = [...new Set([...Object.keys(now), ...Object.keys(was)])].filter((k) => told === "all" || told.has(k));
  if (!shut.length) return value;
  const out = Object.fromEntries([...Object.entries(now).filter(([k]) => !shut.includes(k)), ...shut.filter((k) => k in was).map((k) => [k, was[k]] as const)]);
  return Object.keys(out).length ? out : null;
}

/** A pairs question's pairs (step A8): drawn from who was in at the game's start (AnswerLogic.startIn, as the grader draws them),
 *  the same every time, each with its key (its answers' { "a|b": who }). */
function pairsOf(state: LeagueState, q: Question): { key: string; ids: string[] }[] {
  return Spec.pairsFrom(q, StateLogic.AnswerLogic.startIn(state)).map((ids) => ({ key: Spec.pairKey(ids), ids }));
}

/** Who a person answer can name, as the viewer sees it: who's still in (from your own team, yours); for a group answer (A6), the
 *  groups someone still in is on (after any swap you've seen, never one you haven't; `fg`, F3 part 2: on a season played in
 *  pairs, the format's state over time's groups going into the episode); for a question about each person, each of those still in; for
 *  one between the players it names (a matchup's "Who has more rushing yards?"), those alone. */
function facesFor(view: LeagueState, q: Question, playerId: string, fg?: FormatGroups | null, episode?: number | null): QuestionFace[] {
  // F3 part 2: on a season played in groups the league doesn't hold (pairs), the groups going into the lock, from the format's
  // state over time ("Ann & Bea"); none when that isn't sure, unless the question follows the people (carry-on). A14 part 2: the
  // engine's (AnswerLogic.faces), which the bot's calls are checked against too.
  const g = StateLogic.gameOf(view) as { get?: { by?: string; own?: string } };
  const teams = g.get?.by === "draft" && g.get?.own === "exclusive";
  const teamOf = (id: string): string | undefined => {
    if (!teams) return undefined;
    const owners = view.castaways.find((c) => c.id === id)?.ownerIds ?? [];
    if (owners.includes(playerId)) return "Yours";
    const p = view.players.find((x) => x.id === owners[0]);
    return p ? `${p.name.split(/\s+/)[0]}'s` : "Free";
  };
  const named = askCast(view.settings, q);
  // (One pass over the cast: a sport's is its league's 2,700 players.)
  const goes = new Map(view.castaways.flatMap((c) => (c.goesBy ? [[c.id, c.goesBy] as const] : [])));
  return StateLogic.AnswerLogic.faces(view, q, { playerId, groups: fg ?? null, episode: episode ?? null }).filter((f) => !named || named.has(f.id)).map((f) => {
    const team = teamOf(f.id);
    const goesBy = goes.get(f.id);
    return { id: f.id, name: f.name, ...(goesBy ? { goesBy } : {}), photo: publicMediaSrc(f.photoUrl), ...(team ? { team } : {}) };
  });
}

/** Why a group question on the timeline's groups (F3 part 2) has nothing to pick at an episode's lock, or null. */
function offWhy(q: Question, fg: FormatGroups | null | undefined): string | null {
  if (!fg || !readsTimeline(q)) return null;
  if (fg.off === "apart") return "Nobody plays in a pair or team in this episode: it doesn't count either way";
  if (fg.off === "unknown") return "Who played with whom in this episode wasn't known going into it: it doesn't count either way";
  if (!fg.lockSure && q.fallback !== "carry-on") return "Who is with whom going into this episode isn't sure: it doesn't count either way";
  if (!fg.offered.length) return "Nobody is in a pair or team going into this episode: it doesn't count either way";
  return null;
}

/** A castaway's face by id, as the viewer's copy has them. */
function castFace(view: LeagueState, id: string): QuestionFace {
  const c = view.castaways.find((x) => x.id === id);
  return { id, name: c?.name ?? "Someone", photo: c ? publicMediaSrc(c.photoUrl) : null };
}

/** L3 part 2e: a bracket question's draw for its window, as listed (QuestionView.draw: as it was made, none of what's been played),
 *  or null. */
async function drawView(view: LeagueState, state: LeagueState, q: Question, episode: number, facts: Pick<AnswerFacts, "games" | "playoffs">): Promise<QuestionView["draw"]> {
  const of = (q.settle as { of?: string }).of;
  // L8 part 1's engine items, part 2: a league's playoffs are its teams (by name as linked), not its people.
  // As the grader read them, as of the viewer's mark (serverFacts: every game asking a sport's final has them).
  const playoffs = of === PLAYOFFS ? (facts.playoffs ?? null) : null;
  const field = of ? await drawNow(state, episode, of, { games: facts.games, playoffs }) : null;
  if (!field || field.first === null) return null;
  const first = field.first;
  const teams = new Map((playoffs?.listing?.sides ?? []).map((t) => [t.id, t.name]));
  const face = (id: string): QuestionFace => (playoffs ? { id, name: teams.get(id) ?? "A team", photo: null } : castFace(view, id));
  return {
    first,
    matches: (field.matches[first] ?? []).map(([a, b]) => [face(a), face(b)] as [QuestionFace, QuestionFace]),
    entrants: Object.entries(field.entrants).map(([id, enters]) => ({ ...face(id), enters })).sort((a, b) => b.enters - a.enters || a.name.localeCompare(b.name)),
  };
}

/** Lane 6 part 24 (S8): a locked bracket's read (QuestionView.bracket): your champion, and once your mark is past its event, how
 *  your bracket stands on the draw as played (the kept final's once it's final, else the provider's as it stands: drawNow). */
async function bracketRead(view: LeagueState, state: LeagueState, q: Question, episode: number, mine: unknown, mark: number, facts: Pick<AnswerFacts, "games" | "playoffs">): Promise<QuestionView["bracket"]> {
  const of = (q.settle as { of?: string }).of;
  const answer = mine && typeof mine === "object" && !Array.isArray(mine) ? (mine as Record<string, string[]>) : null;
  const champ = answer && Array.isArray(answer[1]) && typeof answer[1][0] === "string" ? answer[1][0] : null;
  const playoffs = of === PLAYOFFS ? (facts.playoffs ?? null) : null;
  const teams = new Map((playoffs?.listing?.sides ?? []).map((t) => [t.id, t.name]));
  const face = (id: string): QuestionFace => (playoffs ? { id, name: teams.get(id) ?? "A team", photo: null } : castFace(view, id));
  const held = mark < episode;
  const field = !held && of && answer ? await drawNow(state, episode, of, { games: facts.games, playoffs }).catch(() => null) : null;
  const standing = field ? Bracket.bracketStanding(q as { points?: number; rounds?: "double" | "same" }, field, answer) : null;
  const ids = new Set<string>(champ ? [champ] : []);
  for (const r of standing?.rounds ?? []) {
    for (const m of r.matches) {
      ids.add(m.a);
      ids.add(m.b);
    }
    for (const p of r.picks) ids.add(p.id);
  }
  return { champion: champ ? face(champ) : null, held, standing, faces: Object.fromEntries([...ids].map((id) => [id, face(id)])) };
}

/** One of your games on a season, by league: 404 when you don't play it. */
export async function gameHere(user: SessionUser, seasonId: string, leagueId: unknown, o: { watching?: boolean } = {}): Promise<GameHere> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (typeof leagueId !== "string" || !isUuid(leagueId)) throw new HttpError(400, "Which game?");
  const { here } = await gamesHere(user, seasonId, null, null, leagueId);
  const h = here.find((x) => x.game.leagueId === leagueId);
  if (h) return h;
  // Someone on the couch who isn't playing (BACKLOG 552: the week's Pick'em page fell back to the show's, "Airs" and all), for a read
  // only: the couch's game with no seat, as a site admin's read-only read has it (season-games.ts readOnlyHere), so they see what its
  // rule shows the couch (picks shown as made; the rest as each locks) and nothing of a seat's. Never for an answer.
  if (o.watching) {
    const { rows } = await pool.query(
      "SELECT l.couch_id FROM leagues l JOIN couch_members cm ON cm.couch_id = l.couch_id AND cm.user_id = $2 WHERE l.id = $1 AND l.deleted_at IS NULL",
      [leagueId, user.id]
    );
    const couchId = rows[0]?.couch_id as string | undefined;
    if (couchId) {
      const { here: seen } = await gamesHere(user, seasonId, couchId, { leagueId, couchId, seasonId });
      if (seen[0]) return seen[0];
    }
  }
  throw new HttpError(404, "Game not found");
}

/** A game ready for its questions: `h.state` is the league as it stands (a game that knocks players out walked over every answer:
 *  season-games.ts gamesHere), `view` your copy, walked as far as you've seen (answer-points.ts walked), `rows` its answers that
 *  count (a game of questions'; none of someone's for an episode after they went out). */
interface Read {
  h: GameHere;
  view: LeagueState;
  facts: AnswerFacts;
  rows: AnswerRow[];
  walk: AnswerWalk | null;
  /** Step C2 part 4c: a draft's own questions' lines on `view` (answer-points.ts walked), else none. */
  lines: AnswerLines | null;
  schedule: SeasonSchedule | undefined;
  finale: { number: number; airAt: string | null } | null;
  now: Date;
  /** A13: the account reading (whose trivia sheet plays a trivia round's questions are checked against), when it's said, and the
   *  season read (a round's batch is that season's). */
  userId: string | null;
  seasonId: string;
}

async function readOf(user: SessionUser, seasonId: string, leagueId: unknown, now: Date, watching = false): Promise<Read> {
  // Its answers are asked for beside whose game it is; and again where opening it settled something first (its computer players' own: league-read.ts).
  const ahead = sharing() && typeof leagueId === "string" && isUuid(leagueId) ? storedAnswers(leagueId) : null;
  ahead?.catch(() => {});
  const h = await gameHere(user, seasonId, leagueId, { watching });
  return readFrom(h, seasonId, now, h.answers ?? (ahead && keepsAnswers(h.state) && !noted("settled") ? await ahead : undefined), user.id);
}

/** A game already read (season-games.ts gamesHere) ready for its questions. `rows`: its answers when they've been read already. */
async function readFrom(h: GameHere, seasonId: string, now: Date, rows?: AnswerRow[], userId: string | null = null): Promise<Read> {
  const schedules = seasonSchedules([seasonId], now);
  schedules.catch(() => {}); // awaited below
  const w = await walked({ leagueId: h.game.leagueId, state: h.state, playerId: h.playerId, mark: h.mark, rows: rows ?? h.answers });
  const schedule = (await schedules).get(seasonId);
  return { h, view: w.view, facts: w.facts, rows: w.rows, walk: w.walk, lines: w.lines ?? null, schedule, finale: finaleEpisode(schedule), now, userId, seasonId };
}

/** An episode's yes or no as a page shows it, with whose picture it wears. */
const seeItem = (t: Spec.SeeKeyItem, cast: { name: string; goesBy?: string | null; photoUrl?: string | null; seasonCastId?: string | null }[], teams: { name: string; color?: string | null }[]): SeeItem => ({
  id: t.id, question: t.question ?? "", shape: t.shape ?? null, choices: choicesOf(t, cast.map((c) => ({ id: c.seasonCastId, name: c.name, goesBy: c.goesBy, photo: c.photoUrl })), teams), points: t.points ?? 1,
  who: t.who ?? null, photo: (t.who && publicMediaSrc(cast.find((c) => c.name === t.who)?.photoUrl ?? null)) || null,
  book: !!t.book, right: t.right, why: t.why ?? null, by: t.by ?? null, ...(t.none ? { none: true as const } : {}), ...(t.worth ? { worth: t.worth } : {}), 
});

/** A ballot's verdict as a page is sent it: nothing of how likely anybody was, which is only for working out a guess. */
const toldOf = (v: Verdict | null): Verdict | null => (v?.state === "known" && v.each ? { ...v, each: Object.fromEntries(Object.entries(v.each).map(([id, one]) => [id, Object.assign({}, one, { award: undefined })])) } : v);

/** A13: a trivia round's key at a window (facts.trivia: the batch written after the episode before it), [] when there's none. */
const roundKey = (r: Read, ep: number) => r.facts.trivia?.get(ep) ?? [];
/** A13: which of a round's questions an account has played in the trivia sheet (none said: none), on the batch's own season. */
const playedOf = (r: Read, userId: string | null, ep: number, ids: string[]) =>
  userId && ids.length ? playedInSheet(userId, roundKey(r, ep)[0]?.seasonId ?? r.seasonId, ep - 1, ids) : Promise.resolve(new Set<string>());

/** An episode's start as this game closes by it, from the schedule: at midnight as the day begins where nobody has said the hour and it's played live
 *  (schedule.ts locksAt; air-times.ts stamps the game's own the same). */
function startsAt(r: Read, n: number): string | null {
  const e = r.schedule?.episodes.find((x) => x.number === n);
  return (StateLogic.GhostLogic.ownPace(r.h.state) ? null : e?.locksAt) ?? e?.airAt ?? null;
}

/** The episode whose start closes a question, and its air time (the league's, else the schedule's). */
function closing(r: Read, q: Question, episode: number): { at: number | null; airAt: string | null } {
  const at = StateLogic.AnswerLogic.closesAt(r.h.state, q, episode, r.finale?.number ?? null);
  if (at === null) return { at, airAt: null };
  const ep = r.h.state.episodes.find((e) => e.number === at);
  return { at, airAt: ep?.airsAt ?? startsAt(r, at) };
}

/** A13: your stored trivia answer at a window, { id: option } ({} when none). */
const triviaBefore = (r: Read, q: Question, ep: number) =>
  (r.rows.find((a) => a.playerId === r.h.playerId && a.question === q.id && a.episode === ep)?.answer ?? {}) as Record<string, unknown>;

/** Whether a question is closed for an episode (the full state's lock: StateLogic.AnswerLogic.closed), for you: a game with a late
 *  lock (step A7) keeps it open while you haven't seen it. */
function isClosed(r: Read, q: Question, episode: number): boolean {
  const { at, airAt } = closing(r, q, episode);
  // A ballot shuts as the show starts, by the schedule as it is now: an award show's start gets moved, and the game may still have the one it was made with.
  const starts = q.awards === true && at !== null && !StateLogic.GhostLogic.ownPace(r.h.state) ? startsAt(r, at) : null;
  if (starts && Date.parse(starts) <= r.now.getTime()) return true;
  // L3 part 2f part 2: a question about each game, at its episode's last game's start.
  const lastStart = q.each === "game" ? lastStartOf(r.facts, episode) : null;
  return StateLogic.AnswerLogic.closed(r.h.state, q, episode, { now: r.now.getTime(), finale: r.finale?.number ?? null, airAt, mark: r.h.mark, lastStart, player: r.h.playerId || null });
}

/** The episode a call open only for the finale's last episodes (`opens`) opens after, while it isn't open for you yet (you haven't
 *  seen it: your mark; no mark, it hasn't aired), else null. */
function opensLater(r: Read, q: Question): number | null {
  const finale = r.finale?.number ?? null;
  const n = StateLogic.AnswerLogic.opensAfter(r.h.state, q, finale);
  if (n === null) return null;
  const airAt = startsAt(r, n);
  return StateLogic.AnswerLogic.notOpenYet(r.h.state, q, { now: r.now.getTime(), finale, mark: r.h.mark, airAt }) ? n : null;
}

/** How many of the game's episodes have started now (A9: when an answer is made), the schedule's air time for one the league
 *  hasn't made yet. */
const startedNow = (r: Read) =>
  StateLogic.AnswerLogic.started(r.h.state, { now: r.now.getTime(), airAtOf: (n) => startsAt(r, n) });

/** Step C6 part 2: a ticket's read: what it's built from, its legs, what it pays for each number right from its least; else null. */
function ticketView(q: Question): QuestionView["ticket"] {
  const t = Spec.ticketOf(q);
  if (!t) return null;
  return { of: t.of, min: t.min, max: t.max, pays: t.payouts, ...(t.likely ? { likely: true as const, ...(t.most ? { most: t.most } : {}) } : {}) };
}
/** What a right stake pays, as the page has it: the question's own, or, by how likely it is, worked out for the episode it's for. */
function oddsView(r: Read, q: Question, ep: number, v: Verdict | null): Pick<QuestionView, "odds" | "oddsOf" | "split"> {
  const split = Spec.splitBet(q);
  if (q.odds !== "likely" || Spec.isTicket(q)) return { odds: q.wager !== undefined && !Spec.isTicket(q) ? ((q.odds as "even" | "pool" | number | undefined) ?? Spec.ODDS) : null, split: split as QuestionView["split"] };
  const could = (v?.state === "known" ? v.could : undefined) ?? StateLogic.AnswerLogic.couldBe(r.view, q, ep, r.finale?.number ?? null);
  const times = (a: string) => Spec.timesOf(q, could, a) ?? 2;
  if (q.answer === "yesNo") return { odds: "even", oddsOf: { yes: times("yes"), no: times("no") }, split: null };
  return { odds: times(""), split: split && { ...split, odds: times("") } };
}

/** Step C7: a line of the game's card at a window: the question it's from and the moment it's about there (as the league's rules
 *  say it), or null for any other question (or a window with no line). Part 2: a card the bot chooses reads the window's choice
 *  (facts.cardChoices: the league's stamp), and says it's waiting while it isn't out. */
function cardView(state: LeagueState, q: Question, ep: number, facts: AnswerFacts): QuestionView["card"] {
  if (!Spec.isCardLine(q) || !q.card || q.card === true) return null;
  const choice = facts.cardChoices?.get(ep);
  if (Spec.cardWaiting(q, ep, choice)) return { from: q.card.from, moment: null, label: null, waiting: true };
  const moment = Spec.cardMoment(q, ep, choice);
  if (!moment) return null;
  const label = momentName(state, moment).replace(/\.\s*$/, "");
  return { from: q.card.from, moment, label };
}

/** Step C7 part 2: why a line of a card the bot chooses can't be answered yet. A14 part 6: or a host writes (by `hours` before). */
const CARD_NOT_OUT = `This episode's card isn't out yet. It's out by ${Spec.CARD_OUT_HOURS} hours before the episode airs: answer it then.`;
const hostNotOut = (hours: number | null) =>
  hours === null
    ? "This episode's card isn't out yet. It's out once the host has chosen it: answer it then."
    : `This episode's card isn't out yet. The host has until ${hours} ${hours === 1 ? "hour" : "hours"} before it airs to choose it: answer it then.`;
/** Step A14 part 6: why the host can't answer their own card (a card whose host sits it out). */
const HOST_SITS_OUT = "You chose this episode's card, so you sit it out.";

/**
 * A trivia round that's been graded, a question of its own each (lane 7 part 17): what it asked, everyone's answer to it, right or not and
 * what it paid, so every view that tells a night says them as it says any sheet's ("2 of 3 right", who else had it). As one question it read
 * "Trivia about the episode before · 1 of 1 right" of three. `round`: the question they're the round of, for the season's one row.
 */
export function roundQuestions(q: QuestionView, v: Extract<Verdict, { state: "known" }>, cast: { id: string; name: string }[] = []): QuestionView[] {
  const said = (answer: unknown, id: string) => ((answer && typeof answer === "object" ? (answer as Record<string, unknown>)[id] : null) ?? null) as string | null;
  const known = (q.trivia ?? []).filter((t) => t.answer !== null);
  if (!known.length) return [q];
  return known.map((t) => {
    // About people: their ids, so each is drawn with a face as any question's are.
    const who = peopleNamed(t.options, cast);
    const as = (o: string | null) => (o !== null && who ? (who.get(o) ?? o) : o);
    return {
      ...q,
      id: `${q.id}:${t.id}`,
      round: q.id,
      ask: t.question,
      ...(who ? { answer: "person" as const, pick: 1, options: null } : { answer: "choice" as const, options: t.options }),
      trivia: null,
      mine: as(said(q.mine, t.id)),
      verdict: { ...v, right: [as(t.answer)!], each: undefined } as Verdict,
      people: q.people.map((p) => {
        const a = said(p.answer, t.id);
        const right = a === null ? null : a === t.answer;
        return { ...p, answer: as(a), right, earned: right ? q.points : 0 };
      }),
    };
  });
}

/**
 * docs/PLAN-story-games.md: an episode's questions once it's closed, a question of its own each as a graded trivia round's are, those still open among them: what it asked, what
 * everybody said, right or not, and what it paid. For whatever tells a night ("3 of 5 right"); the game's own page has them as one.
 */
export function apart<T extends { questions: QuestionView[] }>(d: T): T {
  if (!d.questions.some((q) => q.see && q.status === "closed")) return d;
  const said = (answer: unknown, id: string) => ((answer && typeof answer === "object" ? (answer as Record<string, unknown>)[id] : null) ?? null) as string | null;
  const each = (q: QuestionView): QuestionView[] =>
    q.see!.map((t) => {
      // (Said in its choices' own words from here on: whatever tells a night knows a choice by what it says.)
      const yesNo = !q.ballot && (t.shape === null || t.shape === "any");
      const say = (key: string | null) => (key === null ? null : yesNo ? key : (t.choices.find((c) => c.key === key)?.label ?? null));
      return {
        ...q, id: `${q.id}:${t.id}`, round: q.id, ask: pastOf(t.question), answer: yesNo ? ("yesNo" as const) : ("choice" as const), options: yesNo ? null : t.choices.map((c) => c.label), see: undefined, points: q.points * t.points, mine: say(said(q.mine, t.id)),
        verdict: t.right ? { state: "known" as const, right: t.right.map(say).filter((x): x is string => x !== null) } : { state: "waiting" as const },
        people: q.people.map((p) => {
          // (A ballot's pick on somebody who's since been withdrawn is nobody's.)
          const on = said(p.answer, t.id);
          const a = q.ballot && !t.choices.some((c) => c.key === on) ? null : on;
          const has = a ?? p.filled?.[t.id] ?? null;
          const right = has === null || !t.right ? null : t.right.includes(has);
          return { ...p, answer: say(a), ...(has !== a ? { left: say(has) ?? undefined } : {}), right, earned: right ? q.points * (t.worth?.[has!] ?? t.points) : 0 };
        }),
      };
    });
  return { ...d, questions: d.questions.flatMap((q) => (q.see?.length && q.status === "closed" ? each(q) : [q])) };
}

/** The game's bank (step C6: score.bank), or null: beside one, every stake is drawn from it (Spec.drawsOnBank). */
const bankOf = (state: LeagueState) => Spec.bankOf(StateLogic.gameOf(state));

/** What you've staked still to settle, and the most you can stake in a window (A9, C6): the engine's (game-spec answers.js). */
const heldStakes = Spec.heldStakes;
const stakeMost = Spec.stakeMost;
/** Your points as they stand for you (at your mark) and your stakes still on the line: what a wager of any of them (A9) can stake.
 *  Round e3b: and what your bonus bets have covered so far, by episode (the engine's bonusCovered), for a bank with them. */
async function stakeRoom(r: Read): Promise<{ points: number; held: Map<string, number>; covered: Map<number, number> }> {
  const all = keepsAnswers(r.h.state) ? r.rows : [];
  const graded = StateLogic.AnswerLogic.grade(r.view, all, r.facts);
  return { points: yourPoints(r, graded.points), held: heldStakes(questionsOf(r.h.state), all, graded.verdicts, r.h.playerId, bankOf(r.h.state)), covered: Spec.bonusCovered(graded.earned, r.h.playerId) };
}

/** Where a game that ends early ended, once it has (step A11 part 2b: a race won, one left, a co-op game's last life, as its walk has
 *  it), else null. Part 4b, head to head: its end is known from the start (its final's episode), reached once the final is played,
 *  or where the season ended before it (MatchupLogic.endedAt). */
function endedAt(state: LeagueState): number | null {
  if (StateLogic.MatchupLogic.on(state)) return StateLogic.MatchupLogic.endedAt(state);
  const end = StateLogic.KnockoutLogic.endsAt(state);
  return end !== null && StateLogic.gameOver(state) ? end : null;
}

/** Your points as they stand for you: a game's walk's (step A11 part 2b: frozen once you're out), else graded. */
const yourPoints = (r: Read, points: Map<string, number>) => (r.walk ? (r.walk.totals[r.h.playerId] ?? 0) : (points.get(r.h.playerId) ?? 0));

/** The episode you answer for now: this week's (the game's, not where you are), or with a late lock (step A7) the one after
 *  your mark while it's still open for you. None after the game ended early as far as you've seen (step A11 part 2b: a race won,
 *  one left; answerQuestions refuses an answer after it as the league stands). */
const weekOf = (r: Read) => {
  const n = StateLogic.AnswerLogic.lateEpisode(r.h.state, r.h.mark, { now: r.now.getTime(), airAtOf: (e) => startsAt(r, e), player: r.h.playerId || null });
  return n !== null && StateLogic.KnockoutLogic.endedBefore(r.view, n) ? null : n;
};

/** The window a question is answered for at an episode (step A7: its own asked each; the run or phase it's in), or 0 asked once,
 *  or null when it has none there. A phase's window shows once you're up to the episode before it: someone further behind never
 *  learns the phase began. */
const windowFor = (r: Read, q: Question, episode: number | null) =>
  // (Asked of them one by one or as teams goes by how they stand as far as you've seen: which it is would say they'd merged.)
  q.asked === "once" ? 0 : StateLogic.AnswerLogic.windowAt(q.when ? r.view : r.h.state, q, episode, r.h.mark);

/** The episode before the one a person or group answer (or a question about each person) needs to have been seen (who's still in,
 *  and on what group), or null when nothing is needed. */
function needsSeen(r: Read, q: Question, episode: number): number | null {
  // A13: a trivia round is about the episode before it (and the season so far).
  if (q.answer === "trivia") return episode > 1 ? episode - 1 : null;
  // docs/PLAN-story-games.md: what's asked about an episode goes by what's happened before it.
  if (q.answer === "see") return episode > 1 ? episode - 1 : null;
  if (!namesSomeone(q) || q.closes === "finale") return null;
  // A team sport's games: nobody goes home, so naming a player never waits on the game before (the matchup screen's "Most passing
  // yards?", 2026-12-19: a show's rule, "it says who's still in", had held a sport's person questions to a seat's last game seen).
  if ([...(r.facts.games?.values() ?? [])].some((g) => (g.listing?.sides ?? g.sides ?? []).length === 2)) return null;
  const at = q.asked !== "once" ? episode : StateLogic.startEpisode(r.h.state);
  return at === null || at <= 1 ? null : at - 1;
}

/** A game's questions as you may see them. `episodeIn`: a past episode's (for how it went), else this week's. */
/** `sports`: where a sport's season lines come from (sports/index.ts sportsFor: a check's stand-in, none, or ESPN). */
export async function gameQuestions(user: SessionUser, seasonId: string, leagueId: unknown, episodeIn?: unknown, now = new Date(), sports?: string | null): Promise<GameQuestions> {
  const words = isUuid(seasonId) ? sheetWords(seasonId, sports) : undefined;
  return readQuestions(await readOf(user, seasonId, leagueId, now, true), episodeIn, sports, words);
}

/** What a sheet says beside its questions, its games' names and its word for an episode: asked for as it's opened, never waited for at the end. */
interface SheetWords {
  names: Record<number, GameLabel> | null;
  word: string;
}
function sheetWords(seasonId: string, sports?: string | null): Promise<SheetWords> {
  const said = Promise.all([sportsGameNames([seasonId], providersFor(sports)), episodeWord(seasonId)]).then(([names, word]) => ({ names: names.get(seasonId) ?? null, word }));
  said.catch(() => {}); // (its reader's to say)
  return said;
}

/** A question about "this episode" says which one it is: "A hidden idol played in Episode 7?". */
const askedOfOne = (ask: string, n: number | null, w: SheetWords): string => (n ? ask.replace(/ this episode\?$/, ` in ${w.names?.[n]?.long ?? `${w.word} ${n}`}?`) : ask);

const lateOf = (a: AnswerRow) => ({ ...(a.cameLate ? { late: true as const } : {}), ...(a.guessed ? { guessed: true as const } : {}) });

async function readQuestions(r: Read, episodeIn?: unknown, sports?: string | null, words = sheetWords(r.seasonId, sports)): Promise<GameQuestions> {
  const { h, view, facts } = r;
  const me = h.playerId;
  const qs = questionsOf(h.state);
  // This week's is the game's (the league's own state), not where you are: someone behind sees it as behind, not an
  // earlier episode that's long locked. With a late lock (A7), the one after your mark while it's open for you.
  const thisWeek = weekOf(r);
  let episode = thisWeek;
  if (episodeIn !== undefined && episodeIn !== null && episodeIn !== "") {
    const n = Number(episodeIn);
    // Step A11 part 2b: nor one after the game ended early, as far as you've seen.
    if (!Number.isInteger(n) || n < 1 || !StateLogic.inPlay(h.state, n) || StateLogic.KnockoutLogic.endedBefore(view, n)) throw new HttpError(400, "Which episode?");
    episode = n;
  }
  // Only the players your copy of the league has: a late joiner you can't see (viewFor takes them out) isn't counted,
  // listed or graded.
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  // A draft's finale predictions are in its state; a game of questions keeps its answers in game_answers (those that count: step A11
  // part 2b, none of someone's for an episode after they went out), and so does a draft's own questions (step C2 part 4c).
  const stored = keepsAnswers(h.state) ? r.rows : [];
  const all = [...stored, ...StateLogic.AnswerLogic.finaleAnswers(h.state)].filter((a) => names.has(a.playerId));
  // A late joiner catching up answers nothing until they're on the live episode (answerQuestions refuses it): each open
  // question waits for them, with no episode to see (catchUp null). At your own pace they answer the episode after their mark
  // (AnswerLogic.ownWeek: docs/PLAN-own-pace-games.md part 4).
  const ownWeek = StateLogic.AnswerLogic.ownWeek(h.state, me);
  // Rule 2 (lane 6 part 19): a sport's picks close at kickoff for everyone, so a seat behind answers the game's week, never waits.
  const kicks = StateLogic.GhostLogic.kicksOff(h.state);
  const catching = StateLogic.GhostLogic.isCatchingUp(h.state, me) && !ownWeek && !kicks;
  // At your own pace, up to date or catching up, no clock closes a question: you do, by starting the episode that closes it (its late
  // window, GhostLogic.lateWindow, keeps it open past airtime until you watch: AnswerLogic.closed). E3's Outlast playthrough found the
  // finale call said "Locks Fri 9:12 AM" with a countdown while a change an hour after the finale aired was taken.
  const untilWatching = !kicks && (ownWeek || (StateLogic.GhostLogic.ownPace(h.state) && StateLogic.GhostLogic.playsOwnPace(h.state, me)));
  const mark = h.mark ?? Number.POSITIVE_INFINITY;
  const graded = StateLogic.AnswerLogic.grade(view, all, facts);
  const out: QuestionView[] = [];
  const points = yourPoints(r, graded.points);
  // A9: your stakes still on the line, and how many of the game's episodes have started (a shrinking call made now).
  const bank = bankOf(h.state);
  const held = heldStakes(qs, stored, graded.verdicts, me, bank);
  // Round e3b: what your bonus bets have covered so far, by episode (a bank with them: the stake's limit reads it).
  const covered = Spec.bonusCovered(graded.earned, me);
  const lateNow = startedNow(r);
  // A14 part 2: the windows the bot has made its call on (whether it has, before the lock: nothing of what it is), as the facts read them.
  const made = facts.botCalled ?? null;
  for (const q of qs) {
    // Its window this week (A7: asked each, its episode; every few or by phase, the run it's in), or the game's own (0).
    const each = q.asked !== "once";
    const at = windowFor(r, q, episode);
    if (at === null) continue;
    const ep = at;
    const mineRow = all.find((a) => a.playerId === me && a.question === q.id && a.episode === ep);
    const films = Spec.isSee(q) && !!q.films;
    /** What somebody said; or where they have films, which nominee that is in each award, as far as you've been told who won. */
    const saidBy = (a: { playerId: string; answer: unknown }): unknown => (films ? withLeft(facts.see?.get(ep) ?? [], a.answer as Record<string, string> | null, a.playerId).had : a.answer);
    const mine = mineRow ? saidBy(mineRow) : null;
    const theirs = all.filter((a) => a.question === q.id && a.episode === ep);
    // (Films aren't dealt to one person: nothing to do till there's another.)
    const alone = films && !theirs.length && h.state.players.filter((p) => !p.disabled && p.active !== false).length < 2;
    const closed = isClosed(r, q, ep);
    const { airAt } = closing(r, q, ep);
    const seen = needsSeen(r, q, ep);
    // A call open only for the finale's last episodes (`opens`): not yours to answer before you've seen the one it opens after.
    const later = closed ? null : opensLater(r, q);
    const openLate = !closed && later === null && !kicks && !untilWatching && q.each !== "game" && !!airAt && Date.parse(airAt) <= r.now.getTime();
    const behind = !closed && later === null && (catching || (seen !== null && mark < seen));
    // L3 part 3b: an over/under on the game's own line keeps the latest one read as it opens; before there's one it waits.
    if (!closed) await openLines(r, q, ep);
    const ownLine = q.line === Spec.LINE_GAME && q.each !== "game" ? keptLine(r.facts, q, ep, "") : null;
    const lineComing = q.line === Spec.LINE_GAME && q.each !== "game" && ownLine === null;
    // Once it's closed, how it stands as far as you've seen.
    const v = closed ? (graded.verdicts.get(`${q.id}|${ep}`) ?? Spec.verdictOf(q, ep, facts)) : null;
    // A13: a trivia round's questions, once you've seen the episode it's about (whether or not it's locked), each one you've played in
    // the trivia sheet marked; what was right once it's graded as far as you've seen.
    let round: TriviaRoundItem[] | null = null;
    if (Spec.isTrivia(q) && !catching && !(seen !== null && mark < seen)) {
      const key = roundKey(r, ep);
      const played = await playedOf(r, r.userId, ep, key.map((t) => t.id));
      round = key.map((t) => {
        const right = v?.state === "known" && v.each?.[t.id]?.state === "known";
        return { id: t.id, episode: t.episode, kind: t.kind, question: t.question, options: t.options, ...((who) => (who ? { photos: Object.fromEntries([...who].map(([o, id]) => [o, publicMediaSrc(view.castaways.find((c) => c.id === id)?.photoUrl) ?? null])) } : {}))(peopleNamed(t.options, view.castaways)), played: played.has(t.id), answer: right ? t.answer : null, why: right ? t.why : null, source: right ? t.source : null };
      });
    }
    const five = Spec.isSee(q) && !behind ? (facts.see?.get(ep) ?? []).map((t) => seeItem(t, view.castaways, view.tribes ?? [])) : null;
    const triviaOff = five && !five.length ? "No questions for this one yet" : round && !round.length ? (v?.state === "off" ? v.why : "No trivia questions for this round yet") : null;
    // Step C7: a line of the card says its moment this window, its words the line's own ("This week's sheet: Found an idol").
    // Step A14 part 6: a host who sits their own card out: its lines aren't theirs to answer (not a move, refused if sent).
    const card0 = cardView(view, q, ep, r.facts);
    const line = card0 && StateLogic.HostLogic.sitsOut(h.state, ep, h.playerId) ? { ...card0, sitOut: true as const } : card0;
    // (From what's been seen, so never before the one before it has been: whoever's gone from it would say so.)
    const ahead = q.answer === "confidence" && mine === null && !closed && !behind && later === null && me && mark >= ep - 1 ? Bots.guessAhead(h.state, q, ep, me) : null;
    const filled = Array.isArray(ahead) && ahead.length ? (ahead as string[]) : null;
    const view1: QuestionView = {
      id: q.id,
      // A trivia round by the episode it's about ("Trivia on Ep 5"), never "the episode before".
      ask: line?.label ? `${q.ask}: ${line.label}` : Spec.isTrivia(q) && ep > 1 ? `Trivia on Ep ${ep - 1}` : q.ask,
      answer: q.answer,
      settle: q.settle,
      points: q.points,
      asked: q.asked,
      closes: q.closes,
      pick: (Spec.NAMES.includes(q.answer) || Spec.RANKS.includes(q.answer)) && !q.each ? (q.pick ?? 1) : null,
      from: q.answer === "person" && !q.each ? (q.from ?? "cast") : null,
      line: typeof q.line === "number" ? q.line : ownLine,
      options: q.options ?? null,
      within: q.answer === "order" ? (q.within ?? 0) : null,
      chips: q.answer === "chips" ? (q.chips ?? null) : null,
      wager: q.wager ?? null,
      ...oddsView(r, q, ep, v),
      ticket: ticketView(q),
      card: line,
      share: q.share ?? null,
      rollover: !!q.rollover,
      jackpot: q.rollover && graded.worth.has(`${q.id}|${ep}`) ? (graded.worth.get(`${q.id}|${ep}`) ?? q.points) - q.points : null,
      shrink: q.shrink ?? null,
      // Yours as it was made; none yet, one made now (made once the game's on, it counts as a change).
      worth: q.shrink ? Spec.shrunk(q, q.points, mineRow && "late" in mineRow ? mineRow : { late: lateNow, changes: lateNow > 0 ? 1 : 0 }) : null,
      // Step C6: beside a bank, a stake of up to the wager is held to what's left of it too.
      stakeMost: Spec.drawsOnBank(q, bank) ? Math.min(stakeMost(points, held, `${q.id}|${ep}`, undefined, bank, covered), typeof q.wager === "number" ? q.wager : Infinity) : null,
      stakeRoom: Spec.drawsOnBank(q, bank) ? stakeMost(points, held, `${q.id}|${ep}`, undefined, bank, covered) : null,
      pairs: q.answer === "pairs" && !behind ? pairsOf(h.state, q).map((p) => ({ key: p.key, faces: p.ids.map((id) => castFace(view, id)) })) : null,
      each: q.each ?? null,
      confidence: q.confidence === true,
      shown: q.shown === "picked",
      games: q.each === "game" ? gamesView(r.facts, q, ep, r.now.getTime()) : null,
      episode: each ? ep : null,
      status: closed ? "closed" : later !== null ? "later" : behind ? "behind" : lineComing || alone ? "waiting" : "open",
      opensAfter: later,
      catchUp: behind && !catching ? seen : null,
      // At your own pace no clock closes it: you do, by revealing the episode (the page says so: game-page/model.ts).
      // (Played live, one still open after its episode aired waits for you to watch it: the time that's gone isn't its lock.)
      closesAt: untilWatching || openLate ? null : ((q.each === "game" ? lastStartOf(facts, ep) : null) ?? airAt),
      ...(openLate ? { late: true as const } : {}),
      // A pairs question's faces are its pairs'; a side's (one game's: Pick'em on a matchup's game) its game's two teams.
      faces:
        later !== null
          ? null
          : q.answer === "side" && q.each !== "game" && !behind
          ? sideFaces(facts.games?.get(ep || (StateLogic.startEpisode(h.state) ?? 1)))
          : namesSomeone(q) && q.answer !== "pairs" && !behind
            ? facesFor(view, q, me, facts.formatGroups?.get(ep), ep)
            : null,
      stats: null,
      draw: q.answer === "bracket" && !behind ? await drawView(view, h.state, q, ep || (StateLogic.startEpisode(h.state) ?? 1), facts) : null,
      ...(q.answer === "bracket" ? { rounds: (q as { rounds?: "double" | "same" }).rounds === "same" ? ("same" as const) : ("double" as const) } : {}),
      bracket: q.answer === "bracket" && closed ? await bracketRead(view, h.state, q, ep || (StateLogic.startEpisode(h.state) ?? 1), mine, mark, facts) : null,
      offWhy: !behind ? (triviaOff ?? offWhy(q, facts.formatGroups?.get(ep))) : null,
      trivia: round,
      ...(five ? { see: five } : {}),
      ...(five && q.awards === true ? { ballot: true as const } : {}),
      ...(films ? { films: true as const } : {}),
      mine,
      answered: new Set(theirs.filter((a) => !("guessed" in a && a.guessed)).map((a) => a.playerId)).size,
      ...(StateLogic.GuessLogic.on(h.state) && Spec.guessable(q) ? { guesses: true as const } : {}),
      ...(filled ? { filled } : {}),
      ...(mineRow && "guessed" in mineRow && mineRow.guessed ? { guessed: true as const } : {}),
      verdict: null,
      settledAt: closed ? (facts.games?.get(ep)?.callAt ?? null) : null,
      people: [],
      bot: made && Spec.isBeat(q) ? { called: made.has(Spec.botKey(q, ep)), answer: null, right: null } : null,
    };
    if (!closed && !behind && !q.each && (q.answer === "yesNo" || q.answer === "number" || q.answer === "overUnder" || q.answer === "choice") && q.settle?.by === "moment") {
      // A question about a moment: its track record (docs/PLAN-player-stats.md, "Which moves get Pick · Stats").
      if (!leadCtx.has(h.state)) leadCtx.set(h.state, leadContext(h.game.leagueId, h.state, h.game.name, mark ?? Infinity).catch(() => null));
      const l = questionLead(q, await leadCtx.get(h.state)!);
      if (l?.kind === "track") Object.assign(view1, { track: l.col, seasonId: r.seasonId });
    }
    // Whose season its people are on: somebody in it can be looked up before they're named.
    if (!closed && !behind && view1.faces?.length && q.answer !== "side") view1.seasonId = r.seasonId;
    if (!closed && !behind && view1.faces?.length && q.answer !== "side" && !q.each) {
      // A show's question naming its people: the number that leads it (docs/PLAN-player-stats.md 1.3), the faces' order and Stats.
      if (!leadCtx.has(h.state)) leadCtx.set(h.state, leadContext(h.game.leagueId, h.state, h.game.name, mark ?? Infinity).catch(() => null));
      const l = questionLead(q, await leadCtx.get(h.state)!);
      if (l?.kind === "table") Object.assign(view1, { lead: l.col, seasonId: r.seasonId });
      // A group answer: each group's record on that moment, as far as you've seen, through swaps and merges.
      if (l?.kind === "table" && q.answer === "group") view1.groupRecord = groupRecords(view, Object.keys(l.col.of), ep ? ep - 1 : Number.POSITIVE_INFINITY);
    }
    if (!closed && !behind && view1.faces?.length) view1.stats = await pickStats(r.seasonId, h.state, q, view1.faces.map((f) => f.id), ep || episode || 1, h.mark, sports === null ? null : sportsProviders({ base: sports }));
    if (!closed && !behind && view1.faces?.length && q.answer === "person" && !view1.stats) {
      const league = await sportLeagueOf(r.seasonId);
      if (league) view1.league = league;
    }
    if (!closed && q.each === "game" && !behind) {
      // A week's picks: everyone's pick for a game shows when that game starts, never a game still to start (the user, 2026-12-06:
      // "we should see the picks of the game once it starts ... I'll watch this game because me and X's picks are different").
      // Each person's answer cut to the started games; anyone with none there left out.
      const started = new Set([...(r.facts.slate?.get(ep) ?? new Map<string, SportsGameFacts>())].filter(([, g]) => gameStarted(g, r.now.getTime())).map(([id]) => id));
      if (started.size)
        view1.people = theirs
          .map((a) => {
            const all = a.answer && typeof a.answer === "object" && !Array.isArray(a.answer) ? (a.answer as Record<string, unknown>) : {};
            const cut = Object.fromEntries(Object.entries(all).filter(([id, x]) => started.has(id) && x != null));
            return { playerId: a.playerId, userId: h.userOf(a.playerId), name: names.get(a.playerId) ?? "Someone", you: a.playerId === me, answer: cut as unknown, right: null, earned: 0, ...lateOf(a) };
          })
          .filter((x) => Object.keys(x.answer as object).length > 0)
          .sort((x, y) => Number(y.you) - Number(x.you) || x.name.localeCompare(y.name));
    }
    if (!closed && q.shown === "picked" && !behind) {
      // C1 (a rivalry's public sides): who's picked which side, as they pick, nothing settled yet. Only a side (our check).
      view1.people = theirs
        .map((a) => ({ playerId: a.playerId, userId: h.userOf(a.playerId), name: names.get(a.playerId) ?? "Someone", you: a.playerId === me, answer: a.answer, right: null, earned: 0, ...lateOf(a) }))
        .sort((x, y) => Number(y.you) - Number(x.you) || x.name.localeCompare(y.name));
    }
    if (closed) {
      // Locked: everyone's answers, and how each stands as far as you've seen (the view is cut at your mark).
      // Called off over a player who never got in (lane 6 part 63): who, by name.
      view1.verdict = v?.state === "off" && v.sat ? { ...v, why: `${satWords(satNames(view as Parameters<typeof satNames>[0], v.sat))}: it doesn't count either way` } : view1.ballot ? toldOf(v) : v;
      const list = theirs.map((a) => ({ playerId: a.playerId, answer: a.answer }));
      // What each earned there, A9's ways of combining in (a split pot, a rollover's jackpot, a parlay, a shrinking call).
      const earned = graded.earned.get(`${q.id}|${ep}`) ?? new Map<string, number>();
      view1.people = theirs
        .map((a) => ({
          playerId: a.playerId,
          userId: h.userOf(a.playerId),
          name: names.get(a.playerId) ?? "Someone",
          you: a.playerId === me,
          answer: saidBy(a),
          right: Spec.isRight(q, v as Verdict, { playerId: a.playerId, answer: a.answer }, list, facts),
          earned: earned.get(a.playerId) ?? 0,
          ...lateOf(a),
          ...(view1.ballot && !films ? { filled: withLeft(facts.see?.get(ep) ?? [], a.answer as Record<string, string> | null, a.playerId).left } : {}),
        }))
        .sort((x, y) => Number(y.you) - Number(x.you) || y.earned - x.earned || x.name.localeCompare(y.name));
      // A14 part 2: the bot's call, once it's closed for you (the grade's facts carry it from the game's lock: botCallsFor).
      const call = Spec.isBeat(q) ? Spec.botCall(q, ep, facts) : undefined;
      if (view1.bot && call !== undefined) view1.bot = { called: true, answer: call, right: Spec.botRight(q, v as Verdict, call, list, facts) };
    }
    out.push(...(view1.trivia && v?.state === "known" ? roundQuestions(view1, v, view.castaways) : [view1]));
  }
  // A game that names nobody (a Pick'em, an over/under: Spec.needsPeople) sends no one and no groups: its answers are sides, numbers
  // and choices, named from its games. An NFL Pick'em's were the league's 2,673 players and 32 teams (docs/PLAN-settle-once.md step 1).
  const people = Spec.needsPeople(StateLogic.gameOf(view)) || qs.some(Spec.isTrivia);
  const lasts = (view as { castLast?: Record<string, string> }).castLast;
  const cast = people ? view.castaways.map((c) => ({ id: c.id, name: c.name, ...(c.goesBy ? { goesBy: c.goesBy } : {}), photo: publicMediaSrc(c.photoUrl), ...(lasts?.[c.id] ? { last: lasts[c.id] } : {}) })) : [];
  // Only the groups your copy has anyone on (where they started, or a swap you've seen): a tribe a later swap or the merge made is
  // in the league's list from the moment it's recorded, and its name would say it happened.
  const onAny = new Set(
    [...view.castaways.flatMap((c) => [c.tribeId, c.startTribeId]), ...view.episodes.flatMap((e) => (e.groups ?? []).map((g) => g.tribeId))].filter((t): t is string => !!t)
  );
  const groups = people ? (view.tribes ?? []).filter((t) => onAny.has(t.id)).map((t) => ({ id: t.id, name: t.name, photo: null })) : [];
  // ...and on a season played in pairs (F3 part 2), every pair offered at a lock you've reached: going into the episode after the
  // last one you've seen, at most.
  const seenUpTo = (h.mark ?? Number.POSITIVE_INFINITY) + 1;
  for (const [n, fg] of facts.formatGroups ?? []) {
    if (n > seenUpTo) continue;
    for (const g of fg.offered) if (!groups.some((x) => x.id === g.id)) groups.push({ id: g.id, name: g.name, photo: null });
  }
  const said = await words;
  return {
    leagueId: h.game.leagueId,
    episode,
    // (Once you've seen what came of it, it's asked as what happened: "Who won the Elimination?".)
    questions: out.map((q) => ({ ...q, ask: askedOfOne(q.verdict && q.verdict.state !== "waiting" ? askThen({ ...q, own: !!qs.find((x) => x.id === q.id)?.own }) : q.ask, q.asked === "once" ? null : q.episode, said) })),
    points,
    bank: bank ? bankView(bank, points, held, covered, stored, graded.earned, me, StateLogic.SpoilerLogic.latestWithResults(view), episode) : null,
    covered: bank?.bonus ? Object.fromEntries(graded.earned.get(`${Spec.BONUS_LINE}|${episode}`) ?? []) : null,
    cast,
    groups,
    mark: h.mark,
    untilWatching,
    out: StateLogic.KnockoutLogic.outOf(view, me),
    done: seatDone(view, me),
    ...(h.state.players.some((p) => p.id === me && p.came) ? { came: true as const } : {}),
    // Step C2 part 4c: a draft's own questions, where its knockouts or head to head ended it.
    ended: r.walk || r.lines ? endedAt(view) : null,
    coop: r.walk?.coop ?? null,
    ...said,
  };
}

/** A bank as you've seen it (round e3b): your balance (your points: the start, each settled stake won or lost), what's on the line (the
 *  bank's own chips at risk: each episode's stakes still to settle for you, less what its bonus bets cover; heldStakes, the wallet's
 *  exposure), what's left to stake, and each episode through the last you've seen settle, its stakes and what they did (the graded
 *  windows' lines: a stake's win or loss, a ticket's, what the bonus bets covered), the bank after it. With bonus bets (the user,
 *  2026-12-11), `episode`'s (the one the open bets are for): what's saved there, the bonus bets that leaves, what it draws from the
 *  bank and the most it may. Pure. */
export function bankView(bank: { start: number; bonus?: number; most?: number | null; one?: number | null }, balance: number, held: Map<string, number>, covered: Map<number, number>, rows: AnswerRow[], earned: Map<string, Map<string, number>>, me: string, through: number, episode: number | null = null): BankView {
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const terms = Wallet.terms(bank);
  const epOf = (key: string) => {
    const n = Number(key.slice(key.lastIndexOf("|") + 1));
    return Number.isInteger(n) && n >= 1 ? n : null;
  };
  // Your stakes still to settle, by episode (null: a call made once, the bank's whole).
  // Each stake's bonus share too: held to the most bonus bets on one bet (terms.one), the rest of a bet is the bank's.
  const heldBy = new Map<number | null, number>();
  const shareBy = new Map<number | null, number>();
  for (const [key, n] of held) {
    heldBy.set(epOf(key), (heldBy.get(epOf(key)) ?? 0) + n);
    shareBy.set(epOf(key), (shareBy.get(epOf(key)) ?? 0) + Wallet.share(n, terms));
  }
  const risk = (ep: number | null) => (ep === null ? (heldBy.get(null) ?? 0) : Wallet.exposure(heldBy.get(ep) ?? 0, terms, covered.get(ep) ?? 0, shareBy.get(ep) ?? 0));
  const onLine = [...heldBy.keys()].reduce((t: number, ep) => t + risk(ep), 0);
  const staked = new Map<number, number>();
  const used = new Map<number, number>();
  for (const a of rows) {
    const stake = a.answer && typeof a.answer === "object" ? (a.answer as { stake?: unknown }).stake : undefined;
    if (a.playerId === me && Number.isInteger(stake) && (stake as number) > 0) {
      staked.set(a.episode, (staked.get(a.episode) ?? 0) + (stake as number));
      used.set(a.episode, (used.get(a.episode) ?? 0) + Wallet.share(stake as number, terms));
    }
  }
  const net = new Map<number, number>();
  for (const [key, by] of earned) {
    const ep = Number(key.slice(key.lastIndexOf("|") + 1));
    const n = by.get(me);
    if (Number.isInteger(ep) && typeof n === "number") net.set(ep, (net.get(ep) ?? 0) + n);
  }
  const nights: BankView["nights"] = [];
  let after = terms.start;
  for (let ep = 1; ep <= through; ep++) {
    after += net.get(ep) ?? 0;
    const st = staked.get(ep) ?? 0;
    nights.push({ episode: ep, staked: st, net: r1(net.get(ep) ?? 0), covered: r1(covered.get(ep) ?? 0), lapsed: Math.max(0, terms.bonus - (used.get(ep) ?? 0)), after: r1(after) });
  }
  // The episode the open bets are for: what's down there, and what its bets may draw from the bank in all (the wallet's room with
  // none of them down: its bank part).
  const here = episode != null && episode >= 1 ? (heldBy.get(episode) ?? 0) : 0;
  const hereShare = episode != null && episode >= 1 ? (shareBy.get(episode) ?? 0) : 0;
  const others = [...heldBy].filter(([ep]) => ep !== episode).map(([ep, n]) => ({ period: ep, staked: n, share: shareBy.get(ep) ?? 0, covered: ep === null ? 0 : (covered.get(ep) ?? 0) }));
  const parts = episode != null && episode >= 1 ? Wallet.roomParts({ terms, balance, period: episode, periods: others }) : null;
  return {
    start: terms.start,
    balance: r1(balance),
    onLine: r1(onLine),
    left: Math.max(0, r1(balance - onLine)),
    bonus: terms.bonus ? { each: terms.bonus, episode: episode != null && episode >= 1 ? episode : null, staked: here, left: Math.max(0, terms.bonus - hereShare), one: terms.one } : null,
    most: terms.most,
    room: parts ? Math.max(0, parts.bank) : 0,
    fromBank: episode != null && episode >= 1 ? r1(Wallet.exposure(here, terms, 0, hereShare)) : 0,
    nights,
  };
}

/** The season's word for an episode: a slate's its cadence's ("Week"), else its show's ("Episode", "Game"; show-space.ts the same). */
async function episodeWord(seasonId: string): Promise<string> {
  const { rows } = await ask(
    pool,
    "SELECT s.episode_term, (SELECT x.cadence FROM sports_slates x WHERE x.season_id = ss.id LIMIT 1) AS cadence FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1",
    [seasonId]
  );
  return cadenceWord(rows[0]?.cadence) ?? showWords({ episode: rows[0]?.episode_term ?? null }).episode;
}

/** The moment an answer on a part of a game is held to, and whether it came late, and counts. Behind live, where they say they are, unless a phone
 *  of theirs has had the game live since the part began (BACKLOG 726: from somebody live on a laptop, a call long closed isn't taken on their
 *  word). Live, or with no clock of their own kept on the game, the part's shut by when its first play had reached this server, and by
 *  whether they'd been told, or had no signal (lib/sports/late.ts). */
async function partMoment(userId: string, seasonId: string, leagueId: string, state: LeagueState, body: { at?: unknown; live?: unknown; stopped?: unknown; tapped?: unknown }, now: Date): Promise<{ at: Date; late: boolean }> {
  const episode = StateLogic.startEpisode(state) ?? 1;
  const seen = await seenTo(userId, { seasonId, episode });
  const said = Math.max(moveMoment(body.at, now.getTime()), seen);
  const as = (at: number | Date, late = false) => ({ at: new Date(at), late });
  const lock = Date.parse((state.episodes.find((e) => e.number === episode) as { partLock?: string | null } | undefined)?.partLock ?? "");
  // Not begun.
  if (!Number.isFinite(lock)) return as(said);
  const { rows } = await pool.query<{ event_id: string }>("SELECT event_id FROM season_events WHERE season_id = $1 AND episode = $2 AND provider = 'espn' LIMIT 1", [seasonId, episode]);
  const event = rows[0]?.event_id;
  if (!event) return as(said);
  const live = body.live === true || !(await momentsOn(userId, [event])).has(event);
  // Begun at their own moment already, or by the time live had told them.
  if (live ? seen >= lock : said >= lock) return as(live ? now : said);
  const [had, heard] = [hadAt(event, lock), toldTill(userId, event)];
  // (Set there with no signal, it's their word alone: judged as a late one.)
  const stopped = !live && body.stopped === true;
  if (!live && !stopped) return as(toldFirst(had, heard, now.getTime()) ? now : said);
  // (Over, its plays are kept and nobody's read them here: they reached people within a minute or so.)
  const { rows: lates } = await pool.query("SELECT count(*)::int AS n FROM game_answers WHERE answered_by = $1 AND league_id <> $2 AND late_at > now() - interval '12 hours'", [userId, leagueId]);
  const came = cameIn({ closed: had ?? lock + 60_000, stopped, tapped: tapOf(body.tapped, now.getTime()), heard, now: now.getTime(), lates: lates[0].n });
  if (came === "long" || came === "lots") throw new HttpError(409, lateWords(came));
  return came === "closed" ? as(now) : as(lock - 1, came === "late");
}

/** Answer, change or take back your answers before each question locks. */
export function answerQuestions(user: SessionUser, seasonId: string, leagueId: unknown, body: { episode?: unknown; answers?: unknown; at?: unknown; live?: unknown; stopped?: unknown; tapped?: unknown }, now = new Date(), sports?: string | null, also?: Also): Promise<GameQuestions> {
  // Its reads shared, up to the answer being written (request-once.ts `wrote`).
  return inRequest(async () => {
    const words = isUuid(seasonId) ? sheetWords(seasonId, sports) : undefined;
    let beside: Promise<void> | undefined;
    const r = await answerAt(user, seasonId, leagueId, body, now, true, (given) => {
      beside = also?.(given);
      beside?.catch(() => {}); // (waited for below)
    });
    const [said] = await Promise.all([readQuestions(r!, undefined, sports, words), beside]);
    return said;
  });
}
/** What else an answer does once it's in (the same pick, in your other games that ask it), beside the read that's handed back. `given`: the questions answered. */
export type Also = (given: Question[]) => Promise<void> | undefined;

/** The same, for whoever says it their own way (a call: sports/calls.ts): the answers written, and nothing read back. */
export const answerOnly = (user: SessionUser, seasonId: string, leagueId: unknown, body: { episode?: unknown; answers?: unknown; at?: unknown; live?: unknown; stopped?: unknown; tapped?: unknown }, now = new Date()): Promise<void> =>
  inRequest(async () => void (await answerAt(user, seasonId, leagueId, body, now, false)));

/** When a pick closed as it was on its way (a week's, one game's, an episode's), and was tapped before that with no signal: the moment it's judged by;
 *  null for one that's in time as it comes, or stays refused. */
async function cameBehind(userId: string, r: Read, body: { episode?: unknown; answers?: unknown } & Tap): Promise<number | null> {
  const now = r.now.getTime();
  const tapped = tapOf(body.tapped, now);
  if (tapped === null || now - tapped < 1_000 || !body.answers || typeof body.answers !== "object") return null;
  const then = { ...r, now: new Date(Math.max(tapped, now - LATE_MS)) };
  const refused = (x: Read, q: Question, ep: number, value: unknown) => {
    if (isClosed(x, q, ep)) return true;
    try {
      if (q.each === "game") keepStarted(x, q, ep, value);
      return false;
    } catch {
      return true;
    }
  };
  const shut = Object.entries(body.answers as Record<string, unknown>).some(([id, value]) => {
    const q = questionsOf(r.h.state).find((x) => x.id === id);
    if (!q) return false;
    const ep = q.asked === "once" ? 0 : (windowFor(then, q, weekOf(then)) ?? 0);
    return refused(r, q, ep, value) && !refused(then, q, ep, value);
  });
  return shut ? lateMoment(userId, body, now) : null;
}

/** The answers written, and the game's questions read again with them (`back`). */
async function answerAt(user: SessionUser, seasonId: string, leagueId: unknown, body: { episode?: unknown; answers?: unknown; at?: unknown; live?: unknown; stopped?: unknown; tapped?: unknown }, now: Date, back = true, written?: (given: Question[]) => void): Promise<Awaited<ReturnType<typeof readOf>> | null> {
  const read = await readOf(user, seasonId, leagueId, now);
  // A part of the game (docs/PLAN-make-a-game.md step 1b): answered at the answerer's moment (behind live, their clock's; on their
  // word, never later than now), so its lock (the part's first play: state-logic.js lockAt's partLock) is theirs; never earlier than live
  // had told them by, before they put their clock behind (places.ts seenTo): what had closed to them stays closed.
  const part = !!(StateLogic.gameOf(read.h.state) as { part?: unknown } | null)?.part;
  const held = part ? await partMoment(user.id, seasonId, read.h.game.leagueId, read.h.state, body, now) : null;
  // Any other pick tapped before it closed, with no signal: judged as of the tap, where something it answers has closed since (late-pick.ts).
  const asOf = part ? null : await cameBehind(user.id, read, body);
  const r = held ? { ...read, now: held.at } : asOf !== null ? { ...read, now: new Date(asOf) } : read;
  /** When it was given, so the newer of two from two phones is known (lib/sports/late.ts). */
  const tapped = part || asOf !== null ? tapOf(body.tapped, now.getTime()) : null;
  const { h, view } = r;
  const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  if (!isMap(body.answers)) throw new HttpError(400, "answers must be { question: answer }");
  if (StateLogic.GhostLogic.isCatchingUp(h.state, h.playerId) && !StateLogic.AnswerLogic.ownWeek(h.state, h.playerId) && !StateLogic.GhostLogic.kicksOff(h.state)) throw new HttpError(409, "Catch up first: questions open once you're on the live episode");
  // Step A11 part 2b: someone out answers nothing after their last episode in, and nobody answers past where the game ended early
  // (a race won, one left), nor about the whole game then, as the league stands (h.state carries its walk over every answer:
  // season-games.ts gamesHere). An episode up to it can still be answered while it's open for you (a late lock): your answer
  // there is what decides it.
  // Step A11 part 4b: head to head's end is its final's episode, known from the start (`ends`); it has ended once that's played,
  // or the season ended before it (`ended`).
  const ends = StateLogic.KnockoutLogic.endsAt(h.state);
  const ended = endedAt(h.state);
  const limit = ended ?? ends;
  const endWords = ended !== null ? `This game ended with Episode ${ended}` : `This game ends with Episode ${ends}`;
  const outAt = StateLogic.KnockoutLogic.outOf(h.state, h.playerId);
  const qs = questionsOf(h.state);
  const thisWeek = weekOf(r);
  const mark = h.mark ?? Number.POSITIVE_INFINITY;
  // How many of the game's episodes have started (A9: when an answer is made, for a call whose points shrink).
  const late = startedNow(r);
  // Your points as they stand for you and your stakes on the line, for a wager of any of them (A9), read once when one is staked;
  // `staking`, the stakes this answer sends.
  let room: { points: number; held: Map<string, number>; covered: Map<number, number> } | null = null;
  const staking = new Map<string, number>();
  // Step C6: beside a bank every stake is drawn from it; a stake this answer takes back or makes smaller frees what it held, wherever it comes in it: each one's checked
  // against all of them as they'll be, so chips moved from one question to another go in whichever order.
  const bank = bankOf(h.state);
  for (const [key, value] of Object.entries(body.answers)) {
    const q = qs.find((x) => x.id === key);
    if (!q || !Spec.drawsOnBank(q, bank)) continue;
    const stake = value === null ? 0 : (value as { stake?: unknown } | undefined)?.stake;
    const at = q.asked === "once" ? 0 : windowFor(r, q, thisWeek);
    if (at !== null && Number.isInteger(stake) && (stake as number) >= 0) staking.set(`${q.id}|${at}`, stake as number);
  }
  const writes: { q: Question; ep: number; value: unknown }[] = [];
  // Step C6 part 2: whether a ticket of yours at a window puts question `id` on it (this answer's ticket, else the one stored).
  const ticketOn = (id: string, ep: number) =>
    qs.some((t) => {
      if (!Spec.isTicket(t)) return false;
      const said = body.answers as Record<string, unknown>;
      const given = Object.prototype.hasOwnProperty.call(said, t.id)
        ? said[t.id]
        : r.rows.find((a) => a.playerId === h.playerId && a.question === t.id && a.episode === ep)?.answer;
      const legs = (given as { legs?: unknown } | null | undefined)?.legs;
      return Array.isArray(legs) && legs.includes(id);
    });
  for (const [key, said] of Object.entries(body.answers)) {
    let value = said;
    const q = qs.find((x) => x.id === key);
    if (!q) throw new HttpError(400, `"${key}" isn't one of this game's questions`);
    if (q.films) throw new HttpError(409, "Nobody picks in this one: they’re dealt");
    let ep = 0;
    // A call on a part of a game, said again with its first answer lost on the way (docs/PLAN-lost-signal.md): it's in already, though the
    // call has closed since, or been settled.
    const had = part && value !== null ? r.rows.find((a) => a.playerId === h.playerId && a.question === q.id) : undefined;
    if (had && JSON.stringify(had.answer) === JSON.stringify(value) && (ended !== null || isClosed(r, q, had.episode))) continue;
    // The same of any other pick: in already, and closed since.
    if (!part && body.tapped !== undefined && value !== null) {
      const at = q.asked === "once" ? 0 : Number(body.episode ?? thisWeek);
      const kept = r.rows.find((a) => a.playerId === h.playerId && a.question === q.id && a.episode === at);
      if (kept && JSON.stringify(kept.answer) === JSON.stringify(value) && isClosed(r, q, at)) continue;
    }
    if (q.asked !== "once") {
      // Its window this week (A7): an episode named is this week's, or the one its window opens at.
      const at = windowFor(r, q, thisWeek);
      const asked = body.episode === undefined || body.episode === null ? thisWeek : Number(body.episode);
      // Step A11 part 2b: the episode it's for, as said (none this week: the game ended, as far as you've seen).
      const named = asked ?? at;
      if (limit !== null && (named === null ? ended !== null : named > limit)) throw new HttpError(409, endWords);
      if (outAt !== null && (named === null || named > outAt)) throw new HttpError(409, "You’re out of this game");
      if (thisWeek === null || at === null || (asked !== thisWeek && asked !== at)) throw new HttpError(409, thisWeek === null || at === null ? "There's nothing to answer for yet" : `Answers are open for Episode ${thisWeek}`);
      ep = at;
    }
    if (limit !== null && ((q.asked === "once" && ended !== null) || ep > limit)) throw new HttpError(409, endWords);
    if (outAt !== null && (q.asked === "once" || ep > outAt)) throw new HttpError(409, "You’re out of this game");
    const later = isClosed(r, q, ep) ? null : opensLater(r, q);
    if (later !== null) throw new HttpError(409, `"${q.ask}" opens once you've seen Episode ${later}`);
    if (isClosed(r, q, ep)) {
      const { at } = closing(r, q, ep);
      // A part of a game (a call on the next drive, the 2nd half's pool) closes as its part begins, not at an episode's start.
      const part = !!(r.h.state.settings as { gamePart?: unknown } | undefined)?.gamePart;
      // A sport's game closes at its start in the sport's word ("closed at puck drop"), never an episode's (the NHL live test: Pick a
      // few said "closed when Episode 1 started", the over/under "Episode 38").
      const sport = at === null || part ? null : await sportLeagueOf(seasonId);
      const late = part ? null : tooLate(body.tapped, now.getTime());
      if (late) throw new HttpError(409, late);
      throw new HttpError(409, part ? `"${q.ask}" closed: it's under way` : at === null ? `"${q.ask}" is closed` : sport ? `"${q.ask}" closed at ${startWord(sport)}` : `"${q.ask}" closed when Episode ${at} started`);
    }
    // L3 part 3b: an over/under on the game's own line, its line kept as it opens; none out yet, nothing to answer.
    await openLines(r, q, ep);
    if (q.line === Spec.LINE_GAME && q.each !== "game" && value !== null && keptLine(r.facts, q, ep, "") === null) throw new HttpError(409, "The line isn't out yet: you can answer once it is");
    // L3 part 2f part 2: a question about each game, each started game's pick kept as it was.
    if (q.each === "game") value = keepStarted(r, q, ep, value);
    // A ballot at their own pace: an award they've been told who won keeps the pick it had.
    if (Spec.isSee(q) && q.awards === true && StateLogic.GhostLogic.ownPace(h.state)) value = keepTold(value, r.rows.find((a) => a.playerId === h.playerId && a.question === q.id && a.episode === ep)?.answer, await toldTo(user.id, seasonId, h.mark));
    if (value !== null) {
      // Step C7 part 2: a line of a card the bot chooses waits for its card (its moment isn't known till then).
      if (Spec.cardWaiting(q, ep, r.facts.cardChoices?.get(ep))) {
        const host = StateLogic.HostLogic.of(h.state);
        throw new HttpError(409, host ? hostNotOut(StateLogic.HostLogic.closesAt(h.state, ep) === null ? null : host.closes) : CARD_NOT_OUT);
      }
      // Step A14 part 6: a host who sits their own card out.
      if (Spec.isCardLine(q) && StateLogic.HostLogic.sitsOut(h.state, ep, h.playerId)) throw new HttpError(409, HOST_SITS_OUT);
      const seen = needsSeen(r, q, ep);
      if (seen !== null && mark < seen) throw new HttpError(403, Spec.isTrivia(q) ? `See Episode ${seen} first: the round is about it` : Spec.isSee(q) ? `See Episode ${seen} first` : `See Episode ${seen} first: it says who's still in`);
      // Who it can name (still in, your team, a group); for a pairs question, each pair's "index:id" (A8); a trivia round (A13), each
      // of its questions' "id:option".
      const faces = fromFacts(q)
        ? await factFaces(h.state, q, ep, r.facts)
        : q.answer === "pairs"
          ? new Set(pairsOf(h.state, q).flatMap((p) => p.ids.map((id) => `${p.key}:${id}`)))
          : namesSomeone(q)
            ? new Set(facesFor(view, q, h.playerId, r.facts.formatGroups?.get(ep), ep).map((f) => f.id))
            : null;
      // Round e3b: the stake's most and what it's made of (bonus bets, the bank), so one over it is told which limit it hit.
      let most: Spec.StakeParts | undefined;
      if (Spec.drawsOnBank(q, bank)) {
        room ??= await stakeRoom(r);
        most = Spec.stakeParts(room.points, room.held, `${q.id}|${ep}`, staking, bank, room.covered);
        // Behind on a bank with bonus bets (lane 5's choice 5, release 1): while a bet of the episode waits on one you haven't seen,
        // your stakes come from your bonus bets only, as the page's bet sheet holds them; the bank waits until you've caught up.
        const waitOn = questionsOf(h.state).filter((x) => x.asked !== "once" && Spec.drawsOnBank(x, bank)).map((x) => needsSeen(r, x, ep)).find((s): s is number => s !== null && mark < s) ?? null;
        const stake = value && typeof value === "object" && !Array.isArray(value) ? Number((value as { stake?: unknown }).stake) || 0 : 0;
        const held = bankBehindProblem({ bonus: Wallet.terms(bank).bonus ?? 0, stake, bonusRoom: most.bonus, waitOn, ticket: Spec.isTicket(q) });
        if (held) throw new HttpError(409, held);
      }
      const problem = Spec.answerProblem(q, value, faces, most);
      if (problem) throw new HttpError(400, problem);
      // Step C6 part 2: a ticket's legs are your own answers there (stored, or given with it), never one taken back with it.
      if (Spec.isTicket(q)) {
        const mine = new Set(r.rows.filter((a) => a.playerId === h.playerId && a.episode === ep).map((a) => a.question));
        for (const [k, v] of Object.entries(body.answers)) {
          if (v === null) mine.delete(k);
          else mine.add(k);
        }
        const blank = (value as { legs: string[] }).legs.filter((id) => !mine.has(id));
        if (blank.length) throw new HttpError(400, `Answer ${blank.map((id) => `"${qs.find((x) => x.id === id)?.ask ?? id}"`).join(" and ")} first: a ticket's legs are your own answers`);
      }
      // A13: a trivia question you've played in the trivia sheet, where you saw its answer: yours here can't be given or changed after
      // it, and what you'd said before stands (kept when this answer leaves it out).
      if (Spec.isTrivia(q)) {
        const given = value as Record<string, string>;
        const before = triviaBefore(r, q, ep);
        const sheet = await playedOf(r, user.id, ep, [...new Set([...Object.keys(given), ...Object.keys(before)])]);
        if (Object.keys(given).some((id) => sheet.has(id) && before[id] !== given[id])) throw new HttpError(409, "You've played that one in trivia, where you saw its answer: it can't be answered here now");
        const inRound = new Set(roundKey(r, ep).map((t) => t.id));
        for (const id of sheet) if (id in before && !(id in given) && inRound.has(id)) given[id] = before[id] as string;
      }
    } else if (ticketOn(q.id, ep)) {
      // Step C6 part 2: a leg a ticket of yours stands on (stored, or given with this answer) isn't taken back while it does.
      throw new HttpError(409, `Your ticket stands on "${q.ask}": take it off your ticket first`);
    } else if (Spec.isTrivia(q)) {
      // A13: nor taken back once one of its questions has been played in the trivia sheet.
      const before = triviaBefore(r, q, ep);
      if ((await playedOf(r, user.id, ep, Object.keys(before))).size) throw new HttpError(409, "You've played some of it in trivia, where you saw the answers: it can't be taken back now");
    } else if (q.shrink && late > 0) {
      // Taken back and given again would start it over: once the game's on, a shrinking call is changed, never taken back.
      throw new HttpError(409, `"${q.ask}" can be changed but not taken back once the game is on`);
    }
    const one = Spec.NAMES.includes(q.answer) && !q.each && Array.isArray(value) && (q.pick ?? 1) === 1;
    writes.push({ q, ep, value: one ? (value as unknown[])[0] : value });
  }
  const stateWrites = writes.filter((w) => inState(h.state, w.q));
  if (stateWrites.length) {
    await withLeagueLock(h.game.leagueId, (s) => {
      for (const w of stateWrites) {
        // The lock again, under the league's own lock (the stamped state).
        if (StateLogic.AnswerLogic.closed(s, w.q, 0, { now: now.getTime(), finale: r.finale?.number ?? null, airAt: r.finale ? startsAt(r, r.finale.number) : null })) throw new HttpError(409, `"${w.q.ask}" is closed`);
        if (w.q.id === "winner") StateLogic.setFinaleWinnerPick(s, h.playerId, (w.value as string | null) ?? null);
        else {
          const list = Array.isArray(w.value) ? (w.value as string[]) : w.value ? [w.value as string] : [];
          for (let i = 0; i < 3; i++) StateLogic.setFinalePick(s, h.playerId, i, null);
          list.forEach((id, i) => StateLogic.setFinalePick(s, h.playerId, i, id));
        }
      }
    });
  }
  // A game of questions' answers, all or none, the lock checked again at the moment they're written.
  const rows = writes.filter((x) => !inState(h.state, x.q));
  if (rows.length) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Your bets on two phones at once: one after the other, the second checked again beside what the first put down.
      const bets = room ? rows.filter((w) => w.value !== null && Spec.drawsOnBank(w.q, bank)) : [];
      if (room && bets.length) {
        await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`bets:${h.game.leagueId}:${h.playerId}`]);
        const { rows: down } = await client.query("SELECT question, episode, answer FROM game_answers WHERE league_id = $1 AND player_id = $2", [h.game.leagueId, h.playerId]);
        const held = heldAfter(room.held, r.rows.filter((a) => a.playerId === h.playerId), down as Down[], (id) => qs.some((q) => q.id === id && Spec.drawsOnBank(q, bank)));
        for (const w of bets) {
          const { most } = Spec.stakeParts(room.points, held, `${w.q.id}|${w.ep}`, staking, bank, room.covered);
          if ((w.value as { stake: number }).stake > most) throw new HttpError(409, "That's more than you have left now. Look at your bets again");
        }
      }
      for (const w of rows) {
        if (w.value === null) {
          await client.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2 AND question = $3 AND episode = $4", [h.game.leagueId, h.playerId, w.q.id, w.ep]);
          continue;
        }
        // When it was made (A9): a first answer once the game's on counts as a change (sealing it early is the point), and so does
        // each change after, which makes it as late as now; the same answer again doesn't.
        await client.query(
          `INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes, late_at, updated_at) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, CASE WHEN $7 > 0 THEN 1 ELSE 0 END, CASE WHEN $8 THEN now() END, COALESCE(to_timestamp($9::float8 / 1000), now()))
           ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET
             changes = game_answers.changes + CASE WHEN game_answers.answer IS DISTINCT FROM EXCLUDED.answer AND EXCLUDED.late > 0 THEN 1 ELSE 0 END,
             late = CASE WHEN game_answers.answer IS DISTINCT FROM EXCLUDED.answer THEN EXCLUDED.late ELSE game_answers.late END,
             guessed = false, answer = EXCLUDED.answer, answered_by = EXCLUDED.answered_by, late_at = EXCLUDED.late_at, updated_at = EXCLUDED.updated_at
             WHERE $9::float8 IS NULL OR game_answers.guessed OR game_answers.updated_at <= EXCLUDED.updated_at + interval '2 seconds'`,
          [h.game.leagueId, h.playerId, w.q.id, w.ep, JSON.stringify(w.value), user.id, late, !!held?.late || asOf !== null, tapped]
        );
      }
      const shut = rows.find((w) => isClosed({ ...r, now: part || asOf !== null ? r.now : new Date() }, w.q, w.ep));
      if (shut) throw new HttpError(409, `"${shut.q.ask}" closed as it was answered`);
      // L3 part 2f part 2: and each game's pick of a question about each game, at its own game's start.
      for (const w of rows) if (w.q.each === "game") keepStarted(asOf !== null ? r : { ...r, now: new Date() }, w.q, w.ep, w.value);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }
  wrote("game");
  written?.(writes.map((w) => w.q));
  // Read again with what was written: the state's, or the answers (an answer to an open question settles nothing, so the walk the
  // league carries still holds).
  if (!back) return null;
  return stateWrites.length ? readOf(user, seasonId, leagueId, now) : rows.length ? readFrom({ ...h, answers: undefined }, seasonId, now, undefined, user.id) : r;
}

/**
 * What the data-can-settle rule checks a game's own questions against (game-spec specProblems' ctx, for RosterLogic.setGame):
 * the moments of the rules the game plays by (its couch's own copy, else the season's), by the ids its results record (a
 * built-in's aliases), and who answers each; whether the results say who goes home (a series' and a talk show's don't),
 * whether anyone wins, who settles the show's calls, and its phases.
 */
export async function questionContext(leagueId: string, seasonId: string, told = Infinity): Promise<SpecContext> {
  // A13: and whether the season's research writes the trivia a trivia question is settled by; part 2, what research has returned
  // of each episode fact on the show; A14 part 7, whether the season is linked to TVmaze (an episode's rating).
  const [book, trivia, facts, tvmaze, written, chances] = await Promise.all([leagueBook(leagueId, seasonId, told), triviaWritten(seasonId), factContextForSeason(seasonId), tvmazeLinked(seasonId), fromBook(seasonId), chancesSaid(seasonId)]);
  return { ...contextOf(book), trivia, facts, tvmaze, book: written, ...(chances === undefined ? {} : { chances, works: await worksIn(seasonId) }) };
}

/** The rules a game plays by: the couch's own copy (Make it ours), else the season's rulebook, else its show's format read back
 *  as blocks (with a built-in's aliases): calls.ts seasonBook. `told`: how far whoever it's for has got (known-rules.ts). */
export async function leagueBook(leagueId: string, seasonId: string, told: number): Promise<CallBook> {
  const { rows } = await pool.query("SELECT r.id, r.blocks, r.aliases, COALESCE(r.compiled ? 'told', false) AS sprung FROM rulebooks r JOIN leagues l ON l.rulebook_id = r.id WHERE l.id = $1 AND r.status <> 'archived'", [leagueId]);
  if (!rows[0]?.blocks) return asPlayed(leagueId, await seasonBook(seasonId, told));
  const own = await asKnown({ id: rows[0].id as string, blocks: rows[0].blocks as unknown, compiled: rows[0].sprung ? { told: [] } : null }, told);
  return asPlayed(leagueId, { blocks: own.blocks as RulebookBlocks, aliases: rows[0].aliases });
}

/** A game on a story made with a moment the show's rules don't keep any more reads them whole to its end (formats/story-moments.js); any other's as they are. */
async function asPlayed(leagueId: string, book: CallBook): Promise<CallBook> {
  const gone = goneIds(book.blocks, book.aliases);
  if (!gone.size) return book;
  const { rows } = await pool.query("SELECT 1 FROM leagues l, jsonb_array_elements(CASE WHEN jsonb_typeof(l.state->'settings'->'rulebook'->'data'->'events') = 'array' THEN l.state->'settings'->'rulebook'->'data'->'events' ELSE '[]'::jsonb END) e WHERE l.id = $1 AND e->>'id' = ANY($2::text[]) LIMIT 1", [leagueId, [...gone]]);
  return rows.length ? { ...book, blocks: { ...(book.blocks as RulebookBlocks), everything: true } } : book;
}

/** The rules a game will play by for its questions: a couch's own copy (Make it ours, ours.ts copyOf, already read), else the
 *  season's (as leagueBook says for a game that exists). */
export async function questionBook(seasonId: string, copy: { id: string; blocks: unknown; compiled?: unknown; aliases?: unknown } | null, told: number): Promise<CallBook> {
  return copy?.blocks ? { blocks: (await asKnown(copy, told)).blocks as RulebookBlocks, aliases: copy.aliases as CallBook["aliases"] } : seasonBook(seasonId, told);
}

/** questionContext's ctx from the rules themselves (question-choices.ts, pure). */
export { contextOf };

// ---------- what's due, for the screens (step A4 part 2) ----------

/**
 * A game's sheet as its move: this week's questions you can answer now (open, not behind), how many of them you have, the
 * earliest one's lock, and whether it's a draft's finale predictions. Null when it asks nothing of you now (nothing open, or a
 * game that has no questions). For the Games read (GameView.sheet: Tonight's cards, the dock) and the home's moves.
 */
export async function sheetOf(user: SessionUser, seasonId: string, h: GameHere, now = new Date(), rows?: AnswerRow[]): Promise<SheetMove | null> {
  const qs = questionsOf(h.state);
  if (!qs.length) return null;
  const g = await readQuestions(await readFrom(h, seasonId, now, rows, user.id));
  // Step C2 part 4c: a draft with its own questions has a sheet of them (its finale predictions an extra beside it, never a move).
  return StateLogic.piecesOf(h.state).hasDraftQuestions ? summaryOf(g, false, finaleIds(h.state)) : summaryOf(g, !!StateLogic.finaleOfGame(h.state));
}

/** The home's move for a game already read as gameQuestions reads it (gamesHere's: readied and walked, at the seat's mark), as sheetMoves
 *  makes it: what a card keeps of a sheet (cards.ts homeList's `sheetMove`; home-cards.ts sheetMovesOf serves it). */
export async function homeSheetOf(user: SessionUser, seasonId: string, h: GameHere, now = new Date()): Promise<SheetMove | null> {
  return summaryOf(await readQuestions(await readFrom(h, seasonId, now, undefined, user.id)), false, finaleIds(h.state));
}

/** A draft's finale predictions' ids while they're on (step C2 part 4c: what a draft's sheet of its own questions doesn't count). */
const finaleIds = (state: LeagueState): Set<string> => finaleSkip(finaleOn(state));
const finaleSkip = (on: boolean): Set<string> => new Set(on ? ["top3", "winner"] : []);

/** Answers that are somebody in it, or their group. */
const PERSON_ANSWERS = new Set<string>(["person", "confidence", "group"]);

/** Whether what's picked of a week isn't a week begun on (big-days.ts fewPicked). */
const fewOf = (games: { id: string; league: string | null; startsAt: string | null }[], mine: Record<string, unknown>) => fewPicked(games[0]?.league ?? null, games.length, games.filter((x) => hasPick(mine[x.id])).map((x) => x.startsAt));

/** A read's questions as a move: none once you're out (step A11 part 2b: you answer nothing more). `skip`: the questions it doesn't
 *  count (step C2 part 4c: a draft's finale predictions beside its own questions). */
export function summaryOf(g: GameQuestions, finale: boolean, skip: Set<string> = new Set()): SheetMove | null {
  if (g.out !== null || g.done) return null;
  // Round e3b: a bank's bets are one move, every bet optional (the ticket a way to bet, never owed): due until a stake is placed, set
  // once one is; a bank at zero with nothing on the line has nothing to stake, so nothing is asked. Round e3b: unless a bet can still
  // take a stake (an empty bank with bonus bets still has them to place: the read's own room for each bet says so).
  if (g.bank) {
    if (g.bank.balance <= 0 && g.bank.onLine <= 0 && !g.questions.some((q) => q.status === "open" && (q.stakeRoom ?? 0) > 0)) return null;
    const bets = g.questions.filter((q) => q.status === "open" && q.stakeRoom != null);
    const behindB = g.questions.find((q) => q.status === "behind")?.catchUp ?? null;
    if (!bets.length && behindB === null) return null;
    const staked = bets.reduce((n, q) => n + (q.mine && typeof q.mine === "object" && Number.isInteger((q.mine as { stake?: number }).stake) ? (q.mine as { stake: number }).stake : 0), 0);
    const locks = bets.map((q) => (q.closesAt ? Date.parse(q.closesAt) : Infinity));
    const first = Math.min(...locks, Infinity);
    return { episode: g.episode, of: 1, answered: staked > 0 ? 1 : 0, closesAt: Number.isFinite(first) ? new Date(first).toISOString() : null, behind: behindB, finale, ask: null, points: null, called: null, ...(bets.some((q) => q.late) ? { late: true as const } : {}), bank: { balance: g.bank.balance, staked, ...(g.bank.bonus ? { bonus: g.bank.bonus.each, left: g.bank.bonus.left } : {}) } };
  }
  // Nobody's been announced yet: a question whose answer is one of them can't be answered, so it isn't owed (docs/PLAN-show-library.md).
  const questions = g.questions.filter((q) => !skip.has(q.id) && !(PERSON_ANSWERS.has(q.answer) && !(q.answer === "group" ? g.groups : g.cast).length));
  // A13: a trivia round with nothing you can answer yet (no questions, or every one played in the trivia sheet) asks nothing of you.
  // A14 part 6: nor do the lines of a card you chose and sit out.
  const all = questions.filter((q) => q.status === "open" && !q.card?.sitOut && !(q.trivia && !q.trivia.some((t) => !t.played)) && !(q.see && !q.see.length));
  // C1: a rivalry's side picked, the rest of it is yours to add or not (a margin): never a move (src/lib/sports/rivalry.ts).
  const sided = all.some((q) => q.shown && answered(q.mine));
  const open = sided ? all.filter((q) => q.shown || answered(q.mine)) : all;
  // A question about each game (a week's Pick'em): counted by its games still to pick, each with your pick or not.
  const picks = eachGamePicks(open);
  // Every game left waiting on its line, and nothing picked: nothing to do, and nothing done (an NBA week's over/under asked for 26 picks when
  // the lines were out for three of them: due-check-sports.js, 2026-12-23).
  if (picks && !picks.of && open.every((q) => q.each === "game") && open.some((q) => q.games?.some((x) => x.waits)) && !open.some((q) => answered(q.mine) && Object.keys(q.mine as object).length)) return null;
  // An episode's questions: how many of them, and how many you've said (docs/PLAN-story-games.md).
  const said = (q: QuestionView) => (q.see ?? []).filter((t) => (q.mine as Record<string, unknown> | null)?.[t.id]).length;
  const done = (q: QuestionView) => (q.each === "game" && q.games ? gamePicks(q).picked >= gamePicks(q).of : q.see ? (q.ballot ? said(q) > 0 : said(q) >= q.see.length) : q.pairs?.length ? countPairs(q.pairs, q.mine).picked >= q.pairs.length : answered(q.mine));
  const behind = questions.find((q) => q.status === "behind")?.catchUp ?? null;
  if (!open.length && behind === null) return null;
  const locks = open.map((q) => (q.closesAt ? Date.parse(q.closesAt) : Infinity));
  const first = Math.min(...locks);
  // A week of games (a question about each one, each locking at its start): when its first starts and its last.
  const weekOf = open.flatMap((q) => q.games ?? []).filter((x) => !x.called);
  const starts = weekOf.map((x) => (x.startsAt ? Date.parse(x.startsAt) : NaN)).filter(Number.isFinite);
  const toCome = weekOf.filter((x) => !x.started && x.startsAt).map((x) => Date.parse(x.startsAt!));
  const mineOf = (q: QuestionView) => (q.mine && typeof q.mine === "object" && !Array.isArray(q.mine) ? (q.mine as Record<string, unknown>) : {});
  const unpicked = open.flatMap((q) => (q.each === "game" ? (q.games ?? []).filter((x) => !x.called && !x.started && !x.waits && x.startsAt && !hasPick(mineOf(q)[x.id])).map((x) => Date.parse(x.startsAt!)) : []));
  return {
    episode: g.episode,
    of: open.length,
    answered: open.filter(done).length,
    closesAt: Number.isFinite(first) ? new Date(first).toISOString() : null,
    behind,
    finale,
    ...(open.some((q) => q.late && !done(q)) ? { late: true as const } : {}),
    ask: open.length === 1 ? open[0].ask : null,
    points: open.length === 1 ? open[0].points : null,
    called: open.length === 1 && typeof open[0].mine === "string" ? (g.cast.find((c) => c.id === open[0].mine)?.name ?? null) : null,
    ...(open.length === 1 && open[0].answer === "confidence" ? { rank: true } : {}),
    ...(open.length === 1 && open[0].answer === "trivia" ? { trivia: true, round: open[0].trivia?.length ?? 0 } : {}),
    ...(open.length === 1 && open[0].see ? { see: { of: open[0].see.length, said: said(open[0]), ...(open[0].ballot ? { ballot: true as const } : {}), ...(open[0].films ? { films: true as const } : {}) } } : {}),
    ...(open.length === 1 && open[0].pairs?.length ? { pairs: { of: open[0].pairs.length, picked: countPairs(open[0].pairs, open[0].mine).picked } } : {}),
    ...(open.length && open.every((q) => q.asked === "once") && !finale ? { once: true } : {}),
    ...(starts.length ? { games: { first: new Date(Math.min(...starts)).toISOString(), last: new Date(Math.max(...starts)).toISOString(), next: toCome.length ? new Date(Math.min(...toCome)).toISOString() : null, due: unpicked.length ? new Date(Math.min(...unpicked)).toISOString() : null } } : {}),
    ...(picks ? { picks } : {}),
    // One pick of a week's many, made on that game's own page: that game was all they wanted (sheetMoves). So are Christmas's, picked by themselves. Not for
    // somebody who came for the week's picks (its link, its button). And a night's in a league with games most nights (its season cut by the day): the rest of
    // the night is nobody's to do.
    ...(open.length === 1 && open[0].each === "game" && (g.word === "Day" || (!g.came && fewOf(open[0].games ?? [], mineOf(open[0])))) ? { one: true as const } : {}),
  };
}

/** Whether an answer is in (an empty list is none). */
const answered = (v: unknown) => v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0);

/** A question about each game's games still to pick (not started, not called off, its line out where it's picked on one), and how many of them have your pick (a side,
 *  or { answer } when ranked by how sure). */
function gamePicks(q: QuestionView): { of: number; picked: number } {
  const mine = q.mine && typeof q.mine === "object" && !Array.isArray(q.mine) ? (q.mine as Record<string, unknown>) : {};
  const left = (q.games ?? []).filter((x) => !x.started && !x.called && !x.waits);
  return { of: left.length, picked: left.filter((x) => hasPick(mine[x.id])).length };
}

/** The open questions about each game, their picks added up (null: none of them is). */
function eachGamePicks(open: QuestionView[]): { of: number; picked: number } | null {
  const qs = open.filter((q) => q.each === "game" && q.games);
  if (!qs.length) return null;
  return qs.map(gamePicks).reduce((a, b) => ({ of: a.of + b.of, picked: a.picked + b.picked }));
}

/**
 * Behind on a bank with bonus bets (lane 5's choice 5, the main session's for release 1): while a bet of the episode waits on one you
 * haven't seen (`waitOn`), a stake comes from your bonus bets only (`bonusRoom`: what of them this stake can still take), as the page's
 * bet sheet holds it; past that, refused in the page's own words (questions.tsx BankRows). Null when it stands.
 */
export function bankBehindProblem(o: { bonus: number; stake: number; bonusRoom: number; waitOn: number | null; ticket: boolean }): string | null {
  if (!o.bonus || o.ticket || o.waitOn === null || o.stake <= o.bonusRoom) return null;
  return `Only your free chips until you've seen Ep ${o.waitOn}: your bank waits`;
}

/**
 * Your answers on the reveal of episode `n` (lane 5, C39; lane 8 part 1), graded as you'll have seen it (the sheet read at mark n): each
 * question of that episode you answered, or, with none, your season's calls (asked once) where they stand. A row says what it paid, the
 * rule that decided it or what was right ("Only you", "It was Alexis"), and who else on the couch said the same; a ranking a row for each
 * person who went home, with where the others had them. `news`: the night in the bell's words (sheetNightWords); `note`: whose season call
 * went home tonight, when it isn't yours.
 */
export async function revealAnswers(h: GameHere, seasonId: string, n: number, late: ReadonlyMap<string, unknown> = new Map()): Promise<{ answers: RevealAnswer[]; news: { head: string; cost?: boolean } | null; note: string | null; asked: AskedNight | null }> {
  const r = await readFrom({ ...h, mark: n }, seasonId, new Date(), undefined, h.userOf(h.playerId));
  const read = apart(await readQuestions(r, n));
  // (`late`: who hasn't watched it, by seat. What they said is nobody's to hear yet.)
  const d = late.size ? { ...read, questions: read.questions.map((q) => ({ ...q, people: q.people.filter((p) => p.you || !late.has(p.playerId)) })) } : read;
  const photo = (id: string) => d.cast.find((c) => c.id === id)?.photo ?? null;
  const nameOf = (id: string) => d.cast.find((c) => c.id === id)?.name ?? (d.groups ?? []).find((g) => g.id === id)?.name ?? "";
  // A person by what they go by (cast-name.js), an athlete by surname (only a sport's roster gives last names: BACKLOG 675), a group by
  // its whole name.
  const athletes = d.cast.some((c) => c.last);
  const firstOf = (id: string) => {
    const c = d.cast.find((x) => x.id === id);
    return (c && athletes ? surname(c.name, c.last) : calledOf(c)) || nameOf(id);
  };
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []);
  const ord = (k: number) => `${k}${k % 10 === 1 && k % 100 !== 11 ? "st" : k % 10 === 2 && k % 100 !== 12 ? "nd" : k % 10 === 3 && k % 100 !== 13 ? "rd" : "th"}`;
  const n0 = (x: number) => (Number.isInteger(x) || Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString("en-US");
  const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : (xs[0] ?? ""));
  const pickOf = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) && "answer" in v ? (v as { answer: unknown }).answer : v);
  // Past three others, how sure you were beside them ("3 were surer", "nobody was surer"): eleven places in a row said nothing (part 18).
  const surer = (theirs: { name: string; at: number }[], mine: number) => {
    const n = theirs.filter((x) => x.at < mine);
    return !n.length ? "nobody was surer" : n.length <= 2 ? `${someNamed(n.map((x) => x.name))} ${n.length === 1 ? "was" : "were"} surer` : `${n.length} were surer`;
  };
  const seatOf = (p: QuestionPerson) => ({ id: p.userId ?? p.playerId, name: p.name });
  // How someone left, in words: a finalist by their place, never "went home" (lib/game/exits.ts).
  const leftHow = (id: string) => {
    const c = StateLogic.getCastaway(r.view, id);
    const [how, place] = c ? [finishOf(r.view, c), placeOf(r.view, c)] : [null, null];
    return how === "end" ? "Finished the season" : how === "final" && place ? `Finished ${ord(place)}` : "Went home";
  };
  const paid = (x: number) => (x > 0 ? `+${n0(x)}` : x < 0 ? `−${n0(-x)}` : null);
  const asked = askedNight(d, n, { me: h.playerId, nameOf: (id) => firstOf(id), photoOf: photo, exitOf: (id) => exitNumberIn(r.view, id) });
  const out: RevealAnswer[] = [];
  for (const q of d.questions.filter((x) => x.episode === n && !x.ticket)) {
    const me = q.people.find((p) => p.you);
    if (!me || me.answer == null) continue;
    const v = q.verdict;
    const pick = pickOf(me.answer);
    // (Nobody "said it too" by leaving it to a guess.)
    const others = q.people.filter((p) => !p.you && p.answer != null && !p.guessed);
    const stake = me.answer && typeof me.answer === "object" && "stake" in (me.answer as object) ? Number((me.answer as { stake?: unknown }).stake) || 0 : 0;
    // A ranking: a row for each person who went home, yours and where the others had them.
    if (q.answer === "confidence" && v?.state === "known" && v.right.length) {
      const order = ids(pick);
      const boots = v.right.filter((id) => order.includes(id)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
      // What each paid (the surest worth the most, a point less a place), worked back from what the night earned; when it doesn't come out
      // whole, the night's sum sits on the first.
      const top = boots.length ? (me.earned + boots.reduce((t, id) => t + order.indexOf(id), 0)) / boots.length : 0;
      const adds = Number.isInteger(top) && top >= order.length;
      for (const [i, id] of boots.entries()) {
        const theirs = others.map((p) => ({ name: p.name.split(" ")[0], at: ids(pickOf(p.answer)).indexOf(id) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at);
        const amount = adds ? paid(top - order.indexOf(id)) : i === 0 ? paid(me.earned) : null;
        out.push({ ask: leftHow(id), said: firstOf(id), photo: photo(id), mark: "right", plain: true, payoff: amount ?? "No points", amount, ...(me.guessed ? { guessed: true as const } : {}), rule: [me.guessed ? `${WE_GUESSED}: ${ord(order.indexOf(id) + 1)}` : `Your ${ord(order.indexOf(id) + 1)}`, ...(theirs.length > 3 ? [surer(theirs, order.indexOf(id))] : theirs.map((x) => `${x.name}'s ${ord(x.at + 1)}`))].join(" · ") });
      }
      if (boots.length) continue;
    }
    const first = ids(pick)[0] ?? null;
    const said =
      q.answer === "confidence"
        ? `${me.guessed ? "1st" : "Your 1st"}: ${firstOf(first ?? "")}`
        : q.answer === "yesNo"
          ? pick === "yes" ? "Yes" : "No"
          : q.answer === "person" || q.answer === "group"
            ? ids(pick).map(firstOf).join(" or ")
            : typeof pick === "number" || typeof pick === "string" ? String(pick) : "Answered";
    // A week's picks (lane 6 part 54): how many came true, never "Answered" (week-pick.ts picksRight).
    const week = q.each === "game" ? picksRight(me.answer, r.facts.slate?.get(n)) : null;
    const off = v?.state === "off";
    const mark: RevealAnswer["mark"] = off ? "off" : me.right === true ? "right" : me.right === false ? "wrong" : "open";
    const offWhy = off ? (v as { why?: string }).why ?? "" : "";
    // A count of our own answers that came out level says who with ("A tie: Alexis and Linnea").
    const level = off ? ((v as { tally?: { answer: string; n: number }[] }).tally ?? []) : [];
    const tops = level.filter((x) => x.n === level[0]?.n).map((x) => firstOf(x.answer) || x.answer);
    const offSaid = /^it was a tie/i.test(offWhy) ? (tops.length > 1 ? `Our picks tied: ${and(tops)}` : "A tie") : offWhy.replace(/:\s*it doesn['’]t count either way\.?$/i, "").replace(/\.$/, "") || "It didn't count";
    const payoff = off ? `${offSaid} · no points` : mark === "open" ? "Still to settle" : stake ? (mark === "right" ? `+${n0(me.earned)}` : `−${n0(stake)}`) : me.earned ? `+${n0(me.earned)}` : "No points";
    // Who else had it right, and what was right when yours wasn't.
    const alsoRight = others.filter((p) => p.right === true).map((p) => p.name.split(" ")[0]);
    const rights = rightIds(q, v);
    const was = q.answer === "yesNo" ? (rights[0] === "yes" ? "It happened" : "It didn't happen") : rights.length ? `${q.settle?.by === "players" ? "Most of you said" : "It was"} ${and(rights.map((id) => firstOf(id) || id))}` : null;
    const pot = q.points + (q.jackpot ?? 0);
    const rule = [me.guessed ? WE_GUESSED : null, off
      ? offSaid
      : mark === "open"
        ? "Still to settle"
        : [
            mark === "right"
              ? q.share === "only"
                ? alsoRight.length ? `${rights.length > 1 ? `${alsoRight.length > 1 ? `${alsoRight.length} others were` : `${alsoRight[0]} was`} right too` : `${someNamed(alsoRight)} said it too`}, so it pays nobody` : others.length && !late.size ? "Only you had it" : null
                : q.share === "split"
                  ? alsoRight.length ? `Split with ${someNamed(alsoRight)}` : others.length && !late.size ? "Only you had it" : null
                  : q.settle?.by === "players" ? "Most of you said it" : null
              : was,
            mark === "wrong" && q.share && alsoRight.length ? `${someNamed(alsoRight)} ${q.share === "split" && alsoRight.length > 1 ? "split it" : "took it"}` : null,
            stake && mark === "right" ? `${n0(stake)} on it` : null,
            q.rollover && v?.state === "known" && !alsoRight.length && !late.size && mark !== "right" ? `${n0(pot)} rolls over` : null,
          ].filter(Boolean).join(" · ") || null].filter(Boolean).join(" · ") || null;
    const same = JSON.stringify([...ids(pick)].sort()) + (typeof pick === "number" ? pick : "");
    // (A week's picks are a pick a game: nobody "also said" them for having picked the same week.)
    const also = week ? [] : others.filter((p) => JSON.stringify([...ids(pickOf(p.answer))].sort()) + (typeof pickOf(p.answer) === "number" ? pickOf(p.answer) : "") === same).map(seatOf);
    out.push({
      ask: q.ask,
      said: week ? `${week.right} of ${week.of} right` : said,
      ...(me.guessed ? { guessed: true as const } : {}),
      ...(week ? { short: `${week.right}/${week.of}` } : {}),
      photo: q.answer === "person" || q.answer === "confidence" ? (first ? photo(first) : null) : null,
      mark,
      payoff,
      amount: mark === "open" || mark === "off" ? null : stake && mark === "wrong" ? `−${n0(stake)}` : paid(me.earned),
      ...(rule ? { rule } : {}),
      ...(also.length && q.answer !== "confidence" ? { also } : {}),
    });
  }
  // A ticket (several of your answers in one bet), so the rows add up to the bank's night.
  for (const q of d.questions.filter((x) => x.episode === n && x.ticket)) {
    const me = q.people.find((p) => p.you);
    const bet = me?.answer && typeof me.answer === "object" ? (me.answer as { legs?: string[]; stake?: number }) : null;
    if (!me || !bet?.legs?.length || !bet.stake) continue;
    const legs = bet.legs.map((id) => d.questions.find((x) => x.id === id && x.episode === n)?.people.find((p) => p.you)?.right ?? null);
    const mark = me.right === true ? ("right" as const) : me.right === false ? ("wrong" as const) : ("open" as const);
    const amount = mark === "open" ? null : mark === "right" ? paid(me.earned) : `−${n0(bet.stake)}`;
    out.push({ ask: "Your ticket", said: `${legs.filter((x) => x === true).length} of ${legs.filter((x) => x !== null).length} right`, photo: null, icon: "ticket", mark, payoff: amount ?? "Still to settle", amount, rule: [mark === "wrong" ? null : `${n0(bet.stake)} on it`, legs.some((x) => x === null) && mark !== "open" ? `${legs.filter((x) => x === null).length} didn't count` : null].filter(Boolean).join(" · ") || null });
  }
  const epOf = new Map(r.view.episodes.map((e) => [e.id, e.number]));
  const outAt = new Map(r.view.castaways.filter((c) => c.status !== "active" && c.exitEpisodeId && epOf.has(c.exitEpisodeId)).map((c) => [c.id, epOf.get(c.exitEpisodeId!)!]));
  // The night the show's winner is crowned, a season call's news is whether you had them, never that anyone "is out".
  // (Two can share it: The Traitors' last ones standing.)
  const champions = r.view.castaways.filter((c) => finishOf(r.view, c) === "won");
  const champion = champions[0] ?? null;
  const words = champion && !out.length ? null : sheetNightWords(d, n, outAt, r.facts.slate?.get(n));
  // The finale: the first of yours to leave with no place, never a finalist ("Your 3rd finished 2nd" is its row's).
  const best = out.find((a) => a.plain && a.ask === "Went home");
  const news = words ? { head: best && /^your \S+ went home$/.test(words.head) ? `your ${/^Your (\S+)/.exec(best.rule ?? "")?.[1] ?? "pick"} went home` : words.head, cost: /, is out$/.test(words.head) } : null;
  if (out.length) return { answers: out, news, note: null, asked };
  // Season calls: where each of yours stands once this episode is seen: the winner won, a finalist by their place, never "Out" (lane 8
  // part 1: the finale greyed out the winner you had called).
  const people = d.questions.filter((x) => x.asked === "once" && x.answer === "person");
  const takesWinner = (q: QuestionView) => (q.settle as { take?: string } | undefined)?.take === "winner";
  const stands = (id: string, top: number): { mark: "right" | "wrong" | "open"; line: string } => {
    const c = StateLogic.getCastaway(r.view, id);
    if (!c || c.status === "active") return { mark: "open", line: "Still in" };
    const [how, place] = [finishOf(r.view, c), placeOf(r.view, c)];
    return { mark: how === "won" || (place !== null && place <= top) ? "right" : "wrong", line: how === "won" ? "Won" : how === "end" ? "Finished the season" : how === "final" && place ? `Finished ${ord(place)}` : `Out Ep ${outAt.get(id) ?? "?"}` };
  };
  for (const q of people) {
    const me = q.people.find((p) => p.you);
    const mine = ids(me?.answer ?? q.mine);
    if (!mine.length) continue;
    const top = q.pick ?? 1;
    const amount = me && q.verdict?.state === "known" ? paid(me.earned) : null;
    const also = q.people.filter((p) => !p.you && JSON.stringify([...ids(p.answer)].sort()) === JSON.stringify([...mine].sort())).map(seatOf);
    if (top > 1) {
      const faces = mine.map((id) => ({ name: nameOf(id), photo: photo(id), ...stands(id, top) }));
      out.push({ ask: `Final ${top === 3 ? "three" : top}`, said: and(mine.map(firstOf)), photo: null, mark: faces.every((f) => f.mark === "wrong") ? "wrong" : faces.some((f) => f.mark === "open") ? "open" : "right", payoff: "", amount, faces, ...(also.length ? { also } : {}) });
    } else {
      const at = stands(mine[0], 1);
      out.push({ ask: takesWinner(q) ? "Winner" : q.ask, said: firstOf(mine[0]), photo: photo(mine[0]), mark: at.mark, payoff: at.line, amount, rule: at.line, ...(at.mark === "wrong" ? { out: true } : {}), ...(also.length ? { also } : {}) });
    }
  }
  // Any other call made once, on the night it's settled: what it paid, so the rows add up to the night.
  for (const q of d.questions.filter((x) => x.asked === "once" && x.answer !== "person" && x.verdict?.state === "known")) {
    const me = q.people.find((p) => p.you);
    if (!me || me.answer == null) continue;
    // Who outlasts whom settles a pair at a time all season: tonight's, never the season's so far again each night.
    if (q.answer === "pairs") {
      const night = pairNights(q.pairs ?? [], me.answer, q.verdict, outAt, n).filter((p) => p.night === n);
      if (!night.length) continue;
      const so = countPairs(q.pairs, me.answer, q.verdict);
      const rightOnes = night.filter((p) => p.mine === p.won);
      const after = so.left ? `${so.left} still to go` : `${so.right} of ${so.right + so.wrong} right in all`;
      const only = night.length === 1 ? night[0] : null;
      const paidTonight = paid(rightOnes.length * q.points);
      out.push({
        ask: q.ask,
        ...(only ? {} : { icon: "list" as const }),
        said: only ? firstOf(only.mine) : `${rightOnes.length} of ${night.length} right`,
        photo: only ? photo(only.mine) : null,
        mark: rightOnes.length ? "right" : "wrong",
        payoff: paidTonight ?? "No points",
        amount: paidTonight,
        rule: [only ? (only.mine === only.won ? `Outlasted ${and(only.faces.filter((f) => f.id !== only.won).map((f) => firstOf(f.id)))}` : `${firstOf(only.won)} lasted longer`) : null, after].filter(Boolean).join(" · "),
      });
      continue;
    }
    const order = q.answer === "order" ? ids(me.answer) : null;
    const right = (q.verdict as { right: string[] }).right;
    // What paid: each one in its spot, or within the spots the game allows.
    const exact = order ? order.filter((id, i) => right[i] === id).length : null;
    const paying = order && q.points > 0 && Number.isInteger(me.earned / q.points) && me.earned / q.points <= order.length ? me.earned / q.points : exact;
    const spots = q.within ? `within ${q.within === 1 ? "a spot" : `${q.within} spots`}` : "in the right spot";
    out.push({ ask: q.ask, icon: "list", said: paying !== null ? `${paying} of ${order!.length} ${paying === exact ? "in the right spot" : spots}` : me.right ? "Right" : "Not this time", photo: null, mark: me.earned > 0 ? "right" : "wrong", payoff: paid(me.earned) ?? "No points", amount: paid(me.earned) });
  }
  const gone = people
    .filter((q) => (q.pick ?? 1) <= 1 && takesWinner(q))
    .flatMap((q) => q.people.filter((p) => !p.you).map((p) => ({ who: p.name.split(" ")[0], id: ids(p.answer)[0] })))
    .filter((x) => !champion && x.id && outAt.get(x.id) === n && finishOf(r.view, StateLogic.getCastaway(r.view, x.id)!) === null);
  const open = out.filter((a) => a.mark === "open").length;
  const all: { mark: RevealAnswer["mark"] }[] = out.flatMap((a): { mark: RevealAnswer["mark"] }[] => a.faces ?? [a]);
  const winnerCall = champion ? people.filter(takesWinner).map((q) => q.people.find((p) => p.you)).find((p) => p?.answer != null) : null;
  const standing = champion
    ? winnerCall
      ? { head: winnerCall.right ? `you called ${firstOf(champions.find((c) => ids(winnerCall.answer).includes(c.id))?.id ?? champion.id)} to win` : `${and(champions.map((c) => firstOf(c.id)))} won, you said ${firstOf(ids(winnerCall.answer)[0] ?? "")}` }
      : null
    : open ? { head: all.some((a) => a.mark === "wrong") ? `${all.filter((a) => a.mark !== "wrong").length} of ${all.length} calls still in` : "Your calls all still in" } : null;
  return { answers: out, news: news ?? standing, note: gone.length ? gone.map((x) => `${x.who}'s winner, ${firstOf(x.id!)}, is out`).join(" · ") : null, asked };
}

/** When somebody left, as far as this view has it. */
const exitNumberIn = (view: LeagueState, id: string): number | null => {
  const c = StateLogic.getCastaway(view, id);
  return c && c.status === "eliminated" ? (view.episodes.find((e) => e.id === c.exitEpisodeId)?.number ?? null) : null;
};

/**
 * What a game of questions was asked on episode `n` (or once, where that episode asked nothing of its own), what was right, and what everybody said to it: the reveal's card of it
 * (game/reveal-facts.ts). Everybody's: whoever sends it on leaves out the ones who haven't watched. What can still be changed is only your own (`me`). Null where its questions have
 * answers a face or a word can't say.
 */
export function askedNight(d: GameQuestions, n: number, o: { me: string; nameOf: (id: string) => string; photoOf: (id: string) => string | null; exitOf: (id: string) => number | null }): AskedNight | null {
  // (A split of votes is one answer, a number a finalist: "5-2-1".)
  const ids = (v: unknown) => (Array.isArray(v) ? (v.length && v.every((x) => typeof x === "number") ? [[...v].filter((x) => x > 0).sort((a, b) => b - a).join("-")] : v.filter((x): x is string => typeof x === "string")) : typeof v === "string" ? [v] : typeof v === "number" ? [String(v)] : []);
  const isBet = (v: unknown): v is { answer?: unknown; legs?: string[]; stake?: number; each?: number[] } => !!v && typeof v === "object" && !Array.isArray(v) && ("answer" in v || "legs" in v);
  const tonight = d.questions.filter((q) => q.episode === n);
  const once = tonight.length ? [] : d.questions.filter((q) => q.asked === "once");
  const qs = (tonight.length ? tonight : once.filter((q) => q.answer !== "pairs" && q.answer !== "order"));
  if (qs.some((q) => q.each || ["pairs", "chips", "bracket", "order"].includes(q.answer))) return null;
  const cast: AskedNight["cast"] = {};
  const say = (q: QuestionView, x: string) => {
    const words = q.answer === "yesNo" ? (x === "yes" ? "Yes" : x === "no" ? "No" : x) : q.answer === "overUnder" ? (x === "over" ? "Over" : x === "under" ? "Under" : x) : q.answer === "split" ? x.replace(/-/g, "–") : o.nameOf(x) || x;
    const out = o.exitOf(x);
    cast[x] ??= { name: words, photo: o.photoOf(x), ...(out !== null ? { out } : {}) };
    return x;
  };
  const by: AskedNight["by"] = {};
  const guessed = new Set<string>();
  const put = (p: QuestionPerson, s: FactSaid) => {
    (by[p.playerId] ??= []).push(s);
    if (p.guessed) guessed.add(p.playerId);
  };
  const asks: FactAsk[] = [];
  // Who outlasts whom settles a pair at a time: tonight's, each as the question it was. (A night that settled none shows the ones still to go.)
  for (const q of once.filter((x) => x.answer === "pairs")) {
    const each = q.verdict?.state === "known" ? q.verdict.each : undefined;
    const pairs = (q.pairs ?? []).map((p) => { const v = each?.[p.key]; return { ...p, won: v?.state === "known" ? v.right[0] : undefined }; });
    const settled = pairs.filter((p) => p.won && Math.max(...p.faces.filter((f) => f.id !== p.won).map((f) => o.exitOf(f.id) ?? 0)) === n);
    for (const p of settled.length ? settled : pairs.filter((x) => !x.won && x.faces.every((f) => o.exitOf(f.id) === null))) {
      asks.push({ id: `${q.id}|${p.key}`, ask: `${orWords(p.faces.map((f) => cast[say(q, f.id)].name))}?`, ...(p.won ? { was: [p.won] } : { was: null, once: 1, pair: true as const }) });
      for (const s of q.people) {
        const x = (s.answer as Record<string, unknown> | null)?.[p.key];
        if (typeof x === "string") put(s, { ask: `${q.id}|${p.key}`, ids: [say(q, x)], right: p.won ? x === p.won : null, net: x === p.won ? q.points : 0 });
      }
    }
  }
  // The order they go is one list for the season, paid at its end: tonight's is where each of you had whoever went.
  const order = once.find((q) => q.answer === "order");
  if (order && !qs.length && !asks.length) {
    const out = d.cast.filter((c) => o.exitOf(c.id) === n).map((c) => say(order, c.id));
    const nth = 1 + d.cast.filter((c) => (o.exitOf(c.id) ?? n) < n).length;
    asks.push({ id: order.id, ask: order.ask, was: out, once: order.pick ?? 1, ...(out.length ? { nth } : {}) });
    for (const p of order.people) {
      const l = ids(answerIn(p.answer)), had = out.filter((x) => l.includes(x));
      if (!l.length) continue;
      if (!had.length) put(p, { ask: order.id, ids: [], right: null, net: 0 });
      for (const x of had) put(p, { ask: order.id, ids: [x], right: null, net: 0, at: l.indexOf(x) + 1 });
    }
    return { asks, by, guessed: [...guessed], cast, ranked: order.pick ?? Math.max(1, ...order.people.map((p) => ids(answerIn(p.answer)).length)), covered: {} };
  }
  if (!qs.length && !asks.length) return null;
  const list = qs.find((q) => q.answer === "confidence") ?? null;
  for (const q of qs) {
    const v = q.verdict, off = v?.state === "off";
    const right = rightIds(q, v);
    const take = (q.settle as { by?: string; take?: string } | undefined)?.by === "results" ? (q.settle as { take?: string }).take : undefined;
    // (A line of the game's own card is asked by what it's about: what they're all of is the game's name.)
    asks.push({ id: q.id, ask: q.ticket ? "Both right?" : q.card?.label || q.ask, was: v?.state === "known" ? right.map((x) => say(q, x)) : null, ...(off ? { off: true as const } : {}), ...(q.ticket ? { ticket: true as const } : {}), ...(q.asked === "once" ? { once: q.pick ?? 1, ...(q.answer === "person" && take && ["winner", "top", "placed", "stays"].includes(take) ? { lasts: true as const } : {}), ...(q.status !== "closed" && !q.shown ? { open: true as const } : {}) } : {}) });
    // (Still to close: nobody's but yours is here.)
    const own: QuestionPerson[] = q.status !== "closed" && q.mine != null && !q.people.some((p) => p.you) ? [{ playerId: o.me, userId: null, name: "", you: true, answer: q.mine, right: null, earned: 0 }] : [];
    for (const p of [...own, ...q.people]) {
      // (An award they left on their ballot: whoever it was filled in with, which is what paid or didn't.)
      const left = p.answer == null && p.left ? p.left : null;
      if (p.answer == null && !left) continue;
      if (q.ticket) {
        const a = p.answer as { legs?: string[]; stake?: number };
        if (!a.legs?.length || !a.stake) continue;
        const on = a.legs.map((id) => qs.find((x) => x.id === id)).filter((x): x is QuestionView => !!x);
        const faces = on.flatMap((x) => ids(answerIn(x.people.find((y) => y.playerId === p.playerId)?.answer)).map((y) => say(x, y)));
        put(p, { ask: q.id, ids: faces, right: p.right, net: p.right === null ? 0 : p.right ? p.earned : -a.stake, stake: a.stake, on: a.legs });
        continue;
      }
      const said = left ? [left] : ids(answerIn(p.answer));
      if (!said.length) continue;
      said.forEach((x) => say(q, x));
      if (q.answer === "confidence") {
        for (const x of right.filter((y) => said.includes(y))) put(p, { ask: q.id, ids: [x], right: true, net: 0, at: said.indexOf(x) + 1 });
        if (!right.some((y) => said.includes(y))) put(p, { ask: q.id, ids: [], right: null, net: 0 });
        continue;
      }
      const bet = isBet(p.answer) ? p.answer : null, stake = bet?.stake ?? 0;
      if (bet && stake && said.length > 1) {
        // Two bets on one question: each by itself, and what the right one made is what the two came to, with the other's loss put back.
        const each = Array.isArray(bet.each) && bet.each.length === said.length ? bet.each : said.map(() => stake / said.length);
        const won = said.map((x) => v?.state === "known" && right.includes(x));
        const lost = each.reduce((t, x, i) => t + (won[i] ? 0 : x), 0), on = each.reduce((t, x, i) => t + (won[i] ? x : 0), 0);
        said.forEach((x, i) => put(p, { ask: q.id, ids: [x], right: v?.state === "known" ? won[i] : null, stake: each[i], net: v?.state !== "known" ? 0 : won[i] ? Math.round(((p.earned + lost) * each[i]) / on) : -each[i] }));
        continue;
      }
      put(p, { ask: q.id, ids: said, right: p.right, net: stake && p.right === false ? -stake : p.earned, ...(stake ? { stake } : {}), ...(left ? { left: true as const } : {}) });
    }
  }
  return { asks, by, guessed: [...guessed], cast, ...(list ? { ranked: Math.max(1, ...list.people.map((p) => ids(answerIn(p.answer)).length)) } : {}), ...(qs.length && qs.every((q) => q.wager || q.ticket) ? { staked: true as const } : {}), covered: d.covered ?? {} };
}
const orWords = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} or ${l.at(-1)}` : (l[0] ?? ""));
/** An answer without its stake. */
const answerIn = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) && "answer" in v ? (v as { answer: unknown }).answer : v);

/**
 * A game of questions' night in the bell's words (lane 5, C38), from its sheet as one person has now seen it (their reveal of `seen`):
 * a sheet "3 of 4 right" / "+6 points"; a ranking "your 1st went home" / "+18 points"; a bank "+170" / "Bank 1,217"; season calls only
 * when a call of yours went home that episode ("Jenna, your winner, is out"). Null when there's nothing of yours to say. `outAt`: the
 * episode each person went home in (the league's state), for the season calls. `week`: a sport's games that week, for its picks.
 */
export function sheetNightWords(all: GameQuestions, seen: number, outAt: Map<string, number>, week?: Parameters<typeof picksRight>[1]): { head: string; body: string } | null {
  const d = apart(all);
  const n0 = (x: number) => Math.round(x).toLocaleString("en-US");
  const points = (x: number) => `${x > 0 ? "+" : ""}${n0(x)} ${Math.abs(Math.round(x)) === 1 ? "point" : "points"}`;
  const shortOf = (id: string) => calledOf(d.cast.find((c) => c.id === id));
  const mine = (q: QuestionView) => q.people.find((p) => p.you) ?? null;
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []);
  const ord = (k: number) => `${k}${k % 10 === 1 && k % 100 !== 11 ? "st" : k % 10 === 2 && k % 100 !== 12 ? "nd" : k % 10 === 3 && k % 100 !== 13 ? "rd" : "th"}`;
  if (d.bank) {
    const night = d.bank.nights.find((x) => x.episode === seen);
    if (!night || !night.staked) return null;
    const net = Math.round(night.net);
    return { head: net > 0 ? `+${n0(net)}` : net < 0 ? `−${n0(-net)}` : "you broke even", body: `Bank ${n0(night.after)}` };
  }
  const known = d.questions.filter((q) => q.episode === seen && !q.ticket && mine(q) && q.verdict?.state === "known");
  const rank = known.find((q) => q.answer === "confidence");
  if (rank) {
    const me = mine(rank)!;
    const order = ids(me.answer);
    const right = (rank.verdict as { right?: string[] }).right ?? [];
    const boot = order.find((id) => right.includes(id));
    if (!boot) return null;
    return { head: `your ${ord(order.indexOf(boot) + 1)} went home`, body: me.earned ? points(me.earned) : "No points" };
  }
  if (known.length) {
    // (A week's picks are one question of a game each, counted as its row on the reveal counts them: "6 of 7 right", never "1 of 1".)
    const each = known.map((q) => (q.each === "game" ? picksRight(mine(q)!.answer, week) : { right: mine(q)!.right ? 1 : 0, of: 1 }));
    const [right, of] = [each.reduce((s, x) => s + x.right, 0), each.reduce((s, x) => s + x.of, 0)];
    const got = known.reduce((s, q) => s + (mine(q)!.earned || 0), 0);
    // "2 of 3 right" only where all it asked is settled; else the page's own "2 right" ("2 of 2 right" read as two questions where the
    // sheet asked four: lane 5's end).
    const asked = d.questions.filter((q) => q.episode === seen && !q.ticket).length;
    return { head: known.length === asked ? `${right} of ${of} right` : `${right} right`, body: got ? points(got) : "No points this episode" };
  }
  // Season calls: only a call that went home this episode is news.
  for (const q of d.questions.filter((x) => x.asked === "once" && x.answer === "person" && mine(x))) {
    const picks = ids(mine(q)!.answer);
    const busted = picks.find((id) => outAt.get(id) === seen);
    if (!busted) continue;
    const top = (q.pick ?? 1) > 1;
    const still = picks.filter((id) => !outAt.has(id)).length;
    return top
      ? { head: `${shortOf(busted)}, one of your final ${q.pick === 3 ? "three" : q.pick}, is out`, body: `${still} of ${picks.length} still in` }
      : { head: `${shortOf(busted)}, your winner, is out`, body: "Your other calls still stand" };
  }
  return null;
}

/** A sheet's move in words: a week's picks by its games ("Make your picks (7 games)", "Finish your picks (4 to go)": one move for the
 *  week, never a call a game), else by its questions. The count in brackets is the strip's small line (league-page.tsx MoveStrip).
 *  Lane 5 (C37): the verb and the count ("Answer 4 questions", "Answer 1 more (3 of 4 answered)", "Rank who goes home", "Make your 3
 *  season calls"); a bank's free chips in the small line, never the title, so a Games row never cuts ("Place your bets (100 bonus
 *  bets)"). */
export function sheetMoveText(m: SheetMove): string {
  // With bonus bets (the user, 2026-12-11) the move is theirs to place; the ones still unplaced once some are go beside "Bets placed",
  // never as a second move due.
  if (m.bank?.bonus) {
    const left = m.bank.left ?? Math.max(0, m.bank.bonus - m.bank.staked);
    return m.answered ? `Bets placed${left > 0 ? ` (${left} free chips left)` : ""}` : `Place your bets (${m.bank.bonus} free chips)`;
  }
  if (m.bank) return m.answered ? `Bets placed (${m.bank.staked.toLocaleString("en-US")} on ${m.episode ? `Ep ${m.episode}` : "these"})` : `Place your bets (bank ${m.bank.balance.toLocaleString("en-US")})`;
  if (m.picks && m.of === 1) {
    const left = m.picks.of - m.picks.picked;
    return m.picks.picked ? `Finish your picks (${left} to go)` : `Make your picks (${m.picks.of} ${m.picks.of === 1 ? "game" : "games"})`;
  }
  // One call says itself and what it's worth ("Who wins? · +3": round e3o; Outlast's only move after the draft read "Fill in your sheet").
  if (m.rank && !m.answered) return "Rank who goes home";
  if (m.trivia && !m.answered) return "Play the trivia";
  if (m.see?.films && !m.answered) return "Deal them out";
  if (m.see?.ballot && !m.answered) return "Make your picks";
  if (m.see && !m.answered) return m.see.said ? `Answer ${m.see.of - m.see.said} more (${m.see.said} of ${m.see.of} answered)` : `Answer ${m.see.of} questions`;
  if (m.pairs && !m.answered) return m.pairs.picked ? `Finish your pairs (${m.pairs.of - m.pairs.picked} to go)` : `Say who outlasts whom (${m.pairs.of} ${m.pairs.of === 1 ? "pair" : "pairs"})`;
  if (m.once) return m.answered ? `Make ${m.of - m.answered} more (${m.answered} of ${m.of} made)` : `Make your ${m.of} season ${m.of === 1 ? "call" : "calls"}`;
  if (m.of === 1 && m.ask && !m.answered) return m.points != null ? `${m.ask} · +${m.points}` : m.ask;
  return m.answered ? `Answer ${m.of - m.answered} more (${m.answered} of ${m.of} answered)` : `Answer ${m.of} ${m.of === 1 ? "question" : "questions"}`;
}

/**
 * A game of questions' move on the home (/api/me/home), beside actionItems' (whose league states don't hold the answers): this
 * week's sheet while some of it you could answer now is still blank. A draft's finale predictions are an extra, never a move; its own
 * questions (step C2 part 4c) are a sheet, as a game of questions' are.
 * Step R1 part 2: a game of questions by its pieces (`states`: each game's, as the home read them), never by its stored type.
 */
export function questionMoves(user: SessionUser, games: SheetGame[], states: Map<string, LeagueState>, now = new Date()): Promise<SheetMoveItem[]> {
  const of = (g: SheetGame) => states.get(g.leagueId) as LeagueState;
  return sheetMoves(user, games, { keeps: (g) => !!of(g) && keepsAnswers(of(g)), finale: (g) => finaleOn(of(g)), call: (g) => askedAsCalls(of(g)) }, now);
}

/** Whether a draft's finale predictions are on (what a draft's sheet of its own questions doesn't count). */
export const finaleOn = (state: LeagueState): boolean => !!StateLogic.finaleOfGame(state);
/** Whether a game's questions are a fan's own calls (C4, solo): its move says the call, never a sheet. */
export const askedAsCalls = (state: LeagueState): boolean => ownKindOf({ ask: StateLogic.AnswerLogic.questions(state) }) === "calls";

type SheetGame = { leagueId: string; name: string; seasonId: string | null; archived?: boolean };
type SheetMoveItem = { kind: "questions"; text: string; href: string; leagueId: string; leagueName: string; episode?: number; deadline: string | null; nextLock?: boolean; late?: true; who: "you" };

/** What the home's sheet moves read of a game, each asked only where today's read asked it: whether it keeps answers, then (a sheet's)
 *  whether its finale predictions are on and whether its questions are a fan's own calls. From its state (questionMoves) or its card
 *  (home-cards.ts sheetMovesOf), so both reads make the moves one way (BACKLOG 506). */
export interface SheetRead<G> {
  keeps: (g: G) => boolean;
  finale: (g: G) => boolean;
  call: (g: G) => boolean;
  /** The sheet's move as a card kept it (cards.ts HomeList `sheetMove`, made by homeSheetOf); undefined: read in full. */
  summary?: (g: G) => SheetMove | null | undefined;
}

/** The home's sheet moves, over what each game says of itself (SheetRead). */
export async function sheetMoves<G extends SheetGame>(user: SessionUser, games: G[], read: SheetRead<G>, now = new Date()): Promise<SheetMoveItem[]> {
  const sheets = games.filter((g) => read.keeps(g) && !!g.seasonId && !g.archived);
  // Each read at once: a Prediction Sheet is rare, and these are the home's only per-game reads of answers.
  const reads = await Promise.all(
    sheets.map((g) => {
      const kept = read.summary?.(g);
      if (kept !== undefined) return kept;
      return gameQuestions(user, g.seasonId!, g.leagueId, undefined, now)
        .then((q) => summaryOf(q, false, finaleSkip(read.finale(g))))
        .catch((e) => {
          console.error(`[answers] home move ${g.leagueId}:`, e);
          return null;
        });
    })
  );
  // C4 (solo): a fan's own calls say the call, by the team ("Call the Lions game", its name being "<team> calls"), never a sheet.
  const callOf = (g: G) => {
    if (!read.call(g)) return null;
    const team = /^(.+) calls$/.exec(g.name)?.[1];
    return team ? `Call the ${team} game` : "Make your call";
  };
  const out = [];
  for (const [i, g] of sheets.entries()) {
    const m = reads[i];
    // A week's picks are always there, and a tap on one game is a pick on its sheet (sports/week-picks.ts): it doesn't put the other fifteen on your list.
    if (!m || m.answered >= m.of || m.one) continue;
    const call = callOf(g);
    out.push({
      kind: "questions" as const,
      text: call ? call : sheetMoveText(m),
      href: `/show/${g.seasonId}/tonight`,
      leagueId: g.leagueId,
      leagueName: g.name,
      ...(m.episode !== null ? { episode: m.episode } : {}),
      // A week's picks: the next game's kickoff (its pick locks then), not the week's last (the hub said "Locks Wed" an hour before
      // Sunday's first game: the design check, 2026-12-06); of those, the first you haven't picked (lane 6 part 11).
      ...(m.picks && m.games?.next ? { deadline: m.games.due ?? m.games.next, nextLock: true } : { deadline: m.closesAt }),
      ...(m.late ? { late: true as const } : {}),
      who: "you" as const,
    });
  }
  return out;
}
