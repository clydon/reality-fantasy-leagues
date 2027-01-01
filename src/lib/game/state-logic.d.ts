// Ambient typing for state-logic.js (forked from the live app -- see the provenance comment at
// that file's top), covering what this repo's components actually call. Not exhaustive — extend
// as more of the file gets used.
import type { LeagueState, ScoreRow, DraftTurn, Player, LateJoin, Castaway, Tribe, Bet, BetAnswer, Episode, PickEmPick, ScoringEvent, EpisodeProposalPayload, MidSeasonLogEntry, PickQueue, PickAsk, WaiverPeriod, WaiverRun, WaiverClaim, WaiverPair, WaiverWindows, ReplaceRule, WaiverFeel, WaiverRecommendation, GroupSlotPick, FormatGroup, EpisodeFormatGroups } from "./types";
import type { AuctionTable, PlacedBid, SheetBid } from "./auction-team.js";
import type { GameFormat, SeasonChange, SeasonChangeSkip } from "./formats/index.js";
import type { GameSpec, SpecContext, SpecInput, SpecProblem, Question, AnswerFacts, Verdict, GroupSlots, PoolParts, flagsOf } from "./game-spec/index.js";

/** Somebody on a team where what you paid holds (PaidLogic): `fresh`, they came in for the next episode, and how (`via`), when and whose doing it was. */
export interface PaidHeld {
  id: string;
  paid: number;
  fresh?: boolean;
  via?: "pick" | "for" | "auto";
  at?: string;
  by?: string;
  tx?: string;
}
/** A seat as it stands between two episodes: who the last one left it with, who it has now, the places whoever went left and who's in each, and how many it can still
 *  change. `first`: before its first episode, when anybody in it can go again. */
export interface PaidSeat {
  after: number;
  first: boolean;
  total: number;
  places: number;
  prices: Map<string, number>;
  since: PaidHeld[];
  team: PaidHeld[];
  gone: { id: string; paid: number; in: string | null }[];
  /** Taken out, with nobody in for them yet. */
  left: string[];
  changes: number;
}
/** One thing done. `back`: how many things there were to take back when it was tapped. */
export type PaidMove = { buy: string } | { out: string } | { swap: [string, string] } | { fill: true } | { back: number };

/** Step R1: what a game is made of, read from its spec (state-logic.js piecesOf): its draft mechanic and its scorer (the two
 *  strategies), the parts of the spec that pick them, and what it has (game-spec flagsOf). */
export type GamePieces = ReturnType<typeof flagsOf> & {
  draft: unknown;
  scorer: unknown;
  /** get.by: a draft, a pick each episode, a bingo card, nothing. */
  holds: GameSpec["get"]["by"];
  /** count's kind: all, start (a lineup), best (best ball), pick; null when nothing is held. */
  counts: "all" | "start" | "best" | "pick" | null;
  /** score.by: place (Outlast), moments, survive (a pool), answers, lines (bingo), stages. */
  scores: GameSpec["score"]["by"];
  ranks: GameSpec["rank"]["by"];
};

/** Someone's exit as it stood at an episode (StintLogic.at). `episode` 0, `recorded` false: history with no episode to tell by. */
export interface StintExit {
  episode: number;
  id: string | undefined;
  method: string | undefined;
  recorded: boolean;
}
/** Who's in and who's out at an episode's end (`k` left out: now). */
export interface StintReader {
  exit(c: Castaway | null | undefined, k?: number): StintExit | null;
  gone(c: Castaway | null | undefined, k?: number): boolean;
  /** Out going into episode n. */
  goneBefore(c: Castaway | null | undefined, n: number): boolean;
  /** They came back into the game in episode n. */
  backIn(c: Castaway | null | undefined, n: number): boolean;
  /** In the game for any of episode n: in going into it, or back in it. */
  playedIn(c: Castaway | null | undefined, n: number): boolean;
  /** In the game for any of episode n or anything after. */
  playedSince(c: Castaway | null | undefined, n: number): boolean;
  /** Their exit in episode n, whatever came of them since, or null. */
  leftIn(c: Castaway | null | undefined, n: number): StintExit | null;
  /** Their place in the order people went (the first out 1) as it stood then; null while in, or with none recorded. */
  place(c: Castaway | null | undefined, k?: number): number | null;
}

/** Step A10 part 1: what a player's group slot holds in an episode (GroupSlotLogic.standing). */
export interface GroupSlotStanding {
  pick: GroupSlotPick | null;
  /** The episode its latest pick was made for. */
  from: number | null;
  status: "held" | "void" | "dropped" | "waiting" | "empty";
  /** A held slot's people, the league's castaway ids, and how many the group has as research says (its mean's). */
  members: string[];
  size: number;
  /** Held though its lock or play wasn't sure (a game that follows the people). */
  unsure: boolean;
  why: string[];
  /** A dropped slot's: the episode its group ended at. */
  endedAt?: number;
}
export interface GroupSlotIndex {
  eps: Map<number, Episode>;
  /** Whether someone had gone home before episode k. */
  leftBefore: (castawayId: string, k: number) => boolean;
}
export interface GroupSlotLine extends GroupSlotStanding {
  slot: number;
  points: number;
}

/** One pick's outcome on a decided episode (A10 part 2's flags only on a pool with them). */
/** Step A11 part 1: one scored episode of a draft's knockout walk: every player's total through it, and its parts as a score row
 *  has them. */
interface KnockoutEpisode {
  number: number;
  quiet: boolean;
  totals: Map<string, number>;
  rows: Map<string, { locked: number; banked: number; bonus: number; finale: number }>;
}
/** C2 part 4b: a series of totals with no score rows (a pool's, from its picks; the teams' the knockouts walk). */
interface SideEpisode {
  number: number;
  quiet: boolean;
  totals: Map<string, number>;
}
/** C2 part 4b: teams of players knocked out or racing, as the knockouts' walk has them: each team's out (the last episode that counts
 *  for it), the teams in it (each from the first episode anyone's on it), and each episode it walked, with the teams' totals. */
interface TeamKnockouts {
  out: Map<string, number>;
  sides: string[];
  walked: SideEpisode[];
}
/** The knockouts' walk (KnockoutLogic.run): who's out (each seat's last episode that counts), where it ends, the seats' series, and
 *  (C2 part 4b) the teams' walk. */
interface KnockoutRun {
  out: Map<string, number>;
  ends: number | null;
  series: KnockoutEpisode[];
  teams: TeamKnockouts | null;
  /** A game that waits for everybody (KnockoutLogic.waitsForAll): what has fallen for good, and the first cut due that waits, with the
   *  seats (or teams) it waits for. */
  keep?: import("./sequence/index.js").KeptOut;
  held?: { k: number; ids: string[] } | null;
}

interface PickEmOutcome {
  correct: boolean | null;
  points: number;
  forgiven?: boolean;
  lifeLost?: boolean;
}
/** A row of a pool's season (PickEmLogic.history): one episode, its pick (and a second pick), the streak after it; with lives,
 *  the lives left, `boughtBack` (its cost) or `out` (for good) when it emptied them. Step A11 part 2: `skipped`, a night a pick
 *  that never repeats had nobody left to pick, skipped by its fallback (nothing counts); `spared`, the night everyone left went
 *  out, taken back (allOut 'back'). */
export interface PickEmHistoryRow extends PickEmOutcome {
  episode: number;
  postMerge: boolean;
  castawayId: string | null;
  /** A pick made ahead with backups (E3's pool): the one chosen, when a backup stood in for it (or nobody did: castawayId null). */
  cameInFor?: string;
  /** docs/PLAN-at-risk.md: how a right pick left all the same, a way out this pool doesn't count ("Murdered"). */
  leftAnyway?: string;
  /** Put in for them, since they'd left it (GuessLogic). */
  guessed?: true;
  streak: number;
  second?: PickEmOutcome & { castawayId: string; void?: boolean };
  lives?: number;
  boughtBack?: number;
  out?: boolean;
  skipped?: boolean;
  spared?: boolean;
}
/** A player's pool season (PickEmLogic.history, pickEmHistory): its rows and streaks; a pool's parts (A10 part 2) add their
 *  fields only when it has them; A11 part 2's `shared`, out the night everyone left went out, sharing the win. */
export interface PickEmHistory {
  rows: PickEmHistoryRow[];
  total: number;
  longestStreak: number;
  currentStreak: number;
  lives?: number | null;
  out?: number | null;
  mulligans?: number;
  buybacks?: number;
  cost?: number;
  shared?: boolean;
}

/** One question in guided first-time setup, in the order it should be asked. */
/** A season_cast row as the cast-linking functions read it. */
export interface SeasonCastRef {
  id: string;
  name: string;
  tribeName?: string | null;
  photoUrl?: string | null;
  /** What they go by (cast-name.js); null: their first name; absent: this reader doesn't say. */
  goesBy?: string | null;
  /** The episode they come in at, where it isn't the first; null: from the start; absent: this reader doesn't say. */
  shownFrom?: number | null;
}

export interface SeasonCastLinkPlan {
  links: { seasonCastId: string; seasonName: string; castawayId: string; castawayName: string; how: "id" | "exact" | "forgiving" }[];
  /** Rows no castaway matched. */
  unmatched: { seasonCastId: string; seasonName: string }[];
  /** Rows that matched more than one castaway, or reached for one another row also reached for. */
  ambiguous: { seasonCastId: string; seasonName: string; how: "exact" | "forgiving"; candidates: string[] }[];
  /** Castaways no row claimed. */
  unlinked: { castawayId: string; castawayName: string }[];
}

export interface SetupStep {
  id: "name" | "show" | "season" | "type" | "ownership";
  label: string;
  done: boolean;
  /** Currently-selected answer, for rendering the checklist as a summary. Null when unanswered. */
  value: string | null;
  /** True for the steps that arrive pre-filled with a working default rather than a real choice. */
  defaulted?: boolean;
  /** Absent unless the step can drop out for a league type it's meaningless for. */
  applies?: boolean;
}

export interface LeagueType {
  id: string;
  name: string;
  description: string;
  supportsReplenish: boolean;
  supportsTrade: boolean;
  supportsFinalePredictions: boolean;
  // See LEAGUE_TYPES' own comment in state-logic.js: orthogonal to the three supports* flags
  // above, which are about mid-season mechanics on an EXISTING roster. These are about whether a
  // roster (draft, Draft tab, Board grid) exists at all, and whether this league type owes the
  // frontend a per-episode pick UI (Episode Card's "Your Pick" section).
  hasRoster: boolean;
  hasWeeklyPicks: boolean;
  /** Active Roster: per-episode lineups + a scoring-event log (state-logic.js's ActiveRosterLogic). */
  hasActiveRoster: boolean;
  /** Best ball (step A9 part 2): Weekly Lineup's type with no lineups, each episode a team's best n counting. */
  hasBestBall?: boolean;
  /** Weekly Calls: scored from each person's calls (Call it, src/lib/server/calls.ts), which aren't in the state. */
  hasCalls?: boolean;
  /** A game of questions (step A4): scored by its own answers (game_answers, answers.ts), not the state. */
  hasQuestions?: boolean;
  /** C2 part 4c: a draft's own questions beyond its finale predictions (their answers in game_answers, as a game of questions'). */
  hasDraftQuestions?: boolean;
  /** Weekly Bingo: scored from each person's bingo lines (src/lib/server/bingo.ts), which aren't in the state either. */
  hasBingo?: boolean;
}

export interface Show {
  id: string;
  name: string;
  castawayTerm: string;
  tribeTerm: string;
}

