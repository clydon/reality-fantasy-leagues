// Types for game-spec/index.js: a game as data (docs/PLAN-start-a-game-gpt.md, "The game spec", step A1). Values marked
// sports are in the schema now and built by the sports branch (VOCAB says which); today's engine plays the rest (questions
// since step A4).
import type { LeagueSettings } from "../types";
import type { FactEntry, FactOutcome } from "../formats/episode-facts.js";

export type PresetId = "outlast" | "weekly-lineup" | "survival-pool" | "weekly-calls" | "weekly-bingo";
export type LeagueTypeId = "classic-draft" | "active-roster" | "pickem" | "weekly-calls" | "weekly-bingo" | "questions" | "stages" | "squares";
/** Who builds a value: today's engine, a later step, the sports branch, or no step yet. */
export type Builder = "now" | "sports" | "later";

/** A start at a phase of the season's rulebook (A3): { phase } while it waits for it, { phase, at } once data says where it
 *  starts (at: the episode it plays from). */
export interface PhaseFrom {
  phase: string;
  at?: number;
}

export interface SpecSpan {
  /** The episode it starts at, or a phase start. A12 part 2: null in a stage a format change starts (each copy's start is where its
   *  change takes effect: the server writes it). */
  from: number | PhaseFrom | null;
  /** Its last episode, or null: the season's end. A12 part 1: before a phase starts ({ phase }; { phase, at } once settled, at its
   *  last episode). */
  to: number | null | PhaseFrom;
}

/** A12 part 1: a stage of a game in stages: its id, its name, and its game (a spec of its own, played as a league of its own). */
export interface SpecStage {
  id: string;
  name: string | null;
  game: GameSpec;
  /** A12 part 2: a later stage a format change starts: the kinds that count (left out: MAJOR), and a copy at every such change. */
  on?: SpecOn;
  /** A12 part 3: a side stage, beside the game's own: a copy for each grouping research is sure held `held` episodes. */
  side?: SpecSide;
  /** A12 part 4a: a stage alongside the game's own, at the same time (two ways of scoring at once). */
  alongside?: true;
  /** A12 part 4b: the season it plays on when it isn't the game's own (never the first stage's): a show's id and a season's number. */
  season?: SpecSeason;
}
/** A12 part 4b: a season a stage plays on: its show's id (a league's settings.showId) and its number. */
export interface SpecSeason {
  show: string;
  number: number;
}
/** A12 part 3: a side stage. */
export interface SpecSide {
  held: number;
}
/** A12 part 2: a stage a format change starts. */
export interface SpecOn {
  change: string[];
  again: boolean;
}
/** A12 part 2: how a game a format change moves takes the change (extras.changes): by itself with an undo, or once the maker says so
 *  (the players' vote: A14), and with the maker's OK, what happens when nobody answers by the stage's first lock. */
export interface SpecChanges {
  ok: "auto" | "maker" | "vote";
  unanswered: "start" | "carry-on";
}
/** A12 part 1: how a game in stages' stages add up: their totals, points for places (`places` [1st, 2nd, ...]), or stages won. */
export interface SpecOverall {
  by: "points" | "places" | "wins";
  places?: number[];
}

export interface SpecPool {
  of: "cast";
  /** null or { stillIn: true }: everyone still in. G3 part 3b, a sport's: teams (ESPN team ids) and positions (the sport's position
   *  group keys), together or not (poolFilter). Later: { group }. */
  where: null | { stillIn?: true; teams?: string[]; positions?: string[]; props?: Record<string, string[]> } | { group: string };
}

export type SpecGet =
  /** A10 part 3: order "draw" deals each team at random when the draft starts (either ownership); across spreads a draft over
   *  the cast's groups as the data has them then. Part 3b: order "auction" (exclusive) sells the cast by sealed bids; a budget
   *  beside any other order is a salary cap, prices from the data. */
  | { by: "draft"; each: number; order: "snake" | "blind" | "draw" | "auction"; own: "exclusive" | "shared"; groups?: GroupSlots; across?: DraftAcross; budget?: DraftBudget; keep?: DraftKeep; needs?: DraftNeed[]; ir?: DraftIr }
  /** A10 part 2's second: a second pick beside the first, open every episode, counting on a night two or more go home (void, or
   *  counts like the first, on a night only one goes). */
  /** A11 part 2: repeat "never", nobody picked twice in the game, and its fallback for a night you've picked everyone still in
   *  (miss: a missed pick; skip: nothing counts that night). */
  /** C5: `each` 1 to MAX_PICKS when the pick scores by what they do (score.by "moments"), a pool's one; repeat "any" (anyone still
   *  in, every episode: a pick scored by moments' default). */
  | { by: "pick"; each: number; repeat: "cycle" | "never" | "any"; second?: { fallback: "void" | "counts" }; fallback?: "miss" | "skip" }
  | { by: "card" }
  | { by: "none" }
  /** sports. L4 part 2: a grid of a team game's two scores' last digits (10 by 10 or 5 by 5), its squares picked (up to `each`)
   *  or dealt at random, the digits drawn at the lock (squaresProblems, sequence/squares.js). */
  | { by: "squares"; grid?: 10 | 5; take?: "pick" | "deal"; each?: number };

export type SpecCount =
  | { start: number; slots?: LineupSlot[]; /** Never more than half of who's left going into an episode (and never fewer than one). */ upTo?: "half" }
  | { all: true }
  | { pick: true }
  /** A9 part 2: best ball, your best n each episode (no lineups); shows and sports. */
  | { best: number; slots?: LineupSlot[] }
  | null;

/** Cast properties (docs/PLAN-cast-properties.md chunk 5): `n` starters whose `of` property counts as one of `values` (a FLEX takes
 *  several): NFL's { label: "QB", of: "position", values: ["QB"], n: 1 }, a show's { of: "department", values: ["Interior"], n: 1 }. */
export interface LineupSlot {
  label?: string;
  of: string;
  values: string[];
  n: number;
}

/** A9 part 2: when a draft's points multiply: one episode, a run of them (to null or left out: the season's end), a phase of
 *  the season (where data says it starts), or its finale (the episode that ends it). An episode in two multiplies by both. */
export type SpecWhen = { times: number } & (
  | { episode: number }
  | { from: number; to?: number | null }
  | { phase: string }
  | { finale: true }
);

/** C3: a multiplier on how a holding joined your team (drafted, any pickup, a replacement for someone gone, a swap for someone
 *  still in), on what each one earns while it's yours: a number, or a list for the Nth (per team or per slot; past the list the
 *  last again, or on by its last step). */
export type SpecJoined = {
  joined: "draft" | "pickup" | "replacement" | "swap";
  times: number | number[];
  per?: "team" | "slot";
  then?: "repeat" | "ratio";
};
/** A14 part 3: a bounty, points that move to you from someone else when one of yours votes out one of theirs. */
export type SpecBounty = { points: number; on?: "votedOut" };
/** A14 part 4: secret roles among the players: `count` seats dealt `name` at random once the game starts, each scoring `points`
 *  whenever someone a seat without it holds goes home (or is voted out), revealed (and its points added) at the end or an episode. */
export type SpecRoles = { count?: number; name?: string; points: number; on?: "out" | "votedOut"; deal?: "random"; reveal?: "end" | number; mates?: boolean };
/** A14 part 5: the top scorer's twist: after each episode's final results its top (or bottom) scorer, by its points or the standings,
 *  chooses one of `of` for the next episode only (every point, or one moment's, times `times`), by `closes` hours before it airs;
 *  nobody chose, the `fallback` ('none' or a twist's id). */
export type SpecTwistOption = { id: string; name: string; times: number; moment?: string };
export type SpecTwist = { of: SpecTwistOption[]; who?: "top" | "bottom"; by?: "episode" | "total"; tie?: "total" | "none"; closes?: number; fallback?: string };
/** C3: one multiplier, keyed by its condition (multipliersOf). */
export type SpecFactor =
  | { on: "captain"; times: number }
  | ({ on: "when" } & SpecWhen)
  | { on: "joined"; joined: SpecJoined["joined"]; times: number | number[]; per?: "team" | "slot"; then?: "repeat" | "ratio" }
  | { on: "legs"; of: string[]; times: number };

/** A team's captain: what their points are times. `rest`: nobody captain two episodes in a row; `from`: the first episode with one, in a game it was put in partway (BACKLOG 1186). */
export interface SpecCaptain { times: number; rest?: true; from?: number }

export type SpecScore =
  /** points: moment id -> points over the rulebook's own; null = its own. A9 part 2: a lineup's captain, one of your starters you
   *  name each episode, whose points multiply by `times`; and when the points multiply (`times`). C3: how a holding joined. */
  /** C5: only (only these moments count) and hits (each moment an objective hit, worth 1: every hit, each objective once per
   *  holding, or once for you; points never weight a hit, they only say which moments count). */
  | { by: "moments"; points: Record<string, number> | null; captain?: SpecCaptain; times?: SpecWhen[]; multiply?: SpecJoined[]; only?: string[] | "card"; hits?: "every" | "pick" | "objective"; bounty?: SpecBounty; roles?: SpecRoles; twist?: SpecTwist }
  /** A9 part 2's reverse: the earlier they go home the more (1, plus 1 for everyone who outlasts them). C3: how a holding joined
   *  (never in reverse), its lines then what each one earns while it's yours. */
  | { by: "place"; reverse?: true; multiply?: SpecJoined[]; bounty?: SpecBounty; roles?: SpecRoles }
  /** A10 part 2: lives (a wrong pick costs one, out at none), a buyback (someone out before `before` is back in from the next
   *  episode with one life, `cost` points off their total, `times` in a game), mulligans (the first n wrong picks forgiven). */
  | { by: "survive"; means: "staysIn" | "scores"; points: number; lives?: number; buyback?: PoolBuyback; mulligans?: number; ways?: string[] }
  /** A9: points per line (1 when it's left out). */
  | { by: "lines"; points?: number }
  /** Only the ask's questions (A4): Weekly Calls (the show's calls), a game of questions. A9's parlays: someone right on every
   *  one of `of` in the same window has their points on them multiplied by `times`. A11 part 2b, a game of questions': lives (a
   *  wrong answer, or none, to a question `livesOn` names, else every one asked each episode about it alone, costs one; out at
   *  none). A11 part 3: co-op (rank.by "coop"), the lives the couch's together, a night costing one unless enough of you saw it
   *  coming (`saves`: one right answer among you, most of those who answered, all of them; COOP's default one). */
  | { by: "answers"; parlays?: SpecParlay[]; lives?: number; livesOn?: string[]; saves?: "one" | "third" | "most" | "all"; bank?: SpecBank }
  /** A12 part 1: a game in stages, scored by its stages (its overall). */
  | { by: "stages" }
  /** sports: the Sport's stat keys -> points */
  /** L1 part 4a: by a sport's stats (statScoreProblems): points each, and its table's points by position group, by place (a
   *  place or a range, "4-10") and by a bout's format (its rounds or sets, "5"). L4 part 1b: `categories` instead of points, the
   *  sport's stat keys whose totals are compared (head to head or roto: categoryProblems, sequence/categories.js). */
  | { by: "stats"; points?: Record<string, number>; byPosition?: Record<string, Record<string, number>>; byPlace?: Record<string, Record<string, number>>; byFormat?: Record<string, Record<string, number>>; categories?: string[]; captain?: SpecCaptain }
  /** L4 part 2: squares', each pay's points to whoever holds the square of the two scores' last digits then; a square nobody holds
   *  pays nobody or rolls on; a period whose end was never read pays on the final, or nobody. */
  | { by: "squares"; pays: SquaresPayAt[]; empty?: "void" | "next"; unread?: "final" | "void" };

/** L4 part 2: a squares pay: at a period's end (its number), halftime or the final score. */
export interface SquaresPayAt {
  at: number | "half" | "final";
  points: number;
}
/** L4 part 2: a squares game, read the one way (squaresParts), its defaults in. */
export interface SquaresParts {
  grid: 10 | 5;
  take: "pick" | "deal";
  each: number | null;
  pays: SquaresPayAt[];
  empty: "void" | "next";
  unread: "final" | "void";
}

/** A9: a parlay of a game of questions' plain questions (2 to 4, asked the same way), its multiplier when all are right. */
export interface SpecParlay {
  of: string[];
  times: number;
}
/** C6, money: a game of questions' bank: everyone starts with `start`, every stake is drawn from it, and with `out` whoever's on
 *  nothing after a night is out. Round e3b (both off when left out): `bonus`, bonus bets every seat gets each episode, that
 *  episode's only (1 to MAX_BONUS; with them `start` may be 0 and `out` is refused); `most`, the most a seat may draw from its
 *  bank in one episode (1 to MAX_BANK); `one`, the most bonus bets one bet may use (below `bonus`; the rest of a bet is the
 *  bank's: the user, 2026-12-12). */