declare const StateLogic: {
  Core: {
    uid(prefix: string): string;
    getPlayer(state: LeagueState, id: string): Player | undefined;
    getCastaway(state: LeagueState, id: string): Castaway | undefined;
    getTribe(state: LeagueState, id: string): Tribe | undefined;
    ownersOf(state: LeagueState, castawayId: string): string[];
    ownedCastawayIds(state: LeagueState, playerId: string): string[];
    isOwnedBy(state: LeagueState, castawayId: string, playerId: string): boolean;
    setOwner(state: LeagueState, castawayId: string, playerId: string | null): void;
    addOwner(state: LeagueState, castawayId: string, playerId: string): void;
    removeOwner(state: LeagueState, castawayId: string, playerId: string): void;
    /**
     * Resolves a name from the wiki to a castaway in this league, tolerating the first-name-only
     * form the episode guide and vote grid use. Reports ambiguity instead of picking one.
     */
    findCastawayByName(
      state: LeagueState,
      name: string
    ): { castaway?: Castaway; ambiguous?: string[] };
    /**
     * Resolves a season's spelling to this league's castaway through the season cast link first
     * (castaway.seasonCastId), falling back to findCastawayByName.
     */
    findSeasonCastaway(
      state: LeagueState,
      name: string,
      seasonCast: { id: string; name: string }[] | null | undefined
    ): { castaway?: Castaway; ambiguous?: string[] };
  };
  ScoringLogic: {
    /** C2 part 2: a draft's one walk, the scoring sequence at each episode the game has played once its results are final (the
     *  knockouts' series) and at now (each seat's holdings as the table counts them). */
    walk(state: LeagueState, want?: { series?: boolean; now?: boolean }): { series: KnockoutEpisode[]; now: Map<string, { locked: number; banked: number }> };
    compute(state: LeagueState): ScoreRow[];
  };
  /** A Survival Pool's scoring; a pool with lives ranked by last one standing (step A10 part 2) by standingKey, compared from
   *  its first number on (compareKeys: a's minus b's at the first that differs). */
  PickEmScoringStrategy: {
    compute(state: LeagueState): ScoreRow[];
    standingKey(row: ScoreRow): number[];
    compareKeys(a: number[], b: number[]): number;
  };
  /** The order a game's table ranks a score row in (compareKeys, higher first): a pool's standing or streak, a stock market's
   *  worth (step A10 part 3c), a draft that knocks players out by standing (A11 part 1), else the points. */
  rankKey(state: LeagueState, row: Pick<ScoreRow, "total"> & Partial<ScoreRow>): number[];
  /** Step A10 part 2: a pool's lives, buyback, mulligans and second pick. A11 part 2: a pick that never repeats, and last one
   *  standing's end (one left ending it, the night everyone left goes out), walked everyone together (walk: each one's history,
   *  and the episode it ended at). */
  PickEmLogic: {
    parts(state: LeagueState): PoolParts | null;
    /** The pick that stands for an episode: a pick made ahead with backups, the first of them still in at its start (`cameInFor` the
     *  one chosen; castawayId null when nobody is), else the pick as it is. */
    standing(state: LeagueState, ep: Episode, pick: PickEmPick | null): (Omit<PickEmPick, "castawayId"> & { castawayId: string | null; cameInFor?: string }) | null;
    /** A pick made ahead without spoilers, and its backups in order (the route checks both against the seat's own view). */
    setBlind(state: LeagueState, epId: string, playerId: string, castawayId: string, backups: string[]): void;
    together(parts: PoolParts | null): boolean;
    walk(state: LeagueState, parts: PoolParts): { of: Map<string, PickEmHistory>; ends: number | null };
    /** Every player's history at once, one walk where the pool walks everyone together (the table's). */
    histories(state: LeagueState): Map<string, PickEmHistory>;
    endsAt(state: LeagueState): number | null;
    /** C2 part 4b: the pool's series of totals: each episode it has decided, every seat's points through it (a handicap's added),
     *  what head to head and teams of players read a pool by. */
    series(state: LeagueState): SideEpisode[];
    /** Whether two or more went home in an episode (a winner's exit isn't one): a night a second pick counts. */
    double(state: LeagueState, ep: Episode): boolean;
    /** R1 part 3: whether a pick went home in an episode, as a pool that stays in grades it (on the finale, anyone but the
     *  winner did; false before its results). */
    wentHome(state: LeagueState, ep: Episode, castawayId: string): boolean;
    /** docs/PLAN-at-risk.md: how someone left an episode when it's a way this pool doesn't count (score.ways), else null. */
    leftAnyway(state: LeagueState, ep: Episode, castawayId: string | null | undefined): string | null;
    /** BACKLOG 115: the finale is winner-only for this game (a pool that stays in, on a show that crowns a winner). */
    winnerFinale(state: LeagueState): boolean;
    /** BACKLOG 115: the finale's episode (state.seasonEpisodes) when this game is winner-only there and its span reaches it; else null. */
    finaleEpisode(state: LeagueState): number | null;
    secondCounted(state: LeagueState, ep: Episode, parts?: PoolParts | null): boolean;
    canBuyBack(state: LeagueState, buyback: PoolParts["buyback"], number: number): boolean;
    /** C5: everyone a pick names, in order (a game picking several each episode: its first, then `more`). */
    picked(pick: { castawayId: string; more?: string[] } | null | undefined): string[];
    /** C5: a pick scored by what they do in the episode (score.by 'moments'). */
    byMoments(state: LeagueState): boolean;
  };
  DraftLogic: {
    currentTurn(state: LeagueState): DraftTurn | null;
    isStarted(state: LeagueState): boolean;
    /** A12 part 1: why a draft that opens at its game's start isn't open yet, or null. */
    waits(state: LeagueState): string | null;
    /** Anyone is on a team from the draft. */
    begun(state: LeagueState): boolean;
    /** Rule 2 for a draft (lane 6 part 22): the kickoff a sport's game whose every move closes at its start shuts its draft at, else null. */
    shutsAt(state: LeagueState): string | null;
    /** That kickoff has come: the draft takes no pick (currentTurn reads it over). */
    shut(state: LeagueState, now?: number): boolean;
    /** Its set time has opened it (within a day) and nobody has been told: openByTime opens it, once. */
    openDue(state: LeagueState, now?: number): boolean;
    openByTime(state: LeagueState, now?: number): boolean;
  };
  LEAGUE_TYPES: Record<string, LeagueType>;
  SHOWS: Record<string, Show>;
  /** Guided first-time setup: which of the five basics are answered, and in what order to offer them. */
  SetupLogic: {
    steps(state: LeagueState, leagueName: string | null): SetupStep[];
    isComplete(state: LeagueState): boolean;
    basicsAnswered(state: LeagueState, leagueName: string | null): boolean;
    nextStep(state: LeagueState, leagueName: string | null): string | null;
    isStepVisible(state: LeagueState, leagueName: string | null, stepId: string): boolean;
    complete(state: LeagueState): void;
  };
  /**
   * Catch-up mode: how much of a season this league may see. `revealedThrough` is null in live
   * mode (no gate, every league's behaviour before this existed) or the highest episode number the
   * commissioner has revealed. See RevealLogic's comment in state-logic.js for why this is a
   * derived gate rather than per-episode snapshots of the wiki payload.
   */
  /** A commissioner's say over season rule changes (docs/PLAN-season-rule-changes.md). */
  RuleChangeLogic: {
    offered(state: LeagueState): SeasonChange[];
    adopted(state: LeagueState): SeasonChange[];
    declined(state: LeagueState): { id: string; version: number }[];
    /** Offered changes not adopted or declined at their current version. */
    pending(state: LeagueState): SeasonChange[];
    adoptedStatus(state: LeagueState): { change: SeasonChange; status: "current" | "updated" | "withdrawn" }[];
    /** What adopting it would leave out against this league's rules. */
    fit(state: LeagueState, change: SeasonChange): SeasonChangeSkip[];
    suggestedPoints(state: LeagueState, ev: { defaultPoints: number | { exclusive: number; shared: number } }): number;
    adopt(state: LeagueState, id: string, points?: Record<string, number> | null): { change: SeasonChange; skipped: SeasonChangeSkip[] } | null;
    decline(state: LeagueState, id: string): boolean;
    /** The event ids it took back, or null if it wasn't adopted. */
    remove(state: LeagueState, id: string): string[] | null;
  };
  /** Classic scoring: 1 point per castaway, plus 1 for every elimination they outlast. */
  EliminationOrderScoringStrategy: {
    /** In reverse (step A9 part 2): the earlier they go home, the more. */
    reversed(state: LeagueState): boolean;
    /** The season as this copy sees it, for a place (the scoring sequence's mark, C2 part 1). */
    baseOf(state: LeagueState): number;
    mark(state: LeagueState): { size: number; out: number; reverse: boolean; base: number };
    castawayPoints(state: LeagueState, c: Castaway): number;
    stillInPoints(state: LeagueState): number;
    compute(state: LeagueState): ScoreRow[];
  };
  /**
   * Mid-season waivers (docs/PLAN-midseason-waivers.md, docs/PLAN-waivers-v2.md). Claims never enter
   * state: process() takes them. A claim is ranked "add X, drop Y" pairs; the pre-v2 shape
   * { pickupIds, dropId, addIds } is still accepted for one release.
   */
  WaiverLogic: {
    /** The league type has mid-season moves at all (not Eliminator Pool or shared Classic). */
    supported(state: LeagueState): boolean;
    /** Who a week's run and its automatic fills are for: the rotation less anyone the playoffs are done with. */
    movers(state: LeagueState): string[];
    /** Why a seat makes no more moves (knocked out, out of the playoffs), read as the league stands; null while it can. */
    doneProblem(state: LeagueState, playerId: string): string | null;
    normalizeWindows(state: LeagueState, w: Partial<WaiverWindows> | null | undefined): WaiverWindows;
    /** The league's waiver settings, read from the v2 keys or (not yet backfilled) the pre-v2 switches. */
    config(state: LeagueState): { replaceRule: ReplaceRule; waiverWindows: WaiverWindows; waiverFeel: WaiverFeel; autoFill: boolean };
    replaceRule(state: LeagueState): ReplaceRule;
    windows(state: LeagueState): WaiverWindows;
    autoFillOn(state: LeagueState): boolean;
    /** Replacements run after every episode (always / whenShort). */
    weekly(state: LeagueState): boolean;
    enabled(state: LeagueState): boolean;
    processHours(state: LeagueState): number;
    freeAgencyOn(state: LeagueState): boolean;
    rolling(state: LeagueState): boolean;
    /** whenShort's N. */
    shortAt(state: LeagueState): number;
    backfill(state: LeagueState): void;
    mirrorLegacy(state: LeagueState): void;
    /** True when `field` was a waiver setting (and it's been applied). */
    updateSetting(state: LeagueState, field: string, value: unknown): boolean;
    /** Pure: good settings for a league's shape (null: no waivers for it). */
    recommend(input: {
      C: number;
      T: number;
      R: number;
      S?: number;
      E?: number;
      start?: number;
      shared?: boolean;
      /** Step R1: how the game scores (its spec's score.by): "place" (Outlast) or "moments" (a lineup) have waivers. */
      scores: GamePieces["scores"];
      feel?: WaiverFeel;
      market?: boolean;
    }): WaiverRecommendation | null;
    /** Teams the suggestion is for: the rotation, or before the draft the count given at creation. */
    teamsFor(state: LeagueState, opts?: { teams?: number }): number;
    recommendFor(state: LeagueState, feel?: WaiverFeel | null, opts?: { episodes?: number; castSize?: number; teams?: number }): WaiverRecommendation | null;
    applyRecommendation(state: LeagueState, feel?: WaiverFeel | null, opts?: { episodes?: number; castSize?: number; teams?: number }): boolean;
    /** applyRecommendation, with why it was refused ([] when it's written). */
    writeRecommendation(state: LeagueState, feel?: WaiverFeel | null, opts?: { episodes?: number; castSize?: number; teams?: number }): SpecProblem[];
    /** After the draft starts: re-fits a league still on its creation-time suggestion. */
    refit(state: LeagueState): boolean;
    isRecommended(state: LeagueState, opts?: { episodes?: number; castSize?: number; teams?: number }): boolean;
    periods(state: LeagueState): WaiverPeriod[];
    /** The week still running (open or in free agency), or null. */
    current(state: LeagueState): WaiverPeriod | null;
    /** Player ids in waivers: active seats, not late joiners still catching up. */
    rotation(state: LeagueState): string[];
    isWindowEpisode(state: LeagueState, episode: number): boolean;
    /** Waivers that start when a phase does: the phase, and its first episode once that's known; or at an episode of their own (`phase` null); null: from the start. */
    startsAt(state: LeagueState): { phase: string; episode?: undefined; at: number | null } | { phase: null; episode: number; at: number } | null;
    /** After episode n, waivers are still waiting for the phase they start with. */
    waiting(state: LeagueState, episode: number): boolean;
    /** Episode n's results open the window waivers start with. */
    opensAtStart(state: LeagueState, episode: number): boolean;
    /** A window with swaps opens after this episode (pre-v2's add/drop week). */
    isAddDropEpisode(state: LeagueState, episode: number): boolean;
    nextWindowEpisode(state: LeagueState, after: number, total?: number): number | null;
    isWindow(period: WaiverPeriod | null | undefined): boolean;
    swapsAllowed(period: WaiverPeriod | null | undefined): number;
    swapsMade(state: LeagueState, period: WaiverPeriod, playerId: string): number;
    /** Whether replacements happen in this week (a window's own say, else the rule). */
    windowReplaces(state: LeagueState, period: WaiverPeriod | null | undefined): boolean;
    swapsLeft(state: LeagueState, period: WaiverPeriod | null | undefined, playerId: string): number;
    fillsSpots(state: LeagueState, period: WaiverPeriod | null | undefined): boolean;
    addDropUsed(state: LeagueState, period: WaiverPeriod, playerId: string): boolean;
    /** How many this player may replace in `period`; lossIds: the oldest that many; outIds: every loss a claim may name. */
    /** Nothing owed while nobody's free to come in (`nobodyFree`: a loss that would be, if someone were). */
    replacementsOwed(state: LeagueState, playerId: string, period: WaiverPeriod | null | undefined): { count: number; lossIds: string[]; outIds: string[]; nobodyFree?: true };
    couldSwap(state: LeagueState, period: WaiverPeriod, playerId: string): boolean;
    runsEarly(state: LeagueState, period: WaiverPeriod | null | undefined): boolean;
    /** A game made before the per-holder rule: its cutover (settings.perHolderFrom), or null (none: per holder throughout). */
    perHolderFrom(state: LeagueState): number | null;
    /** Whether `c`'s exit is replaced per holder (a replacement's mark only its maker's); with no `c`, whether every exit is. */
    perHolder(state: LeagueState, c?: Castaway | null): boolean;
    /** Someone gone home counts as replaced for this player (their own replacement; before a game's cutover, anyone's). */
    replacedFor(state: LeagueState, c: Castaway, playerId: string): boolean;
    /** The cutover migration 0207 gives a game: the first episode it hasn't played (at your own pace, past the furthest seat). */
    cutoverAt(state: LeagueState): number;
    /** Someone gone home on a team, not replaced yet for whoever still holds them. */
    lossOpen(state: LeagueState, c: Castaway): boolean;
    /** replacementsOwed in the week running now (pre-v2 name). */
    pickupsOwed(state: LeagueState, playerId: string): { count: number; lossIds: string[]; outIds: string[]; nobodyFree?: true };
    maxPickupClaims(owed: number): number;
    MIN_CLAIM_HOURS: number;
    byHandAt(period: WaiverPeriod): number;
    schedule(state: LeagueState, period: WaiverPeriod): { processAt: string; closesAt: string | null };
    refresh(state: LeagueState): void;
    /** The step waiting at `now` (ms). */
    due(state: LeagueState, now: number): "open" | "process" | "close" | "cancel" | "line" | "settle" | "fill" | null;
    /** Step 2.5: waivers every game day (the spec's waivers.daily on a lineup locking at each game, its days stamped). */
    daily(state: LeagueState): boolean;
    gameDays(state: LeagueState): { until: string; first: number; last: number; episode: number }[];
    /** Step 2.6: the league at the episode everyone has reached (own pace, exclusive teams), no game day after the week following it. */
    pacedView(state: LeagueState, n: number): LeagueState;
    /** Step 2.6: a window every episode (a sports season game's): each episode everyone has reached is a waiver moment at own pace. */
    windowEvery(state: LeagueState): boolean;
    nextGameDay(state: LeagueState, now: number): { until: string; first: number; last: number; episode: number } | null;
    open(state: LeagueState, now: number, opts?: { window?: boolean; swaps?: number; replace?: boolean; by?: "commissioner" }): WaiverPeriod;
    cancel(state: LeagueState): WaiverPeriod | null;
    setClaimsIn(state: LeagueState, period: WaiverPeriod, playerIds: string[]): void;
    /** The commissioner's Open a waiver window: `swaps` each, or null to turn it off; `replace` this window's own say on replacements. */
    openWindow(state: LeagueState, swaps: number | null, now?: number, opts?: { replace?: boolean }): { period: WaiverPeriod; closed?: boolean; reopened?: boolean; error?: undefined } | { error: string; period?: undefined };
    pairsOf(state: LeagueState, period: WaiverPeriod | null, playerId: string, input: unknown): { pairs: WaiverPair[]; legacy: boolean };
    pairProblem(
      state: LeagueState,
      period: WaiverPeriod,
      playerId: string,
      pair: WaiverPair,
      owed: { count: number; outIds: string[] },
      swapsLeft: number
    ): string | null;
    claimOf(state: LeagueState, pairs: WaiverPair[]): WaiverClaim;
    checkClaim(state: LeagueState, period: WaiverPeriod | null, playerId: string, input: unknown): { claim: WaiverClaim; error?: undefined } | { error: string; claim?: undefined };
    /** Pairs in processing order: each replacement's group (oldest loss first), then the swaps. */
    groupPairs(state: LeagueState, period: WaiverPeriod | null, playerId: string, pairs: WaiverPair[]): WaiverPair[];
    /** One spot's ranked adds set (empty clears it), the rest of the claim kept. */
    setSpot(state: LeagueState, period: WaiverPeriod | null, playerId: string, pairs: WaiverPair[], dropId: string, addIds: string[]): WaiverPair[];
    isEmptyClaim(claim: Partial<WaiverClaim> | null | undefined): boolean;
    trimClaim(state: LeagueState, period: WaiverPeriod, playerId: string, claim: unknown): { claim: WaiverClaim; removed: number };
    process(state: LeagueState, claimsByPlayer: Record<string, Partial<WaiverClaim>>, opts?: { now?: number; by?: "schedule" | "commissioner" }): WaiverRun | null;
    /** A reason on refusal, else null. */
    freeAgencyMove(state: LeagueState, playerId: string, addId: string, dropId: string | null | undefined, now?: number): string | null;
    close(state: LeagueState, now?: number): WaiverPeriod | null;
    castawayPoints(state: LeagueState, castawayId: string): number;
    /** A reason on refusal, else null. */
    undo(state: LeagueState): string | null;
    /** Blanks what a viewer's copy mustn't show from episodes after their mark (mutates the copy). */
    redact(state: LeagueState, seenThrough: number | null | undefined): void;
  };
  /** Shared teams on a show: somebody's out, pick someone new, as you go; no waiver weeks (docs/design-round/replacements-shape.md). */
  AsYouGoLogic: {
    /** Whether this game replaces as you go. */
    on(state: LeagueState): boolean;
    /** Whether it's a game that would, whether or not it's set to replace anybody now. */
    kind(state: LeagueState): boolean;
    /** Whether a logged move is one of these (a waiver week's carry their week). */
    isOne(tx: MidSeasonLogEntry | null | undefined): boolean;
    /** The game's swaps: `of` each, every `every` episodes; null with none. `once`: only as everybody fills their team up. */
    swaps(state: LeagueState): { of: number; every: number; once?: true } | null;
    /** Its swaps in the turn after `after`: none till the phase it waits for has started. */
    swapsAt(state: LeagueState, after: number): { of: number; every: number; once?: true } | null;
    /** The episode after which a game that waits for a phase (the merge) fills everybody's team up; Infinity while it isn't known, null where nothing waits. */
    fills(state: LeagueState): number | null;
    /** A seat's turn: the episode its moves are made after, and what closes them; null with nothing open. */
    window(state: LeagueState, playerId: string, mark: number | null, now?: number): { after: number; until: string | null; watch: boolean } | null;
    heldAfter(state: LeagueState, playerId: string, after: number): Set<string>;
    /** What's empty on a seat's team as episode `after` ended. */
    open(state: LeagueState, playerId: string, after: number): { count: number; lossIds: string[]; outIds: string[]; nobodyFree?: true };
    /** The moves a seat has made in the turn after `after`, oldest first. */
    made(state: LeagueState, playerId: string, after: number): MidSeasonLogEntry[];
    swapsLeft(state: LeagueState, playerId: string, after: number): number;
    copyAt(state: LeagueState, playerId: string, after: number): LeagueState;
    problem(view: LeagueState, playerId: string, after: number, dropId: string, addId: string): string | null;
    /** `addId` in for `dropId`, there and then; whoever already came in for them this turn is changed. */
    take(
      state: LeagueState,
      playerId: string,
      after: number,
      dropId: string,
      addId: string,
      opts?: { via?: "pick" | "for" | "auto"; by?: string | null; at?: string; late?: boolean }
    ): { tx: MidSeasonLogEntry; error?: undefined } | { error: string; tx?: undefined };
    /** The move of this turn that let `castawayId` go, or brought them in, taken back; null with none, or where it can't be (backProblem). */
    giveBack(state: LeagueState, playerId: string, after: number, castawayId: string): MidSeasonLogEntry | null;
    /** Why a move can't be taken back: whoever they swapped is on somebody else's team now. */
    backProblem(state: LeagueState, tx: MidSeasonLogEntry): string | null;
    /** Whose one-of-a-kind team somebody's on, and whether they've come in this turn. */
    holderOf(state: LeagueState, castawayId: string, after: number): { playerId: string; just: boolean } | null;
    /** One of a kind, live: whether moves of a kind go in turn (left out: either). */
    inTurn(state: LeagueState, kind?: "replace" | "swap"): boolean;
    queueOf(state: LeagueState, after: number): PickQueue | null;
    /** What a seat has picked and is waiting for, as the league says it: the places, and how many swaps. */
    askedBy(state: LeagueState, playerId: string, after: number): { out: string[]; swaps: number };
    /** The turn opens, or its order's read again. */
    lineUp(state: LeagueState, now?: number): PickQueue;
    /** Every place still empty, in the order they're filled. */
    line(state: LeagueState, after: number, asks?: Record<string, PickAsk[]>): { playerId: string; dropId: string; round: number; rank: number; asked: boolean }[];
    /** When whoever goes first has had their chance (ms; Infinity: nothing to go by). */
    waitsTill(state: LeagueState, after: number): number;
    /** A seat's own places still empty, in the order they're filled, each with who goes before it and hasn't picked yet. */
    waitsFor(state: LeagueState, playerId: string, after: number, now?: number): { dropId: string; asked: boolean; first: string[] }[];
    /** Who goes before a seat's pick for `dropId` and hasn't picked yet: nobody, and it's theirs there and then. */
    before(state: LeagueState, playerId: string, after: number, dropId: string, now?: number): string[];
    /** Why a seat can't pick these for `dropId` and wait its turn, or null. */
    askProblem(state: LeagueState, playerId: string, after: number, dropId: string, adds: string[]): string | null;
    /** One tap: theirs there and then, or kept waiting (`asks`, changed with it) while somebody who goes first hasn't picked. */
    pick(
      state: LeagueState,
      playerId: string,
      after: number,
      dropId: string,
      addId: string,
      asks: Record<string, PickAsk[]>,
      opts?: { ifNot?: string | null; by?: string | null; now?: number; at?: string }
    ): { tx: MidSeasonLogEntry; asked?: undefined; error?: undefined } | { asked: true; tx?: undefined; error?: undefined } | { error: string; tx?: undefined; asked?: undefined };
    /** Whoever they'd picked, or whoever came in, taken back. */
    unpick(state: LeagueState, playerId: string, after: number, castawayId: string, asks: Record<string, PickAsk[]>): { tx: MidSeasonLogEntry | null; asked?: undefined; error?: undefined } | { asked: true; tx?: undefined; error?: undefined } | { error: string; tx?: undefined; asked?: undefined };
    /** A seat's waiting picks as they're kept (ranked pairs), and back. */
    pairsOf(list: PickAsk[] | undefined): { dropId: string; addId: string; swap?: true; by?: string }[];
    asksOf(pairs: unknown): PickAsk[];
    setAsks(state: LeagueState, after: number, asks: Record<string, PickAsk[]>, now?: number): void;
    /** Everybody's waiting picks, each given the moment it can be; `asks` loses each as it is. What came of them (`tx` null: a swap that didn't happen). */
    settle(
      state: LeagueState,
      after: number,
      asks: Record<string, PickAsk[]>,
      opts?: { now?: number; choose?: (state: LeagueState, playerId: string, after: number, dropId: string) => string[] }
    ): { playerId: string; dropId: string; tx: MidSeasonLogEntry | null; passed: { castawayId: string; byPlayerId: string | null }[] }[];
    unmake(state: LeagueState, txId: string): MidSeasonLogEntry | null;
    /** Whoever comes in for `dropId` if the seat doesn't pick. `view`: the seat's own copy. */
    nextBest(view: LeagueState, playerId: string, after: number, dropId: string | null, n?: number): string | null;
    /** Whoever a seat gets for `dropId` if nobody picks from here on. */
    ifNobody(state: LeagueState, playerId: string, after: number, dropId: string): string | null;
    /** Whoever a seat has let go in the turn after `after`: they come back by taking that move back. */
    letGo(state: LeagueState, playerId: string, after: number): Set<string>;
    fillSeat(state: LeagueState, playerId: string, after: number, opts?: { late?: boolean; at?: string }): MidSeasonLogEntry[];
    unfilled(state: LeagueState, now?: number): { playerId: string; after: number }[];
    /** Live: whoever hasn't picked by the time the next one starts gets the best one free. */
    fill(state: LeagueState, now?: number): MidSeasonLogEntry[];
    /** At your own pace: a seat moving on has each place filled as the episode after it starts. */
    moveOn(state: LeagueState, playerId: string, from: number, to: number, at?: string): MidSeasonLogEntry[];
    due(state: LeagueState, now: number): "process" | "close" | "line" | "settle" | "fill" | null;
    /** Moves logged past where their seats are (weeks that ran on the season as it stood, BACKLOG 130), taken back. How many. */
    takeBackAhead(state: LeagueState): number;
  };
  /** Who's in and who's out, asked of an episode (docs/PLAN-returns.md): never exitEpisodeId held against an episode by the reader itself. */
  StintLogic: {
    /** The state's reader, for a loop over the cast. */
    at(state: LeagueState): StintReader;
    /** Whether someone's out at episode k's end. */
    goneAt(state: LeagueState, c: Castaway, k: number): boolean;
    /** Whether someone was out going into episode n. */
    goneBefore(state: LeagueState, c: Castaway, n: number): boolean;
    /** Whether anybody in this state has come back, as far as it goes. */
    any(state: LeagueState): boolean;
    /** `c` as they stood at episode k's end. */
    asOf(state: LeagueState, c: Castaway, k: number): Castaway;
    /** Where an exit ranks within its night (BACKLOG 116). */
    finishRank(state: LeagueState): (method: string | null | undefined) => number;
    /** Works out everyone's stints, standing and place again from the episodes' exits and returns; false (and nothing done) with nobody back. */
    settle(state: LeagueState): boolean;
  };
  /** One viewer's held-back results: the league as of the last episode they've revealed. */
  SpoilerLogic: {
    hiddenEpisodes(state: LeagueState, seenThrough: number | null | undefined): Episode[];
    latestWithResults(state: LeagueState): number;
    /** Chat's spoiler window: the first unrevealed episode that has started airing, and when. */
    chatWindow(state: LeagueState, seenThrough: number | null | undefined, now?: number): { episode: number; since: string } | null;
    /** A copy with later episodes' results taken out (or `state` itself when nothing is hidden). */
    viewThrough(state: LeagueState, seenThrough: number | null | undefined): LeagueState;
  };
  /** What goes in for somebody who forgets (extras.forgot). */
  GuessLogic: {
    on(state: LeagueState): boolean;
    /** What people have left that has closed for them with nothing in (q null: the episode's pick). */
    left(state: LeagueState, rows: { playerId: string; question: string; episode: number; answer?: unknown }[], o?: { now?: number; seats?: Set<string> }): { playerId: string; ep: Episode; q: Question | null }[];
    /** Whether an episode's pick or questions are still theirs to make, for the one looking. */
    openTo(state: LeagueState, playerId: string, ep: Episode, mark: number | null, now?: number): boolean;
    /** The answers as this seat may see them: a guess for them waits while the question's still theirs. */
    answersFor<R extends { playerId: string; episode: number; guessed?: true }>(state: LeagueState, rows: R[], playerId: string | null, mark: number | null, now?: number): R[];
  };
  /** Late joiners (docs/PLAN-late-joiners.md): invisible to the league, playing from their own start. */
  GhostLogic: {
    isGhost(p: Player | null | undefined): boolean;
    lateJoinOf(state: LeagueState, playerId: string | null | undefined): LateJoin | null;
    isCatchingUp(state: LeagueState, playerId: string | null | undefined): boolean;
    /** A late joiner none of whose episodes has results yet: leaving takes their seat whole (the join's Undo). */
    yetToPlay(state: LeagueState, playerId: string | null | undefined): boolean;
    /** Still has to choose a start episode (and draft) before playing. */
    needsStart(state: LeagueState, playerId: string | null | undefined): boolean;
    /** Where their own season starts; null while the league waits for its phase (step A3). */
    startFor(state: LeagueState, playerId: string): number | null;
    isUnderway(state: LeagueState): boolean;
    /** Late joining is on unless the commissioner switched it off, the game is locked down, or someone is out of it (someoneOut). */
    /** A12 part 4c: `opts.stagesOpen`, a game in stages' stages read by the caller (StageLogic.closed). */
    allowed(state: LeagueState, opts?: { stagesOpen?: boolean }): boolean;
    /** Step A11 part 5c: someone playing the league's own season is out for good (a draft's cuts, a game of questions' walk where the
     *  state carries it, a pool's lives). */
    someoneOut(state: LeagueState): boolean;
    /** Lock it down (step 15 part 4): competitive mode, nobody new joins, the rules frozen for the season. */
    lockedDown(state: LeagueState): boolean;
    /** Castaways can be on several teams (or there are no teams): a new player takes nothing and may catch up. */
    sharedJoin(state: LeagueState): boolean;
    /** Who can join (step 9): settings.joinMode, else locked when late joining is off, else the recommended one. */
    joinMode(state: LeagueState): "open" | "ask" | "locked";
    recommendedJoinMode(state: LeagueState): "open" | "ask";
    startChoices(state: LeagueState): number[];
    /** Castaway ids still in the game before episode `start` (`freeAgents`: only those nobody in the league owns). */
    draftPool(state: LeagueState, start: number, freeAgents?: boolean): string[];
    teamSize(state: LeagueState): number;
    /** A reason on refusal, else null. */
    begin(state: LeagueState, playerId: string, start: number, castawayIds: string[], opts?: { freeAgents?: boolean }): string | null;
    /** Own pace: showing a game's score while it's played counts its episode watched for this seat (BACKLOG 471). */
    watchedLive(state: LeagueState, playerId: string, n: number): boolean;
    markCaughtUp(state: LeagueState, playerId: string, seenThrough: number): void;
    /** A seat's mark moved on, forward only; in a game that replaces as you go its empty places are filled on the way. */
    moveTo(state: LeagueState, playerId: string, to: number): void;
    /** A game at your own pace (docs/PLAN-own-pace-games.md): settings.ownPace, every seat a late joiner from the start. */
    ownPace(state: LeagueState): boolean;
    /** At your own pace on what's already out (not a season still being played live): played is what anybody has seen. */
    paceOut(state: LeagueState): boolean;
    /** Whether a seat leaving stays in the table even while it's catching up: somebody has seen a game it played in, or points it brought its team. */
    holdsSeat(state: LeagueState, playerId: string): boolean;
    /** The furthest episode anybody in the game has seen, or started watching. */
    seenByAnyone(state: LeagueState): number;
    /** Anyone (a computer player too) still catching up: a game on a finished season isn't over for them. */
    anyCatchingUp(state: LeagueState): boolean;
    /** Every seat starts catching up at `from` (the results in already), their mark the episode before; sets settings.ownPace. */
    paceAll(state: LeagueState, from: number): void;
    /** Exclusive teams at your own pace: they draft together at the game's start (sync point 1). */
    draftsTogether(state: LeagueState): boolean;
    /** The game as a draft of its reads the cast: as it stands, or at your own pace as it stood before the game's start (a copy; don't write to it). */
    draftCast(state: LeagueState): LeagueState;
    /** The game's draft is complete. */
    draftDone(state: LeagueState): boolean;
    /** A seat joining an exclusive own-pace game before its draft; a reason on refusal, else null. */
    paceSeat(state: LeagueState, playerId: string): string | null;
    paceJoin(state: LeagueState, playerId: string, seen: number): number | null;
    /** A seat at your own pace in a game with teams that has none yet. */
    needsTeam(state: LeagueState, playerId: string): boolean;
    /** That seat picks its team from who was in before its start; a reason on refusal, else null. */
    pickTeam(state: LeagueState, playerId: string, castawayIds: string[]): string | null;
    /** A late joiner's team from `start`, checked; writes nothing. */
    teamAt(state: LeagueState, playerId: string, start: number, castawayIds: string[] | null, opts?: { freeAgents?: boolean }): { error: string } | { ids: string[]; paid: number | null };
    convert(state: LeagueState, playerId: string): boolean;
    /** The league as one viewer may see it; `full` keeps their week's results for the reveal. */
    viewFor(state: LeagueState, viewerId: string | null, seenThrough: number | null | undefined, opts?: { full?: boolean }): LeagueState;
    ghosts(state: LeagueState): Player[];
    /** Runs a late joiner's own move against their view; a reason on refusal, else null. `opts.late`: a live seat at their own
     *  pace, on the copy where episode seenThrough+1 is still open (lateCopy); marks ep.lateSet when anything of theirs changed. */
    applyAs(state: LeagueState, playerId: string, seenThrough: number, epId: string, fn: (view: LeagueState) => unknown, opts?: { late?: boolean }): string | null;
    /** A seat whose moves stay open after an episode airs (lateWindow): any in a game that isn't strict, unless it's catching up. */
    playsOwnPace(state: LeagueState, playerId: string | null | undefined): boolean;
    /** Rule 2 (2026-12-20): a sport's lineup game, whose lineups lock at each player's kickoff for everyone, whatever their pace. */
    kicksOff(state: LeagueState): boolean;
    /** The Commissioner's switch; a reason on refusal, else null. */
    /** The game's pace (docs/PLAN-own-pace-games.md, "Pace is the game's setting"): at your own pace, live (a move stays open late: the
     *  default), or strict (everything locks at airtime). */
    pace(state: LeagueState): "own" | "live" | "strict";
    /** Who wins each award of an award show: played live it's always strict, whatever the setting says. */
    isBallot(state: LeagueState): boolean;
    /** A game at your own pace keeps waiting: seats that new results have left behind are catching up again (after every write);
     *  a game made before it aired (paceTogether) has its seats made late joiners here, at its first results. */
    settlePace(state: LeagueState): boolean;
    /** Step 2.6: a team sport at its own pace, never more than one game behind: the floor its seats move to (state.paceFloor,
     *  stamped; never past the game's end), the seats short of it, whether any is, and moving them ([{ playerId, from, to }]). */
    paceTarget(state: LeagueState): number | null;
    paceBehind(state: LeagueState): LeagueState["players"];
    paceDue(state: LeagueState): boolean;
    keepPace(state: LeagueState): { playerId: string; from: number; to: number }[];
    /** Holding off waits for nothing (lane 6 part 59): the week a sport's own-pace game is on (state.paceBegun, within its span), the
     *  people's seats short of it, moving those whose people show scores there, and the copy of someone watching it behind live. */
    shownTarget(state: LeagueState): number | null;
    shownShort(state: LeagueState): string[];
    showLive(state: LeagueState, ids: string[]): string[];
    heldAt(state: LeagueState, playerId: string, mark: number): LeagueState;
    /** Sets a game at its own pace before its first episode airs: made and drafted as a live one (settings.startedTogether). */
    paceTogether(state: LeagueState): void;
    /** Shared teams at your own pace where each seat picks its own (a game made on an aired episode): no draft room. */
    ownTeams(state: LeagueState): boolean;
    /** Whoever runs the game chooses live or strict. A reason, or null. */
    setPace(state: LeagueState, mode: string): string | null;
    /** The aired episode their moves are open late for at `now`, given their mark (Infinity: sees results as they come). */
    lateWindow(state: LeagueState, playerId: string, mark: number | null | undefined, now?: number): { episode: number; epId: string; until: string | null } | null;
    /** The episode-night strip's Lock in: the seat says it has started watching episode `n`, closing its window for it (lateWindow)
     *  as watching would. `at` ISO. False when there's no such episode or seat, or it's locked in already. */
    lockIn(state: LeagueState, playerId: string, n: number, at: string): boolean;
    catchUpWeek(state: LeagueState, playerId: string, mark: number | null | undefined): { episode: number; epId: string } | null;
    /** Undoes a lock in for a moment only (within `graceMs` of it, at `now` ms): false once that's passed or nothing's there. */
    unlockIn(state: LeagueState, playerId: string, n: number, now: number, graceMs: number): boolean;
    /** The episode this seat locked in for while it's one behind it (its mark + 1), else null. */
    lockedInFor(state: LeagueState, playerId: string, mark: number | null | undefined): number | null;
    /** The league going into episode `n`, with `n` still open (its results hidden, the teams as they are). */
    lateCopy(state: LeagueState, n: number): LeagueState;
    /** A lineup set for the episode (not carried in) or a pick. */
    movedFor(state: LeagueState, playerId: string, epId: string): boolean;
    /** Seats at their own pace whose window is open with nothing set for it yet (`marks`: each one's mark). */
    lateWaiting(state: LeagueState, marks: Map<string, number | null>, now?: number): { playerId: string; episode: number }[];
  };
  RevealLogic: {
    revealedThrough(state: LeagueState): number | null;
    isCatchingUp(state: LeagueState): boolean;
    /** True once revealed results have crowned a winner -- nothing left to reveal. */
    isComplete(state: LeagueState): boolean;
    nextEpisode(state: LeagueState): number | null;
    isRevealed(state: LeagueState, episodeNumber: number): boolean;
    /** Advances the pointer by one and returns it; null (and a no-op) in live mode or once complete. */
    revealNext(state: LeagueState): number | null;
    normalize(value: unknown): number | null;
  };
  getLeagueType(state: LeagueState): LeagueType;
  /** Step R1: the pieces the game's spec is made of; what scoring, the draft and every reader of what a game holds ask. */
  piecesOf(state: LeagueState): GamePieces;
  /** The game the league plays, as data (its game spec: settings.game when it carries one, else read from its settings). Read only. */
  gameOf(state: LeagueState): Readonly<GameSpec>;
  // Capability AND commissioner choice, together -- see their comment in state-logic.js. Anything
  // that shows or starts a mid-season round should ask through these, not read either half alone.
  replenishAvailable(state: LeagueState): boolean;
  tradeAvailable(state: LeagueState): boolean;
  finalePredictionsAvailable(state: LeagueState): boolean;
  /** A draft's finale predictions, as its spec's two questions say them (their points), or null. */
  finaleOfGame(state: LeagueState): { top3: number; winner: number; from: "any" | "own" } | null;
  /** Side bets where they count (only beside a draft: A4), or null. What everything that shows or takes a bet asks. */
  betsOn(state: LeagueState): { points: number } | null;
  /** Castaways per player in the draft. Derived from activeSlots+benchSlots for Active Roster. */
  rosterSize(state: LeagueState): number;
  /** The most a prediction can be worth (1 to this, whole points). */
  MAX_BET_POINTS: number;
  /** Castaways the player originally drafted, unaffected by later replenish/trade moves. */
  originalDraftPicks(state: LeagueState, playerId: string): Castaway[];
  /** The league's show format (exit methods, scoring events, merge, winner). See formats/index.js. */
  formatOf(state: LeagueState): GameFormat;
  /** The episode this league starts playing at (the spec's span.from: settings.startEpisode, default 1); null while a game
   *  that starts at a phase of the season (step A3) waits for it. */
  startEpisode(state: LeagueState): number | null;
  /** The phase of the season's rulebook it starts at (its id), or null: it starts at an episode. */
  startPhase(state: LeagueState): string | null;
  /** Waiting for its phase to start: nothing is in play, asked or scored yet. */
  waitsForPhase(state: LeagueState): boolean;
  /** The last episode a game over a span plays (settings.endEpisode), or null: to the season's end (or an end at a phase not yet
   *  known: A12 part 1). */
  endEpisode(state: LeagueState): number | null;
  /** A12 part 1: the phase a game ends before (settings.endPhase), or null. */
  endPhase(state: LeagueState): string | null;
  /** Step A11 part 1: the episode the game plays through as the data has it: its span's end, or earlier where a draft's race was
   *  won or its cuts left one (KnockoutLogic.endsAt). gameOver and spanView read it; endEpisode stays the span it was made with. */
  lastEpisode(state: LeagueState): number | null;
  /** Whether an episode counts for this league -- from its start episode through its end, if it has one. */
  inPlay(state: LeagueState, episodeNumber: number): boolean;
  /** The league as its span saw it: results after its last episode taken out (the state itself when there are none). */
  spanView(state: LeagueState): LeagueState;
  /** The game is over: its season is, or its span's last episode has results. */
  gameOver(state: LeagueState): boolean;
  /** Whether the episode has started airing (its server-stamped airsAt has passed). */
  hasAired(ep: Episode | null | undefined, now?: number): boolean;
  hasEnded(ep: Episode | null | undefined, now?: number): boolean;
  /** Whether its lineups and picks are closed: from its start, unless its lock says otherwise (lineupsLocked, openPastAir). */
  closedForPlay(ep: Episode | null | undefined, now?: number): boolean;
  /** Whether an exit method crowns the winner (never, for a format nobody wins, or a null method). */
  isWinnerExit(state: LeagueState, method: string | null | undefined): boolean;
  /** Whoever won the season, or null (not yet, or a format nobody wins). */
  seasonWinner(state: LeagueState): Castaway | null;
  /** The season is over: its winner crowned, or, in a format nobody wins, nobody left in it. */
  seasonEnded(state: LeagueState): boolean;
  /** L3 part 2: a game scored by a sport's stats, from the lines the server stamps on the copy it reads (never stored). */
  StatsLogic: {
    on(state: LeagueState): boolean;
    /** L3 part 2c: the game reads a sport's games (scored by their stats, or asking a question one settles); G3 part 3b, or picks
     *  from some teams' or positions' players (its stamp's teams and groups). */
    reads(state: LeagueState): boolean;
    /** G3 part 3b: the game reads its games' finals (reads, without a pool's filter alone). */
    readsGames(state: LeagueState): boolean;
    /** A sport's draft whose whole team counts (no lineups): its captain anyone on the team (BACKLOG 471, 13). */
    wholeTeam(state: LeagueState): boolean;
    /** An episode's stat lines as its moments at the game's table, or null before its lines are in. */
    scored(state: LeagueState, ep: Episode | null | undefined): { castawayId: string; points: number }[] | null;
    /** One holding's line in an episode at the game's table (its points and the stats that made them), or null. */
    lineOf(state: LeagueState, ep: Episode | null | undefined, castawayId: string): import("./sequence/stats").Scored | null;
    /** The server's stamp, in place: each final episode's lines (and a card's bouts) by castaway, the cast's position groups, the
     *  episodes whose game is final (part 2c: ep.gameFinal); part 2e, a squares game's final scores (ep.gameScore), each locked
     *  episode's digits (ep.squareDigits) and the sport's regulation periods (state.statPeriods). */
    stamp(state: LeagueState, o: { lines?: Record<number, Record<string, Record<string, number>>>; bouts?: Record<number, Record<string, import("./sequence/stats").StatBout[]>>; groups?: Record<string, string>; finals?: number[]; defs?: import("./sequence/categories").CategoryDefs; games?: Record<number, Pick<import("./game-spec").SportsGameFacts, "status" | "sides" | "periods">>; digits?: Record<number, import("./sequence/squares").SquaresDigits>; periods?: number | null; periodWords?: { word: string; plural: string } | null; byGame?: Record<number, Record<string, Record<string, Record<string, number>>>> }): LeagueState;
    unstamp(state: LeagueState): LeagueState;
    /** The keys a stamp writes (a save leaves them out). */
    stampedKeys(): string[];
    /** A player's projected points for their next game at this game's table, or null (BACKLOG 471). */
    projectedPoints(state: LeagueState, castawayId: string): number | null;
    /** Their projected line scored at this game's table (lane 6 part 6), or null. Display only. */
    projectedLine(state: LeagueState, castawayId: string): import("./sequence/stats").Scored | null;
    /** L3 part 2d: a game ranked by a sport's categories, its parts (head to head by each, by most, or roto), or null. */
    categories(state: LeagueState): import("./game-spec").CategoryParts | null;
    /** Who of a seat's counts in an episode: its starters then, or its whole team. */
    heldAt(state: LeagueState, ep: Episode, playerId: string): string[];
    /** The game's episodes with their lines in, in order. */
    played(state: LeagueState): Episode[];
    /** Each seat's category totals over some episodes. */
    totals(state: LeagueState, eps: Episode[], seats: string[], cats: string[]): Map<string, import("./sequence/categories").CategoryTotals>;
  };
  /** L3 part 2e: squares on a team game's two scores: everyone's squares (picked, or dealt at the first lock), each locked episode's
   *  digits, each episode's pays from its game's final score. */
  SquaresLogic: {
    on(state: LeagueState): boolean;
    parts(state: LeagueState): import("./game-spec").SquaresParts | null;
    /** The game's first episode has locked (or has results). */
    locked(state: LeagueState, now?: number): boolean;
    /** Each seat's squares in episode `n`. */
    heldAt(state: LeagueState, n: number): Record<string, number[]>;
    /** A seat's squares as they stand. */
    mine(state: LeagueState, playerId: string): number[];
    /** The episode a square taken now counts from, or null when none is open. */
    openFrom(state: LeagueState, now?: number): number | null;
    /** Why a seat can't take these squares now, or null. */
    takeProblem(state: LeagueState, playerId: string, cells: unknown, now?: number): string | null;
    /** Takes them, in place: the problem (nothing changed), or null. */
    take(state: LeagueState, playerId: string, cells: number[], now?: number): string | null;
    /** An episode's digits once it's locked, or null. */
    digitsAt(state: LeagueState, ep: Episode, now?: number): import("./sequence/squares").SquaresDigits | null;
    /** The episodes whose digits the server draws now (locked, not kept yet). */
    toDraw(state: LeagueState, now?: number): { number: number; id: string }[];
    /** An episode's pays and what each seat won there. */
    pays(state: LeagueState, ep: Episode, now?: number): { pays: import("./sequence/squares").SquaresPay[]; totals: Record<string, number> };
    /** Each seat's points over the game. */
    totals(state: LeagueState): Map<string, number>;
    /** Whether the next write has something to keep (the deal's seats, a locked episode's digits). */
    due(state: LeagueState, now?: number): boolean;
    /** Keeps it, in place: true when anything changed. */
    settle(state: LeagueState, now?: number): boolean;
  };
  /** L3 part 2d: roto on a sport's categories: each category ranks everyone on the game so far, the row's total its roto points. */
  RotoLogic: {
    on(state: LeagueState): boolean;
    table(state: LeagueState): { totals: Map<string, import("./sequence/categories").CategoryTotals>; rows: import("./sequence/categories").RotoRow[] };
    /** Each seat's roto points as they stood after each episode played, in order. */
    byEpisode(state: LeagueState): { episode: number; totals: Record<string, number> }[];
    apply<R extends { playerId: string; total: number }>(state: LeagueState, rows: R[]): R[];
  };
  /** The order a seat picked its team in (BACKLOG 1186): kept as a team lands (keep), whom it drafted (drafted), and everyone since (of). */
  PickOrder: {
    keep(state: LeagueState, playerId: string, ids: string[]): void;
    drafted(state: LeagueState, playerId: string): string[];
    of(state: LeagueState, playerId: string): string[];
  };
  ActiveRosterLogic: {
    /** C7: `episode`, the one it's scored in (only its card's moments count there: score.only 'card'). */
    pointsFor(state: LeagueState, type: string, episode?: number): number;
    /** An episode's card (score.only 'card'): its moments and their worth then; null without a card, [] not chosen yet. */
    cardAt(state: LeagueState, episode: number): { id: string; worth: number }[] | null;
    /** How a game scored by moments counts hits (score.hits), or null (by points). */
    hits(state: LeagueState): "every" | "pick" | "objective" | null;
    /** One event's points: its type's, times its units (a count research reported). */
    eventPoints(state: LeagueState, ev: Pick<ScoringEvent, "type" | "units">, episode?: number): number;
    /** An episode's moments at the game's points, in order: what the scoring sequence reads (C2 part 1). */
    scoredEvents(state: LeagueState, events: ScoringEvent[], episode?: number): { castawayId: string; points: number }[];
    /** L3 part 2: an episode's moments as step 2 reads them (a stats game's stat lines), or null when it has none yet. */
    episodeScored(state: LeagueState, ep: Episode, events?: ScoringEvent[]): { castawayId: string; points: number }[] | null;
    /** How many start: in episode `number`, never more than half of who's left where the game says so (count.upTo). */
    activeSlots(state: LeagueState, number?: number): number;
    benchSlots(state: LeagueState): number;
    /** This episode's lineup, or (if never set for it) the most recent earlier one, still-owned and capped. */
    lineupFor(state: LeagueState, epId: string, playerId: string): string[];
    /** True when lineupFor is carrying an earlier episode's lineup rather than one set for this episode. */
    lineupIsCarried(state: LeagueState, epId: string, playerId: string): boolean;
    /** Backups (E3, 2026-12-08): a lineup set without spoilers, its bench in order for a starter gone before the episode. */
    setBackups(state: LeagueState, epId: string, playerId: string, order: string[] | null, size: number): boolean;
    backupsIn(state: LeagueState, epId: string, playerId: string): string[];
    /** Settings Round 3b (BACKLOG 165): the starters the bench filled for a seat this episode ([] when none, or set by hand). */
    filledFor(state: LeagueState, epId: string, playerId: string): string[];
    isLineupLocked(state: LeagueState, epId: string, now?: number): boolean;
    validateLineup(state: LeagueState, epId: string, playerId: string, castawayIds: string[], now?: number): string | null;
    setLineup(state: LeagueState, epId: string, playerId: string, castawayIds: string[], now?: number): boolean;
    /** L8 part 1's engine items: a lineup locking at each game's start (closes 'game', its games stamped). */
    eachGame(state: LeagueState, ep: Episode): boolean;
    /** The episode's last game's start (ms), or null. */
    lastStartOf(ep: Episode): number | null;
    /** Whether a holding is locked now: one of its games in the episode has started and its day isn't over. */
    heldLocked(ep: Episode, castawayId: string, now?: number): boolean;
    /** The lineup a player had in force at instant `t` (ms). */
    lineupAt(state: LeagueState, ep: Episode, playerId: string, t: number): string[];
    /** Step A9 part 2: best ball's n (0: none); a captain's multiplier (0: no captain); whether the lineups score any way but
     *  plainly; what an episode's points multiply by (1: plainly). */
    bestOf(state: LeagueState): number;
    captainTimes(state: LeagueState): number;
    combines(state: LeagueState, but?: "captain"): boolean;
    timesFor(state: LeagueState, number: number): number;
    /** The captain who counts for a player in an episode: whoever they last named, while they're playing it; else the first they
     *  picked who is (BACKLOG 1186: there's always one). Null: this game has none, or nobody of theirs is playing. */
    captainFor(state: LeagueState, epId: string, playerId: string, memo?: Map<string, string | null>): string | null;
    /** Whether an episode has a captain: every one, or from the one a captain was put in from (score.captain.from). */
    captainIn(state: LeagueState, number: number): boolean;
    /** Who their captain can be for an episode, first picked first; `rests`: last time's, where nobody is twice in a row. */
    captainChoices(state: LeagueState, ep: Episode, playerId: string, lineup?: string[], memo?: Map<string, string | null>): { castawayId: string; rests: boolean }[];
    captainBefore(state: LeagueState, ep: Episode, playerId: string, memo?: Map<string, string | null>): string | null;
    validateCaptain(state: LeagueState, epId: string, playerId: string, castawayId: string | null, lineup?: string[], now?: number): string | null;
    setCaptain(state: LeagueState, epId: string, playerId: string, castawayId: string | null): boolean;
    /** A sport's one-game draft that picks who plays: each seat's first lineup from its picks once the draft's done (BACKLOG 471). */
    firstLineups(state: LeagueState): boolean;
    /** Best ball: the team a player held for an episode (the mid-season log's moves from it on taken back). */
    /** Who a seat held for an episode (the mid-season log's moves from it on taken back): what a carried lineup and best ball read. */
    heldFor(state: LeagueState, playerId: string, number: number): Set<string>;
    /** Whom a seat had let go by an episode, as the move log has it: a lineup set for that episode leaves them out (BACKLOG 69). */
    letGoBefore(state: LeagueState, playerId: string, number: number): Set<string>;
    teamFor(state: LeagueState, ep: Episode, playerId: string): string[];
    /** One player's points for one episode, as the game counts them (a captain, best ball, the episode's multiplier). */
    episodeScore(
      state: LeagueState,
      ep: Episode,
      playerId: string,
      pre?: { events?: ScoringEvent[]; times?: number; scored?: { castawayId: string; points: number }[]; slots?: GroupSlotIndex; captains?: Map<string, string | null> }
    ): { total: number; lines: { castawayId: string; points: number; counted: boolean; captain: boolean }[]; captain: string | null; times: number; slots: GroupSlotLine[] };
    lockLineups(state: LeagueState, epId: string): boolean;
    unlockLineups(state: LeagueState, epId: string): boolean;
    carryForwardLineups(state: LeagueState, epId: string): boolean;
    addEvent(state: LeagueState, epId: string, type: string, castawayId: string, units?: number | null): ScoringEvent | null;
    removeEvent(state: LeagueState, epId: string, eventId: string): void;
    setEventUnits(state: LeagueState, epId: string, eventId: string, units: number | null): boolean;
    /** Recorded events plus the ones the format implies from exits and roles (`implied: true`). */
    episodeEvents(state: LeagueState, ep: Episode): ScoringEvent[];
  };
  /** Step A10 part 1: group slots (the spec's get.groups), on the season's format groups the sync writes into each episode. */
  GroupSlotLogic: {
    config(state: LeagueState): GroupSlots | null;
    /** The episodes by number, and each castaway out by the episode they went home in: once a pass. */
    index(state: LeagueState): GroupSlotIndex;
    record(state: LeagueState, n: number, ix?: GroupSlotIndex): EpisodeFormatGroups | null;
    find(groups: FormatGroup[], pick: GroupSlotPick | null, leftBefore: (castawayId: string, k: number) => boolean, k: number): FormatGroup | null;
    /** What a slot can pick going into episode n. */
    offered(state: LeagueState, n: number, ix?: GroupSlotIndex): { groups: FormatGroup[]; sure: boolean; why: string[]; shared: boolean };
    latestPick(state: LeagueState, playerId: string, slot: number, n: number): { pick: GroupSlotPick | null; from: number } | null;
    standing(state: LeagueState, playerId: string, slot: number, n: number, ix?: GroupSlotIndex): GroupSlotStanding;
    episodeLines(state: LeagueState, ep: Episode, playerId: string, events?: ScoringEvent[], times?: number, ix?: GroupSlotIndex): GroupSlotLine[];
    /** episodeLines on the episode's moments already at the game's points (ActiveRosterLogic.scoredEvents): C2 part 1. */
    scoredLines(state: LeagueState, ep: Episode, playerId: string, scored: { castawayId: string; points: number }[], times?: number, ix?: GroupSlotIndex): GroupSlotLine[];
    /** The other team holding a group for episode n in an exclusive game (validatePick refuses it), or null. */
    heldBy(state: LeagueState, playerId: string, n: number, groupId: string, ix?: GroupSlotIndex): Player | null;
    validatePick(state: LeagueState, epId: string, playerId: string, slot: number, groupId: string | null): string | null;
    setPick(state: LeagueState, epId: string, playerId: string, slot: number, groupId: string | null): boolean;
    settle(state: LeagueState, records: Map<number, EpisodeFormatGroups> | Record<number, EpisodeFormatGroups>): boolean;
  };
  /** The role someone holds as of an episode (or now); null for a format without roles. */
  roleOf(state: LeagueState, castawayId: string, throughEpisode?: number): string | null;
  addRole(state: LeagueState, epId: string, castawayId: string, role: string): boolean;
  removeRole(state: LeagueState, epId: string, castawayId: string): void;
  /** Records that someone changed tribe/team this episode (null/"" = no group now). See GroupLogic. */
  addGroupChange(state: LeagueState, epId: string, castawayId: string, groupName: string | null): boolean;
  removeGroupChange(state: LeagueState, epId: string, castawayId: string): void;
  /** Cast properties (chunk 6): a property's value changing from an episode on (ep.props). */
  addPropChange(state: LeagueState, epId: string, castawayId: string, key: string, value: string): boolean;
  removePropChange(state: LeagueState, epId: string, castawayId: string, key?: string): void;
  PropChangeLogic: {
    latest(state: LeagueState, castawayId: string, key: string, asOf?: number): string | null;
    changes(state: LeagueState, castawayId: string): { episode: number; key: string; value: string }[];
  };
  GroupLogic: {
    /** Every recorded tribe/team change for one castaway, in episode order. */
    changesFor(state: LeagueState, castawayId: string): { castawayId: string; tribeId: string | null }[];
  };
  getPlayer(state: LeagueState, id: string): Player | undefined;
  getCastaway(state: LeagueState, id: string): Castaway | undefined;
  getTribe(state: LeagueState, id: string): Tribe | undefined;
  computeScores(state: LeagueState): ScoreRow[];
  currentDraftTurn(state: LeagueState): DraftTurn | null;
  isDraftStarted(state: LeagueState): boolean;
  defaultState(): LeagueState;
  /** The format's recommended point value per event, for the league's (or the given) ownership mode. */
  defaultEventPoints(state: LeagueState, mode?: "exclusive" | "shared"): Record<string, number>;
  /** Rounds a points value to hundredths (decimal point values sum with float noise). */
  roundPoints(n: number): number;
  migrateLeagueState(raw: unknown): LeagueState;
  freeAgents(state: LeagueState): Castaway[];
  activeOwnedCount(state: LeagueState, playerId: string): number;
  totalCastCount(state: LeagueState): number;
  /** `someoneOut`: whether anyone is out of the game, as the caller read it (a game of questions' walk isn't in its state). */
  addPlayer(state: LeagueState, name: string, opts?: { automated?: boolean; someoneOut?: boolean; stagesOpen?: boolean }): Player;
  updatePlayer(state: LeagueState, id: string, field: string, value: unknown): void;
  removePlayer(state: LeagueState, id: string): void;
  disablePlayer(state: LeagueState, playerId: string, disabledFromUserId?: string): Player | null;
  reclaimPlayer(state: LeagueState, playerId: string): Player | null;
  activatePlayer(state: LeagueState, playerId: string, castawayIds: string[]): Player | null;
  addTribe(state: LeagueState, name: string, color: string): Tribe;
  updateTribe(state: LeagueState, id: string, field: string, value: unknown): void;
  removeTribe(state: LeagueState, id: string): void;
  addCastaway(state: LeagueState, name: string): Castaway;
  updateCastaway(state: LeagueState, id: string, field: string, value: unknown): void;
  removeCastaway(state: LeagueState, id: string): void;
  /**
   * Links castaways ALREADY in the league to their starting tribes, creating any tribe that's
   * missing. What applyCastImport can't do (it skips anyone already present), and what catch-up
   * mode needs when a league finally reveals the episode that shows the division.
   */
  applyCastTribes(state: LeagueState, proposal: { castaways: { id?: string; name: string; tribeName?: string | null }[] }): {
    tribes: string[];
    linked: string[];
    unchanged: string[];
  };
  /**
   * Records each matched castaway's starting secret role as a role fact at `episode` (default 1).
   * Run after applyCastImport. Additive: an existing role at that episode is left alone.
   */
  applyCastRoles(
    state: LeagueState,
    proposal: { castaways: { name: string; role: string }[] },
    episode?: number
  ): { recorded: string[]; unchanged: string[]; unresolved: string[] };
  applyCastImport(
    state: LeagueState,
    proposal: {
      tribes?: { name: string; color?: string }[];
      /** `id` is a season_cast row id: matched by castaway.seasonCastId first, and set on anyone created. */
      castaways?: { id?: string; name: string; tribeName?: string | null; photoUrl?: string | null; shownFrom?: number | null }[];
    }
  ): { tribes: string[]; castaways: string[]; skipped: string[] };
  /**
   * Which league castaways are which season_cast rows (castaway.seasonCastId), without changing
   * anything: already linked ('id'), the same name ('exact'), and -- only with `forgiving` -- a
   * findCastawayByName match that agrees in both directions. Anything else is reported, never guessed.
   */
  planSeasonCastLinks(state: LeagueState, cast: SeasonCastRef[], opts?: { forgiving?: boolean }): SeasonCastLinkPlan;
  /**
   * Applies a season's cast to one league: link exact names, sync linked castaways, add who's missing
   * (except possible duplicates of an unlinked castaway -- `needsReview`), then starting tribes.
   */
  applySeasonCast(
    state: LeagueState,
    cast: SeasonCastRef[],
    opts?: { withTribes?: boolean }
  ): {
    tribes: string[];
    castaways: string[];
    skipped: string[];
    linked: string[];
    synced: { renamed: { from: string; to: string }[]; photos: string[]; retribed: { name: string; from: string; to: string }[]; conflicts: { from: string; to: string }[] };
    needsReview: string[];
    tribed: string[];
  };
  /** Whether anything in the league (an owner, a result, a pick, a lineup...) refers to this castaway. */
  castawayInUse(state: LeagueState, castawayId: string): boolean;
  /** castawayInUse for everyone at once: whether `json`, a league written without its people, points at any of them (an owner, an id). */
  peopleNamedIn(json: string, people: readonly { id: string; ownerIds?: string[] }[]): boolean;
  /** Whether a league may see its season's starting tribes yet (season-cast.ts's tribesDue). */
  castTribesDue(state: LeagueState, tribesFromEpisode: number | null | undefined): boolean;
  /** Writes a plan's new links onto unlinked castaways; returns the names linked. */
  applySeasonCastLinks(state: LeagueState, plan: SeasonCastLinkPlan): string[];
  /**
   * Brings linked castaways in line with their season_cast row: name, photo, and (with `withTribes`)
   * the starting tribe. Never touches anyone unlinked.
   */
  syncSeasonCast(
    state: LeagueState,
    cast: SeasonCastRef[],
    opts?: { withTribes?: boolean }
  ): {
    renamed: { from: string; to: string }[];
    photos: string[];
    retribed: { name: string; from: string; to: string }[];
    conflicts: { from: string; to: string }[];
  };
  /**
   * Apply halves of the connector's phase-2 proposals. Both additive and idempotent: they create any
   * missing episodes by number, skip anything already recorded, and report unresolved names rather
   * than guessing at them.
   */
  applyEliminationsImport(
    state: LeagueState,
    proposal: EpisodeProposalPayload
  ): {
    episodesCreated: number[];
    eliminations: { episode: number; name: string; method: string }[];
    skipped: string[];
    unresolved: string[];
  };
  applyScoringEventsImport(
    state: LeagueState,
    proposal: EpisodeProposalPayload
  ): {
    episodesCreated: number[];
    events: { episode: number; name: string; type: string }[];
    skipped: string[];
    unresolved: string[];
  };
  /** A settings write; a game field goes through setGame. The problems it was refused for ([] when it's written). */
  updateSettings(state: LeagueState, field: string, value: unknown): SpecProblem[];
  /** A league's game written from a whole spec: checked as the league's own, today's fields written, its side effects. */
  setGame(state: LeagueState, spec: SpecInput | GameSpec, opts?: { ctx?: SpecContext | null }): SpecProblem[];
  /** A league carrying its spec (settings.game) carries what its fields play. */
  syncGame(state: LeagueState): void;
  /** A12 part 1: a draft that opens at its game's start, exclusive, made shared as it opens when the seats' picks are more than who's
   *  still in (the 9:10 PM decision's fallback). What it did, or null. */
  settleDraftShare(state: LeagueState): { was: string; pool: number; teams: number; each: number } | null;
  /** Where a game that starts at a phase plays from (step A3): the later of the phase's first episode (`from`, null while
   *  unknown: it waits again) and the first episode still open for moves (`open`); never once that's aired. Through
   *  setGame: its problems, [] when written or nothing changed. */
  /** A3; A12 part 1's `end`: the first episode of the phase a game ends before. */
  settleStart(state: LeagueState, where: { from: number | null; end?: number | null; open: number }): SpecProblem[];
  /** A7: a game that asks by phase records the season's phase starts and its phase windows; whether anything changed. */
  settlePhases(state: LeagueState, where: { phases: { id: string; from: number | null }[]; open: number }): boolean;
  /** A game that reads the season's phase starts: it asks by phase (A7), or its points multiply in a phase (A9 part 2). */
  readsPhases(state: LeagueState): boolean;
  /** A new bet on an episode this game plays; undefined for one outside its span (before its start, after its end). */
  addBet(state: LeagueState, epId: string, label: string, points: number, createdByPlayerId: string | null): Bet | undefined;
  /** A new bet on the episode about to be played (betTarget); undefined once the game is over. */
  addBetToUpcoming(state: LeagueState, label: string, points: number, createdByPlayerId: string | null): Bet | undefined;
  /** The episode a bet proposed now goes on (never before the game's start), or null once a span's last episode is past. */
  betTarget(state: LeagueState): number | null;
  removeBet(state: LeagueState, epId: string, betId: string): void;
  addBetPrediction(state: LeagueState, epId: string, betId: string, playerId: string, guess: string): void;
  setBetPredictionCorrect(state: LeagueState, epId: string, betId: string, predId: string, value: boolean | null, by?: string | null): void;
  /** BACKLOG 87: the AI settles a bet from its research answer (BetLogic.settleByAI). */
  settleBetByAI(state: LeagueState, epId: string, betId: string, answer: BetAnswer, at?: string): "settled" | "suggested" | null;
  /** Who settled a bet: the AI, a person who changed the AI's call, or a person (BetLogic.decision). */
  betDecision(bet: Bet): { by: "ai" | "changed" | "person"; who: string | null } | null;
  /** A bet's wording as its research answer is matched (BetLogic.key). */
  betKey(label: string): string;
  syncDraftOrder(state: LeagueState): void;
  freeAgents(state: LeagueState): Castaway[];
  reorderDraft(state: LeagueState, fromIndex: number, toIndex: number): void;
  moveDraftOrder(state: LeagueState, index: number, delta: number): void;
  /** `by`: the account picking for whoever's on the clock; `auto`: the pick timer ran out (from their queue). */
  draftToCurrentTurn(state: LeagueState, castawayId: string, opts?: { by?: string; auto?: boolean }): void;
  undraft(state: LeagueState, castawayId: string): void;
  forceStartDraft(state: LeagueState): void;
  addEpisode(state: LeagueState): Episode;
  removeEpisode(state: LeagueState, epId: string): void;
  updateEpisode(state: LeagueState, epId: string, field: string, value: unknown): void;
  /** `juryVotes`: a finalist's jury votes received, when known. */
  /** False when it can't be right: somebody already out, who hasn't come back between the two. */
  addElimination(state: LeagueState, epId: string, castawayId: string, method: string, juryVotes?: number | null): boolean;
  /** Somebody who'd left is back in the game in this episode (docs/PLAN-returns.md); false when it can't be right. */
  addReturn(state: LeagueState, epId: string, castawayId: string): boolean;
  removeReturn(state: LeagueState, epId: string, castawayId: string): void;
  /** Sets (or clears with null) a recorded elimination's jury votes; false if there's no such elimination. */
  setJuryVotes(state: LeagueState, epId: string, castawayId: string, juryVotes: number | null): boolean;
  removeElimination(state: LeagueState, epId: string, castawayId: string): void;
  addExiled(state: LeagueState, epId: string, castawayId: string): void;
  removeExiled(state: LeagueState, epId: string, castawayId: string): void;
  /** Finds the episode with this number, creating it (and any gap before it) if missing. */
  ensureEpisodeNumber(state: LeagueState, number: number, postMerge: boolean, created?: number[]): Episode;
  /** The always-an-episode-to-play-next rule; true if it changed anything. See EpisodeLogic. */
  ensureNextEpisode(state: LeagueState): boolean;
  /**
   * The league has started playing (draft begun, Pick'em picks or Active Roster lineups made) -- the
   * League Settings lock on show, type and ownership. Episode results from the season don't count.
   */
  seasonUnderway(state: LeagueState): boolean;
  episodeHasResults(ep: Episode): boolean;
  /** Results in stages: 'early' (who went home only), 'final' (everything), null (nothing in yet). See EpisodeLogic. */
  resultsStage(ep: Episode | null | undefined): "early" | "final" | null;
  /** Marks an episode's results early, or final (the mark comes off). False for no such episode. */
  setResultsStage(state: LeagueState, epId: string, stage: "early" | "final"): boolean;
  /** Nobody went home in this episode (the season sync's shared fact), or that's taken back. False for no such episode. */
  setNoExit(state: LeagueState, epId: string, on: boolean): boolean;
  nextPlacementOrder(state: LeagueState): number;
  updateBet(state: LeagueState, epId: string, betId: string, field: string, value: unknown): void;
  removeBetPrediction(state: LeagueState, epId: string, betId: string, predId: string): void;
  /** Who this player may add in a pickup or add/drop: free agents (exclusive) or anyone still in the game not already theirs (shared).
   *  C4: by a replacement's or a swap's own (the spec's extras.waivers.own); no kind, by either. */
  availableFor(state: LeagueState, playerId: string, kind?: "replace" | "swap"): Castaway[];
  /** Active Roster: how many replenish picks this player is owed right now. */
  replenishNeed(state: LeagueState, playerId: string): number;
  MidSeasonLogic: {
    applyPickup(state: LeagueState, playerId: string, addId: string, lossId: string | null, extra?: Partial<MidSeasonLogEntry>): MidSeasonLogEntry;
    applyAddDrop(state: LeagueState, playerId: string, dropId: string, addId: string, extra?: Partial<MidSeasonLogEntry>): MidSeasonLogEntry;
    /** Step 2.4, a game with IR: a free agent into an open spot, and a drop on its own. */
    applyAdd(state: LeagueState, playerId: string, addId: string, extra?: Partial<MidSeasonLogEntry>): MidSeasonLogEntry;
    applyDrop(state: LeagueState, playerId: string, dropId: string, extra?: Partial<MidSeasonLogEntry>): MidSeasonLogEntry;
    /** Undoes one logged move (several: newest first). */
    revert(state: LeagueState, tx: MidSeasonLogEntry): void;
    replenishAt(state: LeagueState): number;
    swapEvery(state: LeagueState): number;
    inGameCount(state: LeagueState, playerId: string): number;
    /** Nobody left in the game: no more pickups or add/drops. */
    seasonOver(state: LeagueState): boolean;
    priorityList(state: LeagueState): string[];
    order(state: LeagueState, playerIds: string[]): string[];
    /** C4: how a move of `kind` holds whom it brings in (the waivers' own for it, else the draft's); no kind, the draft's. */
    ownOf(state: LeagueState, kind?: "replace" | "swap"): "exclusive" | "shared";
    isShared(state: LeagueState, kind?: "replace" | "swap"): boolean;
    /** One-of-a-kind teams at your own pace, on a show: somebody new can end up on two of them. */
    bothGet(state: LeagueState, kind?: "replace" | "swap"): boolean;
    /** Whether somebody's on a team by a move, not the draft. */
    cameIn(state: LeagueState, playerId: string, castawayId: string): boolean;
    isAvailableFor(state: LeagueState, castawayId: string, playerId: string, kind?: "replace" | "swap"): boolean;
  };
  setFinalePick(state: LeagueState, playerId: string, idx: number, value: string | null): void;
  setFinaleWinnerPick(state: LeagueState, playerId: string, value: string | null): void;
  // Blind draft (shared-ownership classic-draft). Note there is nothing here for reading the
  // submitted picks: those never enter league state -- the server reads them straight out of
  // blind_draft_picks (src/lib/server/blind-draft.ts). These are the state-side pieces only.
  BlindDraftLogic: {
    /** A blind draft: shared, picked in private (not A10 part 3's shared draw). */
    on(state: LeagueState): boolean;
    /** A game on part of a game (Make a game's pool): revealed when its part begins, never once everyone in it so far has locked in. */
    revealsAtClose(state: LeagueState): boolean;
    /** One of those whose part has begun (its first episode's stamped partLock) and still unrevealed. */
    dueAtClose(state: LeagueState, now?: number): boolean;
    eligiblePlayers(state: LeagueState): Player[];
    isRevealed(state: LeagueState): boolean;
    lockedPlayerIds(state: LeagueState): string[];
    hasLocked(state: LeagueState, playerId: string): boolean;
    waitingOn(state: LeagueState): Player[];
    setLockedPlayerIds(state: LeagueState, playerIds: string[]): void;
    allLockedIn(state: LeagueState, lockedPlayerIds: string[]): boolean;
    /** How many a seat's sheet names: a team, or everyone left to pick when that's fewer (BACKLOG 60). */
    sheetSize(state: LeagueState, playerId: string): number;
    validateSubmission(state: LeagueState, playerId: string, castawayIds: string[]): string | null;
    reveal(state: LeagueState, picksByPlayer: Record<string, string[]>, revealedAt?: string): boolean;
  };
  /** G3 part 3b: who can be picked (the spec's pool.where: a sport's teams and positions), on the server's stamp (statTeams,
   *  statGroups); no stamp of one holds no filter on it. */
  /** Somebody who only comes in partway through a season (BACKLOG 1095; `castaway.inFrom`): left out of a viewer's copy till their mark, and nobody's to pick till then. */
  ComeInLogic: {
    later(state: LeagueState, through: number | null | undefined): Set<string>;
    reached(state: LeagueState): number | null;
    /** Takes whoever hasn't come in by `seen`, and any team that isn't there yet, out of a copy that's the caller's own. */
    cut(state: LeagueState, seen: number): LeagueState;
    nameHas(teamName: string, person: { name: string; goesBy?: string | null }): boolean;
  };
  PoolLogic: {
    filter(state: LeagueState): { teams?: string[]; positions?: string[] } | null;
    test(state: LeagueState): (castaway: Castaway | string) => boolean;
    has(state: LeagueState, castaway: Castaway | string): boolean;
    offered(state: LeagueState): Castaway[];
    reason(state: LeagueState, castaway: Castaway | null | undefined): string;
  };
  /** Step A10 part 3: a draft spread across the cast's groups (the spec's get.across), on the groups the data has them on now. */
  SpreadLogic: {
    config(state: LeagueState): import("./game-spec/index.js").DraftAcross | null;
    groupsNow(state: LeagueState): { of: Map<string, string | null>; groups: string[]; each: number; least: number; most: number } | null;
    /** The candidates that keep a team with `picked` spread (all of them when none does, or nothing is spread). */
    allowed(state: LeagueState, picked: string[], candidates: string[], g?: unknown): string[];
    /** Who a turn-based draft's player could take next and keep their team spread (of the free agents when left out). */
    allowedFor(state: LeagueState, playerId: string, candidates?: string[]): string[];
    pickProblem(state: LeagueState, playerId: string, castawayId: string): string | null;
    teamProblem(state: LeagueState, castawayIds: string[]): string | null;
  };
  /** Cast properties (docs/PLAN-cast-properties.md chunk 4): a castaway's values as the stamp has them, a flex value's others too. */
  CastPropLogic: {
    has(state: LeagueState): boolean;
    valueOf(state: LeagueState, castaway: Castaway | string, key: string): string | null;
    countsAs(state: LeagueState, castaway: Castaway | string, key: string): string[];
    matches(state: LeagueState, castaway: Castaway | string, key: string, value: string): boolean;
  };
  /** Cast properties (chunk 4): what a team needs (the spec's get.needs), never blocking a draft. */
  CompositionLogic: {
    config(state: LeagueState): import("./game-spec/index.js").DraftNeed[] | null;
    allowed(state: LeagueState, picked: string[], candidates: string[]): string[];
    short(state: LeagueState, ids: string[]): { of: string; value: string; n: number }[];
    /** "Needs: 1 Interior, 1 Deck", or null when the team has what it needs. */
    needsLine(state: LeagueState, ids: string[]): string | null;
    pickProblem(state: LeagueState, playerId: string, castawayId: string): string | null;
    teamProblem(state: LeagueState, castawayIds: string[], keep?: string[]): string | null;
    moveProblem(state: LeagueState, playerId: string, dropId: string, addId: string): string | null;
  };
  /** Cast properties (chunk 5): a lineup's slots (the spec's count.slots), matched from the stored ids. */
  SlotLogic: {
    config(state: LeagueState): import("./game-spec/index.js").LineupSlot[] | null;
    on(state: LeagueState): boolean;
    assignment(state: LeagueState, ids: string[]): { label: string; of: string; values: string[]; id: string | null }[];
    summary(state: LeagueState): string;
    problem(state: LeagueState, ids: string[]): string | null;
    best(state: LeagueState, ranked: string[], n: number): string[];
    /** Step 2.3: whether a position slot's value takes someone: their position group, or a position they're eligible at. */
    positionFits(state: LeagueState, id: string, value: string): boolean;
    /** Step 2.3: of a computer player's draft candidates, those that keep its team able to fill every slot (all, with room). */
    draftKeeps(state: LeagueState, mine: string[], candidates: string[], left: number): string[];
  };
  /** Step 2.4 (docs/PLAN-sports-ready.md): injured reserve, the spec's get.ir. Each write returns why it was refused, or null. */
  IrLogic: {
    config(state: LeagueState): import("./game-spec/index.js").DraftIr | null;
    on(state: LeagueState): boolean;
    places(state: LeagueState): number;
    moves(state: LeagueState): import("./types").IrMove[];
    onFor(state: LeagueState, playerId: string, episodeNumber: number): Set<string>;
    onNow(state: LeagueState, playerId: string): Set<string>;
    onAt(state: LeagueState, playerId: string, t: number): Set<string>;
    eligible(state: LeagueState, castawayId: string): boolean;
    healthy(state: LeagueState, playerId: string): string[];
    /** Why a seat makes no more IR moves (knocked out, out of the playoffs), read as the league stands; null while it can. */
    doneProblem(state: LeagueState, playerId: string): string | null;
    addProblem(state: LeagueState, playerId: string): string | null;
    openSpots(state: LeagueState, playerId: string): number;
    placeProblem(state: LeagueState, playerId: string, castawayId: string, now?: number): string | null;
    place(state: LeagueState, playerId: string, castawayId: string, now?: number): string | null;
    backProblem(state: LeagueState, playerId: string, castawayId: string, dropId: string | null, now?: number): string | null;
    back(state: LeagueState, playerId: string, castawayId: string, dropId: string | null, now?: number): string | null;
    dropProblem(state: LeagueState, playerId: string, castawayId: string, now?: number): string | null;
    drop(state: LeagueState, playerId: string, castawayId: string, now?: number): string | null;
  };
  /** Step A10 part 3: names out of a hat (the spec's get.order 'draw'), seeded and recorded in state.draw. */
  DrawLogic: {
    on(state: LeagueState): boolean;
    drawn(state: LeagueState): boolean;
    outcome(state: LeagueState, seed: string): { order: string[]; teams: Record<string, string[]>; short: string[] };
    draw(state: LeagueState, seed?: string): boolean;
    ready(state: LeagueState): boolean;
    due(state: LeagueState): boolean;
    settle(state: LeagueState): boolean;
    /** Step A11 part 5c: a late joiner is dealt their team (the draw has dealt). */
    dealsLate(state: LeagueState): boolean;
    /** Step A11 part 5c: a late joiner's team out of the hat, from who was still in before `start`. */
    lateDeal(state: LeagueState, playerId: string, start: number, freeAgents?: boolean): string[];
  };
  /** Step A10 part 3b: a salary cap's prices from the data (each castaway's points so far by the game's rules, by standing). */
  PriceLogic: {
    config(state: LeagueState): import("./game-spec/index.js").BudgetParts | null;
    capOn(state: LeagueState): boolean;
    points(state: LeagueState, through?: number | null): Map<string, number>;
    latest(state: LeagueState): number;
    prices(state: LeagueState, through?: number | null): Map<string, number>;
  };
  /** Step A10 part 3b: a salary cap, at the draft and on every change after it. */
  BudgetLogic: {
    cap(state: LeagueState): number | null;
    cost(ids: string[], prices: Map<string, number>): number;
    allowed(state: LeagueState, picked: string[], candidates: string[], prices?: Map<string, number>, pool?: string[]): string[];
    least(state: LeagueState, picked: string[], id: string, pool: string[], prices: Map<string, number>): number;
    reason(state: LeagueState, cost: number, more?: number): string;
    pickProblem(state: LeagueState, playerId: string, castawayId: string, prices?: Map<string, number>): string | null;
    /** Part 4: `keep`, the seat's keepers, already on the team. */
    teamProblem(state: LeagueState, castawayIds: string[], keep?: string[], pool?: string[]): string | null;
    moveProblem(state: LeagueState, playerId: string, dropId: string | null, addId: string, prices?: Map<string, number>): string | null;
    /** Part 3c: whether a change to a team is checked against prices (a salary cap's, or a stock market's cash). */
    priced(state: LeagueState): boolean;
  };
  /** Step A10 part 3c: a stock market, buying and selling each week at the data's prices; cash a ledger from the logs. */
  MarketLogic: {
    config(state: LeagueState): import("./game-spec/index.js").BudgetParts | null;
    on(state: LeagueState): boolean;
    draftPaid(state: LeagueState, playerId: string): number;
    cash(state: LeagueState, playerId: string): number | null;
    terms(state: LeagueState, dropId: string | null, addId: string, prices?: Map<string, number>): { sold: number; paid: number; fee?: number };
    moveProblem(state: LeagueState, playerId: string, dropId: string | null, addId: string, prices?: Map<string, number>): string | null;
    worth(state: LeagueState, playerId: string, prices?: Map<string, number>): number;
    view(state: LeagueState): { prices: Record<string, number>; cash: Record<string, number>; worth: Record<string, number> } | null;
  };
  /** Where what you paid is what they cost for as long as they're yours (get.budget.holds 'paid'): "Three people for $100. Change one each episode." */
  PaidLogic: {
    config(state: LeagueState): import("./game-spec/index.js").BudgetParts | null;
    on(state: LeagueState): boolean;
    changes(state: LeagueState): number;
    seat(view: LeagueState, playerId: string, after: number): PaidSeat | null;
    at(state: LeagueState, playerId: string, after: number): PaidSeat | null;
    turn(view: LeagueState, playerId: string): number;
    shop(seat: PaidSeat): import("./cap.js").Shop;
    canBuy(seat: PaidSeat, castawayId: string): boolean;
    canTakeOut(seat: PaidSeat, castawayId: string): boolean;
    fill(seat: PaidSeat): { team: PaidHeld[]; same?: undefined } | { same: true; team?: undefined };
    /** The seat with whoever's been taken out and not replaced back on its team (itself, with nobody). */
    kept(seat: PaidSeat): PaidSeat;
    owed(seat: PaidSeat): number;
    act(state: LeagueState, playerId: string, after: number, move: PaidMove, opts?: { via?: "pick" | "for" | "auto"; by?: string; at?: string }): { seat: PaidSeat; error?: undefined } | { error: string; seat?: undefined };
    backs(state: LeagueState, playerId: string, seat: PaidSeat): PaidHeld[][];
    pickFirst(state: LeagueState, playerId: string, castawayIds: string[]): string | null;
    picked(state: LeagueState, but?: Set<string>): boolean;
    unpick(state: LeagueState, playerIds: string[]): void;
    fillSeat(state: LeagueState, playerId: string, after: number, opts?: { at?: string }): MidSeasonLogEntry[];
    mend(state: LeagueState, now?: number): boolean;
    started(state: LeagueState, viewerId: string | null, seenThrough: number | null | undefined, opts?: { full?: boolean }): number;
  };
  /** Step A14 part 3: a draft's bounty (score.bounty), from each episode's stamped record of who voted for whom. */
  BountyLogic: {
    of(state: LeagueState): { points: number; on: "votedOut" } | null;
    exitsOf(state: LeagueState): Set<string>;
    votesAt(state: LeagueState, ep: Episode, exits?: Set<string>): [string, string][];
    heldFor(state: LeagueState, ep: Episode, playerId: string): string[];
    episodeLines(state: LeagueState, ep: Episode, bounty: { points: number }, exits?: Set<string>): Map<string, number> | null;
  };
  /** Step A14 part 4: secret roles among the players (score.roles): dealt by the server (secret-roles.ts), kept out of the state
   *  until the reveal, then stamped on it (state.secretRoles) for the walk to count. */
  SecretRoleLogic: {
    of(state: LeagueState): Required<import("./game-spec/index.js").SpecRoles> | null;
    seats(state: LeagueState): string[];
    due(state: LeagueState, now?: number): boolean;
    deal(state: LeagueState, seed: string): { seats: string[]; holders: string[] };
    revealAt(state: LeagueState): number | null;
    known(state: LeagueState): { at: number; holders: string[] } | null;
    goneAt(state: LeagueState, ep: Episode, cfg: Required<import("./game-spec/index.js").SpecRoles>, exits?: Set<string> | null): string[];
    episodeLines(state: LeagueState, ep: Episode, cfg: Required<import("./game-spec/index.js").SpecRoles>, holders: string[], exits?: Set<string> | null): Map<string, number> | null;
    pointsOf(state: LeagueState, playerId: string, holders: string[]): number;
  };
  /** Step A14 part 5: the top scorer's twist (score.twist): chosen in the server's own table (twists.ts) until it closes, then filed
   *  and stamped on the episode (episode.twist) for the scoring to read. */
  TwistLogic: {
    of(state: LeagueState): (Required<Omit<import("./game-spec/index.js").SpecTwist, "of">> & { of: import("./game-spec/index.js").SpecTwistOption[] }) | null;
    at(state: LeagueState, number: number): import("./game-spec/index.js").SpecTwistOption | null;
    timesAt(state: LeagueState, number: number): number;
    momentTimes(state: LeagueState, type: string, number?: number): number;
    episodes(state: LeagueState): number[];
    closesAt(state: LeagueState, n: number): number | null;
    closed(state: LeagueState, n: number, now?: number): boolean;
    open(state: LeagueState, filed: (n: number) => boolean, now?: number): number | null;
    chooserAt(state: LeagueState, n: number, series?: unknown[]): { playerId: string; tied?: true } | { playerId: null; why: "first" | "waiting" | "tie" | "nobody" };
    file(state: LeagueState, n: number, choice: { playerId: string; twist: string } | null, series?: unknown[]): { id: string | null; by: string | null; how: "chosen" | "fallback" };
  };
  /** Step A14 part 6: a rotating host's questions (card.from 'host'): the host's lines kept in the server's own table (host-cards.ts)
   *  until the host's time is up, then filed and stamped on the episode (episode.cardChoice) for the card's questions to read. */
  HostLogic: {
    of(state: LeagueState): { from: string; each: number; of: string[]; fallback: "spec" | "void"; closes: number; hostAnswers: boolean } | null;
    episodes(state: LeagueState): number[];
    closesAt(state: LeagueState, n: number): number | null;
    closed(state: LeagueState, n: number, now?: number, choice?: { playerId: string | null; moments: string[] } | null): boolean;
    hostAt(state: LeagueState, n: number): string | null;
    walk(state: LeagueState, n: number): { hosts: [number, string | null][]; anchor: string | null };
    after(state: LeagueState, n: number): string[];
    turn(state: LeagueState, id: string | null): string[];
    file(state: LeagueState, n: number, choice: { playerId: string; moments: string[] } | null): { moments: string[]; host: string; how: "host" } | { fallback: true; host: string | null; how: "fallback" };
    sitsOut(state: LeagueState, n: number, playerId: string): boolean;
  };
  /** Step A11 part 1: a draft's race (rank.race: the first to N points wins, and the game ends there) and players knocked out
   *  (rank.cut), worked out from the data on every read. `out`: the last episode that counts for someone knocked out. */
  KnockoutLogic: {
    parts(state: LeagueState): { race: { to: number } | null; cuts: { at: { every?: number; episode?: number; phase?: string }; out: number | "half"; tie: "keep" | "all"; quiet: "cut" | "skip" }[]; oneLeft: "ends" | "plays" } | null;
    on(state: LeagueState): boolean;
    series(state: LeagueState): KnockoutEpisode[];
    /** `teams`: C2 part 4b, teams of players knocked out or racing (null without teams). */
    run(state: LeagueState): KnockoutRun;
    /** What the next cut goes by as things stand (its first rule): each seat's points in it, who it would take now, who's level at its
     *  line, and `fresh` right after a cut, when none of those points have been played. `tonight`: an episode under way. */
    standing(state: LeagueState, tonight?: { number: number; totals: Map<string, number> } | null): import("./cut-stand").CutStand | null;
    endsAt(state: LeagueState): number | null;
    outs(state: LeagueState): Map<string, number>;
    outOf(state: LeagueState, playerId: string): number | null;
    isOut(state: LeagueState, playerId: string): boolean;
    moveProblem(state: LeagueState, playerId: string, number: number): string | null;
    endedBefore(state: LeagueState, number: number): boolean;
    /** At your own pace on what's already out: whoever's knocked out is once everybody still in has watched that episode. */
    waitsForAll(state: LeagueState): boolean;
    /** Whether a seat has watched episode k. */
    watched(state: LeagueState, playerId: string, k: number): boolean;
    kept(state: LeagueState): import("./sequence/index.js").KeptOut | null;
    /** Whether this league keeps what has fallen (state.knockedOut). */
    keeps(state: LeagueState): boolean;
    /** Keeps what has fallen since; `as`: the league as it stands, where its answers say who's out. */
    settle(state: LeagueState, as?: LeagueState): boolean;
    holdsSeat(state: LeagueState, playerId: string): boolean;
    frees(state: LeagueState): boolean;
    apply(state: LeagueState, rows: ScoreRow[], run?: KnockoutRun): ScoreRow[];
  };
  /** Step A11 part 4: head to head (rank.by 'matchups'): a round robin of the seats each episode on that episode's points, the
   *  standings by wins, and the playoffs over the game's last episodes; worked out from the data on every read, all but where the
   *  playoffs began once they have (settle, on every write). */
  /** C5: weeks won (rank.by 'weeks'): each episode's most points wins the week, on head to head's series of totals and seats. */
  WeekLogic: {
    parts(state: LeagueState): import("./game-spec/index.js").WeekParts | null;
    on(state: LeagueState): boolean;
    run(state: LeagueState): { weeks: { number: number; winners: string[]; top: number }[]; won: Map<string, number>; points: Map<string, number> } | null;
    apply<R extends ScoreRow>(state: LeagueState, rows: R[]): R[];
  };
  MatchupLogic: {
    parts(state: LeagueState): import("./game-spec/index.js").MatchupParts | null;
    on(state: LeagueState): boolean;
    readsSeasonLength(state: LeagueState): boolean;
    lastOf(state: LeagueState): number | null;
    playoffsFrom(state: LeagueState, parts?: import("./game-spec/index.js").MatchupParts | null): number | null;
    endsAt(state: LeagueState): number | null;
    /** A11 part 4b: where it ended, once it has: its final played, or the season's finale if the season ended first. */
    endedAt(state: LeagueState): number | null;
    /** The playoffs are done with a seat: seeded without them, or beaten (never once there's a champion). */
    isOut(state: LeagueState, playerId: string): boolean;
    moveProblem(state: LeagueState, number: number): string | null;
    seatsAt(state: LeagueState, k: number): string[];
    kept(state: LeagueState): Record<string, number> | null;
    round(ids: string[], r: number): [string, string | null][];
    median(values: number[]): number;
    bracket(size: number): number[];
    /** Each episode the game has played with every side's points through it: a draft's from its scoring, a game of questions' from
     *  its answers' walk (A11 part 4b; none without it); between teams of players (A11 part 5), each team's. */
    series(state: LeagueState): { number: number; totals: Map<string, number> }[];
    /** Each seat's points through each episode played, whatever the sides. */
    seatSeries(state: LeagueState): { number: number; totals: Map<string, number> }[];
    /** Whose side a seat is on: itself, or (A11 part 5) the team of players it plays for (null: none). */
    sideOf(state: LeagueState): (playerId: string) => string | null;
    run(state: LeagueState): MatchupWalk | null;
    /** Who a side plays at episode n, off a walk: null when it plays nobody then (out of the playoffs, or the game over). */
    gameAt(state: LeagueState, walk: MatchupWalk, parts: import("./game-spec/index.js").MatchupParts, side: string, n: number): MatchupGame | null;
    apply(state: LeagueState, rows: ScoreRow[]): ScoreRow[];
    view(state: LeagueState, playerId: string): MatchupView | null;
    byRight(state: LeagueState): boolean;
    settle(state: LeagueState): boolean;
    settleSeats(state: LeagueState): boolean;
    /** Whether a seat leaving stays in the table even while it's catching up: at your own pace, once somebody has seen a game since it joined. */
    holdsSeat(state: LeagueState, playerId: string): boolean;
    settlePlayoffs(state: LeagueState): boolean;
  };
  /** Step A11 part 5: teams of players (rank.teams): the couch split into teams that score together, each of you playing your own
   *  game; who's on which kept on every write once the game has started (settle), the rest worked out from the data on every read. */
  TeamLogic: {
    parts(state: LeagueState): import("./game-spec/index.js").TeamParts | null;
    on(state: LeagueState): boolean;
    ids(state: LeagueState): string[];
    nameOf(state: LeagueState, id: string): string | null;
    kept(state: LeagueState): Record<string, { team: string | null; from: number; left?: string }[]> | null;
    fixed(state: LeagueState): boolean;
    started(state: LeagueState, now?: number): boolean;
    /** Whether the teams are set: the game has started; at your own pace on what's already out, once somebody has seen its first episode. */
    begun(state: LeagueState, now?: number): boolean;
    drawn(state: LeagueState): Map<string, string>;
    teamAt(state: LeagueState, playerId: string, n: number): string | null;
    sideOf(state: LeagueState, playerId: string): string | null;
    membersAt(state: LeagueState, n: number): Map<string, string[]>;
    teamsAt(state: LeagueState, n: number): string[];
    /** C2 part 4b: teams knocked out or racing, the knockouts' walk's (someone out adding nothing after). */
    series(state: LeagueState): { number: number; totals: Map<string, number> }[];
    /** C2 part 4b: each team anyone is ever on, with the first episode someone is. */
    firsts(state: LeagueState): Map<string, number>;
    /** C2 part 4b: whether a game's teams are knocked out or race; the knockouts' walk of them (null in a game whose teams nobody
     *  knocks out or races). */
    knocks(state: LeagueState): boolean;
    knocked(state: LeagueState): (KnockoutRun & { teams: TeamKnockouts }) | null;
    /** `knocked`: the knockouts' walk of the teams when the caller has it (C2 part 4b). */
    standings(state: LeagueState, rows: { playerId: string; total: number }[], knocked?: KnockoutRun | null): TeamStanding[] | null;
    label(state: LeagueState, rows: ScoreRow[], standings?: TeamStanding[] | null): ScoreRow[];
    apply(state: LeagueState, rows: ScoreRow[], knocked?: KnockoutRun | null): ScoreRow[];
    view(state: LeagueState, playerId: string | null, rows?: { playerId: string; total: number }[]): TeamView | null;
    openFor(state: LeagueState, playerId: string, now?: number): number | null;
    chooseProblem(state: LeagueState, playerId: string, team: string, opts?: { by?: "self" | "runs"; now?: number }): string | null;
    choose(state: LeagueState, playerId: string, team: string, opts?: { by?: "self" | "runs"; now?: number }): boolean;
    settle(state: LeagueState, now?: number): boolean;
  };
  /** Step A11 part 5b: a handicap (rank.handicap): points each episode the game plays for newcomers, by the couch's history (the
   *  server's stamp, state.seatHistory), kept once the game has started (settle); the points worked out on every read. */
  /** A12 part 1: a game in stages (its stages each a league of their own: stages.ts), its table the overall from the stages' tables
   *  the server hands over (stageWalk). */
  StageLogic: {
    on(state: LeagueState): boolean;
    stages(state: LeagueState): { id: string; name: string | null; game: import("./game-spec/index.js").GameSpec }[];
    walkOf(state: LeagueState): StageWalk | null;
    withWalk(state: LeagueState, walk: StageWalk | null): LeagueState;
    /** `stages` (the game's, from its spec): a stage's start and end the season's results set are cut at the mark too (BACKLOG 61). */
    cutWalk(walk: StageWalk, n: number, stages?: unknown[]): StageWalk;
    /** A12 part 4b: an own stage of the game plays on another season. */
    crosses(state: LeagueState): boolean;
    /** A12 part 2: `stage` the spec's stage, `copy` 1, 2, ... for a copy a format change started (null for a stage's own). A12 part 4b:
     *  `season` the key of the season it plays on when it isn't the game's own, `at` when its last entry aired. */
    standings(state: LeagueState): { key: string; stage: string; copy: number | null; side: boolean; alongside: boolean; season: string | null; name: string | null; leagueId: string | null; from: number | null; to: number | null; started: boolean; over: boolean; rows: StageRow[]; at?: string }[];
    overall(state: LeagueState): { playerId: string; overall: number; points: number; placePoints: number; wins: number; stages: { key: string; points: number | null; place: number | null; over: boolean }[] }[];
    over(state: LeagueState): boolean;
    endsAt(state: LeagueState): number | null;
    /** A12 part 4b: a game with an own stage on another season is over once every own stage is. */
    overAcross(state: LeagueState): boolean;
    started(state: LeagueState): boolean;
    /** A12 part 4c: how a stage's own league takes someone new now ('over', 'draft', 'late', 'waits'), and whether a game in stages
     *  takes nobody new (from the walk's `joins`; `opts.stagesOpen` the caller's reading; no walk: nobody once it's started). */
    joinsOf(stage: LeagueState): StageJoins;
    closed(state: LeagueState, opts?: { stagesOpen?: boolean }): boolean;
    /** A12 part 2: a stage a format change starts (its copies keyed `<stage id>@<change id>`), how the game takes a change, what it
     *  remembers of them, the maker's answer, and where each copy plays (changePlan, from the format's state over time). */
    copyOf(key: string): string | null;
    copyKey(stageId: string, changeId: string): string;
    onStages(state: LeagueState): { id: string; name: string | null; game: import("./game-spec/index.js").GameSpec; on?: { change: string[]; again: boolean } }[];
    /** A12 part 2b: the ids of the stages the one before's 'next-stage' fallback starts (groupsGone is one more of their triggers). */
    fallbackStarts(state: LeagueState): Set<string>;
    /** A12 part 3: the side stages (a copy beside the game's own stages for each grouping that lasts: format-timeline.js sideTriggers). */
    sideStages(state: LeagueState): { id: string; name: string | null; game: import("./game-spec/index.js").GameSpec; side?: { held: number } }[];
    changesOf(state: LeagueState): { ok: "auto" | "maker" | "vote"; unanswered: "start" | "carry-on" } | null;
    changeRecord(state: LeagueState): ChangeRecord;
    decide(state: LeagueState, key: string, what: string, by?: string | null, at?: string | null): string | null;
    /** A14 part 1: who votes on the game's format changes (its seats, no computer player). */
    voters(state: LeagueState): string[];
    /** A14 part 1: a change's votes (the server's, { playerId: vote }) as they stand: decided once more than half of the voters say the same. */
    tally(state: LeagueState, ballots: Ballots): VoteTally;
    /** A14 part 1: a seat's vote on a change waiting for the players' vote, on its votes so far: a problem in words, or null once taken
     *  (its decision, when this vote makes one, recorded on the state). */
    vote(state: LeagueState, key: string, what: string, playerId: string, ballots: Ballots, at?: string | null): string | null;
    changePlan(state: LeagueState, input: ChangePlanInput): ChangePlan;
  };
  HandicapLogic: {
    parts(state: LeagueState): import("./game-spec/index.js").HandicapParts | null;
    on(state: LeagueState): boolean;
    history(state: LeagueState): Record<string, { couch: number; show: number }> | null;
    kept(state: LeagueState): { newTo: "couch" | "show"; seats: Record<string, boolean>; from?: Record<string, number> } | null;
    fromHistory(state: LeagueState, playerId: string, parts: import("./game-spec/index.js").HandicapParts): boolean | null;
    isNew(state: LeagueState, playerId: string, parts?: import("./game-spec/index.js").HandicapParts | null): boolean;
    named(state: LeagueState, parts?: import("./game-spec/index.js").HandicapParts | null): { id: string; from: number }[];
    played(state: LeagueState): number[];
    tally(state: LeagueState, numbers: number[]): ((k: number) => Map<string, number>) | null;
    apply(state: LeagueState, rows: ScoreRow[]): ScoreRow[];
    view(state: LeagueState, playerId: string | null): HandicapView | null;
    needsHistory(state: LeagueState, now?: number): boolean;
    settle(state: LeagueState, now?: number): boolean;
  };
  /** Step A10 part 4: keepers across seasons (the spec's get.keep): options from last season's game (the server's: keepers.ts),
   *  named before the draft, locked as it starts; the draft fills the places they leave. */
  KeeperLogic: {
    config(state: LeagueState): { each: number; from: string | null; cost: "place" | "round" | "price"; fallback: "best" | "none" } | null;
    locked(state: LeagueState): boolean;
    options(state: LeagueState, playerId: string): string[];
    chosen(state: LeagueState, playerId: string): string[] | null;
    named(state: LeagueState, playerId: string): string[] | null;
    kept(state: LeagueState, playerId: string): { castawayId: string; price?: number }[];
    keptIds(state: LeagueState, playerId: string): string[];
    anyKept(state: LeagueState): boolean;
    places(state: LeagueState, playerId: string): number;
    paid(state: LeagueState, playerId: string): number;
    draftedAny(state: LeagueState): boolean;
    setOptions(state: LeagueState, options: Record<string, string[]>): boolean;
    choose(state: LeagueState, playerId: string, castawayIds: string[], by?: string): string | null;
    due(state: LeagueState): boolean;
    lock(state: LeagueState): boolean;
    settle(state: LeagueState): boolean;
    turns(state: LeagueState, order: string[]): { playerId: string; round: number }[];
    nameKey(name: string): string;
    rankFrom(old: LeagueState): string[];
    optionsFrom(old: LeagueState, oldPlayerIds: string[], state: LeagueState): string[];
  };
  /** Step A10 part 3b: an auction, by sealed bids settled at once (the bids kept out of the state: src/lib/server/auction.ts). */
  AuctionLogic: {
    on(state: LeagueState): boolean;
    settled(state: LeagueState): boolean;
    lockedPlayerIds(state: LeagueState): string[];
    hasLocked(state: LeagueState, playerId: string): boolean;
    setLockedPlayerIds(state: LeagueState, playerIds: string[]): void;
    eligiblePlayers(state: LeagueState): Player[];
    waitingOn(state: LeagueState): Player[];
    allLockedIn(state: LeagueState, lockedPlayerIds: string[]): boolean;
    /** Part 4: for a seat (`playerId`), the places its keepers leave and what they cost. */
    maxBid(state: LeagueState, playerId?: string): number;
    maxBids(state: LeagueState): number;
    ready(state: LeagueState): boolean;
    sheetFor(state: LeagueState, order: string[], playerId?: string): { castawayId: string; bid: number }[];
    /** A sport's auction (lane 7 part 21): by position. The lineup's places and who can start in each; what everyone's worth. */
    byPosition(state: LeagueState): boolean;
    places(state: LeagueState): { labels: string[]; kindOf(castawayId: string): number[] };
    table(state: LeagueState): AuctionTable;
    wholeSheetFor(state: LeagueState, playerId: string, roll?: ((key: string) => number) | null): SheetBid[];
    validateBids(state: LeagueState, playerId: string, bids: PlacedBid[]): string | null;
    outcome(state: LeagueState, bidsByPlayer: Record<string, PlacedBid[]>, seed: string): {
      passed?: { playerId: string; castawayId: string; why: "behind" | "place" }[];
      order: string[]; won: { playerId: string; castawayId: string; price: number; filled?: true }[]; spent: Record<string, number>; short: string[];
    };
    settle(state: LeagueState, bidsByPlayer: Record<string, PlacedBid[]>, seed?: string): boolean;
    due(state: LeagueState, now?: number): boolean;
  };
  /** Step A10 part 3b: what a team could take next, kept spread (part 3) and within a salary cap (every candidate when neither). */
  draftFits(state: LeagueState, picked: string[], candidates: string[], g?: unknown, prices?: Map<string, number>): string[];
  draftFitsFor(state: LeagueState, playerId: string, candidates?: string[]): string[];
  activeRosterLineupFor(state: LeagueState, epId: string, playerId: string): string[];
  setActiveRosterLineup(state: LeagueState, epId: string, playerId: string, castawayIds: string[], now?: number): boolean;
  setActiveRosterCaptain(state: LeagueState, epId: string, playerId: string, castawayId: string | null, now?: number): boolean;
  lockActiveRosterLineups(state: LeagueState, epId: string): boolean;
  unlockActiveRosterLineups(state: LeagueState, epId: string): boolean;
  addScoringEvent(state: LeagueState, epId: string, type: string, castawayId: string, units?: number | null): ScoringEvent | null;
  setScoringEventUnits(state: LeagueState, epId: string, eventId: string, units: number | null): boolean;
  removeScoringEvent(state: LeagueState, epId: string, eventId: string): void;
  pickEmPickFor(state: LeagueState, epId: string, playerId: string): PickEmPick | null;
  /**
   * Who a player may pick for an episode under Pick'em's rules (no one twice until everyone still in
   * the game has been picked once; never the same person back to back). `blocked` says why the rest
   * can't be picked, and which episode they were picked in.
   */
  pickEmEligibility(
    state: LeagueState,
    epId: string,
    playerId: string
  ): { available: string[]; blocked: Record<string, { episode: number; reason: "cycle" | "backToBack" | "used" }>; out?: number; ended?: number };
  /** A player's Pick'em season with streaks: a row per episode that happened, plus any pending pick. A pool's parts (step A10
   *  part 2: lives, a buyback, mulligans, a second pick) add their fields to the rows and the history, only when it has them. */
  pickEmHistory(
    state: LeagueState,
    playerId: string
  ): PickEmHistory;
  /** The episode picks are being made for (the next to reveal when catching up, else the latest). */
  pickEmUpcomingEpisode(state: LeagueState): Episode | null;
  /** A Pool episode is decided once someone went home in it, or it's known nobody did (step 6c); a pool that survives by
   *  scoring (`state.settings.poolSurvive` 'scores', a sport: step 10 part 2b) once its scores are in. */
  pickEmDecided(ep: Episode | null | undefined, state?: LeagueState): boolean;
  /**
   * The episode "this week's choice" is for -- shared by Eliminator Pool's pick, Active Roster's
   * lineup grid, and Overview's side bets (the next to reveal when catching up, else the latest, never
   * before the league's start episode).
   */
  currentEpisode(state: LeagueState): Episode | null;
  /** opts.second: a pool's second pick, beside a first already made (step A10 part 2). opts.now: an explicit clock for deadline checks. */
  setPickEmPick(state: LeagueState, epId: string, playerId: string, castawayId: string, opts?: { second?: boolean; picks?: string[]; now?: number }): void;
  /** opts.second: only the second pick; else the whole pick. */
  removePickEmPick(state: LeagueState, epId: string, playerId: string, opts?: { second?: boolean; castawayId?: string }): void;
  /** Whether this Survival Pool takes a weekly Who goes home? call (settings.calls): the person's Call it (calls.ts). */
  pickEmCallsOn(state: LeagueState): boolean;
  BetLogic: {
    /** A side bet's lock: its episode's start (closedForPlay), and for good once it has results. */
    closed(ep: Episode | null | undefined): boolean;
    /** Nobody has marked it by hand, so the AI may settle it (BACKLOG 87). */
    aiMaySettle(bet: Bet | null | undefined): boolean;
  };
  /** A game's questions (step A4 of docs/PLAN-start-a-game-gpt.md): graded from the league's own results, never stored. */
  AnswerLogic: {
    facts(state: LeagueState): AnswerFacts;
    finishOrder(state: LeagueState): string[];
    /** How long each of your picks for the end has lasted, added up (rank.level 'lasted'); null where the game doesn't ask it. */
    lasted(state: LeagueState, answers: { playerId: string; question: string; answer: unknown }[]): Map<string, number> | null;
    questions(state: LeagueState): Question[];
    /** A8: who was in at the game's first episode (a pairs question's pairs are drawn from them). */
    startIn(state: LeagueState): string[];
    /** A14 part 2: who an answer can name at a lock, as `state` has them (a seat's answers and the bot's calls alike). */
    faces(state: LeagueState, q: Question, o?: { playerId?: string | null; groups?: import("./game-spec/index.js").FormatGroups | null; episode?: number | null }): { id: string; name: string; photoUrl: string | null }[];
    playingIn(state: LeagueState, episode: number | null | undefined): Set<string> | null;
    /** A7: whether the game asks anything by phase (asked once a phase, or settled by where a phase starts). */
    byPhase(state: LeagueState): boolean;
    /** A7: where a question's windows open, in order (none asked once). */
    /** Whether the game asks a question by this episode (`since`: the first it's asked for, where it was put in later). */
    askedBy(q: Question, episode: number): boolean;
    windowStarts(state: LeagueState, q: Question, seen?: number | null): number[];
    /** A7: whether a question's window opens at `episode` (its answers' key; 0 asked once). */
    opensAt(state: LeagueState, q: Question, episode: number): boolean;
    /** A7: the window an episode is in (where it opens), or null. */
    /** Who goes into an episode, from the ones before it: how many people, and how many teams they're in. */
    goingInto(state: LeagueState, episode: number): { of: number; teams: number };
    /** What a bet paying by how likely it is goes by, for an episode still to come (Spec.timesOf's `could`). */
    couldBe(state: LeagueState, q: Question, episode: number, finale: number | null): { of: number; last: boolean; best?: number };
    /** How likely the likeliest person is to do what a question's about again, from the season's episodes before this one (0: nothing to go by). */
    likeliest(state: LeagueState, q: Question, episode: number): number;
    windowAt(state: LeagueState, q: Question, episode: number | null, seen?: number | null): number | null;
    closesAt(state: LeagueState, q: Question, episode: number, finale?: number | null): number | null;
    /** A question open only for the last episodes before the finale (`opens: { last }`): the episode to have seen first, or null. */
    opensAfter(state: LeagueState, q: Question, finale?: number | null): number | null;
    /** Whether it isn't open yet for whoever's answering (their mark; no mark: until that episode has aired). */
    notOpenYet(state: LeagueState, q: Question, o?: { now?: number; finale?: number | null; mark?: number | null; airAt?: string | null }): boolean;
    closed(state: LeagueState, q: Question, episode: number, o?: { now?: number; finale?: number | null; airAt?: string | null; mark?: number | null; lastStart?: string | null; player?: string | null }): boolean;
    episodeNow(state: LeagueState): number | null;
    /** A7: the episode someone answers for now with a late lock (the one after their mark while it's open for them). */
    lateEpisode(state: LeagueState, mark: number | null, o?: { now?: number; airAtOf?: (episode: number) => string | null; player?: string | null }): number | null;
    /** Whether a seat answers by its own mark: catching up in a game at your own pace (docs/PLAN-own-pace-games.md part 4). */
    ownWeek(state: LeagueState, playerId: string): boolean;
    /** Whether a game's questions are settled by a sport's games (rule 2's: GhostLogic.kicksOff). */
    onSports(state: LeagueState): boolean;
    /** earned: each window's ("question|episode") points by player, A9's ways of combining in; worth: a rollover's window's
     *  points with its jackpot. Round e3b: beside a bank with bonus bets, `earned` also has each episode's cover under the
     *  reserved window "$bonus|episode" (Spec.BONUS_LINE: what each seat's bonus bets covered of its losing stakes there). */
    grade(
      state: LeagueState,
      answers: { playerId: string; question: string; episode: number; answer: unknown; late?: number; changes?: number }[],
      facts?: AnswerFacts
    ): { points: Map<string, number>; verdicts: Map<string, Verdict>; earned: Map<string, Map<string, number>>; worth: Map<string, number> };
    /** A9: how many of the game's episodes had started at `o.now` (when an answer was made). */
    started(state: LeagueState, o?: { now?: number; airAtOf?: (episode: number) => string | null }): number;
    finaleAnswers(state: LeagueState): { playerId: string; question: string; episode: number; answer: string | string[] }[];
    finalePoints(state: LeagueState): Map<string, number>;
    finaleActual(state: LeagueState): { top3: (string | null)[]; winner: string | null };
    /** A11 part 2b: a game of questions' race, cuts and lives, walked over its graded answers (null: a game with none of them). */
    walk(state: LeagueState, answers: { playerId: string; question: string; episode: number; answer: unknown; late?: number; changes?: number }[], facts: AnswerFacts): AnswerWalk | null;
    /** A copy of the state carrying its walk (never the state itself); the walk a state carries, or null. */
    withWalk(state: LeagueState, walk: AnswerWalk | null): LeagueState;
    walkOf(state: LeagueState): AnswerWalk | null;
    /** The answers that count: someone out keeps only their answers to windows settled by their last episode in. */
    liveRows<T extends { playerId: string; question: string; episode: number }>(state: LeagueState, rows: T[], out: Map<string, number> | Record<string, number>): T[];
    liveAnswers<T extends { playerId: string; question: string; episode: number }>(state: LeagueState, rows: T[]): T[];
    applyWalk(state: LeagueState, rows: ScoreRow[], walk: AnswerWalk): ScoreRow[];
    walkRows(rows: ScoreRow[], walk: AnswerWalk): ScoreRow[];
    /** C2 part 4c: a draft's own questions' points, graded on exactly this state's data (null: a game with none). */
    lines(state: LeagueState, answers: { playerId: string; question: string; episode: number; answer: unknown; late?: number; changes?: number }[], facts?: AnswerFacts): AnswerLines | null;
    /** A copy of the state carrying them (never the state itself); the lines a state carries, or null. */
    withLines(state: LeagueState, lines: AnswerLines | null): LeagueState;
    linesOf(state: LeagueState): AnswerLines | null;
  };
};
/** A11 part 5b: a handicap as a game's screens read it (HandicapLogic.view): its points an episode, what newcomers are new to, the
 *  seats it names, whether you're one, and whether who's new is kept yet (once the game has started). */
/** A12 part 1: a game in stages' stages' tables as the server reads them (stages.ts stageWalk), each as it stood after each episode
 *  it played. */
export interface StageRow {
  playerId: string;
  points: number;
  place: number;
}
export interface StageWalk {
  /** A12 part 4a: `outside`, a stage scored outside the game (bingo, Weekly Calls): an entry for each episode as it airs. A12 part 4b:
   *  `season`, the key of the season a stage plays on when it isn't the game's own (its entries that season's episodes, cut at the
   *  viewer's mark there by the server), and each entry's `at`, when that episode aired (where known). */
  stages: { key: string; leagueId: string; from: number | null; to: number | null; outside?: boolean; season?: string; joins?: StageJoins; ended?: boolean; entries: { episode: number; at?: string; over: boolean; rows: StageRow[] }[] }[];
}
/** A12 part 4c: how a stage's league takes someone new (StageLogic.joinsOf), on each stage of the walk; and `ended`, a stage on another
 *  season whose league is over as far as the viewer has seen there (a stage that never started counts as over then). */
export type StageJoins = "over" | "draft" | "late" | "waits";
/** A12 part 2: a format change as a stage's trigger (format-timeline.js stageTriggers). */
export interface StageTrigger {
  id: string;
  kind: string;
  allNew: boolean;
  from: number;
  when: string | null;
  episode: number;
  what: string;
  /** A12 part 2b: where the groups are gone (format-timeline.js groupsGone), a 'next-stage' fallback's start of the next stage. */
  gone?: boolean;
  /** A12 part 3: a grouping that lasted (format-timeline.js sideTriggers, kind 'lasted'): how many groups, the episodes it held, and
   *  where research is sure it changed (`closes`), or not sure yet (`closing`: the side stage plays on). */
  groups?: number;
  held?: number;
  closes?: SideClose | null;
  closing?: SideClose;
}
/** A12 part 3: where a grouping a side stage rides changed: the last episode its groups played, the episode whose research said it,
 *  and how it ended (the spell's: a swap, the merge, a split, 'changed'). */