export interface SpecBank {
  start: number;
  out?: boolean;
  bonus?: number;
  most?: number;
  one?: number;
}

export interface SpecRank {
  /** total, streak: today; standing (A10 part 2): last one standing, a pool with lives; worth (A10 part 3c): a stock market's,
   *  cash plus the team at today's prices; coop (A11 part 3): a game of questions the couch plays together against the show, won
   *  or lost by all; matchups (A11 part 4): head to head, a draft's (each episode's points against someone's), with playoffs (L4
   *  brings it to sports). sports: categories, roto. */
  by: "total" | "streak" | "standing" | "worth" | "coop" | "matchups" | "weeks" | "categories" | "roto";
  /** C5, weeks won (rank.by "weeks": each episode's most points wins the week): a week two or more top, each wins it (all, WEEKS'
   *  default), they share one (split), or nobody does (none). */
  ties?: "all" | "split" | "none";
  /** Two level at the end: what their picks made (a pool with lives), or whose picks for the end lasted longest (season guesses). */
  level?: "made" | "lasted";
  /** A11 part 1, beside a draft (part 2b, a game of questions too): a race (the first to `to` points wins, the game ending there)
   *  and players knocked out. */
  race?: { to: number };
  cut?: { at: { every: number } | { episode: number } | { phase: string }; out?: number | "half"; tie?: "keep" | "all"; quiet?: "cut" | "skip" }[];
  /** A11 part 2, beside last one standing: once one or none is left, the game ends there or plays on (a draft's default ends, a
   *  pool's plays); a pool's night everyone left goes out (all out by points, the default; all out sharing the win; all back). */
  oneLeft?: "ends" | "plays";
  allOut?: "points" | "share" | "back";
  /** A11 part 4, head to head: the top `teams` (2 to 8) seeded by the standings, a round an episode over the game's last episodes
   *  (or from `from`); null or left out: none. */
  playoffs?: { teams: number; from?: number } | null;
  /** With an odd number of you, whoever the round robin leaves out plays the median of everyone else's points (MATCHUPS' default)
   *  or sits it out. */
  odd?: "median" | "bye";
  /** A night nobody scores: counts for nobody (MATCHUPS' default) or ties everyone. */
  quiet?: "skip" | "tie";
  /** A level game on points: half a win each (MATCHUPS' default, every league made before the dial) or to whoever has more points this
   *  season (NEW_TIE, a league made from now on). */
  tie?: "half" | "season";
  /** A11 part 5, teams of players: the couch split into `of` teams (2 to 6) that score together, each of you playing your own game;
   *  drawn at the game's start or chosen before it (TEAMS' defaults: drawn, the mean, the smallest team); "group" is part 5c's. */
  teams?: { of: number; made?: "draw" | "choose" | "group"; score?: "sum" | "mean"; unplaced?: "smallest" | "none"; names?: string[] };
  /** A11 part 5b, a handicap: `points` (1 to 50) each episode the game plays, from their own start, for whoever `who` names:
   *  newcomers, by the couch's history (the server's: no game on this couch, or of this show on it, on an earlier season), kept once
   *  the game starts (HANDICAP's defaults: new, to the couch). */
  handicap?: { points: number; who?: "new"; newTo?: "couch" | "show" };
}

/** A10 part 2: a pool's buyback. before: a phase of the season or an episode (someone out before it can buy back), or null (any
 *  time). */
export interface PoolBuyback {
  times: number;
  before: { phase: string } | { episode: number } | null;
  cost: number;
}

export type SpecSettle =
  /** out: who goes home (asked once: the first in the game; a group answer: the groups they were on); stays: who doesn't (an
   *  episode's); winner, placed (`place`th) and top (in the top `place`): the season's. */
  | { by: "results"; take: "winner" | "out" | "placed" | "top" | "stays" | "order" | "split" | "outlast"; place?: number; ways?: string[] }
  /** In the episode (asked once, over the game; over a window, A7): whether it happened, how many times (a per-unit moment's
   *  units), who it happened to (a group answer: their groups), who most (A6), first (A7: who, or which episode). */
  | { by: "moment"; moment: string; take: "happened" | "count" | "who" | "most" | "first" | "order" }
  /** A8: each person's points by the game's rules in the episode or window: who scored most, or the leaderboard. */
  | { by: "points"; take: "most" | "order" }
  /** A7: a phase of the season (not its first): the episode it starts (asked once), or whether it starts in the window. */
  | { by: "phase"; phase: string; take: "starts" | "happened" }
  /** A secret role (A6): who held it, who held it among those still in at the end, how many of them. */
  | { by: "role"; role: string; take: "who" | "end" | "count" }
  /** The show's calls (Call it's: calls.ts), Weekly Calls' one question. */
  | { by: "calls" }
  /** A13: the episode's trivia key (the bot's trivia research), a trivia answer's. */
  | { by: "trivia" }
  /** docs/PLAN-story-games.md: each of the episode's questions by its own answer, a see answer's. */
  | { by: "see" }
  /** A13 part 2: an episode fact research answers after each episode (formats/episode-facts.js FACTS): who it names. */
  | { by: "fact"; fact: string; take: "who" }
  /** A14 part 1: the players' own answers in its window (its own, or `of` the game's question it names): the answer most of you gave
   *  (majority) or fewest (minority); on a tie, nobody's right ('none', the default) or each tied one is ('all'). */
  | { by: "players"; take: "majority" | "minority"; of?: string; tie?: "none" | "all" }
  /** C6 part 2: a ticket's legs, the game's questions it's built from. */
  | { by: "legs"; of: string[] }
  /** L1 part 4b: a sport's game's final (a card's bout: `of` 'main' or its id). */
  | { by: "final"; take: "winner" | "total" | "margin" | "bracket"; of?: string }
  /** L1 part 4b: a stat in a sport's game, `of` a player or a team (else the game's); the most's, a list of players by their
   *  provider's ids: between them alone. */
  | { by: "stat"; stat: string; take: "most" | "least" | "value"; of?: string | string[] }
  /** The people named, what each did in the game at this table added up (Pick a few): nobody's right or wrong. */
  | { by: "stat"; take: "sum"; points: Record<string, number>; byPosition?: Record<string, Record<string, number>>; stat?: undefined; of?: undefined };

/** A question answered before its lock (A4), each settled by data. */
export interface SpecQuestion {
  /** Its key, for its answers (game_answers.question): letters, digits, ".", "_" or "-", up to 40. */
  id: string;
  ask: string;
  /** Somebody's own words for it: never reworded (does-what.js). */
  own?: boolean;
  /** group: a tribe or team (A6). order, confidence, chips, split, pairs (A8). side: sports. calls: the show's calls (Weekly
   *  Calls'). trivia (A13): the round before each episode, from its trivia key, answered { [trivia question id]: option }. */
  answer: "person" | "group" | "side" | "yesNo" | "number" | "overUnder" | "choice" | "calls" | "order" | "confidence" | "chips" | "split" | "pairs" | "trivia" | "see" | "bracket" | "ticket";
  /** L4 part 2: a bracket's right picks, worth double each round from the first (the default) or the same. */
  rounds?: "double" | "same";
  /** A8: an order scores each one within this many places of right (0: exactly). */
  within?: number;
  /** A8: a chips answer's chips to spread. */
  chips?: number;
  /** A8: a pairs answer's pairs, drawn from who's in at the game's start: everybody ("all"), or in a game from before, this many. */
  pairs?: "all" | number;
  /** A8: the most points you can stake on your answer: right, its points and the stake; wrong, the stake lost. A9: "total", any
   *  of your points as they stand when you answer. */
  wager?: number | "total";
  /** A split bet: up to `most` picks sharing the stake, each right one returning `odds` times its share (less than the bet's own). */
  split?: { most: number; odds?: number };
  /** C6: what a right stake pays: even money (the default: the stake), or the pool (the window's wrong stakes split between its right
   *  ones by their stakes; nobody right, every stake back). Round e3b: or a number, a fixed payout: what a right stake returns,
   *  times (3: the stake back and twice it won; even money is 2), more than 1, up to MAX_TIMES, in halves. */
  odds?: "even" | "pool" | "likely" | number;
  /** Paying by how likely it is: what it goes by. A yes or no's share of episodes (0 to 1), a name's how many it usually is at once. */
  usual?: number;
  /** Paying by how likely it is, somebody by name for a moment: it pays less once somebody keeps doing it, by this season's episodes so far. */
  record?: true;
  /** In an episode they go into in teams, it's asked of the teams instead: these words, settled by this moment (schema.js `teams`). */
  teams?: { moment: string; ask: string; points?: number };
  /** As askOf makes one of those: which episodes it's asked in. */
  when?: "teams" | "alone";
  /** C6 part 2, a ticket: the legs it takes (2 to the most it's built from), and its stake's winnings for each number of legs from 2. */
  legs?: { min?: number; max?: number; /** Paying its parts multiplied (odds 'likely'): the most that comes to, times what's on it. Left out: as much as any bet (likely.js MOST). */ most?: number };
  pays?: number[];
  /** C7: true, a question on the game's card: asked for each of its lines, each line's moment settling it that episode (askOf makes
   *  them `<id>.1` to `<id>.<each>`). As askOf makes a line: its card's list and lines a week, its line (from 0), the question it's from. */
  card?: true | { of: string[]; each: number; line: number; from: string; by?: "bot"; fallback?: "spec" | "void" };
  /** A9: split, a pot for each window split between everyone right (by what each would have earned); only, a right answer scores
   *  only when nobody else's does. */
  share?: "split" | "only";
  /** A9 (asked each, every N or by phase): a window nobody earns anything on carries its points into the next. */
  rollover?: true;
  /** docs/PLAN-story-games.md: an episode's questions that can come out of the book the show's from. The game says so wherever it's shown. */
  book?: true;
  /** docs/PLAN-award-shows.md: its questions are the ceremony's awards ("Pick the winners"), each settled by who won it. */
  awards?: true;
  /** A ballot where long shots pay more: a pick's worth 1 to 10 by how likely it is, and the favorite's marked. Left out: a point each, and the most right wins. */
  longShots?: true;
  /** What a ballot's award goes to for somebody who's picked another and left it: their own guess, by how likely each of them is (left out), or its favorite. */
  left?: "guess" | "favorite";
  /** The awards played with films and not with picks (awards/works.js): a film of yours wins one, and it's the question's points. How each of you comes by yours: dealt out of a hat. */
  films?: "hat";
  /** A9 (asked once, closing at the finale): its points shrink by `points` for each of the game's episodes that had started when
   *  the answer was made, or each change made once the game started; never below 0. */
  shrink?: { points: number; per: "episode" | "change" };
  /** Asked once, closing at the finale: open only for the season's last `last` episodes, the finale among them (1: once you've
   *  seen the episode before the finale); left out, open from the start. */
  opens?: { last: number };
  /** Call the finale early: locks this many episodes before the finale starts, settled by the finale (schema.js). */
  early?: number;
  /** Asked each, every N or by phase, and put in while the game was on: the first episode it's asked for (schema.js). */
  since?: number;
  /** A right answer's (a right pick's). */
  points: number;
  settle: SpecSettle;
  /** once (for the game; the default) | each (every episode it plays) | every (A7: each run of `every` episodes) | phase (A7:
   *  once a phase of the season). Its answers are for the window they open at. */
  asked?: "once" | "each" | "every" | "phase";
  /** A7, asked every: how many episodes each run is (2 to 10). */
  every?: number;
  /** A7, asked each: about that episode and the next over - 1 (2 to 10). */
  over?: number;
  /** start: when its window's first episode starts (asked each, every or by phase) or the game's first does (the default) |
   *  finale: the season's last (asked once). */
  closes?: "start" | "finale";
  /** A person or group answer: how many to name (default 1), each right one scores. */
  pick?: number;
  /** A person answer: the cast still in (default), or your own team (a draft's). */
  from?: "cast" | "team";
  /** overUnder's line; null: the wizard asks. L3 part 3b, "game": an over/under on a sport's game's total (`final` `total`, one
   *  game's or each game's) plays by the game's own line, the latest read when the question opens for answers in a league (kept
   *  then, never changed once anyone can answer: AnswerFacts.lines); before there's one it waits ("Line coming"). */
  line?: number | null | "game";
  /** L4 part 1a: a side answer on who wins that takes a draw too (a soccer match's three ways): `DRAW` is right on a tie. */
  draw?: true;
  /** choice's options. */
  options?: string[];
  /** A6: asked about each person still in when it closes, answered { castawayId: answer } (a yes or no, a number, an over/under or
   *  a choice for each), settled for each by their own moment or whether they go home or stay. */
  each?: "person" | "game";
  /** L3 part 2f part 2, a question about each game (each: "game", a side answer): the picks ranked by how sure you are, each
   *  { answer, confidence } (the ranks each used once, 1 to the episode's games), a right pick worth its rank times its points. */
  confidence?: true;
  /** C1: answers shown to the game as they're given, not only at the lock: a rivalry's public sides, and since 2026-12-19 every
   *  sports pick game's (a side, a person, a group, yes or no, over or under, a choice; never a closest number or a bracket). */
  shown?: "picked";
  /** F3 part 2: a group answer asked each episode, on a season played in groups the league doesn't hold (pairs, from the format's
   *  state over time): void (the default) when its groups aren't sure, no points either way; carry-on follows the people;
   *  next-stage is A12's. */
  fallback?: "void" | "carry-on" | "next-stage";
  /** A14 part 2: played against the bot's own call (beat the bot): a right answer scores only where the bot's call isn't right
   *  (a person or group answer, each right pick it didn't name; a number, the closest only when closer than the bot). `none`:
   *  a window the bot made no call for plays as usual (the default) or doesn't count either way. */
  beat?: { by: "bot"; none?: "plays" | "void" };
}
/** A question as a spec holds it once it's whole (fullSpec): asked and closes always said. */
export type Question = SpecQuestion & { asked: "once" | "each" | "every" | "phase"; closes: "start" | "finale" };

/** L1 part 4b: a sport's game as the grader reads it (src/lib/sports/spec.ts gameFacts builds it). */
export interface SportsGameFacts {
  status: "pre" | "in" | "final" | "off";
  /** `shootout`: L4 part 1a, each side's penalty shootout goals when the score is level after one (never in the score). */
  sides: { id: string; score: number; shootout?: number }[];
  lines: Record<string, Record<string, number>>;
  teams: Record<string, string>;
  /** Everyone's position group, where a question's table gives a stat more by position (soccer's goal). */
  positions?: Record<string, string>;
  places?: Record<string, number | null>;
  /** The stats whose values are places (a missing one: out of the places). */
  placed?: string[];
  /** L4 part 2: a bout's draw (the sport's key: tennis's MS) and how many rounds it is from the draw's final, where it's in one. */
  bouts?: Record<string, { sides: string[]; winner: string | null; outcome: string | null; main: boolean; class?: string | null; fromFinal?: number | null }>;
  /** L4 part 2: a team game's periods' ends, each side's score then, in order (regulation's and any extra), as far as they're read. */
  periods?: Record<string, number>[];
  /** L3 part 2f part 2, a question about each game's (AnswerFacts.slate's): the game as linked, its name, when it starts (its pick
   *  locks then) and its sides by name, as listed. */
  listing?: { league?: string; name: string | null; startsAt: string | null; sides: { id: string; name: string | null }[]; line?: number | null; lineAt?: string | null };
  /** L3 part 3b: why a game that's off wasn't played (postponed: its makeup, when there is one, a game of its own; canceled). */
  called?: "postponed" | "canceled";
  /** L8 part 1's engine items, part 2: a league's playoffs (AnswerFacts.playoffs), the episode their final was won in, where the
   *  games say (a walk's week before it grades the bracket as still being played: answers.js factsThrough). */
  wonAt?: number;
  /** Make a game (docs/PLAN-make-a-game.md step 4): a person's provider id (`espn:4426515`) by the league's id for them, so a
   *  question made before the league existed (a player's over/under) can name them as the provider does. */
  aliases?: Record<string, string>;
  /** Lane 6 part 63: everyone who got into a final game, where the provider says; left out where it can't (a question about someone
   *  who never did is off: answers.js standingIn). */
  played?: string[];
  /** A call's outcome on its part of the game (step 5, live calls: sports/window.ts windowCall): a drive's end ("Punt"), the side
   *  that scored next or reached the number ("draw": nobody scored again); null when it doesn't count. */
  call?: string | null;
  /** When the call's part was decided (ms, the game's timeline: window.ts windowDecidedAt); null while it isn't. */
  callAt?: number | null;
}
/** What a game's results say, for grading its questions (answers.js). */
export interface AnswerFacts {
  from: number | null;
  to: number | null;
  over: boolean;
  /** Each of the game's episodes with results (answers.js has what each part says). */
  episodes: Map<
    number,
    {
      out: string[] | null;
      /** Who came back into the game in it, still in at its end (docs/PLAN-returns.md). */
      back?: string[];
      events: Map<string, number> | null;
      /** A6's (AnswerLogic.facts always gives them; the grader reads a missing one as nobody). */
      who?: Map<string, Map<string, number>> | null;
      in?: string[];
      groups?: Map<string, string | null>;
      roles?: Map<string, string | null> | null;
      /** A8: each person's points in it by the game's rules, once the full results are in. */
      points?: Map<string, number> | null;
    }
  >;
  winner: string | null;
  ended: boolean;
  order: string[] | null;
  names: Map<string, string>;
  groupNames?: Map<string, string>;
  /** A7: each phase's start the viewer has seen; the game's later phase windows; the last episode they've seen with results. */
  phases?: Map<string, number>;
  windows?: { phase: string; at: number; from: number }[];
  seen?: number;
  /** A8: who was in at the game's first episode (a pairs question's pairs are drawn from them). */
  startIn?: string[];
  /** A8: the finalists' jury votes, once the season is over. */
  jury?: Map<string, number> | null;
  /** A11 part 2b: the episode the season ended in (the winner's), or null. */
  endedAt?: number | null;
  /** F3 part 2: the groups a group question asked each episode reads from the format's state over time, by episode, on a
   *  season played in groups the league doesn't hold (format-timeline.js groupFacts). */
  formatGroups?: Map<number, FormatGroups>;
  /** A13: the trivia key of the round before each episode (the batch written after the one before it), by episode: the server's
   *  (answer-points.ts triviaKeyFor). A round with none has no entry; no map at all, a trivia question waits. */
  trivia?: Map<number, TriviaKeyItem[]>;
  /** docs/PLAN-story-games.md: each episode's questions as this league has them (story-key.ts storyKeyFor): an answer only for an
   *  episode the viewer has seen. No map at all, they wait. */
  see?: Map<number, SeeKeyItem[]>;
  /** C7 part 2: a card the bot chooses, each episode's choice as the league's stamp has it (AnswerLogic.cardChoices). */
  cardChoices?: Map<number, CardChoice>;
  /** A13 part 2: what research said of each episode fact, by episode, for each episode whose stored research has the section: the
   *  server's (episode-facts.ts episodeFactsFor). No map at all, a fact question waits. */
  episodeFacts?: Map<number, Record<string, FactOutcome>>;
  /** G1 part 4: the moments a season added (formats/added-moments.js) research couldn't settle, by episode (and every episode before
   *  the one each was first asked about): the server's (added-moments.ts unsureMomentsFor). A question on one is void there. */
  unsureMoments?: Map<number, Set<string>>;
  /** L1 part 4b: each episode's game as of the viewer's moment, a sport's (src/lib/sports/spec.ts gameFacts). */
  games?: Map<number, SportsGameFacts>;
  /** L8 part 1's engine items, part 2: a league's playoffs slate's series as one card (each a bout of the draw "playoffs"), as of
   *  the viewer's moment: a bracket of the playoffs' (the server's: sports/score.ts leagueGames). */
  playoffs?: SportsGameFacts | null;
  /** L3 part 2f part 2: each episode's games by the provider's event id (a week's slate's, or an episode's one), as of the viewer's
   *  mark (sports/score.ts leagueGames' eachGame), for a question about each game. */
  slate?: Map<number, Map<string, SportsGameFacts>>;
  /** The slate's games left out of it: begun before the game was made, and nobody's pick (answer-points.ts missedGames). */
  missed?: string[];
  /** L3 part 3b: the line each over/under on a game's own line (`line: 'game'`) plays by, kept when it opened in the league
   *  ("question|window|event": an episode's one game's event ''; a question about each game, each game's id). None kept: it has
   *  no line (nobody could answer it). */
  lines?: Map<string, number>;
  /** A14 part 2: the bot's own call on each window of a question played against it ("question|episode", the window's key: 0 asked
   *  once), each once its window's lock has passed (bot_calls): the server's (answer-points.ts botCallsFor). A window with none has
   *  no entry; no map at all, a question played against the bot waits. */
  bot?: Map<string, unknown>;
  /** A14 part 2: every window the bot has made its call on that the game still asks, locked or not (nothing of what it said). */
  botCalled?: Set<string>;
  /** B0 (PLAN-create-a-game.md): the couch's word on each window of a question it settles ("question|episode", 0 asked once):
   *  { answer } once whoever runs the game said it or two of the couch agree (couch-word.js); the server's (couch-words.ts
   *  couchWordsFor). A window not settled waits. */
  couch?: Map<string, { answer?: unknown; void?: string | boolean }>;
  /** A14 part 7: each outside number stored for the game's season, by episode and key (outsideKey): the server's
   *  (outside-numbers.ts outsideNumbersFor). A key with none stored, or no map at all, an outside number waits. */
  outside?: Map<number, Record<string, OutsideOutcome>>;
}
/** docs/PLAN-story-games.md: one of an episode's questions: what the grader reads (id, answer) and what the server shows of it. */
export interface SeeKeyItem {
  id: string;
  /** The choices that were right, by key: more than one where two did it, none where nobody did; null: still open. */
  right: string[] | null;
  /** "Who goes home?" */
  question?: string;
  /** Its shape, and its choices where it isn't yes and no (story-shapes.ts); null: one from before it had any. */
  shape?: import("../story-shapes").Shape | null;
  options?: import("../story-shapes").Option[] | null;
  /** What a right one's worth. */
  points?: number;
  /** Where its choices aren't all worth the same (an award's nominees: awards/ballot.js), each one's own, by its key. */
  worth?: Record<string, number>;
  /** An award's favorite, by its key; null: nobody's called that. */
  favorite?: string | null;
  /** An award: what it goes to for somebody who picked others and left it (awards/ballot.js withLeft), `fill`, its favorite, or a guess of their own from `draw`, how likely each was. None: it stays empty. */
  left?: "guess" | "favorite" | null;
  fill?: string | null;
  draw?: Record<string, number>;
  /** In a game played with films: which each nominee is, the likeliest to win first (awards/works.js sheetOf). Somebody's answer is their films, and withLeft says which nominee that is. */
  films?: [string, string[]][] | null;
  /** When an award was read out, once whoever's looking has been told it (ms). */
  given?: number | null;
  /** What an award's called for short ("Best Drama"), and whether nobody ever said who won it and it's not waited for (awards/ballot.js giveUp). */
  called?: string;
  gaveUp?: boolean;
  /** Whose picture it wears (their name in the cast), or null: the show's own. */
  who?: string | null;
  /** Out of the book. */
  book?: boolean;
  /** A few words of why, where there are any. */
  why?: string | null;
  /** How it was settled: by the episode's results, by ChatGPT, by this couch, by everybody who saw it, or by hand. */
  by?: "results" | "gpt" | "couch" | "people" | "hand" | null;
  /** This game couldn't settle it (a tie nobody broke, nobody sure): it counts for nobody. */
  none?: true;
}
/** A13: one question of a round's trivia key (trivia_questions, live and not pulled): what the grader reads (id, answer) and what
 *  the round shows (the rest). */
export interface TriviaKeyItem {
  id: string;
  answer: string;
  /** The season the batch is on (trivia_questions.season_id). */
  seasonId: string;
  /** The episode it's about (never later than the one before the round's), its kind and words, its options in order. */
  episode: number;
  kind: "cast" | "number" | "text";
  question: string;
  options: string[];
  why: string | null;
  source: string | null;
}
/** One episode's groups from the format's state over time (F3 part 2): those offered at its lock (going into it), each person's,
 *  whether that was sure, and once it has a report, how it was played (sure, and the offered groups that played it as offered). */
export interface FormatGroups {
  offered: { id: string; name: string; members: string[] }[];
  byCastaway: Map<string, string>;
  lockSure: boolean;
  why: string[];
  played: { sure: boolean; held: Set<string> } | null;
  /** F4: why an episode the league's own groups would otherwise have answered is off: 'unknown' (played in pairs nobody knew
   *  going in), 'apart' (played without groups, or nobody in one going in); null on the timeline's own. */
  off?: "unknown" | "apart" | null;
}
/** A14 part 1: each answer given to a question the players settle (as it was given) and how many gave it, most first. */
export type PlayersTally = { answer: string; n: number }[];
/** How a question stands: still to settle, off (nobody went home, right on the line), or what was right (and a count; the
 *  groups the right people were on; a question about each person, each one's verdict by castaway id). */