export interface SideClose {
  at: number;
  episode: number;
  ended: string | null;
}
/** A12 part 2: what a game in stages remembers of its format changes (state.changeStages). */
export interface ChangeRecord {
  seen: Record<string, number>;
  /** The maker's answers, and (A14 part 1) a players' vote once it's decided (by "vote"). */
  decided: Record<string, { do: "start" | "skip"; by: string | null; at: string | null }>;
  told: string[];
  undone: string[];
}
/** A14 part 1: a change's votes, { playerId: 'start' | 'skip' } (stage_change_votes), and their count. */
export type Ballots = Record<string, "start" | "skip">;
export interface VoteTally {
  start: number;
  skip: number;
  voted: number;
  of: number;
  decided: "start" | "skip" | null;
}
export interface ChangePlanInput {
  triggers: Record<string, { act: StageTrigger[]; held: StageTrigger[] }>;
  starts: Record<string, number | null>;
  copies: Record<string, { from: number | null }>;
  open: number;
  last?: number | null;
  /** A12 part 3: the game's own last episode once it's known (a side copy never plays past it). */
  end?: number | null;
  /** A14 part 1: each change's votes cast (the server's count of stage_change_votes), what a vote the lock decides is decided by. */
  votes?: Record<string, { start: number; skip: number }>;
}
export interface ChangePlanEntry {
  key: string;
  stage: string;
  copy: number | null;
  trigger: StageTrigger | null;
  from: number | null;
  /** The plan's end: an episode, the stage's own end for the last copy (null, an episode or { phase }); undefined: the plan says nothing. */
  to?: number | null | { phase: string; at?: number };
  /** A12 part 3: a copy of a side stage (it plays beside the game's own stages, for a grouping that lasted). */
  side?: boolean;
}
export interface ChangePlanItem {
  key?: string;
  stage: string;
  trigger: StageTrigger;
  until?: number;
  by?: string;
}
export interface ChangePlan {
  entries: ChangePlanEntry[];
  pending: ChangePlanItem[];
  lapsed: ChangePlanItem[];
  skipped: ChangePlanItem[];
  held: ChangePlanItem[];
  late: ChangePlanItem[];
  capped: ChangePlanItem[];
  superseded: ChangePlanItem[];
  /** A12 part 3: side copies whose grouping changed before they played an episode (taken away). */
  unplayed: ChangePlanItem[];
  seen: Record<string, number>;
}
export interface HandicapView {
  points: number;
  newTo: "couch" | "show";
  newcomers: string[];
  yours: boolean;
  kept: boolean;
}
/** A11 part 2b: a game of questions' walk (AnswerLogic.walk): where it ends early, who's out after which episode, lives left (with
 *  lives), who went out together sharing it, and each one's points as the table shows them (frozen once out). Plain data. */