export type Verdict =
  /** L1 part 4b: a sports question live, where it stands now (the value, or who's ahead). */
  | { state: "waiting"; live?: { right?: string[]; value?: number; worth?: Record<string, number>; each?: Record<string, Verdict> } }
  /** `sat` (lane 6 part 63): the players it names who never got into the game, by the ids it names them, when that's why. */
  | { state: "off"; why: string; tally?: PlayersTally; sat?: string[] }
  | {
      state: "known";
      /** A bet paying by how likely it is: what it goes by, as it stood before the episode (timesOf). */
      could?: { of: number; last: boolean };
      /** A14 part 1, a question the players settle: what each of you said and how many, most first. */
      tally?: PlayersTally;
      right: string[];
      value?: number;
      /** People whose stats add up (settle take "sum"): what each is worth to whoever named them. */
      worth?: Record<string, number>;
      groups?: string[];
      each?: Record<string, Verdict>;
      /** L1 part 4b: known before the game's final (an over on the total, past its line). */
      early?: boolean;
      /** L3 part 3b: an over/under on a game's own line (`line: 'game'`), the line it played by (AnswerFacts.lines). */
      line?: number;
      /** A8, a ranking: the places each one could hold (0-based; ties share a block). */
      places?: Record<string, [number, number]>;
      /** F3 part 2, a group answer on the timeline's groups: the offered groups that played the episode as offered (a pick of
       *  any other is void). */
      held?: string[];
      /** C6 part 2, a ticket: each one's, won, lost or none of its legs counted (null), and how many legs were right. */
      tickets?: Record<string, { right: boolean | null; legs: number }>;
    };

export interface SpecWaivers {
  feel: "casual" | "balanced" | "competitive";
  replace: "always" | "whenShort" | "windows" | "never";
  /** whenShort's N; null: the recommended (starting spots - 1). */
  short: number | null;
  windows: { schedule: "everyEpisode" | "every" | "manual"; every: number; swaps: number };
  order: "rolling" | "leastPoints" | "mostPoints";
  hours: 12 | 24 | 48;
  freeAgency: boolean;
  autoFill: boolean;
  /** Waivers that start when this phase of the season does (none before it); left out: from the start. */
  from?: { phase: string };
  /** Step 2.5: a period every game day (claims clear `hours` before its first game, free agents until its last starts), for a
   *  lineup that locks at each game; its window's swaps are the week's. Left out: one period an episode. */
  daily?: boolean;
  /** C4: whom a replacement or a swap brings in, each left out the draft's own: exclusive (only someone on nobody's team) or
   *  shared (anyone still in who isn't yours already). Shared beside an exclusive draft, never exclusive beside a shared one. */
  own?: { replace?: "exclusive" | "shared"; swap?: "exclusive" | "shared" };
}

export interface SpecExtras {
  /** A draft's mid-season moves; null: none (shared Outlast, no draft). */
  waivers: SpecWaivers | null;
  /** Side bets ("Predictions", graded by whoever runs the game): each new one's points; null: off. */
  bets: { points: number } | null;
  /** A Survival Pool's weekly Who goes home? call (the public pool): counted, not ranked. */
  calls: boolean;
  /** A draft's room; null: no draft. */
  /** A12 part 1's opens: any (any time before the game starts; left out) or start (once its start is known and the episode before
   *  it has results). */
  draft: { at: string | null; timer: 0 | 60 | 120; away: "wait" | "queue"; opens?: "any" | "start" } | null;
  /** Who can join; null: the recommended (open where castaways can be on several teams, else ask). */
  join: "open" | "ask" | "locked" | null;
  /** A lineup's starters stay hidden until the lock. */
  hideStarters: boolean;
  /** Lock it down: nobody new joins, the rules don't change for the season. */
  lockedDown: boolean;
  /** A7, a game of questions': someone who hasn't seen an episode answers its questions until they have, up to these hours past
   *  its air time; null: none. */
  lateLock: { hours: 12 | 24 | 48 | 72 } | null;
  /** A10 part 4b: a team two people share: how many accounts can hold one seat (2 to MAX_SEAT_PEOPLE). Left out: one a seat. */
  seats?: { people: number };
  /** What goes in for somebody who leaves an episode: a guess. Left out: nothing. */
  forgot?: "guess";
  /** A12 part 2: a game in stages a format change moves: how it takes the change (CHANGES where it leaves a part out). */
  changes?: SpecChanges;
}

export interface GameSpec {
  spec: 1;
  preset: PresetId | null;
  span: SpecSpan;
  pool: SpecPool;
  get: SpecGet;
  count: SpecCount;
  score: SpecScore;
  rank: SpecRank;
  ask: Question[];
  /** start: today. sports: daily, weekly, game (each holding of a lineup locks at its own game's start, for the rest of that day). */
  closes: "start" | "daily" | "weekly" | "game";
  extras: SpecExtras;
  /** A12 part 1: a game in stages' stages (2 to MAX_STAGES) and how they add up; its own parts are then what fullStaged fills. */
  stages?: SpecStage[];
  overall?: SpecOverall;
  /** C7: a new card each week: `each` of the show's moments `of` names, drawn in turn, for questions on it and the moments that
   *  count each week. */
  card?: SpecCard;
}

/** C7: a game's card each episode. */
export interface SpecCard {
  /** moments: the show's own, the list in turn (Weekly Calls' rotation); bot (part 2): the bot ranks them before each episode; host
   *  (A14 part 6): a different one of the players writes it each episode, from them. */
  from?: "moments" | "bot" | "host";
  /** Part 2, a card the bot chooses: an episode it hasn't chosen by the time the card's out plays the list in turn (spec) or is void.
   *  A14 part 6, a card a host writes: the lines the host hasn't written by then are the list's next in turn (spec), or none (void). */
  fallback?: "spec" | "void";
  /** A14 part 6, a card a host writes: the host has until this many hours before the episode airs (1 to MAX_HOST_HOURS; 12). */
  closes?: number;
  /** A14 part 6, a card a host writes: the host answers their own questions too (true, the default) or sits them out. */
  hostAnswers?: boolean;
  /** Its lines each episode, 1 to MAX_CARD. */
  each: number;
  /** The show's moments it's drawn from, 1 to MAX_ONLY, at least `each`. */
  of: string[];
}

/** A spec as written: anything left out is the preset's, or the defaults (fullSpec). */
export type SpecInput = Partial<Omit<GameSpec, "extras" | "ask" | "stages">> & { extras?: Partial<SpecExtras>; ask?: SpecQuestion[]; stages?: { id: string; name?: string | null; game: SpecInput; on?: Partial<SpecOn>; side?: Partial<SpecSide>; alongside?: true; season?: SpecSeason }[] };

/** A10 part 1: a draft's group slots (get.groups): a slot holds a pair or a team the show forms, picked after the episode that
 *  showed it, riding with it while it lasts and dropping when it changes (state-logic.js GroupSlotLogic). */
export interface GroupSlots {
  /** 1 or 2 (MAX_GROUP_SLOTS). */
  slots: number;
  /** shared: anyone can hold the same group; exclusive: one team's at a time, while the groups on offer cover every slot. */
  own: "shared" | "exclusive";
  /** Whether a slot can change its group while that group lasts. */
  swap: boolean;
  /** An episode whose groups at the lock or as played aren't sure: void for the slot, or follow the people. */
  fallback: "void" | "carry-on" | "next-stage";
  /** A group's points: its members' mean (a slot scores like one more person), or their sum. */
  points: "mean" | "sum";
}

/** A10 part 3b: a draft's prices (get.budget). Everyone's `total`; `floor` the lowest price or bid. An auction (order
 *  "auction"): what a castaway costs is the winning bid, and a team the bids didn't fill is filled from what's left at the floor
 *  (`fallback` fill) or left short. A salary cap (any other order): each castaway's price from their points so far by the game's
 *  own rules, `floor` to `ceiling` by where they stand, a team's prices together up to `total` when it's drafted or changed;
 *  someone gone home counts as nothing or the price they went home at (`gone`). */
export interface DraftBudget {
  total: number;
  floor: number;
  ceiling?: number;
  gone?: "zero" | "last";
  fallback?: "fill" | "short";
  /** A10 part 3c: a stock market, buying and selling each week at the data's prices (an auction's too, after its bids), each
   *  trade costing `fee`; its trades are its waiver windows' swaps. */
  trade?: { fee: number };
  /** What the draft's money left over does: cash to trade with (a market's default), lost, or bids on waivers (no step yet). */
  left?: "cash" | "lost" | "bids";
  /** What counts against a cap while somebody's on a team: today's price (left out), or what was paid for them, for as long as they're theirs (state-logic.js
   *  PaidLogic: "Three people for $100. Change one each episode."). Its changes are the waivers' swaps. */
  holds?: "now" | "paid";
}

/** A10 part 4: keepers across seasons (get.keep): a game that continues `from` (the couch's game on an earlier season of the
 *  show), each person keeping up to `each` of their team there who are on this season's cast (named before the draft; someone
 *  not back frees the place for the draft), the draft filling the rest. A keeper costs a place on the team, one of a snake's
 *  earliest rounds, or their price at the draft (a salary cap's or a stock market's); someone who names nobody keeps their best
 *  who are back, or nobody (state-logic.js KeeperLogic). */
export interface DraftKeep {
  each: number;
  from: string;
  cost: "place" | "round" | "price";
  fallback: "best" | "none";
}

/** A10 part 3: a draft spread across the cast's groups (get.across): no more than ceil(each / groups) from one group, at least
 *  floor(each / groups) from each while it has someone to take, read from the groups the data has people on when it drafts
 *  (state-logic.js SpreadLogic). gender waits on data that says who is which (no show records it). */
/** Cast properties (docs/PLAN-cast-properties.md chunk 4): a team needs `n` whose `of` property counts as `value` ("one Interior"). */
export interface DraftNeed {
  of: string;
  /** One value; or `values`, any of several, named by `label` (round e3x: a sport's flex, { label: "W/R", values: ["WR", "RB", "FB"] }). */
  value?: string;
  values?: string[];
  label?: string;
  n: number;
}

/** Step 2.4 (docs/PLAN-sports-ready.md): injured reserve. `n` places outside the roster's count for someone their roster lists as one
 *  of `takes` (a sport's injury codes); someone healthy left there blocks their seat's adds (the default) or stays. */
export interface DraftIr {
  n: number;
  takes: string[];
  healthy?: "blocks" | "stays";
}

export interface DraftAcross {
  /** The show's groups, gender, or another of the season's cast properties by its key (chunk 4). */
  of: "group" | "gender" | (string & {});
  /** A drafted castaway who changes group, or whose group ends (a swap, the merge): still yours. */
  then: "keep";
}