/** C2 part 4c: a draft's own questions' points as the server graded them (StateLogic.AnswerLogic.lines): through each of the game's
 *  episodes with results, and now (the table's; at the game's end once it's over at an end of its own). */
export interface AnswerLines {
  through: Record<string, Record<string, number>>;
  now: Record<string, number>;
}
export interface AnswerWalk {
  ends: number | null;
  out: Record<string, number>;
  lives: Record<string, number>;
  shared: string[];
  totals: Record<string, number>;
  /** A11 part 3: a co-op game's (its lives the couch's together): the lives left and at the start, the nights one went (each
   *  question's), and the result, won or lost by all (null while it plays). Everyone is in `shared`, each with the couch's lives. */
  coop?: CoopWalk;
  /** A11 part 4b: head to head on a game of questions, each episode walked with everyone's points through it (MatchupLogic.series:
   *  an episode's points are their growth). */
  series?: { number: number; totals: Record<string, number> }[];
  /** A11 part 5b: each one's handicap (in `totals` already), as their points have it. */
  handicap?: Record<string, number>;
  /** A game that waits for everybody (KnockoutLogic.waitsForAll): what has fallen for good, and the cut that waits for somebody. */
  keep?: import("./sequence/index.js").KeptOut;
  held?: { k: number; ids: string[] } | null;
}
export interface CoopWalk {
  lives: number;
  of: number;
  lost: { episode: number; question: string }[];
  result: "won" | "lost" | null;
  /** Lane 4, A25: each night walked, its question, everyone's answer (`right` null: void) and whether the couch kept its lives. */
  nights?: { episode: number; question: string | null; answers: { seat: string; answer: unknown; right: boolean | null; /** Put in for them, since they'd left it (GuessLogic). */ guessed?: true }[]; saved: boolean }[];
}
/** A11 part 4: head to head's walk (MatchupLogic.walk), plain data: each regular-season episode's matchups (b null: nobody to
 *  play, the median's points or a bye's null; result null: it counts for nobody), the records, the playoffs' first round, the
 *  seeds once known, the bracket's rounds up to the first still to play, who's still in, the champion, and how far each went. */