/** What a spec refers to, in the show's words, and the data that settles it. All optional. */
export interface SpecContext {
  /** "Survivor 51", "the Red Sox–Yankees series". */
  show?: string;
  /** Settings Round 4 (BACKLOG 243): a running game's rules kept in its settings, for How it plays (game-rules.ts runningOf). */
  running?: { benchFill?: number; newMoments?: "start" | "next" | "vote"; /** Side bets were made in it, before they went. */ bets?: true };
  /** Everybody plays it at their own pace: nobody waits for anybody, so a rule or two is said otherwise. */
  ownPace?: boolean;
  /** At your own pace on what's already out: somebody's knocked out once everybody still in has watched (KnockoutLogic.waitsForAll). */
  cutsWait?: boolean;
  /** What the show calls one of its people, lower case ("castaway"), and many ("castaways"). */
  castaway?: string;
  castaways?: string;
  /** What one part of the season is called. */
  part?: { singular: string; plural: string };
  /** How many parts the season has, when known (a one-game season's span is "just the one game"). */
  total?: number;
  /** The scoring groups' labels (a format's eventCategories). */
  groups?: string[];
  /** The show's moments (rulebook-moments.js momentsFor, or a format's events). */
  moments?: { id: string; label?: string; asks?: string; defaultPoints?: number | { exclusive: number; shared: number }; answeredBy?: "research" | "league"; auto?: boolean; off?: boolean; /** It's part of something that's on every episode, by the show's rules. */ each?: boolean }[];
  /** How often things happen on the show, by its seasons gone by (lib/game/show-often.ts); null where there's nothing to go by. Start a game's alone. */
  often?: import("../show-often").Often | null;
  /** What its rules say of an ordinary episode, where there are no seasons to count: the show sends people home; nearly everybody in it gets something. */
  usual?: { goes: boolean; scoring: boolean };
  /** The sport's stat keys (the Sport's, on the sports branch); a label is a singular noun ("home run"); `place`: its value is a
   *  place (golf's POS), scored only by place. */
  stats?: ({ key: string; label?: string; place?: boolean } | string)[];
  /** L4 part 1b: the stats a categories game can name (the Sport's specCategories): every one but a place's, a rate's marked
   *  (worked out over the window), and which way is better (a label is a singular noun: "turnover"). */
  categories?: ({ key: string; label?: string; better?: "higher" | "lower"; rate?: boolean } | string)[];
  /** L1 part 4a: the sport's position groups (a stat's points by position name them; a label is plural: "Goalkeepers"), its
   *  bouts' formats (the rounds or sets they're scheduled for, { key: "5", label: "5 sets" }; a sport without bouts has none)
   *  and its standard roster (its lineup's starters and its bench), which raise a show's size limits. The sports'
   *  specContextOf builds all of them. */
  positions?: ({ key: string; label?: string } | string)[];
  formats?: ({ key: string; label?: string } | string)[];
  sizes?: { starters?: number; bench?: number };
  /** A sport's: the places its lineups have by name and its flexes, each with whose positions fill it; and what its rosters list somebody hurt as, the usual ones first. */
  places?: { label: string; of: "position"; values: string[] }[];
  hurt?: { key: string; label: string }[];
  /** L1 part 4b: the sport's shape, what its games' finals say: a team game's winner (a side), total and margin; a field's
   *  and a card's winner (a person; a card's bout by `of`). */
  shape?: "team" | "field" | "card";
  /** false when the show's results don't say who goes home or wins. */
  results?: boolean;
  /** false when nobody wins the show (no way out that means winning): who wins, where they finish and a top can't settle. */
  winner?: boolean;
  /** Who settles the show's calls: its results, or (a talk show) the couch, whose word only a league's own keeps. */
  calls?: "results" | "couch";
  /** The season's rulebook's phases, in order (its blocks' season.phases): a phase start is one of them, never the first. */
  /** `merge`: everybody's on their own from it on, and a jury starts. */
  phases?: { id: string; name?: string; merge?: true }[];
  /** The show's secret roles (its secretRole twists': ["Traitor", "Faithful"]): a role settles only if it's one (A6). */
  roles?: string[];
  /** false when nobody on the show is in a group (its cast has none): no group answers (A6). */
  grouped?: boolean;
  /** false when no jury decides the finale: no jury vote split (A8). */
  jury?: boolean;
  /** A14 part 3: false when nobody on the show is voted out by the others' votes: no bounty. */
  votes?: boolean;
  /** docs/PLAN-at-risk.md: the ways the show sends someone home, where it has two or more (ways-out.ts waysHome), for a game that
   *  counts only some (score.ways, settle.ways). Left out: not checked. */
  ways?: { id: string; word: string; exits: string[] }[];
  /** A13: false when the season's research writes no trivia (its trivia run off): no trivia question. Left out: it's written. */
  trivia?: boolean;
  /** docs/PLAN-story-games.md: false when the show isn't a story (a competition, a sport, a talk show): none of a story's own questions.
   *  Left out: it's one. */
  story?: boolean;
  /** A story whose people somebody's added something of their own to count by. */
  counts?: true;
  /** An award show (docs/PLAN-award-shows.md): one night, and nobody in a cast. Start a game offers only what plays on one. */
  awards?: true;
  /** ...and whether anybody's said how likely its nominees are, which a long shot's points and a favorite come from. Left out: not checked. */
  chances?: boolean;
  /** ...and what's nominated, for a game played with it: films, shows or both, and false where it's neither (music, games). Left out: not checked. */
  works?: "films" | "shows" | "both" | false;
  /** An award show's: whether who's nominated is in (false: not yet, so there's no ballot). Left out: not checked. */
  nominees?: boolean;
  /** docs/PLAN-story-games.md: whether the show's from a book, as its listing says (shows.from_book), for questions out of it. Left out: not checked. */
  book?: boolean;
  /** A14 part 7: whether the season is linked to its TVmaze listing (an outside number, an episode's rating, needs it). Left out:
   *  not checked. */
  tvmaze?: boolean;
  /** A13 part 2: what research returned of each episode fact on the show (the season tapes' measure and the show's stored
   *  episodes: episode-facts.ts factContext): a question it settles only at the bar (episode-facts.js ratingOf). Left out: not
   *  checked. */
  facts?: Record<string, FactEntry>;
  /** A10 part 1: how many can be drafted where the game drafts, and how many people are on its couch: an exclusive draft has to
   *  cover every pick (covers), else it's shared. Either left out: not counted. */
  pool?: number;
  couch?: number;
  /** A10 part 4b: how many teams the couch makes when some share one (extras.seats): counted in place of couch. */
  teams?: number;
  /** A10 part 4: the couch's games on the show's earlier seasons (league ids, or { id }): keepers come from one of them. */
  games?: (string | { id: string })[];
  /** A10 part 3: how many can be drafted in each of the cast's groups where the game drafts: an exclusive spread draft has every
   *  group cover its share of every team. */
  poolGroups?: number[];
  /** Cast properties (chunk 4): the season's, its rulebook's and Gender (rulebook-schema.js withGender), for a spread, a need or a
   *  pool by one; absent, nothing about them is checked. */
  properties?: { key: string; name: string; values: string[] | null; flex?: Record<string, string[]>; plurals?: Record<string, string> }[];
  /** G3 part 3b: everyone still in where the game drafts, each as { team, position } (an ESPN team id and a position group key,
   *  null where unknown): a pool of some teams or positions is counted as those in it (poolCount). Left out: not counted. */
  poolOf?: { team: string | null; position: string | null; props?: Record<string, string[]> }[];
  /** G3 part 3b: the page's teams (a sport's): a pool's teams are ids among them, named by them in its words. */
  teamList?: { id: string; name: string }[];
  /** A10 part 3: what the show calls one of its groups, lower case ("tribe"), for the words. */
  group?: string;
  /** A12 part 4b: the game's own season's key (seasonKey: "<show>/<number>"), so a stage naming it is told to leave it out. */
  season?: string;
  /** A12 part 4b: each other season a stage can play on, by its key, with its own ctx (a stage there is checked and said with it). */
  seasons?: Record<string, SpecContext>;
}

export interface SpecProblem {
  at: string;
  problem: string;
}
export interface SpecWait {
  at: string;
  /** The step that builds it; null: every part is built, but no game plays them together yet. */
  step: Exclude<Builder, "now"> | null;
  problem: string;
}

export interface SpecDescription {
  /** The preset's name ("Weekly Lineup"), or null. */
  name: string | null;
  sentence: string;
  /** The sentence in pieces, with the part of the spec each says. */
  parts: { text: string; at: "preset" | "about" | "get" | "count" | "span" | "score" | "ask" | "rank" | null }[];
  /** How it works, a rule a line. */
  rules: string[];
  /** B5b: each rule's part, when it happens, one per rule (null when a stage's can't be placed). */
  ruleAt: ("start" | "each" | "win" | "odd")[] | null;
  /** The details nobody asked about. */
  details: { id: string; label: string; value: string; recommended: boolean }[];
  /** G4: the game at a glance: a title (up to 28 characters) and one line of chips joined by " · " (up to 60: when it plays, what
   *  you do, how it's won when that isn't the game's own, then its twists, as many as fit), and how many chips didn't fit. */
  short: { title: string; line: string; more: number };
  /** A stat table too long for the sentence (more than four stats): its rows, in the table's order; the sentence says "Points for
   *  each of 30 stats." instead. Null otherwise. */
  table?: { stat: string; label: string; points: number | null; note: string | null }[] | null;
}

/** A league's settings fields as a spec writes them; undefined: the field goes. */
export type SpecFields = Partial<Record<keyof LeagueSettings | "joinMode" | "replaceRule", unknown>>;

export const SPEC_VERSION: 1;
export const VOCAB: Record<string, Record<string, Builder>>;
/** Every key a game can have, by the part of it they're in (tests/game-reach.test.js holds a game's settings to them: whatever the engine takes, somebody can set). */
export const KEYS: Record<string, readonly string[] | Record<string, readonly string[]>>;
export const PRESETS: Record<PresetId, GameSpec>;
export const PRESET_TYPES: Record<PresetId, LeagueTypeId>;
export const TYPE_PRESETS: Partial<Record<LeagueTypeId, PresetId>>;
export const PRESET_LABELS: Record<PresetId, string>;
export const NO_WAIVERS: SpecWaivers;
/** Waivers fit a draft whose castaways can come free (not a shared Outlast). */
export function waiversFit(spec: Partial<GameSpec>): boolean;
/** Whether a game's leavers are replaced as you go: a show's (a sport's game keeps its waivers). */
export function asYouGo(spec: Partial<GameSpec>): boolean;
/** The episode everybody's team is filled up after, halfway through a game this long; null: too short. */
export function halfwayAt(from: number, nights: number): number | null;
/** Its swaps: how many each, every how many episodes; null with none. */
export function swapsAsYouGo(spec: Partial<GameSpec>): { of: number; every: number; once?: boolean } | null;
/** Side bets go with a draft: nothing else scores them (A4). */
export function betsFit(spec: Partial<GameSpec>): boolean;
/** The ask presets (A4): Weekly Calls' question (the show's calls), and a draft's finale predictions as two questions. */
export const CALLS: Question;
export function finaleQuestions(f: { top3: number; winner: number; from: "any" | "own" }): Question[];
export function finaleOf(ask: SpecQuestion[] | null | undefined): { top3: number; winner: number; from: "any" | "own" } | null;
/** C2 part 4c: a draft's finale predictions at the head of its questions, or null; its own questions beyond them ([] for any other
 *  game); and whether a question is one a draft plays. */
export function finaleIn(ask: SpecQuestion[] | null | undefined): { top3: number; winner: number; from: "any" | "own" } | null;
export function draftQuestions(spec: Partial<GameSpec> | null | undefined): Question[];
/** C3: every multiplier a spec has, as one piece keyed by a condition; the most in a list for the Nth, and its defaults. */
export function multipliersOf(spec: Partial<GameSpec> | null | undefined): SpecFactor[];
export const MAX_JOINED: number;
/** A14 part 3: a bounty's most points, its defaults, and a spec's with them filled in (null for none). */
export const MAX_BOUNTY: number;
export const BOUNTY: { on: "votedOut" };
export function bountyOf(spec: Partial<GameSpec> | null | undefined): Required<SpecBounty> | null;
/** A14 part 4: secret roles' limits, their defaults, and a spec's with them filled in (null for none). */
export const MAX_ROLE_SEATS: number;
export const MAX_ROLE_POINTS: number;
export const MAX_ROLE_NAME: number;
export const ROLES: { count: 1; name: "Traitor"; on: "out"; deal: "random"; reveal: "end"; mates: true };
export function rolesOf(spec: Partial<GameSpec> | null | undefined): Required<SpecRoles> | null;
/** A14 part 5: the top scorer's twist's limits, its defaults, and a spec's with them filled in (null for none). */
export const MAX_TWISTS: number;
export const MAX_TWIST_NAME: number;
export const MAX_TWIST_HOURS: number;
export const TWIST: { who: "top"; by: "episode"; closes: 12; fallback: "none" };
export function twistOf(spec: Partial<GameSpec> | null | undefined): (Required<Omit<SpecTwist, "of">> & { of: SpecTwistOption[] }) | null;
export const JOINED: { per: "team"; then: "repeat" };
export function draftPlayable(q: SpecQuestion): boolean;
/** The answers that name someone (a person) or something (a group), `pick` of them (A6). */
export const NAMES: readonly SpecQuestion["answer"][];
/** The settles a number answer is graded by ("by:take"). */
export const NUMBERS: readonly string[];
/** A question about each person (A6), by its answer: what settles it for each of them ("by:take"). */
export const EACH_SETTLES_FOR: Partial<Record<SpecQuestion["answer"], string[]>>;
export function isCalls(q: unknown): boolean;
/** A13: a question answered from the episode's trivia key. */
export function isTrivia(q: unknown): boolean;
/** docs/PLAN-story-games.md: "What happens next?", an episode's five questions. */
export function isSee(q: unknown): boolean;
/** A13 part 2: a question an episode fact settles. */
export function isFact(q: unknown): boolean;
/** A14 part 7: an outside number, as the grader reads it (facts.outside): stored, void (why), or not read yet. */
export type OutsideOutcome = { state: "value"; value: number } | { state: "none"; why: string } | { state: "pending" };
export function isOutside(q: unknown): boolean;
export const OUTSIDE: { source: "tvmaze"; after: number };
export const MAX_OUTSIDE_DAYS: number;
export function outsideKey(settle: unknown): string;
/** A14 part 1: a question the players' own answers settle. */
export function isPlayers(q: unknown): boolean;
/** A14 part 1: a question the players settle, its default on a tie. */
export const PLAYERS: { tie: "none" | "all" };
/** A14 part 2: a question played against the bot's own call. */
export function isBeat(q: unknown): boolean;
/** A14 part 2: a question played against the bot, its default for a window the bot made no call for. */
export const BEAT: { none: "plays" | "void" };
/** A14 part 2: the answers the bot makes its call on. */
export const BEATS: readonly SpecQuestion["answer"][];
export function callsAsk(ask: unknown): boolean;
export function fullQuestion(q: SpecQuestion): Question;
/** A choice option as the range a count falls in ("2", "3+", "0-1"), else null. */
export function optionRange(o: string, decimals?: boolean): { min: number; max: number } | null;
export const MAX_QUESTIONS: number;
export const MAX_PICK: number;
export const MAX_QUESTION_POINTS: number;
/** Grading (answers.js): how a question stands, what each answer earns, whether one was right, why one can't be given. */
/** `answers` (A14 part 1): the window's answers that settle a question the players settle (its own, or its `of` question's). */
export function verdictOf(q: Question, episode: number, facts: AnswerFacts, answers?: { playerId: string; answer: unknown }[]): Verdict;
/** L4 part 1a: the answer a question that takes a draw has right on a tie. */
export const DRAW: "draw";
/** F3 part 2: whether a group question reads its groups from the format's state over time where the season has them (asked
 *  each episode, about the one episode). */
export function readsTimeline(q: Question): boolean;
export function rightAnswers(q: Question, v: Verdict, facts?: AnswerFacts): string[] | null;
export function pointsFor(q: Question, v: Verdict, answers: { playerId: string; answer: unknown }[], facts?: AnswerFacts): Map<string, number>;
export function isRight(q: Question, v: Verdict, mine: { playerId: string; answer: unknown }, answers: { playerId: string; answer: unknown }[], facts?: AnswerFacts): boolean | null;
/** o.most: a wager of any of your points (A9), your points as they stand; C6, beside a bank, what's left of it for any stake.
 *  Round e3b: `o` may be stakeParts' whole answer, so a stake over its most is told which limit it hit ("Stake 0 to 150: 100 bonus
 *  bets and up to 50 from your bank this episode"). */
/** L4 part 2: a bracket's `faces` is its draw as it stands (sequence/bracket.js bracketOf). */
export function answerProblem(q: Question, value: unknown, faces?: Set<string> | Map<string, Set<string> | null> | import("../sequence/bracket").BracketField | null, o?: { most?: number } | StakeParts): string | null;
/** A9: what each answer earns on one window with its ways of combining (a split pot, only the only right one, a rollover's worth,
 *  a shrinking call). */
export function windowPoints(
  q: Question,
  v: Verdict,
  answers: { playerId: string; answer: unknown; late?: number; changes?: number }[],
  facts?: AnswerFacts,
  o?: { worth?: number; bot?: unknown }
): Map<string, number>;
/** C6, money: a wagered question's stakes in one window, as lines apart from its points; its lines, points and stakes apart; the
 *  question without its wager. */
export function stakeLines(q: Question, v: Verdict, answers: { playerId: string; answer: unknown }[], facts?: AnswerFacts): Map<string, number>;
export function wagerParts(
  q: Question,
  v: Verdict,
  answers: { playerId: string; answer: unknown; late?: number; changes?: number }[],
  facts?: AnswerFacts,
  o?: { worth?: number; bot?: unknown }
): { points: Map<string, number>; stakes: Map<string, number> };
export function unwagered(q: Question): Question;
/** A9, C6: someone's stakes still on the line by window ("question|episode"), and the most they can stake in one (E1b moved both
 *  here from answers.ts, so a computer player's stake is held to them too). */
export function heldStakes(qs: Question[], answers: { playerId: string; question: string; episode: number; answer: unknown }[], verdicts: Map<string, Verdict>, me: string, bank: { start: number } | null): Map<string, number>;
/** Round e3b: `bank` (bankOf's) with bonus bets or a limit an episode holds the stake to the wallet's room for its episode: the
 *  episode's bonus bets, then the bank up to the limit, less the seat's other stakes there; the bank less what's at risk in other
 *  episodes still to settle (`covered`: bonusCovered's, what their bonus bets have covered already) and in stakes asked once.
 *  Without either (or with no bank), exactly as it was. */
export function stakeMost(points: number, held: Map<string, number>, key: string, staking?: Map<string, number> | null, bank?: Bank | null, covered?: Map<number, number> | null): number;
/** stakeMost's number and what it's made of: the bonus bets the stake can still use, what it can draw from the bank (most - bonus),
 *  what holds the bank's part (the episode's limit or what's left of the bank; null where the new rules don't reach: no bonus bets
 *  and no limit, or a question asked once), and the wallet's terms. */
export interface StakeParts {
  most: number;
  bonus: number;
  bank: number;
  by: "limit" | "balance" | null;
  terms: import("../wallet").WalletTerms;
}
export function stakeParts(points: number, held: Map<string, number>, key: string, staking?: Map<string, number> | null, bank?: Bank | null, covered?: Map<number, number> | null): StakeParts;
/** Round e3b, bonus bets: one window's losing stakes by seat, read from the stake lines themselves (a wager's wrong stake, a lost
 *  ticket's); what an episode's bonus bets cover of each seat's (`lost`: their sum that episode), the grade's line under
 *  BONUS_LINE's window; and what a seat's have covered so far by episode, from the grade's `earned` (for stakeMost). */
export function lostStakes(q: Question, v: Verdict | undefined, answers: { playerId: string; answer: unknown }[], facts?: AnswerFacts): Map<string, number>;
export function bonusCover(lost: Map<string, number>, bank: Bank | null, shares?: Map<string, number> | null): Map<string, number>;
/** A stake's bonus share: the most of it an episode's bonus bets can take (held to the bank's `one`). */
export function bonusShare(stake: number, bank: Bank | null): number;
export function bonusCovered(earned: Map<string, Map<string, number>>, me: string): Map<number, number>;
/** E1: why computer players don't play a game yet, or null (the one rule the gallery, the tracker, Randomize and botsPlay read). */
export function botsWhy(spec: GameSpec | SpecInput | null | undefined): string | null;
/** Whether a question's faces come from the server's facts: about each game, trivia, a side, a bracket. */
export function fromFacts(q: Question): boolean;
/** E1e: whether a computer player reads a question from the server's facts (its faces, a game's live line, a final's scale). */
export function readsFacts(q: Question): boolean;
/** Whether a sport's game has started at `now` (ms). */
export function gameStarted(g: SportsGameFacts | null | undefined, now: number): boolean;
/** C6 part 2: how a ticket stands in one window, from its legs there. */
export function ticketVerdict(q: Question, legs: { q: Question; v: Verdict | undefined; answers: { playerId: string; answer: unknown }[] }[], answers: { playerId: string; answer: unknown }[], facts?: AnswerFacts): Verdict;
/** C6 part 2: a ticket a player builds from the game's other questions; its parts; its limits and defaults. */
export function isTicket(q: unknown): boolean;
export function ticketOf(q: Question): { of: string[]; min: number; max: number; pays: (n: number) => number; payouts: number[]; likely?: true; most?: number } | null;
/** What a right bet returns, times what's on it (null: the pool's), and a ticket's with these parts (answers.js). */
export function timesOf(q: Question, could: { of: number; last: boolean } | null | undefined, answer: unknown): number | null;
export function ticketTimes(parts: { q: Question; could?: { of: number; last: boolean } | null; answer: unknown }[], most?: number): number;
export const MAX_TICKET_LEGS: number;
export const MAX_PAYS: number;
export const TICKET: { min: number };
/** A14 part 2: a window's key ("question|episode", 0 asked once), as the grade and the bot's calls have it. */
export function botKey(q: Question, episode: number): string;
/** A14 part 2: the bot's call on a question's window (facts.bot), or undefined. */
export function botCall(q: Question, episode: number, facts: AnswerFacts): unknown;
/** A14 part 2: whether the bot's call on a window was right (null: not settled, no call, or a void one); a number, among the
 *  window's answers. */
export function botRight(q: Question, v: Verdict, call: unknown, answers: { playerId: string; answer: unknown }[], facts?: AnswerFacts): boolean | null;
/** A9: who's right on every leg of a parlay in one window. */
export function allRight(legs: { q: Question; v: Verdict | undefined; answers: { playerId: string; answer: unknown }[] }[], facts?: AnswerFacts): Set<string>;
/** A11 part 2b: the facts as they stood once episode `k` was in (the walk's totals through it). */
export function factsThrough(facts: AnswerFacts, k: number): AnswerFacts;
/** A9: what a shrinking call is worth, as it was made (its late, changes). */
export function shrunk(q: Question, worth: number, a?: { late?: number; changes?: number } | null): number;
export const WAGER_TOTAL: "total";
/** C6, money: a stake's odds when the question leaves them out; a bank's most at the start, and its default (out at zero or not). */
export const ODDS: "even";
/** Round e3b: what a right stake returns, times its stake: even money 2, a fixed payout as it is; null for the pool's and for a
 *  question with no stake. */
export function oddsTimes(q: unknown): number | null;
/** A split bet (the user, 2026-12-12): up to MAX_SPLIT picks sharing a stake evenly, each share at least SPLIT_LEAST in SPLIT_STEP's. */
export const MAX_SPLIT: number;
export const SPLIT_LEAST: number;
export const SPLIT_STEP: number;
/** A question's split bet as read ({ most, odds: what a right share returns, times; least; step }), or null. */
export function splitBet(q: unknown): { most: number; odds: number | "likely"; least: number; step: number } | null;
/** A split bet's losing shares in one window, by seat. */
export function splitLost(q: Question, v: Verdict | undefined, answers: { playerId: string; answer: unknown }[], facts?: AnswerFacts): Map<string, number>;
/** L3 part 3b: an over/under's line that's the game's own (Question.line), kept when the question opens in a league. */
export const LINE_GAME: "game";
/** L3 part 3b: a kept line's key (AnswerFacts.lines): the question, its window (0 asked once) and the game (an episode's one: ''). */
export function lineKey(q: { id: string }, window: number, event: string): string;
export const MAX_BANK: number;
export const BANK: { out: boolean };
/** Round e3b: a bank's most bonus bets each episode; the reserved window a seat's bonus cover is graded under ("$bonus|episode" in
 *  AnswerLogic.grade's `earned`), never a question's id. */
export const MAX_BONUS: number;
export const BONUS_LINE: "$bonus";
/** A game of questions' bank as bankOf reads it: bonus 0 and most null when the spec leaves them out; out false with bonus bets. */
export interface Bank {
  start: number;
  out: boolean;
  bonus: number;
  most: number | null;
  /** The most bonus bets on one bet; null: any of them. */
  one: number | null;
}
/** C6: a game of questions' bank, { start, out, bonus, most, one }, or null. */
export function bankOf(spec: GameSpec | SpecInput | null | undefined): Bank | null;
/** C6: whether a question's stake is drawn from a bank or your points as they stand (a wager of any of them, or any stake beside a
 *  bank): what answers.ts holds it to. */
export function drawsOnBank(q: Question, bank: { start: number } | null): boolean;
/** A8: a pairs question's pairs, drawn from who was in at the game's start (the same every time). */
export function pairsFrom(q: Question, ids: string[]): string[][];
/** A8: a pair's key for its answers ({ "a|b": who }): its two ids, sorted. */
export function pairKey(pair: string[]): string;
export const RANKS: readonly string[];
export const MAX_ORDER: number;
/** The one set of size limits (an Outlast team; a lineup's starters and bench; a lineup's whole team). */
export const MAX_TEAM: number;
export const MAX_STARTERS: number;
export const MAX_BENCH: number;
export const MAX_LINEUP_TEAM: number;
export const MAX_BET_POINTS: number;
export const DRAFT_TIMERS: number[];
export const WAIVER_HOURS: number[];
export const REPLACE_RULES: SpecWaivers["replace"][];
export const WAIVER_FEELS: SpecWaivers["feel"][];
export const WAIVER_ORDERS: SpecWaivers["order"][];
/** Two values the same, whatever order their keys are in. */
export function sameValue(a: unknown, b: unknown): boolean;
/** Settings fields a spec can write, and those that aren't the game at all. */
export const OWNED: string[];
export const OUTSIDE: string[];