export interface MatchupWalk {
  weeks: { number: number; quiet: boolean; games: { a: string; b: string | null; aPoints: number; bPoints: number | null; result: "a" | "b" | "tie" | null; /** Level on the episode's points, settled by the season's (rank.tie). */ level?: true }[] }[];
  records: Map<string, import("./types").MatchupRecord>;
  from: number | null;
  seeds: string[] | null;
  rounds: MatchupRound[];
  alive: Set<string>;
  champion: string | null;
  tiers: Map<string, number>;
}
export interface MatchupRound {
  number: number;
  played: boolean;
  games: { a: string | null; b: string | null; aSeed: number | null; bSeed: number | null; aPoints: number | null; bPoints: number | null; winner: string | null; level?: true }[];
}
/** A11 part 4: a seat's matchup (MatchupLogic.view): the episode, the playoffs' round (null: the regular season), the opponent, or
 *  who stands in for none (the median, a bye). */
export interface MatchupGame {
  episode: number;
  round: number | null;
  opponent: string | null;
  stand: "median" | "bye" | null;
}
/** A11 part 4: what a seat sees of head to head (the Games tab's): their record, their next matchup and the latest played (its
 *  points, the other side's, the result), and the playoffs (where they are, the seeds once known, the bracket so far, the
 *  champion). What it shows is U1's. */