/** The episode a span plays from: its number, a phase start's `at`, or null while it waits for its phase. */
export function spanStart(span: SpecSpan | null | undefined): number | null;
/** The phase a span starts at, or null. */
export function spanPhase(span: SpecSpan | null | undefined): string | null;
/** A12 part 1: the episode a span plays through (an end at a phase's once it's settled), or null. */
export function spanEnd(span: SpecSpan | null | undefined): number | null;
/** A12 part 1: the phase a span ends before, or null. */
export function spanEndPhase(span: SpecSpan | null | undefined): string | null;
/** A12 part 1: a game in stages' most stages, a stage's longest name, the overall's most places, its default, and the games a stage
 *  can be. */
export const MAX_STAGES: number;
export const MAX_STAGE_NAME: number;
export const MAX_PLACES: number;
export const OVERALL: SpecOverall;
export const STAGE_KINDS: LeagueTypeId[];
/** A12 part 2: a stage a format change starts: its `on` defaults (MAJOR, once), how a change is taken by default, the most copies of
 *  a stage that starts again, a stage's `on` whole, and the game a copy plays (its start at `from`). */
export const ON_CHANGE: SpecOn;
export const CHANGES: SpecChanges;
export const MAX_COPIES: number;
export function stageOn(stage: unknown): SpecOn | null;
export function stageGame(stage: SpecStage, from?: number): GameSpec;
/** A12 part 2b: the game a stage's own league plays (stageGame), its 'next-stage' fallbacks read as 'void' there. */
export function stageLeagueGame(stage: SpecStage, from?: number): GameSpec;
/** A12 part 2b: where a game says 'next-stage' (paths); whether stage i is the one the stage before's fallback starts. */
export function nextStageAts(game: unknown): string[];
export function fallsTo(stages: unknown[], i: number): boolean;
/** A12 part 3: a side stage's defaults and its most `held`, a stage's `side` whole (null for one of the game's own), and how many of
 *  a game's stages are its own (its side stages come after them). */
export const SIDE: SpecSide;
export const MAX_HELD: number;
export function stageSide(stage: unknown): SpecSide | null;
export function mainCount(stages: unknown[]): number;
/** A12 part 4a: a stage alongside the game's own stages (true), or null; and a stage beside them, side or alongside. */
export function stageAlongside(stage: unknown): true | null;
export function isBeside(stage: unknown): boolean;
/** A12 part 4b: a show's id, the highest season number, the season a stage plays on (null: the game's own), a season's key
 *  ("<show>/<number>"), two stages on the same season, a game with a stage on another season, and one with an own stage there. */
export const SHOW_ID: RegExp;
export const MAX_SEASON: number;
export function stageSeason(stage: unknown): SpecSeason | null;
export function seasonKey(season: unknown): string | null;
export function sameSeason(a: unknown, b: unknown): boolean;
export function onSeasons(stages: unknown): boolean;
export function crosses(stages: unknown): boolean;
/** The league type a game is made as before its spec is written: a game of questions as a pool, any other as itself. */
export function madeAs(kind: LeagueTypeId): LeagueTypeId;

/** A10 part 1: a draft's most group slots, and a slot's defaults when the spec leaves them out. */
export const MAX_GROUP_SLOTS: number;
export const MAX_IR: number;
export const GROUP_SLOTS: GroupSlots;
/** A10 part 2: a pool's most lives, buybacks, mulligans and a buyback's most cost; a buyback's and a second pick's defaults. */
export const MAX_LIVES: number;
export const MAX_COOP_LIVES: number;
export const MAX_BUYBACKS: number;
export const MAX_MULLIGANS: number;
export const MAX_BUYBACK_COST: number;
export const BUYBACK: { times: number; before: null };
export const SECOND_PICK: { fallback: "void" | "counts" };
/** A11 part 2: a pick that never repeats, its fallback's default; last one standing's end defaults, a draft's and a pool's. */
export const NEVER: { fallback: "miss" | "skip" };
export const DRAFT_END: { oneLeft: "ends" | "plays" };
export const POOL_END: { oneLeft: "ends" | "plays"; allOut: "points" | "share" | "back" };
/** A11 part 2b: a game of questions' race, cuts and lives, read the one way the engine and the words read them (their ends'
 *  defaults ANSWERS_END); null for a game of questions with none of them, or any other game. */
export const ANSWERS_END: { oneLeft: "ends" | "plays"; allOut: "points" | "share" | "back" };
/** A11 part 3: a co-op game's default for who saves a night (one of you seeing it coming). */
export const COOP: { saves: "one" | "third" | "most" | "all" };
export interface AnswerParts {
  race: { to: number } | null;
  cuts: { at: { every: number } | { episode: number } | { phase: string }; out: number | "half"; tie: "keep" | "all"; quiet: "cut" | "skip" }[];
  lives: number | null;
  /** The questions a wrong answer, or none, costs a life on (none without lives). */
  on: string[];
  oneLeft: "ends" | "plays" | null;
  allOut: "points" | "share" | "back" | null;
  /** A11 part 3: co-op (rank.by "coop" with lives: the couch's together), who saves a night; null otherwise. */
  coop: { saves: "one" | "third" | "most" | "all" } | null;
  /** A11 part 4b: head to head (rank.by "matchups"), as matchupParts reads it; null otherwise. */
  matchups: MatchupParts | null;
  /** A11 part 5: teams of players, as teamParts reads them; null otherwise. */
  teams: TeamParts | null;
  /** A11 part 5b: a handicap, as handicapParts reads it; null otherwise. */
  handicap: HandicapParts | null;
  /** C5: weeks won, as weekParts reads it; null otherwise. */
  weeks: WeekParts | null;
  /** C6: a bank at zero that's out (score.bank.out): whoever's on nothing after a night goes out. */
  broke?: true;
}
export function answerParts(spec: GameSpec | SpecInput | null | undefined): AnswerParts | null;
/** A11 part 5: teams of players' defaults (drawn at the game's start, a team's points its members' mean, someone unplaced onto the
 *  smallest team), the most teams, a name's most characters. */
export const TEAMS: { made: "draw" | "choose"; score: "sum" | "mean"; unplaced: "smallest" | "none" };
export const MAX_PLAYER_TEAMS: number;
export const MAX_TEAM_NAME: number;
export interface TeamParts {
  of: number;
  made: "draw" | "choose";
  score: "sum" | "mean";
  unplaced: "smallest" | "none";
  /** One a team: the spec's name, else null. */
  names: (string | null)[];
}
/** Teams of players as the engine plays them, read the one way from a whole spec; null for a game that isn't played in teams (or
 *  one the engine doesn't play them on: a draft or a game of questions, ranked by its total or head to head, with no race). */
export function teamParts(spec: GameSpec | SpecInput | null | undefined): TeamParts | null;
/** A11 part 5b: a handicap's defaults (newcomers, new to the couch) and its most points an episode. */
export const HANDICAP: { who: "new"; newTo: "couch" | "show" };
export const MAX_HANDICAP: number;
export interface HandicapParts {
  points: number;
  who: "new";
  newTo: "couch" | "show";
}
/** A handicap as the engine plays it, read the one way from a whole spec; null for a game without one (or one the engine doesn't
 *  play it on: a draft or a game of questions, not co-op or a stock market ranked by worth). */
export function handicapParts(spec: GameSpec | SpecInput | null | undefined): HandicapParts | null;
/** A11 part 4: head to head's defaults (the one the round robin leaves out plays the median; a night nobody scores counts for
 *  nobody), the playoffs' most, and how many rounds the top `teams` take, one an episode. */
export const MATCHUPS: { odd: "median" | "bye"; quiet: "skip" | "tie"; tie: "half" | "season" };
/** How a level game is settled in a league made from now on, and what writes it into one as it's made. */
export const NEW_TIE: "half" | "season";
export function newTies<T>(spec: T): T;
export const MAX_PLAYOFF_TEAMS: number;
/** The rank keys that are head to head's: playoffs, odd, quiet, tie. */
export const MATCHUP_KEYS: readonly ("playoffs" | "odd" | "quiet" | "tie")[];
export function playoffRounds(teams: number): number;
/** L4 part 1b: how many categories a game compares; a categories game's ranks; a spec's categories (null when it has none). */
export const MAX_CATEGORIES: number;
export const CATEGORY_RANKS: readonly ("categories" | "matchups" | "roto")[];
export function categoriesOf(spec: unknown): string[] | null;
export interface CategoryParts {
  by: "categories" | "matchups" | "roto";
  categories: string[];
  /** Head to head's (null for roto). */
  odd: "median" | "bye" | null;
  quiet: "skip" | "tie" | null;
  playoffs: { teams: number; rounds: number; from: number | null } | null;
}
/** A game ranked by a sport's categories, read the one way from a whole spec; null for a game that isn't one. */
export function categoryParts(spec: GameSpec | SpecInput | null | undefined): CategoryParts | null;
/** L4 part 2: squares' grids, ways to take them, what an empty square and an unread period do, the defaults, the most pays; a
 *  bracket's rounds' worth; a squares game read the one way (null for a game that isn't one). */
export const SQUARE_GRIDS: readonly (10 | 5)[];
export const SQUARE_TAKES: readonly ("pick" | "deal")[];
export const SQUARE_EMPTY: readonly ("void" | "next")[];
export const SQUARE_UNREAD: readonly ("final" | "void")[];
export const SQUARES: { grid: 10; take: "pick"; empty: "void"; unread: "final" };
export const MAX_SQUARE_PAYS: number;
export const BRACKET_ROUNDS: readonly ("double" | "same")[];
export function squaresParts(spec: GameSpec | SpecInput | null | undefined): SquaresParts | null;
export interface MatchupParts {
  odd: "median" | "bye";
  quiet: "skip" | "tie";
  /** A level game: half a win each, or to whoever has more points this season. */
  tie: "half" | "season";
  /** `from`: its first round when the spec says it, else null (the game's last `rounds` episodes). */
  playoffs: { teams: number; rounds: number; from: number | null } | null;
}
/** Head to head as the engine plays it, read the one way from a whole spec; null for a game that isn't (a draft's, and a game of
 *  questions' since A11 part 4b). */
export function matchupParts(spec: GameSpec | SpecInput | null | undefined): MatchupParts | null;
/** C5: weeks won (rank.by "weeks"), its fallback for a tied week. */
export interface WeekParts { ties: "all" | "split" | "none" }
export const WEEKS: WeekParts;
/** C5: a pick of several each episode takes up to MAX_PICKS; score.only names up to MAX_ONLY moments. */
export const MAX_PICKS: number;
export const MAX_ONLY: number;
/** C5: weeks won as the engine plays it, read the one way from a whole spec; null for a game that doesn't rank by it. */
export function weekParts(spec: GameSpec | SpecInput | null | undefined): WeekParts | null;
/** C5: a pick each episode scored by what they do (score.by "moments"). */
export function momentsPick(spec: unknown): boolean;
/** C5: what one moment counts in a game scored by moments (score.only, score.hits), `dflt` the rulebook's own points. */
export function momentWorth(score: { points?: Record<string, number> | null; only?: string[] | "card"; hits?: string }, id: string, dflt: number, at?: string[]): number;
/** C7: a new card each week. */
export const MAX_CARD: number;
export const CARD: { from: "moments"; fallback: "spec" };
export const CARD_TAKES: string[];
export const CARD_ANSWERS: string[];
export function drawInTurn<T>(list: T[], each: number, episode: number): T[];
export function cardOf(s: unknown): { from: string; each: number; of: string[]; fallback?: string; closes?: number; hostAnswers?: boolean } | null;
/** C7: a card's lines for an episode; part 2, a card the bot chooses reads the episode's choice, and is null while it isn't out. */
export function cardLines(card: { from?: string; of: string[]; each: number; fallback?: string } | null, episode: number, choice?: CardChoice | null): string[] | null;
export function isCardQuestion(q: unknown): boolean;
export function isCardLine(q: unknown): boolean;
export function cardMoment(q: Question, episode: number, choice?: CardChoice | null): string | null;
/** C7 part 2: whether a line's card isn't out yet at an episode (a card the bot chooses, nothing stamped for it). */
export function cardWaiting(q: Question, episode: number, choice?: CardChoice | null): boolean;
/** C7 part 2: a card the bot chooses. */
export function botCard(card: unknown): boolean;
/** A14 part 6: a card a host writes (a different one of the players each episode). */
export function hostCard(card: unknown): boolean;
/** A14 part 6: a card chosen before each episode, by the bot or a host (its lines read the episode's stamp). */
export function chosenCard(card: unknown): boolean;
/** A14 part 6: a host's lines as written, those on the list, none twice, `each` at most. */
export function hostLines(of: string[], each: number, choice: CardChoice): string[];
/** A14 part 6: a card a host writes: the most hours before its episode the host has, and its defaults. */
export const MAX_HOST_HOURS: number;
export const HOST_CARD: { closes: number; hostAnswers: boolean };
/** C7 part 2: `each` of `of` for an episode as the bot ranked the season's moments. */
export function rankedLines(of: string[], each: number, episode: number, choice: CardChoice): string[];
/** C7 part 2: how many hours before its episode airs a card the bot chooses is out. */
export const CARD_OUT_HOURS: number;
/** C7 part 2: an episode whose card came out without the bot's choice. */
export const CARD_FALLBACK: CardChoice;
/** C7 part 2: an episode's stamp for a card the bot chooses (episode.cardChoice): the bot's ranking of the season's moments, or the
 *  card's fallback once it came out without one. */
export type CardChoice = { moments?: string[]; cannot?: string[]; fallback?: true; host?: string | null; how?: "host" | "fallback" };
export function onlyCard(score: unknown): boolean;
export function onlyAt(s: unknown, episode?: number, choice?: CardChoice | null): string[] | undefined;
export function askOf(s: unknown): Question[];
export function linesAsked(s: unknown): number;
/** A game of questions: nothing held, scored by its own questions (not Weekly Calls' calls). */
export function questionsGame(spec: unknown): boolean;
/** A pool: a pick each episode, scored by whether it stays in (or scores). */
export function isPool(spec: unknown): boolean;
/** C2 part 4b: a pool ranked by its points or head to head on them, with nobody knocked out (no lives, race or cuts): its series of
 *  totals is its picks', so teams of players and a handicap play on it too. */
export function poolByPoints(spec: unknown): boolean;
/** The question whose people split two level at the end (rank.level 'lasted'): who makes the final three, said once. */
export function lastedQuestion(spec: unknown): Question | null;
/** A question a life can ride on: asked each episode, about that episode alone. */
export function livesQuestion(q: unknown): boolean;
/** A10 part 2: a pool's lives (null: none, nobody's out), mulligans (0: none), buyback (with lives, its defaults filled), second
 *  pick and last one standing, read the one way the engine and the words read them; null for a pool with none, or no pool. */
export interface PoolParts {
  lives: number | null;
  mulligans: number;
  buyback: PoolBuyback | null;
  second: { fallback: "void" | "counts" } | null;
  standing: boolean;
  /** A11 part 2: a pick that never repeats (its fallback), else null; last one standing's end, with lives ranked standing (else
   *  null). */
  never: { fallback: "miss" | "skip" } | null;
  oneLeft: "ends" | "plays" | null;
  allOut: "points" | "share" | "back" | null;
}
export function poolParts(spec: GameSpec | SpecInput | null | undefined): PoolParts | null;
/** docs/PLAN-at-risk.md: the ways out a pool that stays in counts (score.ways, the exits' own names), or null: anyone who leaves. */
export function poolWays(spec: GameSpec | SpecInput | null | undefined): string[] | null;
/** G3 part 3b: who a game picks from beyond everyone still in (teams: ESPN team ids, positions: position group keys), or null. */
export function poolFilter(spec: GameSpec | SpecInput | null | undefined): { teams?: string[]; positions?: string[] } | null;
/** Whether a game needs its season's people (docs/PLAN-settle-once.md step 1): false only for one whose every question a sport's game
 *  settles itself (a Pick'em, an over/under), nothing held, counted or filtered. */
export function needsPeople(spec: GameSpec | SpecInput | null | undefined): boolean;
/** G3 part 3b: how many can be drafted as the exclusive count counts them (ctx.pool, or those of ctx.poolOf in a filter), or null. */
export function poolCount(spec: GameSpec | SpecInput, ctx: SpecContext): number | null;
/** G3 part 3b: whether one person ({ team, position }) is in a filter's pool. */
export function inFilter(filter: { teams?: string[]; positions?: string[] }, person: { team: string | null; position: string | null } | null | undefined): boolean;
/** A10 part 3: a spread draft's defaults, a draw's ownership said alone, and a spread's bounds for a team of `each` over
 *  `groups` groups (null: not divided). */
export const DRAFT_ACROSS: { then: "keep" };
export const DRAW_OWN: "exclusive";
export function spreadBounds(each: number, groups: number): { least: number; most: number } | null;
/** A10 part 3b: a budget's most and defaults, a sealed bid sheet's most bids, a salary cap's highest price when it's left out,
 *  and a draft's prices read from a whole spec (null: none). */
export const MAX_BUDGET: number;
export const BUDGET: { total: number; floor: number };
export const CAP: { gone: "zero" | "last" };
export const AUCTION: { fallback: "fill" | "short" };
export const MAX_BIDS: number;
export function ceilingFor(total: number, each: number, floor: number): number | null;
export interface BudgetParts {
  auction: boolean;
  total: number;
  floor: number;
  ceiling?: number | null;
  gone?: "zero" | "last";
  fallback?: "fill" | "short";
  trade?: { fee: number };
  left?: "cash" | "lost" | "bids";
  holds?: "paid";
}
/** A budget that holds what was paid: how big a team can be, whether a spec is one, and its waivers where the spec leaves them out (whoever goes home replaced,
 *  one change besides after every episode). */
export const PAID_EACH: { min: number; max: number };
export function paidOf(spec: unknown): boolean;
export function paidWaivers(): SpecWaivers;
/** A10 part 3c: a stock market's defaults (a trade costs nothing; the money left over is cash), its waivers when the spec leaves
 *  them out (a window after every episode, the whole team each), and whether a spec is one. */
export const TRADE: { fee: number };
export const MARKET_LEFT: "cash";
export function marketWaivers(each: number): SpecWaivers;
export function marketOf(spec: unknown): boolean;
/** C4: how a waiver move of `kind` holds whom it brings in: the waivers' own for it, else the draft's. */
export function waiverOwnOf(spec: unknown, kind: "replace" | "swap"): "exclusive" | "shared";
export function budgetParts(spec: GameSpec | SpecInput | null | undefined): BudgetParts | null;
/** A10 part 4: keepers' defaults, and keepers read from a whole spec (null: none). */
export const KEEP: { each: number; fallback: "best" | "none" };
export function keepParts(spec: GameSpec | SpecInput | null | undefined): { each: number; from: string | null; cost: "place" | "round" | "price"; fallback: "best" | "none" } | null;
/** A captain (BACKLOG 1186): whether one can go on this game; the game with its multiplier set (0: none; switched on, nobody's captain twice in a row); and a game as it's changed, less one it can't
 *  have any more. */
export function canCaptain(spec: unknown): boolean;
export function withCaptain<T>(spec: T, times: number): T;
export function captainFits<T>(spec: T): T;
export const CAPTAIN_TIMES: number;
/** Whether a pool covers every pick of an exclusive draft: people x each <= pool. */
export function covers(o: { pool: number; people: number; each: number }): boolean;
/** A10 part 4b: a shared seat's default people, the most one seat holds, and how many a whole spec's seat holds (1 unless shared). */
export const SEATS: { people: number };
export const MAX_SEAT_PEOPLE: number;
/** The questions a guess can be put in for when somebody leaves one; whether a game has one (or a pick an episode); and whether this one does it (extras.forgot). */
export function guessable(q: Question | null | undefined): boolean;
export function guessFits(spec: GameSpec | SpecInput | null | undefined): boolean;
export function guesses(spec: GameSpec | SpecInput | null | undefined): boolean;
export function seatPeople(spec: GameSpec | SpecInput | null | undefined): number;
/** A10 part 4b: the teams the exclusive count counts (ctx.teams, else ctx.couch), or null. */
export function teamsOf(ctx: SpecContext | null | undefined): { n: number; said: string } | null;
/** The spec with everything it leaves out filled in (the preset's, or the defaults); never mutates it. */
export function fullSpec(spec: SpecInput | GameSpec): GameSpec;
/** The league type today's engine plays it as, or null. */
export function typeOf(spec: SpecInput | GameSpec): LeagueTypeId | null;
/** typeOf on a spec that's already whole, without copying it. */
export function playsAs(spec: GameSpec): LeagueTypeId | null;
/** The league type's flags, worked out from a whole spec. */
export function flagsOf(spec: GameSpec): {
  hasRoster: boolean; hasActiveRoster: boolean; hasBestBall: boolean; hasGroupSlots: boolean; hasKeepers: boolean; hasWeeklyPicks: boolean; hasCalls: boolean; hasQuestions: boolean; hasDraftQuestions: boolean; hasBingo: boolean; hasSquares: boolean;
  hasRace: boolean; hasCuts: boolean; hasAnswerLives: boolean; hasCoop: boolean; hasMatchups: boolean; hasCategories: boolean; hasWeeks: boolean; hasTeams: boolean; hasHandicap: boolean; hasStages: boolean;
  supportsReplenish: boolean; supportsTrade: boolean; supportsFinalePredictions: boolean;
};
/**
 * What's wrong with it; with ctx, the data-can-settle rule too. opts.league: it's a league's own (every write to a
 * league), so its couch-answered moments (Make it ours) and points for moments its rules don't have stay as they are;
 * opts.was, with it: the spec it's changing from, so the size limits hold for what grows.
 */
/** A place or a range of them in a stat's points by place ("1", "4-10"), or null. */
export function placeRange(key: string): { min: number; max: number } | null;
export function specProblems(spec: unknown, ctx?: SpecContext | null, opts?: { league?: boolean; was?: SpecInput | GameSpec }): SpecProblem[];
/** What it needs that isn't built yet; empty when today's engine plays it. */
export function specWaitsFor(spec: SpecInput | GameSpec): SpecWait[];
/** The spec a league's settings play, from its fields. */
export function specOf(settings: Partial<LeagueSettings> | Record<string, unknown> | null | undefined): GameSpec;
/** The spec a league plays: its carried settings.game, else specOf. Read only. */
export function gameOf(settings: Partial<LeagueSettings> | Record<string, unknown> | null | undefined): Readonly<GameSpec>;
/** A side bet's points, 1 to MAX_BET_POINTS. */
export function clampBet(v: unknown): number;
/** The settings fields a spec writes, or null when it has problems or no game plays it today. */
export function settingsOf(spec: SpecInput | GameSpec): SpecFields | null;
export function ownedFields(spec: SpecInput | GameSpec): string[] | null;
/** The settings with the spec's fields written into a copy, or null when settingsOf has none. */
export function withSpec<T extends object>(settings: T, spec: SpecInput | GameSpec): T | null;
export function describeSpec(spec: SpecInput | GameSpec, ctx?: SpecContext | null): SpecDescription;

/** G4 (roll.js): Randomize. A page is G1's { ctx, pack } or a SpecContext alone. */
export type RollLength = "one" | "few" | "half" | "rest" | "phase" | "until-phase" | number | SpecSpan;
export interface RollLocks {
  length?: RollLength;
  play?: "draft" | "pick" | "questions" | "card";
  base?: "outlast" | "lineup" | "best-ball" | "pool" | "picks" | "questions" | "bingo" | "calls";
  win?: "total" | "streak" | "standing" | "matchups" | "weeks" | "coop" | "race";
  /** Ids of ROLL.twists, up to two; [] for none. */
  twists?: string[];
  /** Part of a spec held over whatever's rolled (what someone typed). */
  keep?: SpecInput;
  /** E1d: only a game computer players play (a roll with them). */
  bots?: boolean;
}
export interface RollResult {
  ok: boolean;
  /** The seed it landed on: rolling it again is the same game in one try. */
  seed: number | string;
  tries: number;
  spec: SpecInput | null;
  base: string | null;
  win: string | null;
  twists: string[];
  length: string | null;
  describe: SpecDescription | null;
  problems: SpecProblem[];
  waits: SpecWait[];
  /** Why the nearest it found doesn't play (ok false), else null. */
  why: string | null;
}
export interface RollWeights {
  bases: Record<string, number>;
  twists: Record<string, number>;
  wins: Record<string, number>;
}
export function rollSpec(page: { ctx?: SpecContext | null; pack?: unknown } | SpecContext | null, locks?: RollLocks | null, seed?: number | string, opts?: { weights?: RollWeights | null; tries?: number }): RollResult;
export function weightsFrom(rows: unknown[], ctxOf: (row: { page?: unknown }) => SpecContext | null): RollWeights;
export const ROLL: { bases: { id: string; play: string }[]; wins: string[]; twists: { id: string; cost: number }[]; lengths: string[]; plays: string[]; budget: number; tries: number };