export interface MatchupView {
  /** A11 part 5: between teams of players, the seat's team (what plays); null otherwise. */
  side: string | null;
  record: import("./types").MatchupRecord;
  next: MatchupGame | null;
  last: (MatchupGame & { points: number | null; against: number | null; result: "win" | "loss" | "tie" | null }) | null;
  playoffs: { from: number; rounds: number; teams: number; seeds: string[] | null; bracket: { episode: number; played: boolean; games: MatchupRound["games"] }[]; champion: string | null } | null;
  /** Lane 2: the seat's regular season week by week (its opponent, a bye or the median; once played, both sides' points and the
   *  result), as far as this copy has it. */
  schedule: { episode: number; opponent: string | null; stand: "median" | "bye" | null; played: boolean; points: number | null; against: number | null; result: "win" | "loss" | "tie" | null }[];
  /** Lane 6 part 52: its points are picks right (a game of questions alone, a point each: the Head-to-head pick'em), said "6 right to 4". */
  right?: boolean;
}

/** A11 part 5: a team of players as it stands (TeamLogic.standings): its points (summed or the mean, episode by episode, of its
 *  members on it then), its place (a tie shares it), who's on it now and whose team it is (every seat that plays for it). */
export interface TeamStanding {
  id: string;
  name: string | null;
  points: number;
  place: number;
  rank: string;
  members: string[];
  played: string[];
  /** C2 part 4b: teams knocked out or racing, the last episode that counts for the team (null while it's in); absent otherwise. */
  out?: number | null;
}
/** A11 part 5: what a seat sees of teams of players (the Games tab's): how they're made and scored, whether they're set (kept, once
 *  the game has started), the seat's own (null: none, or no seat), and each team as it stands. What it shows is U1's. */
export interface TeamView {
  made: "draw" | "choose";
  score: "sum" | "mean";
  of: number;
  set: boolean;
  yours: string | null;
  teams: { id: string; name: string | null; members: string[]; points: number; place: number; rank: string; out?: number | null }[];
}

export default StateLogic;
