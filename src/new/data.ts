"use client";

import { noteCalled } from "@/lib/game/cast-name.js";
import { hashKey, keepPreviousData, notifyManager, queryOptions, useInfiniteQuery, useQueries, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { phoneTimeZone } from "@/lib/api";
import { MAX_SCREEN_PARTS, screenPartOf } from "@/lib/screen-parts";
import { away } from "./kept-app/away";
import { useMeMaybe } from "./session";
import { resolveNear } from "@/lib/faces";
import { resolveColours } from "@/lib/people";
import { leagueName } from "@/lib/sports/matchup";
import type { DraftSoon } from "@/lib/game/draft-soon";
import type { LineupNeed } from "@/lib/sports/lineup-due";
import type { LeagueArtState } from "@/lib/sports/league-art";
import type { GameView, WeekProgress } from "@/lib/game/game-view";
import type { HowItWorks } from "@/lib/game/formats/rulebook-describe";
import type { SeasonEpisodes, SeasonReveal } from "@/lib/server/season-episodes";
import type { ArchivedGame } from "@/lib/server/season-games";
import type { Won } from "@/lib/game/whos-won";
import type { FirstSport } from "@/lib/server/sports/first";
import type { PicksIn } from "@/lib/server/sports/picks-in";
import type { ResultGame, SportPick, SportResult } from "@/lib/server/sports/results";
import type { SeasonStats } from "@/lib/server/season-stats";
import type { LeagueTable, PlayerGame } from "@/lib/server/sports/leaders";
import type { ChatLine } from "@/lib/server/couch-chat";
import { isJustMe, setJustMe, useJustMe } from "./just-me";
import { passOf } from "./pass";
import { copyQuery, myCopy } from "./show/my-copy";
import { afterSaying } from "@/lib/after-saying";
import type { RoomChat, RoomLine } from "@/lib/server/league-chat";
import type { Backstage, Chosen, PasteResult } from "@/lib/server/backstage";
import type { EpisodeResults } from "@/lib/server/episode-results";
import type { CatalogSeason } from "@/lib/server/way-in";
import type { EarlyAccessAnswers } from "@/lib/early-access";
import type { BotLevel, PoolInfo, SoloSeason } from "@/lib/server/solo";
import type { ChangeLine } from "@/lib/server/league-changes";
import type { PreviewLine } from "@/lib/game/results-changes";
import type { WaiverWeek } from "@/lib/game/waiver-view";
import type { CapTurn } from "@/lib/game/cap-view";
import type { Replacements } from "@/lib/server/replace";
import type { GameSettings, ScoringRules, WaiverAdminGame, WaiverAction } from "@/lib/server/backstage-games";
import type { GameBoard } from "@/lib/server/game-board";
import type { Tap } from "@/lib/game/game-taps";
import type { CouchMoments } from "@/lib/server/couch-answers";
import type { ShowChange } from "@/lib/server/show-changes";
import type { OutPreview } from "@/lib/server/backstage-members";
import type { AskRun, Ways } from "@/lib/server/results-ways";
import type { SeasonDraft } from "@/lib/server/season-draft";
import type { CouchHub } from "@/lib/server/couch-hub";
import type { OneChat } from "@/lib/server/one-chat";
import type { WatchingNow } from "@/lib/server/watching-now";
import type { HubNumber } from "@/lib/hub/number";
import type { ShowCut } from "@/lib/server/show-cuts";
import type { ResultsDue } from "@/lib/game/results-due";
import type { CouchInvite, CouchSeason, JoinGame, JoinOptions, LeaveCouch } from "@/lib/server/couch-joins";
import type { JustGames } from "@/lib/server/just-this-game";
import type { SportsOn } from "@/lib/sports/game-title";
import type { CatchUpMany, CatchUpReveal } from "@/lib/server/season-episodes";
import type { FirstMove } from "@/lib/server/first-move";
import type { WhatIfs } from "@/lib/server/what-ifs";
import type { ListingHit } from "@/lib/game/listing";
import type { AddedShow } from "@/lib/server/add-show";
import type { KeepUp } from "@/lib/server/keep-up";
import type { EpisodeAsk } from "@/lib/server/episode-ask";
import type { RecapState } from "@/lib/server/episode-recaps";
import type { FillState } from "@/lib/server/season-fill";
import type { ScoringPage } from "@/lib/server/maker-scoring";
import type { Roster } from "@/lib/server/rosters";
import type { StepEpisode } from "@/lib/server/schedule";
import type { ListingSeason } from "@/lib/server/listings";
import type { MakeState } from "@/lib/server/make-game";
import type { StartOptions } from "@/lib/server/start-game";
import type { SpecStarted, WizardOptions } from "@/lib/server/start-spec";
import type { SavedGame } from "@/lib/server/saved-games";
import type { GameWordsResult } from "@/lib/server/game-words";
import type { DeletePreview, EndGame } from "@/lib/server/end-game";
import type { HiddenShow, WeekEpisode } from "@/lib/server/guide";
import type { TrendingShow, WeekListing } from "@/lib/game/tv-listings";
import type { PlanAnswerOut, PlanHow, PlanOptions, WatchPlan } from "@/lib/server/watch-plans";
import type { EpisodeGifs } from "@/lib/server/episode-gifs";
import type { EpisodeTalk } from "@/lib/server/episode-talk";
import type { EpisodeLine } from "@/lib/server/said";
import type { EpisodeCalls } from "@/lib/server/calls";
import type { GameQuestions } from "@/lib/server/answers";
import type { SeasonPolls } from "@/lib/server/polls";
import type { EpisodeBingo } from "@/lib/server/bingo";
import type { Like } from "@/lib/server/likes";
import type { TriviaCard, TriviaRound } from "@/lib/server/trivia";
import type { OnNow, SessionWrite, TogetherAnswer, WatchCard, WatchRead } from "@/lib/server/watch-along";
import type { ScoreIt } from "@/lib/server/score-it";
import type { EveryStat } from "@/lib/stats/every";
import type { ResultsRecord } from "@/lib/server/episode-record";
import type { FixesRead, Outcome } from "@/lib/server/result-fixes";
import type { FixChange, FixVerb } from "@/lib/game/result-fix";
export type { FixesRead, FixView, OpinionView, Outcome } from "@/lib/server/result-fixes";
import type { CoveredRead, StageRead } from "@/lib/server/score-stage";
import type { GifHit } from "@/lib/server/gifs";
import type { Gif, TogetherChange, Dropped, LeftAt, Watcher, WatchMode } from "@/lib/game/watch-along";
import type { Profile } from "@/lib/server/profile";
import type { SharePreset, Sharing } from "@/lib/sharing";
import type { Note, ShowNotify } from "@/lib/server/notify-prefs";
import type { ChatMode, MomentId } from "@/lib/moments";
import type { Face as PersonFace } from "@/lib/people";

export type { CastFace, GameView, LineupMove, LineupWeek, PickMove, TableRow, WeekProgress } from "@/lib/game/game-view";
export type { EpisodeSeen, GameNight, Happened, OutFace, RevealGame, RevealTable, Scorer } from "@/lib/game/episode-view";
export type { EpisodeRow, SeasonEpisodes, SeasonReveal } from "@/lib/server/season-episodes";
export type { CastStat, Pattern, StatDef } from "@/lib/game/cast-stats";
export type { SeasonStats } from "@/lib/server/season-stats";
export type { ChatLine, CouchChat } from "@/lib/server/couch-chat";
export type { HeldGame, RoomChat, RoomLine } from "@/lib/server/league-chat";
export type { Backstage, BackstageEpisode, Chosen, Face, FillLine, Need, PasteResult, ResultRow, Shown } from "@/lib/server/backstage";
export type { EpisodeResult, EpisodeResults } from "@/lib/server/episode-results";
export type { Correction } from "@/lib/server/rulings";
export type { ChangeLine } from "@/lib/server/league-changes";
export type { PreviewLine } from "@/lib/game/results-changes";
export type { WaiverFace, WaiverMove, WaiverRunView, WaiverWeek } from "@/lib/game/waiver-view";
export type { PickFace, PickPlace, PickTurn, ReplacedRow } from "@/lib/game/pick-view";
export type { PickToMake, Replacements } from "@/lib/server/replace";
export type { GameRules, GameSettings, NewMoments, ScoringRules, WaiverAdminGame } from "@/lib/server/backstage-games";
export type { GameBoard } from "@/lib/server/game-board";
export type { OurRules } from "@/lib/server/ours";
export type { CouchMoments } from "@/lib/server/couch-answers";
export type { ShowChange } from "@/lib/server/show-changes";
export type { OutPreview } from "@/lib/server/backstage-members";
export type { BotSeat, GameBots } from "@/lib/server/computer-players";
export type { AskRun, Ways } from "@/lib/server/results-ways";
export type { DraftClock, DraftFace, DraftGame, DraftPick, DraftSeat } from "@/lib/game/draft-view";
export type { SeasonDraft } from "@/lib/server/season-draft";
export type { CouchHub, PlayingGame } from "@/lib/server/couch-hub";
export type { WatchingNow } from "@/lib/server/watching-now";
export type { Accolade, RankRow, Rankings, YourNumbers } from "@/lib/game/couch-standings";
export type { Won } from "@/lib/game/whos-won";
export type { EarlyNight } from "@/lib/server/season-episodes";
export type { CouchInvite, CouchSeason, JoinGame, JoinOptions, LeaveCouch } from "@/lib/server/couch-joins";
export type { CatchUpMany, CatchUpReveal, PaceNight } from "@/lib/server/season-episodes";
export type { CallMove } from "@/lib/game/game-view";
export type { BotLevel, PoolInfo, SoloSeason } from "@/lib/server/solo";
export type { MakeReview, MakeState } from "@/lib/server/make-game";
export type { StartChoice, Started, StartOptions, StartQuestion } from "@/lib/server/start-game";
export type { SpecStarted, WizardOptions, WizardPage } from "@/lib/server/start-spec";
export type { GameWordsResult } from "@/lib/server/game-words";
export type { GameQuestions, QuestionFace, QuestionPerson, QuestionView } from "@/lib/server/answers";
export type { SheetMove } from "@/lib/game/game-view";
export type { DeletePreview, EndGame } from "@/lib/server/end-game";
export type { HiddenShow, WeekEpisode } from "@/lib/server/guide";
export type { PlanAnswer, PlanEpisode, PlanHow, PlanOptions, PlanPerson, WatchPlan } from "@/lib/server/watch-plans";
export type { EpisodeGifFace, EpisodeGifLine, EpisodeGifs } from "@/lib/server/episode-gifs";
export type { EpisodeLine, EpisodeTalk };
export type { CallPerson, CallSay, EpisodeCalls } from "@/lib/server/calls";
export type { CallOption, CallQuestion, Verdict } from "@/lib/game/calls";
export type { Poll, PollOption, SeasonPolls } from "@/lib/server/polls";
export type { BingoDidIt, BingoMate, BingoPerson, EpisodeBingo } from "@/lib/server/bingo";
export type { BingoSquare, LineCount, Truth } from "@/lib/game/bingo";
export type { BingoMove } from "@/lib/game/game-view";
export type { Like } from "@/lib/server/likes";
export type { TriviaCard, TriviaRound } from "@/lib/server/trivia";
export type { TriviaOption, TriviaQuestion } from "@/lib/game/trivia";
export type { OnNow, Reaction, SessionWrite, Together, TogetherAnswer, WatchCard, WatchFace, WatchRead, WatchStatus } from "@/lib/server/watch-along";
export type { ScoreIt } from "@/lib/server/score-it";
export type { ResultsRecord } from "@/lib/server/episode-record";
export type { CoveredRead, StageRead } from "@/lib/server/score-stage";
export type { CallsRead, CallView } from "@/lib/server/show-calls";
import type { CallsRead } from "@/lib/server/show-calls";
export type { LiveSeen } from "@/lib/server/live-results";
export type { LiveGames, LiveLock } from "@/lib/server/live-games";
import type { LiveLock } from "@/lib/server/live-games";
export type { GifHit } from "@/lib/server/gifs";
export type { Gif, ReactionKind, TogetherChange, Watcher, WatchMode } from "@/lib/game/watch-along";
export type { Profile } from "@/lib/server/profile";
export type { Face as PersonFace } from "@/lib/people";

// The new design's reads (docs/PLAN-new-design.md steps 0b, 0c and 1): the home, a show space's frame, your games
// on a show, its How it works and its cast stats, all spoiler-safe on the server (guard.ts); and the moves' writes, through the
// league routes the classic app uses. Only the couch chat polls (step 4), and it polls something small: the open chat
// a 32-character version every 5 s, the Chat tab's badge a count every 30 s (docs/HOSTING.md).

export type LeagueRole = "commissioner" | "admin" | "member";

export interface GameRef {
  leagueId: string;
  name: string;
  /** settings.leagueTypeId, unchanged ("active-roster"). */
  gameType: string;
  /** Its name in the new design ("Weekly Lineup"; a sport's: its kind, "Pick'em", or the name given it). */
  gameName: string;
  /** A sport's game: what it's on ("Cowboys at Eagles", "Week 12"; BACKLOG 305). */
  on?: SportsOn | null;
  couchId: string | null;
  /** You play it, and you're on no couch of its (docs/PLAN-ways-in.md): it's yours wherever you look at its season from, and nothing says whose it is. */
  guest?: true;
  seasonId: string | null;
  groupId: string | null;
  yourRole: LeagueRole | null;
  /** A game on no couch (step 9 part 3): a season's public pool, or your practice couch against computer players. */
  solo?: "public" | "practice" | null;
  /** Archived (step 10 part 2b): on the couch and in Who's won as it stood; nothing scores it. */
  archived?: boolean;
  /** A game over a span (step 6 of docs/PLAN-sports-data.md): its first and last episode; null or absent to the season's end. */
  span?: { from: number; to: number } | null;
  /** A game at your own pace (docs/PLAN-own-pace-games.md): a season with only such games on it is still watched at your own pace. */
  ownPace?: boolean;
  /** The episode it starts with: a game started after a span ended is its run back. Null while a game that starts when a phase
   *  of the season does waits for it (step A3 of docs/PLAN-start-a-game-gpt.md): it'll start after anything that's over. */
  start?: number | null;
  /** Your own games on the home: its draft before it starts (draft-soon.ts), for the hub's plate. */
  draftSoon?: DraftSoon | null;
  /** Your own games: whether it asks you something an episode ("each"), only at the finale, or never (best ball, Outlast after its
   *  draft): Home's plate says "All set" only where a move exists and is made. Absent: not known (said as before). */
  asks?: "each" | "finale" | null;
  /** Your own games: whether it can still move for you, as far as you've seen (action-items.js playsOn: not over, and you're not out of
   *  it). Home's hero leads with a show you play on. Absent: not known (counted as playing). */
  plays?: boolean;
}

export interface SeasonHeader {
  seasonId: string;
  seasonNumber: number | null;
  /** What its network calls it, where that isn't its number (season-name.js). */
  seasonCalled: string | null;
  seasonName: string | null;
  status: string | null;
  episodeCount: number | null;
  premiereDate: string | null;
  /** An award show's: how many awards it has nominees for (0 till they're announced). */
  awards?: number;
  /** Weekly (or nightly), or a streaming drop (step 14). */
  release?: "weekly" | "nightly" | "binge";
  /** When a streaming season drops every episode (step 14), else null. */
  dropAt?: string | null;
  /** Set up as a game (step 10): false is "Not a game yet", a show someone added to follow. */
  ready?: boolean;
  /** Getting it ready (docs/PLAN-getting-it-ready.md): its rules, cast or episodes being got now, stopped partway, or a show
   *  that's a game with nobody in this season's cast and nothing getting it yet (the show's page starts it for someone who
   *  follows it); else null. */
  filling?: "going" | "stuck" | "missing" | null;
  show: {
    id: string;
    slug: string;
    name: string;
    kind: "competition" | "series" | "talk" | "sport" | "awards";
    artUrl: string | null;
    /** A landscape image for the show bar (TMDB's backdrop), else null: the bar uses the poster. */
    backdropUrl?: string | null;
    /** Whose edition it is ("AU"), where its listing says. */
    country?: string;
    /** The person cut out of it, for Channels: where their head is, how much of the name they'd hide, their pictures' version (show-cuts.ts). */
    cut?: ShowCut;
    terms: { castaway: string | null; tribe: string | null };
    /** Its TV listing (step 10), so Home's week knows the same show in the listings (step 11). */
    tvmazeId?: number | null;
    /** Where it airs, from its listing: the network, else the streaming service (step 14). */
    network?: string | null;
  };
  /** Who in its cast goes by something else than their first name, by full name (cast-name.js; noted as it arrives, noteShows). */
  called?: Record<string, string>;
  /** A team's season: each game's name by episode ("Week 11 at Bengals"; show-words.ts epName). */
  gameNames?: Record<number, { long: string; short: string; tag: string; col?: string; sides?: string[] }>;
  /** A sport's season: its league ("football/nfl"), for its art and its teams' pictures; absent for a show. */
  sportsLeague?: string;
  /** A sport's league's season of whole days or weeks (a slate: "NFL 2026"), whose episode is never one game. */
  sportsSlate?: true;
}

export interface UpNext {
  number: number;
  airAt: string | null;
  /** When a live game closes for it, where that isn't as it starts (one whose hour nobody has said: midnight as its day begins). */
  locksAt?: string;
  runtimeMin: number | null;
  title: string | null;
  note: string | null;
  live: boolean;
}

export interface Move {
  kind: string;
  text: string;
  /** "pickup" (somebody of yours is out: a tap and somebody new's in): who left, whose place it is to fill (a castaway's id); `drops`: all of them. `watch`: it
   *  closes as you start watching `episode`, whatever `deadline` says. */
  drop?: string;
  drops?: string[];
  watch?: boolean;
  /** "pickup": a first team still to pick (three people for $100), so there's nobody it's for. */
  first?: boolean;
  /** Its own page, for a move that has one of its own (Weekly Calls, a sheet of questions); any other goes where its card does (show/moves.ts). */
  href?: string;
  leagueId: string;
  leagueName: string;
  episode?: number;
  deadline?: string | null;
  /** "twist": why it's yours ("You scored most in Ep 8"). */
  detail?: string;
  /** For an episode that's aired, open to you because you play at your own pace (docs/PLAN-own-pace-games.md) until you've
   *  watched it; `deadline` is then the next episode's air time. */
  late?: boolean;
  /** A sport's lineup: what it needs (lib/sports/lineup-due.js), said by lib/sports/lineup-words.ts. */
  needs?: LineupNeed[];
  /** "draftStart" (whoever runs the game's: action-items.js runnerItems) and an auction's "blindDraft": the draft's kind, for which room
   *  it opens. */
  draft?: string | null;
  /** An auction's "blindDraft": what there is to bid with, and for how many. */
  budget?: { total: number; each: number };
  /** "draftStart": its time is set after the game's first episode (`episode`) airs. */
  draftLate?: boolean;
  /** A week's picks (a question about each game): `deadline` is the next game's kickoff, its pick's lock, not the whole week's. */
  nextLock?: boolean;
}

export interface HomeShow extends SeasonHeader {
  following: boolean;
  private: boolean;
  /** Null: they see results straight away (spoiler protection off). */
  seenThrough: number | null;
  /** How where you are keeps up as episodes air (keep-up.ts): off, Live ("ask") or by itself ("auto"); off on one you play. */
  keepUp: KeepUp;
  /** Live's "Seen it?": the episode that's ended past where you are, when there's one to ask about. */
  seenIt: number | null;
  upNext: UpNext | null;
  latestAired: number;
  /** The latest you may say you've seen, where that's past it: its day has begun, and nobody has said its hour (lib/game/day-only.js). */
  begun?: number;
  /** When that one came out; when you took the show up, last moved on in it, and finished it (0497). */
  latestAt?: string | null;
  startedAt?: string;
  movedAt?: string | null;
  finishedAt?: string | null;
  games: GameRef[];
  /** Who's set for the next episode, per game of yours here with a weekly move. */
  progress: (WeekProgress & { leagueId: string })[];
  /** Results in past where you are, or the final scores of an episode you revealed early (step 8). */
  results: ResultsDue;
  /** The hub's "you both watch" nudge was answered for this show (step 10). */
  nudgeOff?: boolean;
  /** Its episodes around this week, for Home's week (step 11): when each starts, never a title. */
  week: WeekEpisode[];
}

export interface Couch {
  id: string;
  name: string;
  yourRole: "owner" | "member";
  /** Each person's face comes with them (step 15 part 1): the colour they chose and their picture's version. What they watch
   *  openly, and how far they are in each (`at`, by season: step 15 part 3), only from someone who shares Where I am. */
  members: {
    userId: string;
    name: string;
    role: "owner" | "member";
    joinedAt: string;
    colour: string | null;
    picture: number | null;
    /** The face they chose (src/lib/faces.ts): null for the one their id makes. */
    face?: string | null;
    watching: string[];
    at?: Record<string, number>;
    /** The shows they share where they're behind the latest episode and haven't been on since it aired (the design round's
     *  step 7: maybe up to date, maybe not). */
    away?: string[];
    /** When their mark last moved on in each, this last week's (0497). */
    moved?: Record<string, string>;
    /** What they took up this last week, and when. */
    began?: Record<string, string>;
  }[];
  games: GameRef[];
  /** The seasons its games are on, newest first ("Survivor 51"), for its sheet and its line in the switcher (couch/where.ts playedRows). `league`: a
   *  sport's season's ("football/nfl"), absent on a home kept from before it was sent. */
  seasons: { seasonId: string; label: string; status: string | null; league?: string }[];
}

export interface CouchShow extends SeasonHeader {
  upNext: UpNext | null;
  latestAired: number;
  latestAt?: string | null;
  week: WeekEpisode[];
}

export interface Home {
  /** You: your face; whether you share Where I am (What your couch sees), for your own person sheet. */
  user: { id: string; name: string; colour: string | null; picture: number | null; face?: string | null; shareWhere?: boolean; hubCouch?: string | null; hidden?: number; /** Who asked what they watch, not answered yet (hub/watch-ask.tsx). */ watchAsk?: string };
  /** The couches where asking "What do you watch?" would reach somebody. */
  askable?: string[];
  /** Who you play with and share no couch with (server/own-face.ts gameMates): their name and the face they chose, never a photo. */
  mates?: { userId: string; name: string; colour: string | null; face: string | null }[];
  couches: Couch[];
  shows: HomeShow[];
  /** The couches' shows you don't follow (step 10: The couch is watching); who watches each is in the couches' members. */
  couchShows: CouchShow[];
  unscheduled: GameRef[];
  moves: Move[];
  backstage: { leagueId: string; leagueName: string; text: string }[];
  /** What you hid from the TV guide (step 11): left out of Home's week too; your own shows always show. */
  guideHidden: HiddenShow[];
  /** Whether anything of yours is a sport (a team or league you follow, a sport's season among your shows). False: the hub asks none
   *  of its sports reads. Absent (a home kept from before it was sent): asked, as before. */
  sports?: boolean;
  /** The picks of a week (or a day) on your couches, yours and those of a league of yours, while they've a game to come or on: how many you've made, and
   *  who else has any (server/sports/picks-in.ts). Absent: there are none. */
  picks?: PicksIn[];
  /** Your couches' planned nights still to come (step 11 part 3): Home's week, a show's Tonight. */
  plans: WatchPlan[];
  /** The bell (step 15 part 2): how many notices are new since you last looked. */
  notes?: { unread: number };
}

export interface Space extends SeasonHeader {
  couchId: string | null;
  you: { following: boolean; private: boolean; seenThrough: number | null; plays?: boolean; keepUp?: KeepUp; seenIt?: number | null; notYet?: number | null; results?: "wait" | "now" | null; watchOnly?: boolean };
  schedule: { release: string; dropAt: string | null; airTz: string; upNext: UpNext | null; latestAired: number; begun?: number } | null;
  games: GameRef[];
  /** `seen`: how far they are, where they share it (step 15 part 3's Where I am); never yours here (that's `you`). */
  people: { userId: string; name: string; role: "owner" | "member"; watching: boolean; seen?: number | null; playing: string[] }[] | null;
}

/** One read on its own: its route's answer, or its error (with `status`). */
async function getOne<T>(path: string): Promise<T> {
  const res = await ask(path);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status, said: body });
  }
  return res.json();
}

// ---- One call per screen (docs/PLAN-settle-once.md step 2b; src/lib/screen-parts.ts, src/app/api/screen) ----
// The reads a screen starts together (its parts mounting in one go, or a save's refresh of everything on it) go to the server as one
// call, where the reads they share are made once; each still gets its own route's answer, or its error. A read alone goes on its own,
// as does any route that isn't a screen's part. Off for the rest of the page once the server says screen calls are off ({ off }, or
// a 404 from a server without them); a call that fails sends its parts on their own.
type Waiting = { path: string; resolve: (v: unknown) => void; reject: (e: unknown) => void };
let waiting: Waiting[] = [];
let flush: ReturnType<typeof setTimeout> | null = null;
let screenCalls = true;

function get<T>(path: string): Promise<T> {
  if (!screenCalls || typeof window === "undefined" || !screenPartOf(new URL(path, window.location.origin).pathname)) return getOne<T>(path);
  return new Promise<T>((resolve, reject) => {
    waiting.push({ path, resolve: resolve as (v: unknown) => void, reject });
    // The reads started in this turn go together (a screen's parts start in one commit's effects).
    flush ??= setTimeout(sendTogether, 0);
  });
}

function sendTogether() {
  const these = waiting;
  waiting = [];
  flush = null;
  const byPath = new Map<string, Waiting[]>();
  for (const w of these) byPath.set(w.path, [...(byPath.get(w.path) ?? []), w]);
  const settle = (path: string, ok: boolean, v: unknown) => byPath.get(path)?.forEach((w) => (ok ? w.resolve(v) : w.reject(v)));
  const alone = (path: string) => getOne(path).then((v) => settle(path, true, v), (e) => settle(path, false, e));
  const paths = [...byPath.keys()];
  if (paths.length === 1) return void alone(paths[0]);
  for (let i = 0; i < paths.length; i += MAX_SCREEN_PARTS) {
    const chunk = paths.slice(i, i + MAX_SCREEN_PARTS);
    ask(`/api/screen?${chunk.map((p) => `p=${encodeURIComponent(p)}`).join("&")}`)
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 404) screenCalls = false;
          throw new Error(`screen call ${res.status}`);
        }
        const { parts, off } = (await res.json()) as { parts: [string, number, unknown][]; off?: boolean };
        if (off) {
          screenCalls = false;
          throw new Error("screen calls are off");
        }
        const got = new Map(parts.map(([p, status, body]) => [p, { status, body }]));
        for (const p of chunk) {
          const g = got.get(p);
          if (!g) void alone(p);
          else if (g.status >= 200 && g.status < 300) settle(p, true, g.body);
          else settle(p, false, Object.assign(new Error((g.body as { error?: string } | null)?.error || `Request failed (${g.status})`), { status: g.status }));
        }
      })
      .catch(() => chunk.forEach((p) => void alone(p)));
  }
}

export const HOME_KEY = ["new-design", "home"] as const;

/** The home read, saying the time zone this phone is in (kept so a push says your time: step 15 part 2). */
const homeUrl = () => `/api/me/home?tz=${encodeURIComponent(phoneTimeZone())}`;
/** Home as it's kept, for something that only looks at what's been read (`enabled: false`). */
export const homeKept = { queryKey: HOME_KEY, queryFn: () => get<Home>(homeUrl()), enabled: false } as const;

/** What came with the home read for Home's first paint that no other read of the page's says: the real game each of my sports games is on, and
 *  when my scores show. Used till those reads are in. */
const FIRST_SPORT = ["new-design", "first-sport"] as const;
export const useFirstSport = () => useQueryClient().getQueryData<Pick<FirstSport, "on" | "scores">>(FIRST_SPORT);

/**
 * The home read. A phone with none of its sport yet says so, and what Home would ask next comes with the answer (lib/server/sports/first.ts): each part is
 * put where its own hook looks, so the page goes up on this one read. What the phone has already stays, and days that weren't all in their time are asked for
 * again behind the page. `signedIn`: off the signed-in pages there's no Home to open, and nothing more is asked for.
 */
async function readHome(client: QueryClient, signedIn: boolean): Promise<Home> {
  const has = client.getQueryCache().findAll({ queryKey: ["new-design", "sports-schedule"] }).some((q) => q.queryKey.length > 4 && q.state.data !== undefined);
  const { first, ...home } = await get<Home & { first?: FirstSport }>(`${homeUrl()}${signedIn && !has ? `&first=${readCouch() ?? 1}` : ""}`);
  if (first) {
    const put = (key: unknown[], data: unknown, fresh = true) => {
      if (client.getQueryData(["new-design", ...key]) === undefined) client.setQueryData(["new-design", ...key], data, fresh ? undefined : { updatedAt: 0 });
    };
    put(first.couchId ? ["couch-teams", first.couchId] : ["your-teams"], first.follows);
    put(["sports-schedule", first.from, first.leagues.join(), first.to], first.week, first.fresh);
    for (const n of first.nows) put(["league-now", n.league], n);
    put(["team-pictures"], first.pictures);
    client.setQueryData(FIRST_SPORT, { on: first.on, scores: first.scores });
  }
  return home;
}

export function useHome(enabled = true) {
  const client = useQueryClient();
  const me = useMeMaybe();
  const q = useQuery({
    queryKey: HOME_KEY,
    queryFn: () => readHome(client, !!me),
    staleTime: 60_000,
    enabled,
  });
  for (const s of q.data?.shows ?? []) noteCalled(s.called);
  return q;
}

/** "What do you watch?" (hub/watch-ask.tsx, lib/server/watch-ask.ts), as the kept Home has it: `answered` takes the question off it at once, so it isn't
 *  put again by a page opened from the phone; `asked`: the couch I've just asked has nobody left to ask. */
const ANSWERED = "gys.watchAsk:";
/** Answered on this phone: a Home kept from before that may still say it's waiting. */
export const answeredHere = (me: string) => {
  try {
    return localStorage.getItem(ANSWERED + me) === "1";
  } catch {
    return false;
  }
};
export function useWatchAsk() {
  const client = useQueryClient();
  return useMemo(() => {
    const put = (f: (h: Home) => Home) => client.setQueryData<Home>(HOME_KEY, (h) => h && f(h));
    return {
      answered: (me: string) => {
        put((h) => ({ ...h, user: { ...h.user, watchAsk: undefined } }));
        try {
          localStorage.setItem(ANSWERED + me, "1");
        } catch {
          // storage off: the server's word, a moment later
        }
        void fetch("/api/me/watch-ask", { method: "POST", keepalive: true }).catch(() => {});
      },
      ask: async (couchId: string) => {
        const res = await fetch(`/api/couches/${couchId}/watch-ask`, { method: "POST" });
        if (!res.ok) throw new Error("Couldn’t ask them. Try again");
      },
      asked: (couchId: string) => put((h) => ({ ...h, askable: h.askable?.filter((x) => x !== couchId) })),
    };
  }, [client]);
}

/** The couch as Home and its own pages have it (step 8): who joins in, who's won, its games, accolades, your numbers and what's been said. Read
 *  when the hub opens and kept for a minute; a reveal reads it again (useAfterReveal). */
export function useCouchHub(couchId: string | null) {
  return useQuery({
    queryKey: ["new-design", "couch-hub", couchId],
    queryFn: () => get<CouchHub>(`/api/couches/${couchId}/hub`),
    staleTime: 60_000,
    enabled: !!couchId,
  });
}

/** The games people on the couch are watching now, as its read last said (watching-now.ts), while that's news. Only what this phone has: a sheet
 *  says who's watching without asking for all of Home's read. */
export function useGamesOn(couchId: string | null, now: number): WatchingNow[] {
  const { data, dataUpdatedAt } = useQuery({
    queryKey: ["new-design", "couch-hub", couchId],
    queryFn: () => get<CouchHub>(`/api/couches/${couchId}/hub`),
    enabled: false,
    select: gamesOn,
  });
  return data && now - dataUpdatedAt < 5 * 60_000 ? data : NO_GAMES;
}
const gamesOn = (h: CouchHub) => h.watching.filter((w) => w.kind === "sport");
const NO_GAMES: WatchingNow[] = [];

/** Notes left at an episode (lib/server/episode-notes.ts): leave one, take back one nobody's read, and say one's been shown to me. The couch's
 *  read, which brings them, is asked again after. */
export function useEpisodeNotes(couchId: string | null) {
  const client = useQueryClient();
  return useMemo(() => {
    const at = `/api/couches/${couchId}/notes`;
    const after = () => void client.invalidateQueries({ queryKey: ["new-design", "couch-hub", couchId] });
    return {
      leave: async (to: string, seasonId: string, episode: number, text: string) => {
        const made = await post<{ id: string }>(at, { to, seasonId, episode, text });
        after();
        return made.id;
      },
      takeBack: async (id: string) => {
        try {
          const res = await fetch(`${at}/${id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("It’s been read already");
        } finally {
          after();
        }
      },
      open: (id: string) => void post(`${at}/${id}`).then(after, () => {}),
    };
  }, [client, couchId]);
}

/** The night an episode aired on Reddit (api/reddit/night): whether there was a thread, and, for its sheet, what it liked most. */
export function useNightThere(seasonId: string | null, n: number | null, on: boolean) {
  return useQuery({ queryKey: ["new-design", "night", seasonId, n], queryFn: () => get<{ there: boolean }>(`/api/reddit/night?season=${seasonId}&n=${n}`), enabled: on, staleTime: 86_400_000, retry: false });
}
export function useNightSaid(seasonId: string, n: number) {
  return useQuery({
    queryKey: ["new-design", "night-said", seasonId, n],
    queryFn: () => get<{ there: boolean; said?: import("@/lib/server/reddit").RedditComment[]; names?: string[] }>(`/api/reddit/night?season=${seasonId}&n=${n}&said=1`),
    staleTime: 86_400_000,
    retry: 1,
  });
}

/** The number that surprises, under Channels' first view (lib/server/season-number.ts); null most days. */
export function useHubNumber() {
  return useQuery({
    queryKey: ["new-design", "hub-number"],
    queryFn: () => get<{ number: HubNumber | null }>("/api/me/number"),
    staleTime: 10 * 60_000,
  });
}

/** `enabled`: false until you know which couch to ask about (the home has to come back first). */
export function useSpace(seasonId: string, couchId: string | null, enabled = true) {
  const query = couchId ? `?couch=${encodeURIComponent(couchId)}` : "";
  const q = useQuery({
    queryKey: ["new-design", "space", seasonId, couchId],
    queryFn: () => get<Space>(`/api/seasons/${seasonId}/space${query}`),
    staleTime: 60_000,
    enabled,
    retry: (n, e) => (e as { status?: number }).status !== 404 && n < 2,
  });
  noteCalled(q.data?.called);
  return q;
}

const notAsked = () => () => {};
/** Where you are on a show is still what this phone kept (kept-reads.tsx), and the server hasn't said since: what it says may be from before the last thing you did. `null` asks nothing. */
export function useSpaceKept(seasonId: string | null): boolean {
  const cache = useQueryClient().getQueryCache();
  return useSyncExternalStore(
    // (Batched, as the library's own are: the cache speaks while something else is being drawn.)
    seasonId ? (l) => cache.subscribe(notifyManager.batchCalls(l)) : notAsked,
    () => !!seasonId && cache.findAll({ queryKey: ["new-design", "space", seasonId] }).some((q) => q.state.isInvalidated && q.state.status === "success" && q.getObserversCount() > 0),
    () => false
  );
}

/** Your games on a show that are on (GET /api/seasons/[id]/games?running=1): moves, tables, rules and cast, as far as you've seen.
 *  B3 (Round 3): a finished game with an end of its own is the archive's (useSeasonArchive), read only when its page opens
 *  (useSeasonGame); season-long games and stages stay, over or not. */
export function useSeasonGames(seasonId: string, couchId: string | null, enabled = true) {
  const query = `?running=1${couchId ? `&couch=${encodeURIComponent(couchId)}` : ""}`;
  return useQuery({
    queryKey: ["new-design", "games", seasonId, couchId],
    // Each game's computer players, kept for their faces (ui/bot-seats.ts: a robot wherever their seat's face is drawn).
    queryFn: () =>
      get<{ seenThrough: number | null; games: GameView[]; settled?: true }>(`/api/seasons/${seasonId}/games${query}`).then((r) => {
        markBotSeats((r.games ?? []).flatMap((g) => (g.table ?? []).filter((x) => x.bot).map((x) => x.playerId)));
        noteStories(r.games ?? []);
        noteBallots(r.games ?? []);
        return r;
      }),
    staleTime: 60_000,
    enabled,
  });
}

/** useSeasonGames for several seasons at once (yours: no couch), each asked again every `every` ms while it's set: a sport's live
 *  view's cards, scored live by the server (sports/live-lines.ts). The same cache as useSeasonGames(seasonId, null). */
export function useSeasonsGames(seasonIds: string[], every: number | false) {
  return useQueries({
    queries: seasonIds.map((seasonId) => ({
      queryKey: ["new-design", "games", seasonId, null],
      queryFn: () =>
        get<{ seenThrough: number | null; games: GameView[] }>(`/api/seasons/${seasonId}/games?running=1`).then((r) => {
          markBotSeats((r.games ?? []).flatMap((g) => (g.table ?? []).filter((x) => x.bot).map((x) => x.playerId)));
          return r;
        }),
      refetchInterval: every,
      refetchIntervalInBackground: false,
      staleTime: 15_000,
    })),
  });
}

/** These games' views: their seasons' running reads (useSeasonsGames), and any game that has left one (over as far as you've seen: the
 *  archive's) read alone, as its page reads it (useSeasonGame's cache). Lane 6 part 31: at a matchup's final, its games fell out of the
 *  watch along's row ("–" chips, "Nothing scored yet") and its recap. */
export function useGameViews(games: { seasonId: string; leagueId: string }[], every: number | false): GameView[] {
  const seasons = [...new Set(games.map((g) => g.seasonId))];
  const reads = useSeasonsGames(seasons, every);
  const running = reads.flatMap((r) => r.data?.games ?? []);
  const gone = games.filter((g) => {
    const r = reads[seasons.indexOf(g.seasonId)];
    return !!r?.data && !r.data.games.some((x) => x.leagueId === g.leagueId);
  });
  return [...running, ...useGamesAlone(gone)];
}

/** A season's games that have left its running list, each read alone (the reveal's end slides). */
export const useEndedGames = (seasonId: string, ids: string[]): GameView[] => useGamesAlone(ids.map((leagueId) => ({ seasonId, leagueId })));

/** Games read alone, as each one's page reads it (useSeasonGame's cache). */
function useGamesAlone(gone: { seasonId: string; leagueId: string }[]): GameView[] {
  const pages = useQueries({
    queries: gone.map((g) => ({
      queryKey: ["new-design", "game", g.seasonId, null, g.leagueId],
      queryFn: () => get<{ seenThrough: number | null; games: GameView[] }>(`/api/seasons/${g.seasonId}/games?only=${encodeURIComponent(g.leagueId)}`),
      staleTime: 60_000,
    })),
  });
  return pages.flatMap((q) => q.data?.games ?? []);
}

/** Lane 6 part 43: these games read at your moment behind live on `event` (`?only=&at=&event=`: their games being played cut at `at`,
 *  season-games.ts momentMark; a viewer who may not read that week gets the game at their mark), by game. Asked again only when `at`
 *  moves (a play reached), the last answer kept meanwhile; nothing while `at` is null. */
export function useGamesAt(games: { seasonId: string; leagueId: string }[], at: number | null, event: string): Map<string, GameView> {
  const reads = useQueries({
    queries: games.map((g) => ({
      queryKey: ["new-design", "game-at", g.seasonId, g.leagueId, event, at],
      queryFn: () => get<{ seenThrough: number | null; games: GameView[] }>(`/api/seasons/${g.seasonId}/games?only=${encodeURIComponent(g.leagueId)}&at=${at}&event=${encodeURIComponent(event)}`),
      enabled: at != null && !!event,
      placeholderData: keepPreviousData,
      staleTime: Infinity,
    })),
  });
  return new Map(reads.flatMap((r) => r.data?.games ?? []).filter((v) => games.some((g) => g.leagueId === v.leagueId)).map((v) => [v.leagueId, v]));
}

export type { ArchivedGame };
export interface ArchivePage {
  seenThrough: number | null;
  games: ArchivedGame[];
  more: boolean;
  /** The next page's `before` (null on the last page). */
  next: number | null;
  /** Who's won each of your finished games here, all of them, by the one rule (lib/game/whos-won.ts). */
  won?: Won;
}

/**
 * Round 3's archive (GET /api/seasons/[id]/archive): your finished games on a show as far as you've seen, newest first, a page at a
 * time (`before` the last page's oldest episode); the first page carries who's won every one of them (`record=1`: `won`).
 * `enabled`: the Games tab's results block reads only the first page.
 */
export function useSeasonArchive(seasonId: string, couchId: string | null, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["new-design", "archive", seasonId, couchId],
    queryFn: ({ pageParam }) => {
      const q = new URLSearchParams();
      if (couchId) q.set("couch", couchId);
      if (pageParam != null) q.set("before", String(pageParam));
      else q.set("record", "1");
      return get<ArchivePage>(`/api/seasons/${seasonId}/archive?${q}`);
    },
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.more && last.next != null ? last.next : undefined),
    staleTime: 60_000,
    enabled: enabled && !!seasonId,
  });
}

/** One of your games by its id (GET .../games?only=), for a finished game's page opened from the archive (B3): the running read
 *  doesn't carry it. */
export function useSeasonGame(seasonId: string, couchId: string | null, leagueId: string, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "game", seasonId, couchId, leagueId],
    queryFn: () => get<{ seenThrough: number | null; games: GameView[] }>(`/api/seasons/${seasonId}/games?only=${encodeURIComponent(leagueId)}${couchId ? `&couch=${encodeURIComponent(couchId)}` : ""}`),
    staleTime: 60_000,
    enabled,
  });
}

/** Head to head: every game of one episode whole, yours first (GET .../matchups): who each of them started and what for. Your own next and last come with the game
 *  itself (GameView.h2h); this is the page's arrows, and anybody else's. */
const matchupsOf = (seasonId: string, couchId: string | null, leagueId: string, n: number) => ({
  queryKey: ["new-design", "matchups", seasonId, couchId, leagueId, n],
  queryFn: () => get<{ games: import("@/lib/game/h2h/match").MatchRead[] }>(`/api/seasons/${seasonId}/matchups?game=${encodeURIComponent(leagueId)}&ep=${n}${couchId ? `&couch=${encodeURIComponent(couchId)}` : ""}`),
  staleTime: 60_000,
});
export const useMatchups = (seasonId: string, couchId: string | null, leagueId: string, n: number | null, enabled = true) =>
  useQuery({ ...matchupsOf(seasonId, couchId, leagueId, n ?? 0), enabled: enabled && !!seasonId && n !== null });
/** The ones an arrow away, asked for before they're tapped. */
export function useMatchupsNear(seasonId: string, couchId: string | null, leagueId: string, near: number[]) {
  const client = useQueryClient();
  const key = near.join();
  useEffect(() => {
    for (const n of key ? key.split(",").map(Number) : []) void client.prefetchQuery(matchupsOf(seasonId, couchId, leagueId, n));
  }, [client, seasonId, couchId, leagueId, key]);
}

/** One game with its lineup the one open ahead of your locked week, on the team as you've seen it (GET .../games?only=&ahead=blind; E3,
 *  BACKLOG 448): read once a seat behind opens that lineup to set it without spoilers. */
export function useSeasonGameAhead(seasonId: string, couchId: string | null, leagueId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["new-design", "game-ahead", seasonId, couchId, leagueId],
    queryFn: () => get<{ seenThrough: number | null; games: GameView[] }>(`/api/seasons/${seasonId}/games?only=${encodeURIComponent(leagueId)}&ahead=blind${couchId ? `&couch=${encodeURIComponent(couchId)}` : ""}`),
    staleTime: 0,
    enabled,
  });
}

/** The couch's games on a show that you don't play and that are still on, each at your own mark (GET .../games?others=1): the
 *  castaway sheet's In the couch's games, read only when a sheet asks. */
export function useCouchOthers(seasonId: string, couchId: string | null, over = false) {
  return useQuery({
    queryKey: ["new-design", "games-others", seasonId, couchId, over],
    // `over`: ended games too, until they're archived (Tonight's board for a watcher).
    queryFn: () => get<{ games: GameView[] }>(`/api/seasons/${seasonId}/games?couch=${encodeURIComponent(couchId ?? "")}&others=1${over ? "&over=1" : ""}`),
    staleTime: 60_000,
    enabled: !!couchId,
  });
}

/** A show's episodes as far as you've seen, what's hidden until you reveal, what's waiting (GET .../episodes). */
export function useSeasonEpisodes(seasonId: string, couchId: string | null, enabled = true) {
  const query = couchId ? `?couch=${encodeURIComponent(couchId)}` : "";
  return useQuery({
    queryKey: ["new-design", "episodes", seasonId, couchId],
    queryFn: () => get<SeasonEpisodes>(`/api/seasons/${seasonId}/episodes${query}`),
    staleTime: 60_000,
    enabled,
  });
}

/** The one reveal: episode n in every game of yours on the show, at once; answers its beats (POST .../reveal). `replay` plays one
 *  you've revealed again and writes nothing. */
export async function revealEpisode(seasonId: string, couchId: string | null, episode: number, { replay = false }: { replay?: boolean } = {}): Promise<SeasonReveal> {
  const res = await fetch(`/api/seasons/${seasonId}/reveal`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ episode, couch: couchId, ...(replay ? { replay: true } : {}) }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Couldn't reveal (${res.status})`);
  return body as SeasonReveal;
}

// ---- something said on a show (POST /api/seasons/[id]/chat?couch=, couch-chat.ts), and its Chat tab's dot; reading it is the one Chat's, below ----

const chatUrl = (seasonId: string, couchId: string, rest = "", query: Record<string, string> = {}) =>
  `/api/seasons/${seasonId}/chat${rest}?${new URLSearchParams({ couch: couchId, ...query })}`;

async function chatSend<T = unknown>(url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || `Couldn't send (${res.status})`);
  return out as T;
}

/** Post to the couch's chat about this show: Share this, the reveal's Post to the couch, and the composer. `about`: the episode a question
 *  from Home is about. */
export async function postToCouch(seasonId: string, couchId: string, text: string, gif?: GifHit, about?: number): Promise<ChatLine> {
  // A GIF goes as Watch along's do: its kept fields only (no preview), checked on the server (0156).
  const body = gif ? { gif: { id: gif.id, url: gif.url, w: gif.w, h: gif.h, title: gif.title } } : { text, about };
  return (await chatSend<{ message: ChatLine }>(chatUrl(seasonId, couchId), "POST", body)).message;
}

// ---- a league's room (GET/POST /api/sports/league/chat?league=&couch=, league-chat.ts; docs/PLAN-sports-couch.md B1 session 5) ----

/** `room`: a couch's id, or somebody's way into the one game they came by its letters (pass.ts byPass). */
const roomUrl = (league: string, room: string, rest = "", query: Record<string, string> = {}) =>
  `/api/sports/league/chat${rest}?${new URLSearchParams({ league, ...((p): Record<string, string> => (p ? { pass: p } : { couch: room }))(passOf(room)), ...query })}`;

/** The game's watch along open here, by its room: the room's poll says so as it asks (docs/PLAN-watch-along-talk.md, slice 5: who's on it
 *  rides the poll that's there). `clock`: a clock of your own, where it is; null live. */
type OnGame = { event: string; clock: number | null; running: boolean; /** Live, with the plays as of a moment ago: how the game stands has reached this phone. */ told: boolean };
const onGame = new Map<string, () => OnGame>();
/** While a game's watch along is open: `place` answers where you are in it, whenever the room asks. */
export function useOnGame(league: string, couchId: string | null, event: string, place: () => Omit<OnGame, "event">) {
  const ref = useRef(place);
  const client = useQueryClient();
  useEffect(() => {
    ref.current = place;
  });
  useEffect(() => {
    if (!couchId) return;
    const key = `${league}|${couchId}`;
    onGame.set(key, () => ({ event, ...ref.current() }));
    // On a clock of your own, what's been said up to there comes once the room knows where you are: asked now, not at its next poll.
    if (ref.current().clock != null) void client.invalidateQueries({ queryKey: ["new-design", "room", league, couchId] });
    const bye = () => void fetch(roomUrl(league, couchId, "/left", { on: event }), { method: "POST", keepalive: true }).catch(() => {});
    window.addEventListener("pagehide", bye);
    return () => {
      window.removeEventListener("pagehide", bye);
      onGame.delete(key);
      bye();
    };
  }, [league, couchId, event, client]);
}

/** A league's room, polled every 5 s while it's on screen (a `v` each time: an unchanged room keeps what's here). `since`: once
 *  you've read back, everything from the message the first window started at. */
export function useLeagueRoom(league: string, couchId: string | null, since: Pick<RoomLine, "id" | "at"> | null = null) {
  const client = useQueryClient();
  const key = ["new-design", "room", league, couchId, since?.id ?? null] as const;
  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<RoomChat> => {
      const have = client.getQueryData<RoomChat>(key);
      const query: Record<string, string> = {};
      if (since) Object.assign(query, { since: since.id, at: since.at });
      if (have?.v) query.v = have.v;
      if (have?.sipAs) query.sip = have.sipAs;
      const on = onGame.get(`${league}|${couchId}`)?.();
      if (on) Object.assign(query, { on: on.event }, on.clock != null ? { clock: String(Math.round(on.clock)) } : {}, on.running ? {} : { still: "1" }, on.told ? { told: "1" } : {});
      const body = await get<RoomChat | ({ unchanged: true; v: string } & Pick<RoomChat, "here" | "night" | "guest" | "people" | "sip" | "sipAs">)>(roomUrl(league, couchId as string, "", query));
      if (body.sip === "same") body.sip = have?.sip;
      // (Who's on it, and by what letters, is said each time; the lines only when they've changed.)
      return "unchanged" in body && have ? { ...have, here: body.here, night: body.night, sip: body.sip, sipAs: body.sipAs, guest: body.guest, people: withPeople(have.people, body.people) } : (body as RoomChat);
    },
    enabled: !!couchId,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    // Not let in any more (a guest who's out: `outOf`): asking again wouldn't change it.
    retry: (n, e) => n < 3 && !outOf(e),
  });
}
type RoomPerson = NonNullable<RoomChat["people"]>[number];
const withPeople = (had: RoomPerson[] | undefined, more: RoomPerson[] | undefined) => (had && more ? [...new Map([...had, ...more].map((x) => [x.userId, x])).values()] : (more ?? had));
/** Why somebody who came by the letters isn't in it any more, in the server's words (server/letters.ts OUT), or null for anything else that went wrong. */
export const outOf = (e: unknown): { why: string; words: string } | null => {
  const x = e as (Error & { said?: { out?: string } }) | null;
  return x?.said?.out ? { why: x.said.out, words: x.message } : null;
};

/** Who's in a game's watch along and on no couch with you, with the faces they go by, as its room last said (it's never asked here): whoever came by its
 *  letters; to one of them, everybody. */
export function useRoomPeople(league: string, room: string | null): RoomPerson[] {
  // (Looked at where it's kept, never as a query of its own: a refetch would take that for the room's, and ask without saying you're on it.)
  const client = useQueryClient();
  // (Only its own answers: the rest of the cache's news can come while something else is being drawn.)
  const subscribe = useCallback((tell: () => void) => {
    const mine = hashKey(["new-design", "room", league, room, null]);
    return client.getQueryCache().subscribe((e) => void (e.type === "updated" && e.query.queryHash === mine && tell()));
  }, [client, league, room]);
  // The list itself, which an unchanged answer keeps, so this draws again only when somebody comes or goes.
  const kept = useSyncExternalStore(subscribe, () => peopleIn(client.getQueryData<RoomChat>(["new-design", "room", league, room, null])), () => NOBODY_NEW);
  return useMemo(() => kept.map(({ userId, name, face, colour }) => ({ userId, name, face, colour })), [kept]);
}
const NOBODY_NEW: RoomPerson[] = [];
const peopleIn = (r: RoomChat | undefined): RoomPerson[] => r?.people ?? r?.night?.guests ?? NOBODY_NEW;

export type LettersGame = { name: string; at: string | null; sides: { id: string; short: string; abbr: string | null; color: string | null; alt?: string | null }[] };
/** The letters on your couch's watch along of a game (server/letters.ts): on or off, and somebody who came by them out, or back. The room's read has what each
 *  says at once, on this phone, and in its next answer on everybody's. */
export function useLettersActions(couchId: string | null, league: string, event: string) {
  const client = useQueryClient();
  return useMemo(() => {
    const at = { couch: couchId, league, event };
    const put = (night: NonNullable<RoomChat["night"]>) => {
      client.setQueryData<RoomChat>(["new-design", "room", league, couchId, null], (r) => (r ? { ...r, night, here: r.here?.filter((h) => !h.guest || night.guests.some((g) => g.userId === h.userId && g.in)) } : r));
      return night;
    };
    const ask = (rest: string, body: Record<string, unknown>) => post<NonNullable<RoomChat["night"]>>(`/api/letters${rest}`, { ...at, ...body }).then(put);
    const lines = () => client.invalidateQueries({ queryKey: ["new-design", "room", league, couchId] });
    return {
      turn: (on: boolean, game: LettersGame) => ask("", { on, game }),
      out: (who: string) => ask("/out", { who }).then(lines),
      back: (who: string) => ask("/out", { who, undo: true }).then(lines),
    };
  }, [client, couchId, league, event]);
}
/** The watch alongs you're in by somebody's letters, as the server has it: for a phone that holds a pass to one (pass.ts). */
export const usePassesIn = (enabled: boolean) =>
  useQuery({ queryKey: ["new-design", "passes"], queryFn: () => get<{ passes: { pass: string }[] }>("/api/letters"), select: passesIn, enabled, refetchInterval: 60_000 });
const passesIn = (d: { passes: { pass: string }[] }) => d.passes.map((p) => p.pass);
/** Gone from somebody else's watch along, for good unless they come by the letters again: whether those would let them in now. */
export const leaveByPass = (pass: string) => post<{ back: boolean }>("/api/letters/leave", { pass }).then((r) => r.back);

/** The league's Chat tab badge: how many messages you haven't read (every 30 s). */
export function useRoomBadge(league: string, couchId: string | null) {
  return useQuery({
    queryKey: ["new-design", "room-badge", league, couchId],
    queryFn: () => get<{ unread: number }>(roomUrl(league, couchId as string, "/unread")),
    enabled: !!couchId,
    staleTime: 20_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}

/** How many messages each game's thread in the room has had lately (Scores' link into a thread), kept a minute. */
export function useRoomCounts(league: string, couchId: string | null) {
  return useQuery({
    queryKey: ["new-design", "room-counts", league, couchId],
    queryFn: () => get<{ counts: Record<string, number> }>(roomUrl(league, couchId as string, "/counts")),
    enabled: !!couchId,
    staleTime: 60_000,
  });
}

/** The 100 before a message of the room (Earlier messages), on a tap; never polled. */
export function roomEarlier(league: string, couchId: string, before: Pick<RoomLine, "id" | "at">) {
  return get<{ messages: RoomLine[]; more: boolean }>(roomUrl(league, couchId, "", { before: before.id, at: before.at }));
}

/** A thread a message goes to: the game, its start and its words for the push. */
export type RoomThread = { event: string; eventAt: string | null; eventName: string; moment?: number | null };

/** What's been said on a game here and isn't in the room yet. */
export const roomUnsent = (all: Errand[], league: string, couchId: string | null, event: string) => all.filter((e) => e.kind === "say" && e.note.place === `room:${league}|${couchId}|${event}`);

/** What you can do in a league's room; each refreshes it (the badge, for a read). The show chat's sheet takes these. */
export function useRoomActions(league: string, couchId: string | null) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["new-design", "room", league, couchId] });
  const at = (id: string, rest = "") => roomUrl(league, couchId as string, `/${encodeURIComponent(id)}${rest}`);
  return {
    /** Said on a game while you watch: kept till it's answered (src/new/outbox.ts), and in the room as it's in. */
    say(text: string, thread: RoomThread, gif?: GifHit) {
      const { done } = outbox.put({
        kind: "say",
        url: roomUrl(league, couchId as string),
        undo: roomUrl(league, couchId as string, "/:key", { sent: "1" }),
        body: { ...(gif ? { gif: { id: gif.id, url: gif.url, w: gif.w, h: gif.h, title: gif.title } } : { text }), event: thread.event, eventAt: thread.eventAt, eventName: thread.eventName, ...(thread.moment != null ? { moment: thread.moment } : {}) },
        note: { place: `room:${league}|${couchId}|${thread.event}` },
      });
      return done.then((r) => {
        const line = r.message as RoomLine | undefined;
        if (line) afterSaying<RoomChat>(client, ["new-design", "room", league, couchId, null], (d) => ({ ...d, messages: [...d.messages.filter((m) => m.id !== line.id), line] }));
        void refresh();
        return line ?? null;
      });
    },
    async post(text: string, gif?: GifHit, thread?: RoomThread | null) {
      const body = {
        ...(gif ? { gif: { id: gif.id, url: gif.url, w: gif.w, h: gif.h, title: gif.title } } : { text }),
        ...(thread ? { event: thread.event, eventAt: thread.eventAt, eventName: thread.eventName, ...(thread.moment != null ? { moment: thread.moment } : {}) } : {}),
      };
      const line = (await chatSend<{ message: RoomLine }>(roomUrl(league, couchId as string), "POST", body)).message;
      await refresh();
      return line;
    },
    /** Taken back while you watch: kept till it's answered, as what's said is. */
    unsay: (id: string) => outbox.put({ kind: "unsay", slot: `unsay:${id}`, method: "DELETE", url: at(id) }).done.then(refresh),
    react: (id: string, emoji: string) => chatSend(at(id, "/react"), "POST", { emoji }).then(refresh),
    edit: (id: string, text: string) => chatSend(at(id), "PATCH", { text }).then(refresh),
    remove: (id: string) => chatSend(at(id), "DELETE").then(refresh),
    async read(upTo: string) {
      await chatSend(roomUrl(league, couchId as string, "/read"), "POST", { at: upTo });
      client.setQueriesData<{ unread: number }>({ queryKey: ["new-design", "room-badge", league, couchId] }, (d) => (d ? { ...d, unread: 0 } : d));
    },
  };
}

// ---- the one Chat (GET/POST /api/couches/[id]/chat; server/one-chat.ts; docs/PLAN-talk.md slice 4) ----

export type { CardLine, ChatItem, ChatLeague, ChatShow, GameCard, HeldRow, LooseLine, NightCard, OneChat } from "@/lib/server/one-chat";
export type OneChatRead = OneChat | { out: true };

const oneChatUrl = (couchId: string, seasonId: string | null, rest = "", query: Record<string, string> = {}) => {
  const q = new URLSearchParams({ ...(seasonId ? { season: seasonId } : {}), ...query });
  return `/api/couches/${couchId}/chat${rest}${q.size ? `?${q}` : ""}`;
};

/** The couch's Chat as you may read it, or one show's (`seasonId`), polled every 5 s while it's on screen: each poll sends the version it has, and an
 *  unchanged one keeps what's here. `from`: you've read back to there (an earlier answer's `back`), so it never slides away under you. */
export function useOneChat(couchId: string | null, seasonId: string | null, from: string | null) {
  const client = useQueryClient();
  const key = ["new-design", "one-chat", couchId, seasonId, from] as const;
  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<OneChatRead> => {
      const have = client.getQueryData<OneChatRead>(key);
      const v = have && "v" in have ? have.v : null;
      const body = await get<OneChatRead | { unchanged: true; v: string }>(oneChatUrl(couchId as string, seasonId, "", { ...(from ? { from } : {}), ...(v ? { v } : {}) }));
      return "unchanged" in body && have ? have : (body as OneChatRead);
    },
    enabled: !!couchId,
    staleTime: 0,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    // Reading back asks again from further off: what's here stays up till that's in.
    placeholderData: (prev, was) => (was?.queryKey[2] === couchId && was?.queryKey[3] === seasonId ? prev : undefined),
  });
}

/** What you can do in it; each refreshes the open Chat (and the dots, for a look at it). */
export function useOneChatActions(couchId: string | null, seasonId: string | null) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["new-design", "one-chat", couchId] });
  const at = (id: string, rest = "") => oneChatUrl(couchId as string, seasonId, `/${encodeURIComponent(id)}${rest}`);
  return {
    /** On a show's own, it's said there; else to the couch: `hold`, the show whose last episode out it waits for, null for nobody. */
    async post(text: string, gif?: GifHit, hold: string | null = null) {
      if (seasonId) await postToCouch(seasonId, couchId as string, text, gif);
      else await chatSend(oneChatUrl(couchId as string, null), "POST", { ...(gif ? { gif: { id: gif.id, url: gif.url, w: gif.w, h: gif.h, title: gif.title } } : { text }), hold });
      await refresh();
    },
    react: (id: string, emoji: string) => chatSend(at(id, "/react"), "POST", { emoji }).then(refresh),
    edit: (id: string, text: string) => chatSend(at(id), "PATCH", { text }).then(refresh),
    remove: (id: string) => chatSend(at(id), "DELETE").then(refresh),
    /** One of yours that waits for somebody: they may read it now. */
    open: (id: string) => chatSend(at(id), "PATCH", { hold: null }).then(refresh),
    /** Leaving it, looked at: no dot on it (or, the couch's own, on any) in what's kept, so none is there coming back. */
    seen() {
      const off = <T extends { unread: boolean }>(x: T, mine: boolean): T => (mine && x.unread ? { ...x, unread: false } : x);
      client.setQueriesData<OneChatRead>({ queryKey: ["new-design", "one-chat", couchId] }, (d) =>
        d && "shows" in d ? { ...d, unread: d.unread && !!seasonId, shows: d.shows.map((s) => off(s, !seasonId || s.seasonId === seasonId)), leagues: d.leagues.map((l) => off(l, !seasonId)) } : d
      );
    },
    async read(upTo: string) {
      await chatSend(oneChatUrl(couchId as string, seasonId, "/read"), "POST", { at: upTo });
      client.setQueriesData<{ unread: number; revealed?: string[] }>({ queryKey: seasonId ? ["new-design", "chat-badge", seasonId, couchId] : ["new-design", "chat-badge"] }, (d) => (d ? { ...d, unread: 0 } : d));
      // Home's dot is every show's: one show looked at isn't all of them.
      if (!seasonId) client.setQueriesData<CouchHub>({ queryKey: ["new-design", "couch-hub", couchId] }, (d) => (d?.chatUnread ? { ...d, chatUnread: undefined } : d));
    },
  };
}

/**
 * The Chat tab's dot: how many messages you haven't read (a count, every 30 s where `poll`; drawn as a dot, since a watch along is thirty lines); with `reveal`, who the
 * chat's reveal lines say has revealed that episode. Shared by the frame and Tonight (one query, the frame polls it).
 */
export function useChatBadge(seasonId: string, couchId: string | null, reveal: number | null, poll = false) {
  const query: Record<string, string> = reveal ? { reveal: String(reveal) } : {};
  return useQuery({
    queryKey: ["new-design", "chat-badge", seasonId, couchId, reveal],
    queryFn: () => get<{ unread: number; revealed?: string[] }>(chatUrl(seasonId, couchId as string, "/unread", query)),
    enabled: !!couchId,
    staleTime: 20_000,
    // While a watch along on the season asks the night (step 4a), its version brings the badge (a chat line moves it): no poll.
    refetchInterval: poll ? () => (nightWatching.has(seasonId) ? false : 30_000) : false,
    refetchIntervalInBackground: false,
  });
}

/**
 * Live nights (docs/PLAN-settle-once.md step 4a; night.ts): the seasons whose watch along asks the night now. The chat badge's poll
 * stands down for them (the night's version moves with a chat line, and the watch along reads the badge again then); closing the
 * watch along reads the badge again, which starts its poll.
 */
export const nightWatching = new Set<string>();

/** The night's ask: the room's version, who's on with `on`, the heartbeat with `beat`. Throws with `status`: 401 for a ticket to
 *  renew (read the night again), 404 while the ask is off (back to the polls). */
export const nightApi = {
  ask: (seasonId: string, n: number, q: { t: string; beat: boolean; on: boolean; together: string | null }) =>
    get<{ v: string; now?: Watcher[]; gone?: Dropped[]; away?: LeftAt[] }>(
      `/api/night/${seasonId}/${n}?${new URLSearchParams({ t: q.t, ...(q.beat ? { beat: "1" } : {}), ...(q.on ? { on: "1" } : {}), ...(q.together ? { together: q.together } : {}) })}`
    ),
};

/** The couch whose chat a show has: none when you're on your own there (no Chat tab). */
export const chatCouch = (show: { solo: boolean; couch: { id: string } | null }) => (show.solo ? null : (show.couch?.id ?? null));

/** After a reveal: everything the new design reads moves on (where you are, the tables, the moves, the episodes). */
export function useAfterReveal() {
  const client = useQueryClient();
  return useCallback(() => client.invalidateQueries({ queryKey: ["new-design"] }), [client]);
}

/** After results go in or come back out (Backstage, Recent changes): the same, everything moves on. */
export const useAfterResults = useAfterReveal;

export interface HowItWorksPage {
  how: HowItWorks;
  cast: { name: string; photo: string | null; colour: string | null }[];
  /** A rulebook someone made (step 10 part 3): your couch can say it looks right, or has. */
  check?: "can" | "done" | null;
}

/**
 * A show's cast stats, up to where you are (GET /api/seasons/[id]/stats), counted over Episodes `range` (null: all of
 * them). A new range keeps showing the last one's numbers until its own come back, so the slider never blanks the view.
 */
export function useSeasonStats(seasonId: string, couchId: string | null, range: [number, number] | null = null, enabled = true) {
  const query = new URLSearchParams();
  if (couchId) query.set("couch", couchId);
  if (range) {
    query.set("from", String(range[0]));
    query.set("to", String(range[1]));
  }
  return useQuery({
    queryKey: ["new-design", "stats", seasonId, couchId, range?.[0] ?? null, range?.[1] ?? null],
    queryFn: () => get<SeasonStats>(`/api/seasons/${seasonId}/stats${query.size ? `?${query}` : ""}`),
    staleTime: 5 * 60_000,
    enabled,
    placeholderData: keepPreviousData,
  });
}

/** Castaways' Stats: everything a show's season counts, as far as you've seen it (GET /api/seasons/[id]/every-stat; docs/PLAN-every-stat.md).
 *  Under the stats' own key, so whatever makes them read again makes this. */
export function useEveryStat(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "stats", seasonId, couchId, "every"],
    queryFn: () => get<EveryStat>(`/api/seasons/${seasonId}/every-stat${couchId ? `?couch=${encodeURIComponent(couchId)}` : ""}`),
    staleTime: 5 * 60_000,
    enabled,
  });
}

/** A league's players by the numbers (docs/PLAN-player-stats.md: the Players tab, a pick's Stats side); `hide`: the first held
 *  game's start, so nothing from it counts; `span`: a stretch of it ("w4", "d15": the answer's `spans`), asked again every few
 *  seconds while its games are still being read (`filling`), for three minutes at most (a span of most of a season: two or three
 *  of the server's runs); `last`: before anyone has played, last season's, said so. Cached on the phone for the visit's ten
 *  minutes (the server's leaders keep hours). */
export function useLeaguePlayers(league: string | null, hide: string | null, enabled = true, span: string | null = null, last = false) {
  return useQuery({
    queryKey: ["new-design", "league-players", league, hide, span, last],
    queryFn: () => get<LeagueTable>(`/api/sports/league/players?league=${encodeURIComponent(league!)}${hide ? `&hide=${encodeURIComponent(hide)}` : ""}${span ? `&span=${encodeURIComponent(span)}` : ""}${last ? "&last=1" : ""}`),
    staleTime: 10 * 60_000,
    enabled: enabled && !!league,
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.filling && q.state.dataUpdateCount < 45 ? 4000 : false),
  });
}

/** One team's players by the numbers (its page's best), last season's before anyone's played. */
export function useTeamPlayers(league: string, team: string, hide: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "team-players", league, team, hide],
    queryFn: () => get<LeagueTable>(`/api/sports/league/players?league=${encodeURIComponent(league)}&team=${encodeURIComponent(team)}&last=1${hide ? `&hide=${encodeURIComponent(hide)}` : ""}`),
    staleTime: 10 * 60_000,
    enabled,
  });
}

/** Who on your couch has whom in a league, by athlete, and who's hurt (GET /api/sports/league/rosters; on no couch, your own games). */
export function useLeagueRosters(league: string, enabled = true) {
  const couch = useCurrentCouch(useHome().data)?.id ?? null;
  return useQuery({
    queryKey: ["new-design", "league-rosters", league, couch],
    queryFn: () => get<LeagueRosters>(`/api/sports/league/rosters?league=${encodeURIComponent(league)}${couch ? `&couch=${couch}` : ""}`),
    staleTime: 5 * 60_000,
    enabled,
  });
}

/** One player's games this season, oldest first (the person's page: form first). */
export function usePlayerGames(league: string | null, athlete: string | null, hide: string | null) {
  return useQuery({
    queryKey: ["new-design", "player-games", league, athlete, hide],
    queryFn: () => get<{ games: PlayerGame[]; held: boolean; source: string | null }>(`/api/sports/league/player?league=${encodeURIComponent(league!)}&athlete=${encodeURIComponent(athlete!)}${hide ? `&hide=${encodeURIComponent(hide)}` : ""}`),
    staleTime: 10 * 60_000,
    enabled: !!league && !!athlete,
  });
}

/** Several sports' stats at once, over all you've seen of each (By the numbers): the same reads as useSeasonStats. */
export function useStatsFor(seasonIds: string[], couchId: string | null, enabled = true) {
  return useQueries({
    queries: seasonIds.map((id) => ({
      queryKey: ["new-design", "stats", id, couchId, null, null],
      queryFn: () => get<SeasonStats>(`/api/seasons/${id}/stats${couchId ? `?couch=${encodeURIComponent(couchId)}` : ""}`),
      staleTime: 5 * 60_000,
      enabled,
    })),
  });
}

/** Several shows' every stat at once (By the numbers): the same reads as useEveryStat. */
export function useEveryStatFor(seasonIds: string[], couchId: string | null) {
  return useQueries({
    queries: seasonIds.map((id) => ({
      queryKey: ["new-design", "stats", id, couchId, "every"],
      queryFn: () => get<EveryStat>(`/api/seasons/${id}/every-stat${couchId ? `?couch=${encodeURIComponent(couchId)}` : ""}`),
      staleTime: 5 * 60_000,
    })),
  });
}

/** How it works for a show, told from the couch's games there (GET /api/seasons/[id]/how-it-works). */
export function useHowItWorks(seasonId: string, couchId: string | null, enabled = true) {
  const query = couchId ? `?couch=${encodeURIComponent(couchId)}` : "";
  return useQuery({
    queryKey: ["new-design", "how", seasonId, couchId],
    queryFn: () => get<HowItWorksPage>(`/api/seasons/${seasonId}/how-it-works${query}`),
    staleTime: 5 * 60_000,
    enabled,
  });
}

// ---- the moves' writes: the answer is only { ok } (api-route.ts `saved`), so what changed is read again after ----

async function send(path: string, method: "PUT" | "POST" | "PATCH" | "DELETE", body?: unknown) {
  const res = await ask(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Couldn't save (${res.status})`);
  }
}

const episode = (leagueId: string, epId: string) => `/api/leagues/${leagueId}/episodes/${encodeURIComponent(epId)}`;

/** Your own move, kept till it's in: tapped before it locks with no signal, it still counts (late-pick.ts). Its slot is the move, so a change before it's
 *  gone takes its place. Waiting to send, it's as good as saved here: the picks' line says it's still to go. */
const keepMove = async (slot: string, url: string, body: Record<string, unknown>): Promise<void> => void (await keepPick(slot, "PUT", url, body));
export const moves = {
  // Round 5 (B2): `captainId` names the captain with the lineup (null: none); left out, the captain stays as it is.
  // `blind` (E3): set without spoilers, from the team as you've seen it (the route keeps someone who has since left, says nothing).
  // `backups` with `blind`: the bench in the order they'd come in for a starter who's gone (the user, 2026-12-08).
  lineup: (leagueId: string, epId: string, playerId: string, castawayIds: string[], captainId?: string | null, blind?: boolean, backups?: string[]) =>
    keepMove(`lineup:${leagueId}:${epId}:${playerId}`, `${episode(leagueId, epId)}/lineups/${encodeURIComponent(playerId)}`, { castawayIds, ...(captainId === undefined ? {} : { captainId }), ...(blind ? { blind: true, backups: backups ?? [] } : {}) }),
  // BACKLOG 471 (13): a whole team's captain (a sport's draft where everyone counts), named on its own until the game starts.
  captain: (leagueId: string, epId: string, playerId: string, captainId: string | null) => keepMove(`captain:${leagueId}:${epId}:${playerId}`, `${episode(leagueId, epId)}/captain/${encodeURIComponent(playerId)}`, { captainId }),
  // Round 5 (B2): a pool's second pick, beside a first already made (null takes it back).
  second: (leagueId: string, epId: string, playerId: string, castawayId: string | null) =>
    castawayId
      ? keepMove(`second:${leagueId}:${epId}:${playerId}`, `${episode(leagueId, epId)}/picks`, { playerId, castawayId, second: true })
      : send(`${episode(leagueId, epId)}/picks/${encodeURIComponent(playerId)}?second=1`, "DELETE"),
  // Several at once (a game picking get.each per episode) go as castawayIds, the whole pick in order.
  pick: (leagueId: string, epId: string, playerId: string, castawayId: string | string[]) =>
    keepMove(`pick:${leagueId}:${epId}:${playerId}`, `${episode(leagueId, epId)}/picks`, Array.isArray(castawayId) ? { playerId, castawayIds: castawayId } : { playerId, castawayId }),
  // A pick taken back whole (the game page's Undo, piece 6: a face tapped is the pick, saved at once).
  // With no signal it takes the place of the pick it takes back, still on the phone: whichever was tapped last is what goes.
  unpick: async (leagueId: string, epId: string, playerId: string): Promise<void> => {
    const url = `${episode(leagueId, epId)}/picks/${encodeURIComponent(playerId)}`;
    if (!away().lost) return send(url, "DELETE");
    await keepPick(`pick:${leagueId}:${epId}:${playerId}`, "DELETE", url, {});
  },
  // Picked without spoilers (E3's pool, the user 2026-12-09): from who you've seen, with backups in order; the route answers only ok.
  pickBlind: (leagueId: string, epId: string, playerId: string, castawayId: string, backups: string[]) =>
    send(`${episode(leagueId, epId)}/picks`, "PUT", { playerId, castawayId, blind: true, backups }),
};

/** The episode-night strip's Lock in: you've started watching episode `n`, so your moves for it close in every game you play on the
 *  season (/api/seasons/[seasonId]/lock-in; strip-night.ts useLockIn). `undo` takes it back for a moment only (the toast's). */
export const lockIn = {
  start: (seasonId: string, n: number) => send(`/api/seasons/${encodeURIComponent(seasonId)}/lock-in`, "POST", { episode: n }),
  /** As the episode starts: kept till it's in (src/new/outbox.ts), so a dead zone just then doesn't leave your picks open all night. */
  keep: (seasonId: string, n: number) => outbox.put({ kind: "lock", slot: `lock:${seasonId}:${n}`, url: `/api/seasons/${encodeURIComponent(seasonId)}/lock-in`, body: { episode: n } }).done,
  /** `unseen`: nothing about the episode has been shown here, so it can be taken back however long ago it was. */
  undo: (seasonId: string, n: number, unseen = false) => send(`/api/seasons/${encodeURIComponent(seasonId)}/lock-in`, "DELETE", { episode: n, ...(unseen ? { unseen } : {}) }),
};

/** After a save: the home (your moves due) and every show's games read again. */
export function useAfterSave() {
  const client = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        client.invalidateQueries({ queryKey: HOME_KEY }),
        client.invalidateQueries({ queryKey: ["new-design", "games"] }),
        client.invalidateQueries({ queryKey: ["new-design", "matchups"] }),
      ]),
    [client]
  );
}

// ---- Backstage (step 5): results for whoever runs a game here, and Recent changes for the couch. Read when a page opens
// and after each write; nothing polls. ----

const seasonUrl = (seasonId: string, rest: string, query: Record<string, string>) => `/api/seasons/${seasonId}${rest}?${new URLSearchParams(query)}`;

/** The server's own sentence for why it won't, from a call that failed: null when it gave none, or nothing answered. */
export const refusal = (e: unknown): string | null => {
  const { status = 0, message } = (e ?? {}) as { status?: number; message?: string };
  return status >= 400 && status < 500 && message ? message : null;
};

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await ask(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || `Couldn't save (${res.status})`), { status: res.status });
  return out as T;
}

/** Whose face is on which line from outside in a watch along's talk (lib/server/talk-faces.ts), by the line: "reddit:<id>". */
export type FacesOn = Record<string, { id: string; name: string }[]>;
/** An episode's talk or a game's, on a couch. */
export type TalkPlace = { couch: string; season: string; n: number } | { couch: string; league: string; event: string };
const facesUrl = ({ couch, ...q }: TalkPlace) => `/api/couches/${couch}/faces?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`;
export const talkFacesApi = {
  read: (p: TalkPlace) => get<{ faces: FacesOn }>(facesUrl(p)),
  put: (p: TalkPlace, what: string, on: boolean) => post<{ faces: FacesOn }>(facesUrl(p), { what, on }),
};

/** A friend's Nudge (BACKLOG 321, move-nudge.ts): the app's reminder of their open move in a game, with your name, once an episode. */
export const nudges = {
  send: (leagueId: string, playerId: string) => post<{ episode: number; name: string }>(`/api/leagues/${leagueId}/nudge`, { playerId }),
};

/** Who on a game you could nudge now, and whom you have this episode (GET .../nudge): the Standings' chips. */
export function useNudgeable(leagueId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["new-design", "nudgeable", leagueId],
    queryFn: () => get<{ players: { playerId: string; episode: number; nudged: boolean }[] }>(`/api/leagues/${leagueId}/nudge`),
    staleTime: 60_000,
    enabled,
  });
}

/** Backstage for this couch's season (GET .../backstage): the open episodes, what needs you, where results stand. `show`: Show me. */
export function useBackstage(seasonId: string, couchId: string | null, episode: number | null, opts: { show?: boolean; enabled?: boolean } = {}) {
  const query: Record<string, string> = { couch: couchId ?? "" };
  if (episode) query.episode = String(episode);
  if (opts.show) query.show = "1";
  return useQuery({
    queryKey: ["new-design", "backstage", seasonId, couchId, episode, !!opts.show],
    queryFn: () => get<Backstage>(seasonUrl(seasonId, "/backstage", query)),
    enabled: !!couchId && opts.enabled !== false,
    staleTime: 30_000,
    retry: (n, e) => (e as { status?: number }).status !== 403 && n < 2,
  });
}

/**
 * How results get in for this couch's season (GET .../backstage/ways, step 6c): One tap's unlock, Autopilot, whether our bot
 * is answering, and any One tap still running (polled while one is, so a card can say when it lands).
 */
export function useWays(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "ways", seasonId, couchId],
    queryFn: () => get<Ways>(seasonUrl(seasonId, "/backstage/ways", { couch: couchId ?? "" })),
    enabled: !!couchId && enabled,
    staleTime: 30_000,
    refetchInterval: (q) => (q.state.data?.running.length ? 4000 : false),
    retry: (n, e) => (e as { status?: number }).status !== 403 && n < 2,
  });
}

/** One tap's run (GET .../backstage/ask?run=), polled every 2.5 s until it's done or failed. */
export function useAskRun(seasonId: string, couchId: string | null, runId: string | null) {
  return useQuery({
    queryKey: ["new-design", "ask-run", seasonId, couchId, runId],
    queryFn: () => get<AskRun>(seasonUrl(seasonId, "/backstage/ask", { couch: couchId ?? "", run: runId ?? "" })),
    enabled: !!couchId && !!runId,
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "running" ? false : 2500),
  });
}

/** Recent changes to the couch's games here (GET .../changes), for everyone on the couch. */
export function useChanges(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "changes", seasonId, couchId],
    queryFn: () => get<{ lines: ChangeLine[]; runs: boolean }>(seasonUrl(seasonId, "/changes", { couch: couchId ?? "" })),
    enabled: !!couchId && enabled,
    staleTime: 30_000,
  });
}

/** Backstage's writes. After each, everything the new design reads moves on (results reach the games, the tables, the log). */
export const backstage = {
  prompt: (seasonId: string, couchId: string, episode: number, kind: "quick" | "full") =>
    get<{ prompt: string | null; task: string }>(seasonUrl(seasonId, "/backstage/prompt", { couch: couchId, episode: String(episode), kind })),
  paste: (seasonId: string, couchId: string, body: { episode: number; kind: "quick" | "full"; answer: string; confirmed?: boolean }) =>
    post<PasteResult>(seasonUrl(seasonId, "/backstage/results", { couch: couchId }), body),
  preview: (seasonId: string, couchId: string, body: { episode: number; items: Chosen[]; quick?: boolean }) =>
    post<{ lines: PreviewLine[]; games: number }>(seasonUrl(seasonId, "/backstage/apply", { couch: couchId }), { ...body, preview: true }),
  apply: (seasonId: string, couchId: string, body: { episode: number; items: Chosen[]; quick?: boolean; wait?: { id: string; right: boolean } }) =>
    post<{ games: number; skipped: string[]; batch: string }>(seasonUrl(seasonId, "/backstage/apply", { couch: couchId }), body),
  undo: (seasonId: string, couchId: string, batch: string) =>
    post<{ undone: number; text: string }>(seasonUrl(seasonId, `/changes/${encodeURIComponent(batch)}/undo`, { couch: couchId })),
  /** Parks a long question at /b/<code> for an Open in ChatGPT / Grok link (api/briefs). */
  brief: (text: string) => post<{ code: string }>("/api/briefs", { text }),
  /** Keeps a corrected result's old version in your games (a house ruling); `preview` says what changes first. */
  keep: (seasonId: string, couchId: string, decisionId: string) => post<{ games: number; batch: string }>(seasonUrl(seasonId, "/backstage/rulings", { couch: couchId }), { decisionId }),
  keepPreview: (seasonId: string, couchId: string, decisionId: string) =>
    post<{ lines: PreviewLine[]; games: number }>(seasonUrl(seasonId, "/backstage/rulings", { couch: couchId }), { decisionId, preview: true }),
  drop: async (seasonId: string, couchId: string, decisionId: string) => {
    const res = await fetch(seasonUrl(seasonId, "/backstage/rulings", { couch: couchId, decision: decisionId }), { method: "DELETE" });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `Couldn't save (${res.status})`), { status: res.status });
    return out as { games: number };
  },
  /** One tap: our bot asks this episode's question for the couch (a run to poll; a run already going is joined). */
  ask: (seasonId: string, couchId: string, episode: number, kind: "quick" | "full") => post<AskRun>(seasonUrl(seasonId, "/backstage/ask", { couch: couchId }), { episode, kind }),
  /** Unlocks One tap for the whole couch on this season (free during beta). */
  unlock: (seasonId: string, couchId: string) => post<Ways>(seasonUrl(seasonId, "/backstage/ways", { couch: couchId }), { unlock: "tap" }),
  /** Who can fill in results on the couch: anyone on it, or only people who run games. */
  setFill: (seasonId: string, couchId: string, anyone: boolean) => sendJson<{ anyone: boolean }>(seasonUrl(seasonId, "/backstage/fill", { couch: couchId }), "PUT", { anyone }),
};

// ---- Results from everyone (step 6b): an episode's shared results with how sure the shared check is, and "Something
// wrong?". Read when an episode page or its dispute sheet opens; nothing polls. ----

/** One episode's shared results (GET /api/seasons/[id]/results/[n]): its people and results, corrections, house rulings. */
export function useEpisodeResults(seasonId: string, couchId: string | null, episode: number | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "results", seasonId, couchId, episode],
    queryFn: () => get<EpisodeResults>(seasonUrl(seasonId, `/results/${episode}`, { couch: couchId ?? "" })),
    enabled: !!couchId && !!episode && enabled,
    staleTime: 30_000,
    retry: (n, e) => (e as { status?: number }).status !== 403 && n < 2,
  });
}

/** The Episodes tab's record of a show: every result as far as you've seen, who says so, and what your game makes of it
 *  (GET /api/seasons/[id]/record; docs/PLAN-episodes-tab.md). Read when the tab opens, and again after anything about results changes. */
const recordRead = (seasonId: string, couchId: string | null) =>
  queryOptions({
    queryKey: ["new-design", "record", seasonId, couchId],
    queryFn: () => get<ResultsRecord>(seasonUrl(seasonId, "/record", couchQuery(couchId))),
    staleTime: 60_000,
  });
export const useResultsRecord = (seasonId: string, couchId: string | null, enabled = true) => useQuery({ ...recordRead(seasonId, couchId), enabled });

/** An episode's shapes (Score it's: the show's parts and moments by name, who was in it and in which group): the same for as long as
 *  the rulebook is. */
const shapesRead = (seasonId: string, episode: number) =>
  queryOptions({
    queryKey: ["new-design", "shapes", seasonId, episode],
    queryFn: () => get<ScoreIt>(`/api/seasons/${seasonId}/record/${episode}`),
    staleTime: 10 * 60_000,
  });
export const useEpisodeShapes = (seasonId: string, episode: number, enabled = true) => useQuery({ ...shapesRead(seasonId, episode), enabled });
/** What an episode's page can be drawn from: its shapes, and what was said on it (or that that couldn't be read, or won't come with no signal), where
 *  the page has that (`talk`). */
export const hasEpisode = (client: QueryClient, seasonId: string, couchId: string | null, episode: number, talk: boolean) => {
  if (!client.getQueryData(shapesRead(seasonId, episode).queryKey)) return false;
  const said = talk ? client.getQueryState(talkRead(seasonId, couchId, episode).queryKey) : null;
  return !talk || said?.fetchStatus === "paused" || (said?.status ?? "pending") !== "pending";
};

/** What's been said on an episode, for its page and Tonight's card (GET .../talk/[n]; server/episode-talk.ts): the lines and when what the couch
 *  scored happened; or, on one you haven't seen, only whose words wait. Read as the page opens; nothing polls. */
const talkRead = (seasonId: string, couchId: string | null, episode: number, seen = true) =>
  queryOptions({
    // (Not seen yet, it's another answer: one read before a reveal is never taken for the page's own after it.)
    queryKey: ["new-design", "episode-talk", seasonId, couchId, episode, seen],
    queryFn: () => get<EpisodeTalk>(seasonUrl(seasonId, `/talk/${episode}`, couchQuery(couchId))),
    staleTime: 30_000,
    // The page is drawn without it sooner than it's waited for.
    retry: false,
  });
export const useEpisodeTalk = (seasonId: string | null, couchId: string | null, episode: number | null, enabled = true, seen = true) =>
  useQuery({ ...talkRead(seasonId ?? "", couchId, episode ?? 0, seen), enabled: enabled && !!seasonId && !!episode });

/** Saying something on an episode, and taking it back: there at once on whatever shows it. */
export function useSayOnEpisode(seasonId: string, couchId: string | null, episode: number) {
  const client = useQueryClient();
  const { queryKey } = talkRead(seasonId, couchId, episode);
  const change = (to: (lines: EpisodeLine[]) => EpisodeLine[]) => client.setQueryData<EpisodeTalk>(queryKey, (d) => (d && "lines" in d ? { ...d, lines: to(d.lines) } : d));
  // Its night is in Chat too, and on Home.
  const others = () => {
    void client.invalidateQueries({ queryKey: ["new-design", "one-chat", couchId] });
    void client.invalidateQueries({ queryKey: ["new-design", "couch-hub"] });
  };
  return {
    async say(text: string) {
      const { line } = await post<{ line: EpisodeLine }>(seasonUrl(seasonId, `/talk/${episode}`, couchQuery(couchId)), { text });
      afterSaying<EpisodeTalk>(client, queryKey, (d) => ("lines" in d ? { ...d, lines: [...d.lines.filter((l) => l.id !== line.id), line] } : d));
      others();
      return line;
    },
    async unsay(id: string) {
      await watchApi.unsay(seasonId, episode, id).done;
      change((lines) => lines.filter((l) => l.id !== id).map((l) => (l.answers === id ? { ...l, answers: null } : l)));
      others();
    },
  };
}

/** The page of an episode beside the one that's open, asked for before a swipe gets there (show/record/beside.tsx): its shapes, what
 *  was said on it, and the season's results where they aren't in. Nothing the phone has, however old: a page asks again when it's the one on screen. */
export async function readBeside(client: QueryClient, seasonId: string, couchId: string | null, episode: number, withTalk: boolean) {
  const [record, shapes, talk] = [recordRead(seasonId, couchId), shapesRead(seasonId, episode), talkRead(seasonId, couchId, episode)];
  await Promise.all([
    client.getQueryData(record.queryKey) ? null : client.prefetchQuery(record),
    client.getQueryData(shapes.queryKey) ? null : client.prefetchQuery(shapes),
    !withTalk || client.getQueryData(talk.queryKey) ? null : client.prefetchQuery(talk),
  ]);
}

/** What an episode's page is drawn from, asked for before anyone opens it (show/record/ahead.ts). Only what the phone hasn't got, or has from
 *  before the season moved on: an episode with results seen since (`mark`), its results made final since (`movedAt`), a fix since (`fixed`: those
 *  Tonight tells of). The rest opens as it is and asks again then, as any page kept does. */
export function readEpisodeAhead(client: QueryClient, seasonId: string, couchId: string | null, episode: number, o: { mark: number; movedAt: number; fixed: string[] }) {
  const [record, shapes, fixes] = [recordRead(seasonId, couchId), shapesRead(seasonId, episode), fixesRead(seasonId, couchId)];
  const readAt = (key: readonly unknown[]) => client.getQueryState(key)?.dataUpdatedAt ?? 0;
  const known = client.getQueryData(fixes.queryKey)?.fixes;
  const news = o.fixed.some((id) => known?.find((f) => f.id === id)?.state !== "fixed");
  if (news || (client.getQueryData(record.queryKey)?.mark ?? -1) < o.mark || readAt(record.queryKey) < o.movedAt) void client.prefetchQuery(record);
  if (!client.getQueryData(shapes.queryKey)) void client.prefetchQuery(shapes);
  if (news || !known || readAt(fixes.queryKey) < o.movedAt) void client.prefetchQuery(fixes);
}

// ---- Fixes to an episode's results, from the Episodes tab (server/result-fixes.ts; docs/PLAN-episodes-tab.md part 2). ----

/** What a fix says, as it's sent. */
export interface FixBody {
  episode: number;
  verb: FixVerb;
  about?: { type: string; names: string[] };
  takes: FixChange[];
  puts: FixChange[];
  note?: string;
  link?: string;
  /** Changed in these games only: a house ruling. */
  only?: string[];
}
const fixesUrl = (seasonId: string, couchId: string | null) => seasonUrl(seasonId, "/fixes", couchQuery(couchId));
export const resultFixes = {
  try: (seasonId: string, couchId: string | null, body: FixBody) => post<Outcome>(fixesUrl(seasonId, couchId), { action: "try", ...body }),
  send: (seasonId: string, couchId: string | null, body: FixBody & { hand?: boolean }) => post<{ id: string; joined: boolean; batch: string | null }>(fixesUrl(seasonId, couchId), { action: "send", ...body }),
  here: (seasonId: string, couchId: string | null, body: FixBody) => post<{ batch: string; games: number }>(fixesUrl(seasonId, couchId), { action: "here", ...body }),
  back: (seasonId: string, couchId: string | null, id: string) => post<{ ok: true }>(fixesUrl(seasonId, couchId), { action: "back", id }),
  overrule: (seasonId: string, couchId: string | null, id: string, to: "fixed" | "back") => post<{ everyone: boolean; batch: string | null }>(fixesUrl(seasonId, couchId), { action: "overrule", id, to }),
  link: (seasonId: string, couchId: string | null, id: string) => post<{ run: string; code: string }>(fixesUrl(seasonId, couchId), { action: "link", id }),
  ask: (seasonId: string, couchId: string | null, body: { episode: number; type: string; name: string; of: string }) => post<{ ok: true }>(fixesUrl(seasonId, couchId), { action: "ask", ...body }),
  answer: (seasonId: string, couchId: string | null, id: string, answer: "yes" | "no" | "unsure", words?: string) => post<{ ok: true }>(fixesUrl(seasonId, couchId), { action: "answer", id, answer, words }),
};

/** Every fix on the season as far as you've seen, and where each stands. Asked again every few seconds only while one is being checked. */
const fixesRead = (seasonId: string, couchId: string | null) =>
  queryOptions({
    queryKey: ["new-design", "fixes", seasonId, couchId],
    queryFn: () => get<FixesRead>(fixesUrl(seasonId, couchId)),
    staleTime: 20_000,
  });
export const useResultFixes = (seasonId: string, couchId: string | null, enabled = true) =>
  useQuery({
    ...fixesRead(seasonId, couchId),
    enabled,
    refetchInterval: (q) => (q.state.data?.fixes.some((f) => f.asking) ? 3000 : q.state.data?.fixes.some((f) => f.state === "checking") ? 30_000 : false),
  });
/** The fixes alone, read again: a sheet can close onto where one stands, and what it changed moves on the page, not under the sheet. */
export function useAfterFix() {
  const client = useQueryClient();
  return useCallback(() => client.invalidateQueries({ queryKey: ["new-design", "fixes"] }), [client]);
}
/** What a fix would do to each game, worked out before it's sent. */
export function useFixOutcome(seasonId: string, couchId: string | null, body: FixBody | null) {
  return useQuery({
    queryKey: ["new-design", "fix-try", seasonId, couchId, body],
    queryFn: () => resultFixes.try(seasonId, couchId, body!),
    enabled: !!body,
    staleTime: 60_000,
    // Refused, it's refused again: only one that got no answer is asked once more.
    retry: (n, e) => n < 1 && !refusal(e),
  });
}

/** Flags a result (or something missing): it goes to the shared check, and nothing changes until it's settled. */
export const flagResult = (
  seasonId: string,
  couchId: string | null,
  body: { episode: number; decisionId?: string; reason: "didnt-happen" | "wrong-person" | "wrong-episode" | "other" | "missing"; note?: string; link?: string }
) => post<{ others: number; status: string | null }>(seasonUrl(seasonId, "/disputes", couchQuery(couchId)), body);

/** "Something off? Suggest a fix" from How it works (step 6b part 2): it goes to the admin's Inbox; nothing changes until they fix the rulebook. */
export const suggestRulebookFix = (seasonId: string, couchId: string | null, body: { about: "segment" | "wayOut" | "scores" | "other"; note: string }) =>
  post<{ ok: true }>(seasonUrl(seasonId, "/rulebook/suggest", { couch: couchId ?? "" }), body);

/** "Looks right to us" (step 10 part 3): someone on another couch checks a rulebook someone made with Make it a game. */
export const checkRulebook = (seasonId: string, couchId: string) => post<{ ok: true }>(seasonUrl(seasonId, "/rulebook/check", { couch: couchId }), {});

// ---- Who's yours to change (GET /api/seasons/[id]/waivers): on a show, who you could pick for somebody who's out (replace, below); in a sport, your
// waiver week, saved a spot at a time through the league routes (step 6a). Read when a page opens and after each write; nothing polls. ----

/** Your turn, or your waiver week, in each game here, as far as you've seen. */
export function useSeasonWaivers(seasonId: string, couchId: string | null, enabled = true) {
  const query = couchId ? `?couch=${encodeURIComponent(couchId)}` : "";
  return useQuery({
    queryKey: ["new-design", "waivers", seasonId, couchId],
    queryFn: () => get<{ games: WaiverWeek[]; seen: string[] }>(`/api/seasons/${seasonId}/waivers${query}`),
    staleTime: 30_000,
    enabled,
  });
}

export const waivers = {
  /** You've watched a game's run: its plate goes on every phone of yours (step 15 part 2). */
  seen: (seasonId: string, leagueId: string, periodId: string) => post<{ ok: true }>(`/api/seasons/${seasonId}/waivers`, { seen: { leagueId, periodId } }),
  /** A game's swap put away ("If you like"), on every phone of yours, or brought back. */
  away: (seasonId: string, games: { leagueId: string; periodId: string }[], on: boolean) => post<{ ok: true }>(`/api/seasons/${seasonId}/waivers`, { away: { games, on } }),
  /** One spot's picks, first choice first (empty clears it): the rest of your claim stays. */
  pick: (leagueId: string, dropId: string, addIds: string[]) => send(`/api/leagues/${leagueId}/waivers/claims`, "PUT", { spot: { dropId, addIds } }),
  /** Free agency: instant, first come, first served. */
  freeAgency: (leagueId: string, addId: string, dropId: string) => send(`/api/leagues/${leagueId}/waivers/free-agency`, "POST", { addId, dropId }),
};

// ---- Somebody's out, pick someone new (src/lib/server/replace.ts): a game that replaces as you go. Your own turn comes with the waivers above. ----

/** Everybody a game has replaced, as far as you've watched; with `player`, that friend's turn too, for whoever runs it to pick for them. */
export function useReplacements(seasonId: string, couchId: string | null, leagueId: string | null, player: string | null = null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "replacements", seasonId, couchId, leagueId, player],
    queryFn: () => get<Replacements>(seasonUrl(seasonId, "/replacements", { league: leagueId!, ...couchQuery(couchId), ...(player ? { player } : {}) })),
    staleTime: 30_000,
    enabled: enabled && !!leagueId,
  });
}

export const replace = {
  /** `add` in for `drop`, there and then (or kept, while somebody who goes first hasn't picked); null takes whoever it was back. `player`: a friend's, for whoever
   *  runs the game. `ifNot`: who they'd have instead where somebody takes theirs first; null, the best one left. */
  pick: (leagueId: string, drop: string, add: string | null, player: string | null = null, ifNot?: string | null) =>
    send(`/api/leagues/${leagueId}/replace`, "POST", { drop, add, ...(ifNot !== undefined ? { ifNot } : {}), ...(player ? { playerId: player } : {}) }),
  /** One move put back, by whoever runs the game. */
  undo: (leagueId: string, id: string) => send(`/api/leagues/${leagueId}/replace`, "POST", { undo: id }),
};

/** A team where what you paid is what they cost (src/lib/server/cap.ts): one thing done, there and then. What comes back is the turn as it then is, every sum the server's, and
 *  it's put where the page reads it: yours on the game, a friend's (`player`) on their own. Everything else that says anything of the game is read again by useAfterReplace. */
export function useCapTap(seasonId: string, couchId: string | null, leagueId: string, player: string | null = null) {
  const client = useQueryClient();
  return useCallback(
    async (move: CapMove, after: number): Promise<CapTurn> => {
      const keys = player ? [["new-design", "replacements", seasonId, couchId, leagueId, player]] : [["new-design", "games", seasonId, couchId], ["new-design", "game", seasonId, couchId, leagueId]];
      // (One asked for before this, and answered after it, would put back who they had.)
      await Promise.all(keys.map((queryKey) => client.cancelQueries({ queryKey })));
      const { turn } = await post<{ turn: CapTurn }>(`/api/leagues/${leagueId}/cap`, { ...move, after, ...(player ? { playerId: player } : {}) });
      if (player) client.setQueryData<Replacements>(keys[0], (d) => d && { ...d, cap: turn });
      else {
        // (Nothing left to fill is nothing to do, on every screen there and then: Home's own list isn't read again till the page is left.)
        if (!turn.owed)
          client.setQueryData<Home>(HOME_KEY, (h) => h && { ...h, moves: h.moves.filter((m) => m.kind !== "pickup" || m.leagueId !== leagueId) }, { updatedAt: client.getQueryState(HOME_KEY)?.dataUpdatedAt });
        for (const queryKey of keys)
          client.setQueryData<{ games: GameView[] }>(queryKey, (d) => d && { ...d, games: d.games.map((g) => (g.leagueId === leagueId && g.cap ? { ...g, cap: { ...g.cap, turn, next: turn.team.length ? { n: turn.from, team: turn.team.map((h) => ({ id: h.id, cost: h.cost })) } : null } } : g)) });
      }
      return turn;
    },
    [client, seasonId, couchId, leagueId, player]
  );
}
export type CapMove = { buy: string } | { out: string } | { fill: true } | { back: number };

/** After somebody's replaced: your turn, the game (whoever came in plays where the other one did), Home's moves and the list read again. */
export function useAfterReplace() {
  const client = useQueryClient();
  return useCallback(
    () => Promise.all([["new-design", "waivers"], HOME_KEY, ["new-design", "games"], ["new-design", "game"], ["new-design", "matchups"], ["new-design", "replacements"], ["new-design", "bs2"], ["new-design", "board"]].map((queryKey) => client.invalidateQueries({ queryKey }))),
    [client]
  );
}

/** "If you like" on a show (GET /api/seasons/[id]/likes): this week's trivia and the next episode's calls, where there's one of yours to do. */
export function useLikes(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "likes", seasonId, couchId],
    queryFn: () => get<{ likes: Like[] }>(seasonUrl(seasonId, "/likes", couchQuery(couchId))),
    staleTime: 60_000,
    enabled,
  });
}

export const likesApi = {
  /** One put away for its round or its episode, on every phone of yours, or brought back. */
  away: (seasonId: string, what: string, on: boolean) => post<{ ok: true }>(seasonUrl(seasonId, "/likes", {}), { what, on }),
};

// ---- the drafts (step 7): the draft room and the blind draft ----

/** How often the open draft room asks again: every 4 s while a turn-based draft is live, 15 s while one waits to start
 *  or people lock in, never once every draft here is done (docs/HOSTING.md). */
export function draftPoll(d: SeasonDraft | undefined): number | false {
  if (!d) return false;
  if (d.games.some((g) => g.kind === "snake" && g.phase === "live")) return 4_000;
  return d.games.some((g) => g.phase !== "done") ? 15_000 : false;
}

/**
 * The drafts on a show (GET /api/seasons/[id]/draft): each game of yours with a draft, as far as you've seen. `poll`: the
 * open room asks again (draftPoll) with the version it has, and an unchanged draft keeps what's here.
 */
export function useSeasonDraft(seasonId: string, couchId: string | null, opts: { poll?: boolean; enabled?: boolean } = {}) {
  const client = useQueryClient();
  const key = ["new-design", "draft", seasonId, couchId] as const;
  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<SeasonDraft> => {
      const have = client.getQueryData<SeasonDraft>(key);
      const q = new URLSearchParams();
      if (couchId) q.set("couch", couchId);
      if (have && opts.poll) q.set("v", have.v);
      const body = await get<SeasonDraft | { unchanged: true; v: string }>(`/api/seasons/${seasonId}/draft${q.size ? `?${q}` : ""}`);
      return "unchanged" in body && have ? have : (body as SeasonDraft);
    },
    enabled: opts.enabled ?? true,
    staleTime: 3_000,
    refetchInterval: opts.poll ? (q) => draftPoll(q.state.data) : false,
    refetchIntervalInBackground: false,
  });
}

export type DraftAction =
  | { action: "pick"; castawayId: string; n: number }
  | { action: "lock"; playerId: string; castawayIds: string[]; at?: number }
  | { action: "unlock"; playerId: string }
  | { action: "bid"; playerId: string; bids: { castawayId: string; bid: number; place?: number }[] }
  | { action: "unbid"; playerId: string }
  | { action: "queue"; castawayIds: string[] }
  | { action: "start" }
  | { action: "order"; order: string[] }
  | { action: "settings"; timer?: number; away?: "wait" | "queue"; scheduledAt?: string | null }
  | { action: "undoLast" }
  | { action: "nudge"; n: number }
  | { action: "expire"; n: number };

/** A draft write (POST .../draft): answers its line's batch in Recent changes when it made one (the toast's Undo). */
export const draftAct = (seasonId: string, leagueId: string, body: DraftAction) =>
  post<{ ok: true; batch?: string | null; pushed?: boolean; picked?: boolean; queue?: string[] }>(`/api/seasons/${seasonId}/draft`, { leagueId, ...body });

const bsKey = (page: string, seasonId: string, couchId: string | null) => ["new-design", "bs2", page, seasonId, couchId] as const;

function useBs<T>(page: string, seasonId: string, couchId: string | null, enabled = true, every?: (d: T) => number | false) {
  return useQuery({
    queryKey: bsKey(page, seasonId, couchId),
    queryFn: () => get<T>(seasonUrl(seasonId, `/backstage/${page}`, { couch: couchId ?? "" })),
    enabled: !!couchId && enabled,
    ...(every ? { refetchInterval: (q: { state: { data?: unknown } }) => (q.state.data ? every(q.state.data as T) : false) } : {}),
    staleTime: 30_000,
    retry: (n, e) => (e as { status?: number }).status !== 403 && n < 2,
  });
}

export const useWaiversAdmin = (seasonId: string, couchId: string | null) => useBs<{ games: WaiverAdminGame[] }>("waivers", seasonId, couchId);
export const useGameSettings = (seasonId: string, couchId: string | null, enabled = true) => useBs<{ games: GameSettings[] }>("games", seasonId, couchId, enabled);
/** Read again while a moment added here is being checked (own-looks.ts), so what the check says lands on it. */
export const useScoringRules = (seasonId: string, couchId: string | null) =>
  useBs<ScoringRules>("rules", seasonId, couchId, true, (d) => (d.ours.own.some((m) => m.ai?.check === "checking") ? 8000 : false));

/** One game's settings, whole (game-board.ts). Its key's own: a save sets it from its answer (manage/use-board.ts). */
export const boardKey = (seasonId: string, couchId: string | null, leagueId: string | null) => ["new-design", "board", seasonId, couchId, leagueId];
export function useGameBoard(seasonId: string, couchId: string | null, leagueId: string | null, enabled = true) {
  return useQuery({
    queryKey: boardKey(seasonId, couchId, leagueId),
    queryFn: () => get<GameBoard>(seasonUrl(seasonId, "/backstage/game", { couch: couchId!, game: leagueId! })),
    enabled: enabled && !!couchId && !!leagueId,
    staleTime: 15_000,
    retry: (n, e) => n < 2 && (e as { status?: number }).status !== 404,
  });
}

/** `keepalive`: the write outlives the page (a reload, the app swiped away), for an answer the screen shows before it's saved
 *  (BACKLOG 111: Not yet said, then the app closed at once). Only for small bodies: the browser caps keepalive at 64 KB. */
async function sendJson<T>(url: string, method: "PUT" | "PATCH" | "POST", body: unknown, opts?: { keepalive?: boolean }): Promise<T> {
  const res = await ask(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: opts?.keepalive });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || `Couldn't save (${res.status})`), { status: res.status });
  return out as T;
}

/** Backstage II's writes: each answers its batch in Recent changes, for the toast's Undo (null: nothing changed). */
export const gameAdmin = {
  waivers: <T = { batch: string | null }>(seasonId: string, couchId: string, leagueId: string, body: WaiverAction) =>
    sendJson<T>(seasonUrl(seasonId, "/backstage/waivers", { couch: couchId }), "POST", { leagueId, ...body }),
  /** What was tapped in one sheet of a game's settings (game-board.ts saveBoard): the page as it is now, and what its Undo takes back. `batch`: the sheet's own, the same each time it sends. */
  board: (seasonId: string, couchId: string, leagueId: string, taps: Tap[], batch: string, keepalive = false) =>
    sendJson<{ board: GameBoard; batch: string | null }>(seasonUrl(seasonId, "/backstage/game", { couch: couchId, game: leagueId }), "PATCH", { taps, batch }, { keepalive }),
  /** What a game does when the show springs a new moment mid-season (settings Round 3b, A17). */
  newMoments: (seasonId: string, couchId: string, leagueId: string, rule: "start" | "next" | "vote") =>
    sendJson<{ batch: string | null }>(seasonUrl(seasonId, "/backstage/games", { couch: couchId }), "PATCH", { leagueId, newMoments: rule }),
  /** Lock it down (step 15 part 4): competitive mode for every game you run here, one batch. */
  lockDown: (seasonId: string, couchId: string, on: boolean) =>
    sendJson<{ batch: string | null; games: number }>(seasonUrl(seasonId, "/backstage/games", { couch: couchId }), "PATCH", { lockDown: on }),
  role: (seasonId: string, couchId: string, userId: string, role: LeagueRole, leagueIds?: string[]) =>
    sendJson<{ batch: string; games: number }>(seasonUrl(seasonId, `/backstage/members/${encodeURIComponent(userId)}`, { couch: couchId }), "PUT", { role, leagueIds }),
  /** `couchId`: null, out of a game you're a guest in (`league`, which one). */
  leave: (seasonId: string, couchId: string | null, preview = false, league?: string) =>
    sendJson<OutPreview & { batch: string | null }>(seasonUrl(seasonId, "/leave", { ...(couchId ? { couch: couchId } : {}), ...(league ? { league } : {}) }), "POST", { preview }),
  /** A game's computer players (computer-players.ts): add one, set one's level, take one or all of them out. */
  bots: (seasonId: string, couchId: string, leagueId: string, body: { action: "add"; level: BotLevel } | { action: "level"; playerId: string; level: BotLevel } | { action: "remove"; playerId?: string; all?: true }) =>
    sendJson<{ names: string[]; batch: string }>(seasonUrl(seasonId, "/backstage/computer", { couch: couchId }), "POST", { leagueId, ...body }),
};

// ---- Make it ours (step 6b part 3): Scoring rules' writes, each a Commissioner's, `preview` first where standings can move ----

const rulesUrl = (seasonId: string, couchId: string) => seasonUrl(seasonId, "/backstage/rules", { couch: couchId });
type Moved = { lines: PreviewLine[] };
type Batch = { batch: string | null };
export const ourRules = {
  make: (seasonId: string, couchId: string) => post<{ batch: string; games: number }>(rulesUrl(seasonId, couchId), { action: "ours" }),
  followPreview: (seasonId: string, couchId: string) => post<Moved & { off: number; own: number }>(rulesUrl(seasonId, couchId), { action: "follow", preview: true }),
  follow: (seasonId: string, couchId: string) => post<Batch>(rulesUrl(seasonId, couchId), { action: "follow" }),
  counts: (seasonId: string, couchId: string, off: string[], preview = false) => post<Moved & Batch>(rulesUrl(seasonId, couchId), { action: "counts", off, preview }),
  add: (seasonId: string, couchId: string, add: { label: string; counted: "yesNo" | "eachTime"; points: number }) => post<Batch & { looks?: boolean }>(rulesUrl(seasonId, couchId), { action: "moment", add }),
  /** One the couch answered alone, handed to our AI; one in the words our check gave for it. */
  look: (seasonId: string, couchId: string, id: string) => post<Batch>(rulesUrl(seasonId, couchId), { action: "moment", look: id }),
  better: (seasonId: string, couchId: string, id: string) => post<Batch>(rulesUrl(seasonId, couchId), { action: "moment", better: id }),
  remove: (seasonId: string, couchId: string, id: string, preview = false) => post<Moved & Batch>(rulesUrl(seasonId, couchId), { action: "moment", remove: id, preview }),
  update: (seasonId: string, couchId: string, edit: string, take: boolean, preview = false) => post<Moved & Batch>(rulesUrl(seasonId, couchId), { action: "update", edit, take, preview }),
};

// ---- What scores on the couch's own copy (docs/PLAN-rulebook-research.md, stage two; src/lib/server/our-scores.ts) ----
import type { OurScores } from "@/lib/server/our-scores";
export type { OurScores };
export type { RulebookAnswerCard } from "@/lib/server/desk-rulebooks";
const scoresUrl = (seasonId: string, couchId: string) => seasonUrl(seasonId, "/backstage/rules/scores", { couch: couchId });
export const ourScores = {
  prompt: (seasonId: string, couchId: string) => get<{ prompt: string | null; task: string }>(seasonUrl(seasonId, "/backstage/rules/scores", { couch: couchId, prompt: "1" })),
  ask: (seasonId: string, couchId: string) => post<{ text: string; waits: string | null }>(scoresUrl(seasonId, couchId), { action: "ask" }),
  paste: (seasonId: string, couchId: string, answer: string) => post<OurScores>(scoresUrl(seasonId, couchId), { action: "paste", answer }),
  settle: (seasonId: string, couchId: string, answer: string, accept: Record<string, number>, declined: string[], preview = false) =>
    post<Moved & Batch & { saved?: number; declined?: number }>(scoresUrl(seasonId, couchId), { action: "settle", answer, accept, declined, preview }),
  putAway: (seasonId: string, couchId: string, answer: string) => post<OurScores>(scoresUrl(seasonId, couchId), { action: "putAway", answer }),
};
/** Polls (every 4 s) while our bot is asking, so the answer lands in the open sheet. */
export function useOurScores(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "our-scores", seasonId, couchId],
    queryFn: () => get<OurScores>(scoresUrl(seasonId, couchId!)),
    enabled: !!couchId && enabled,
    staleTime: 15_000,
    refetchInterval: (q) => (q.state.data?.asking ? 4000 : false),
    retry: (n, e) => (e as { status?: number }).status !== 403 && n < 2,
  });
}

/** The couch's own moments in an episode you've seen, with your answer and what's settled (none: the couch has none). */
export function useCouchMoments(seasonId: string, couchId: string | null, episode: number, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "couch-moments", seasonId, couchId, episode],
    queryFn: () => get<CouchMoments>(seasonUrl(seasonId, `/couch-moments/${episode}`, { couch: couchId ?? "" })),
    enabled: !!couchId && enabled,
    staleTime: 30_000,
    retry: (n, e) => (e as { status?: number }).status !== 403 && n < 2,
  });
}

export const answerCouchMoment = (seasonId: string, couchId: string, episode: number, moment: string, picks: { name: string; times?: number }[]) =>
  post<CouchMoments>(seasonUrl(seasonId, `/couch-moments/${episode}`, { couch: couchId }), { moment, picks });

// ---- something the rulebook doesn't have (step 6c part 2): on an episode's page, once you've seen it ----

/** Polls (every 4 s) only while our bot is working out what to add: the card says when it's in. */
export function useShowChange(seasonId: string, couchId: string | null, episode: number, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "show-change", seasonId, couchId, episode],
    queryFn: () => get<{ change: ShowChange | null }>(seasonUrl(seasonId, `/show-changes/${episode}`, { couch: couchId ?? "" })),
    enabled: !!couchId && enabled,
    staleTime: 30_000,
    refetchInterval: (q) => (q.state.data?.change?.status === "checking" ? 4000 : false),
    retry: (n, e) => (e as { status?: number }).status !== 403 && n < 2,
  });
}

export const answerShowChange = (seasonId: string, couchId: string, episode: number, isNew: boolean) =>
  post<{ change: ShowChange | null }>(seasonUrl(seasonId, `/show-changes/${episode}`, { couch: couchId }), { isNew });

// ---- which couch you're looking at: one hub shows one couch at a time (site-mock-decisions) ----
// Kept for your account since settings Round 2 (C25: user_settings.hub_couch, the home read's user.hubCouch), so a new phone opens on
// it; the phone keeps its own copy too. A couch picked on this visit wins until the home is read again; a stale id falls back.

const COUCH_KEY = "gys.couch";
const couchListeners = new Set<() => void>();

function readCouch(): string | null {
  try {
    const kept = localStorage.getItem(COUCH_KEY);
    // ("1" is no couch: for a week of December the rooms' "is there a couch" was kept under this name too, lobbies.ts.)
    return kept === "1" ? null : kept;
  } catch {
    return null;
  }
}

let pickedThisVisit = false;

export function setCouch(id: string) {
  try {
    localStorage.setItem(COUCH_KEY, id);
  } catch {
    /* not remembered: the first couch it is */
  }
  pickedThisVisit = true;
  // For your account too (best effort: refused while acting as someone, and a phone offline keeps its own).
  void fetch("/api/me/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ hubCouch: id }) }).catch(() => {});
  couchListeners.forEach((l) => l());
}

function useStoredCouch(): string | null {
  return useSyncExternalStore(
    (l) => {
      couchListeners.add(l);
      return () => couchListeners.delete(l);
    },
    readCouch,
    () => null
  );
}

/**
 * The couch's reads started with /api/me/home rather than after it (the hub's speed pass, 2026-12-13): this phone's couch is known
 * before the home is in, and almost always the one Home opens on. While the home is still coming, its hub, On now and your sports games are
 * asked for at once, under the keys the page's parts read, so they wait on one round trip, not two (your teams come with the home read:
 * readHome). Once the home is in, nothing.
 */
export function useEarlyCouchReads(home: Home | undefined) {
  const stored = useStoredCouch();
  const early = home ? null : stored;
  useCouchHub(early);
  useOnNow(early);
  // Not your sports games, where this phone knows nothing of yours is a sport (the last home's `sports`, kept as a hint).
  useMySportsGames(!!early && sportsHint() !== false);
  const sports = home?.sports;
  useEffect(() => {
    if (sports === undefined) return;
    try {
      localStorage.setItem(SPORTS_HINT, sports ? "1" : "0");
    } catch {
      // storage off: no hint, the reads are asked
    }
  }, [sports]);
}

const SPORTS_HINT = "gys.sports";
/** What the last home said of `sports` on this phone: false when nothing of yours is a sport, null when unknown. */
export function sportsHint(): boolean | null {
  try {
    const v = typeof localStorage === "undefined" ? null : localStorage.getItem(SPORTS_HINT);
    return v === "0" ? false : v === "1" ? true : null;
  } catch {
    return null;
  }
}

/** The couch with the most going on: the most games, then the most people. */
function busiest(couches: Couch[]): Couch | null {
  return [...couches].sort((a, b) => b.games.length - a.games.length || b.members.length - a.members.length)[0] ?? null;
}

/** The couch the hub shows: the one picked on this visit, else your account's, else this phone's, else the busiest. */
export function useCurrentCouch(home: Home | undefined): Couch | null {
  const stored = useStoredCouch();
  if (!home?.couches.length) return null;
  const want = pickedThisVisit ? stored : (home.user.hubCouch ?? stored);
  return home.couches.find((c) => c.id === want) ?? home.couches.find((c) => c.id === stored) ?? busiest(home.couches);
}

/** The couch a show space opens with: the current couch if it plays this show, else one that does. */
export function useCouchForSeason(home: Home | undefined, seasonId: string): Couch | null {
  const current = useCurrentCouch(home);
  if (!home) return null;
  const playing = home.couches.filter((c) => c.games.some((g) => g.seasonId === seasonId));
  if (current && playing.includes(current)) return current;
  return busiest(playing) ?? current;
}

// ---- couches and joining their games (step 9; couch-joins.ts). Read when a sheet or page opens; nothing polls. ----

const couchKey = (couchId: string | null, ...rest: unknown[]) => ["new-design", "couch", couchId, ...rest];

/** Your invite code for a couch (made the first time). */
export function useInviteCode(couchId: string | null, enabled = true) {
  return useQuery({ queryKey: couchKey(couchId, "invite"), queryFn: () => get<{ code: string }>(`/api/couches/${couchId}/invite`), enabled: !!couchId && enabled, staleTime: Infinity });
}

/** Your link for one game on a couch, which leads to it alone (made the first time; docs/PLAN-ways-in.md). */
export function useGameCode(couchId: string | null, leagueId: string | null, enabled = true) {
  return useQuery({
    queryKey: couchKey(couchId, "game-code", leagueId),
    queryFn: () => get<{ code: string }>(`/api/couches/${couchId}/games/${leagueId}/invite`),
    enabled: !!couchId && !!leagueId && enabled,
    staleTime: Infinity,
  });
}

/** What an invite code opens on: the couch, then its games and who may join each; or, by a game's own link (`just`), that game. Signed out too. */
export function useInvite(code: string, just: boolean) {
  return useQuery({ queryKey: ["new-design", "invite", code], queryFn: () => get<CouchInvite>(`/api/${just ? "games" : "couches"}/invite/${encodeURIComponent(code)}`), retry: false });
}

/** Every game on a couch and who may join it. Calls (Make a game step 5) are moments of a game's watch along, not games: left out
 *  unless `o.calls` (the call's card, the game's Calls row, a call's page: BACKLOG 308). */
export function useCouchGames(couchId: string | null, enabled = true, o: { calls?: boolean } = {}) {
  const calls = !!o.calls;
  return useQuery({
    queryKey: couchKey(couchId, "games"),
    queryFn: () => get<{ seasons: CouchSeason[]; games: JoinGame[] }>(`/api/couches/${couchId}/games`),
    enabled: !!couchId && enabled,
    staleTime: 60_000,
    select: useCallback(
      (d: { seasons: CouchSeason[]; games: JoinGame[] }) =>
        calls ? d : { seasons: d.seasons.map((x) => ({ ...x, games: x.games.filter((g) => g.call === undefined) })).filter((x) => x.games.length > 0), games: d.games.filter((g) => g.call === undefined) },
      [calls]
    ),
  });
}

/** What leaving somebody with just their games would leave them, for whoever started the couch: read as their sheet opens. */
export function useJustGames(couchId: string | null, userId: string | null) {
  return useQuery({
    queryKey: couchKey(couchId, "just-games", userId),
    queryFn: () => get<JustGames>(`/api/couches/${couchId}/people/${encodeURIComponent(userId ?? "")}`),
    enabled: !!couchId && !!userId,
  });
}
/** After it's done, or undone: everything the couch is read by again, and not this of somebody who mayn't be on it. */
export function useAfterJustGames(couchId: string, userId: string) {
  const qc = useQueryClient();
  const after = useAfterCouch();
  return useCallback(() => {
    qc.removeQueries({ queryKey: couchKey(couchId, "just-games", userId) });
    return after();
  }, [qc, after, couchId, userId]);
}

/** How you've come to a game: from the couch it's on (its id), or by the game's own link (docs/PLAN-ways-in.md), whose code is all it asks. */
export type Door = string | { code: string };
/** Joining, asking and taking back an ask are one address a door. */
const atDoor = <T,>(door: Door, leagueId: string, body: Record<string, unknown>) =>
  typeof door === "string" ? post<T>(`/api/couches/${door}/games/${leagueId}`, body) : post<T>("/api/games/join", { code: door.code, ...body });

/** Before joining an underway game: where you can start, and (once a start's chosen) the castaways for your team. */
export function useJoinOptions(door: Door | null, leagueId: string | null, start: number | null) {
  const from = start ? `start=${start}` : "";
  return useQuery({
    queryKey: couchKey(typeof door === "object" ? (door && `link:${door.code}`) : door, "join", leagueId, start),
    queryFn: () => get<JoinOptions>(typeof door === "string" ? `/api/couches/${door}/games/${leagueId}${from && `?${from}`}` : `/api/games/join?code=${door!.code}${from && `&${from}`}`),
    enabled: !!door && !!leagueId,
    placeholderData: keepPreviousData,
  });
}

export const couches = {
  start: (name: string) => post<{ id: string; name: string; code: string }>("/api/couches", { name }),
  join: (code: string) => post<{ couchId: string; name: string; already: boolean }>("/api/couches/join", { code }),
  leave: (couchId: string, preview = false) => post<LeaveCouch>(`/api/couches/${couchId}/leave`, { preview }),
  /** Whoever started it leaves somebody with just the games they play on it (couch/just-this-game.tsx), and its Undo. */
  justGames: (couchId: string, userId: string) => post<{ id: string; name: string }>(`/api/couches/${couchId}/people/${encodeURIComponent(userId)}`, { action: "justGames" }),
  backOn: (couchId: string, userId: string, id: string) => post<{ ok: true }>(`/api/couches/${couchId}/people/${encodeURIComponent(userId)}`, { action: "undo", id }),
  joinGame: (door: Door, leagueId: string, body: { start?: number | null; team?: string[] }) =>
    atDoor<{ leagueId: string; seasonId: string | null; start: number | null; catchingUp: boolean }>(door, leagueId, { action: "join", ...body }),
  ask: (door: Door, leagueId: string) => atDoor<{ asked: true }>(door, leagueId, { action: "ask" }),
  /** Whether whoever's signed in can come into a game by its own link: a 403 while early access hasn't let them in, where links don't. */
  mayJoin: (code: string) => get<JoinOptions>(`/api/games/join?code=${code}`),
  /** Into a game by its link with only a name: an account of its own on this phone, signed in by the answer. */
  joinByName: (code: string, who: { name: string; face?: string; colour?: string }) => post<{ leagueId: string; seasonId: string | null }>("/api/games/join", { code, action: "name", ...who }),
  withdraw: (door: Door, leagueId: string) => atDoor<{ asked: false }>(door, leagueId, { action: "withdraw" }),
  answer: (couchId: string, requestId: string, letIn: boolean) => post<{ ok: true }>(`/api/couches/${couchId}/requests/${requestId}`, { letIn }),
  /** Catching up: reveal the next episode of your own season in a game you joined late. */
  /** `episode`: the one on the button, so linked games that move together never go past it. */
  catchUp: (seasonId: string, couchId: string | null, leagueId: string, episode: number) => post<CatchUpReveal>(`/api/seasons/${seasonId}/catchup`, { leagueId, couch: couchId, episode }),
  /** The own-pace Reveal's one write: `episode` in every game at once (season-episodes.ts catchUpRevealMany). */
  catchUpAll: (seasonId: string, couchId: string | null, leagueIds: string[], episode: number) => post<CatchUpMany>(`/api/seasons/${seasonId}/catchup`, { leagueIds, couch: couchId, episode }),
  /** Whoever started a couch renames it or hands it on (step 15 part 1). */
  rename: (couchId: string, name: string) => post<{ name: string }>(`/api/couches/${couchId}`, { action: "rename", name }),
  handOn: (couchId: string, to: string) => post<{ owner: string }>(`/api/couches/${couchId}`, { action: "handOn", to }),
  /** A new invite code: yours is retired and stops working. */
  newCode: (couchId: string) => post<{ code: string }>(`/api/couches/${couchId}/invite`),
};

// ---- your profile and settings (step 15 part 1; profile.ts). Read when Settings, the profile sheet or an Ask an AI sheet
// first opens; nothing polls. A face is a person's colour and picture, which come with the home read (usePerson). ----

const PROFILE_KEY = ["new-design", "profile"] as const;

export function useProfile(enabled = true) {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: () => get<Profile>("/api/me/profile"), enabled, staleTime: 5 * 60_000 });
}

// ---- a league's art (docs/design-round/league-art-spec.md; src/lib/sports/league-art.ts artInUse; /api/me/league-art) ----

const leagueArtKey = (couchId: string | null) => ["new-design", "league-art", couchId ?? "none"] as const;

/** Your choices, your pictures and the couch's art (the couch you name: the hub's). Every band and the league's bar read it. */
export function useLeagueArt(couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: leagueArtKey(couchId),
    queryFn: () => get<LeagueArtState>(`/api/me/league-art${couchId ? `?couch=${couchId}` : ""}`),
    staleTime: 5 * 60_000,
    enabled,
  });
}

/**
 * Change a league's art: choose one (an art's id, "upload" for your picture, or null for none: the couch's), upload your own picture
 * (it becomes your choice), or take your picture away. A choice shows at once (the state every band reads changes before the save),
 * then the answer; a refusal puts the one before back and throws. Nothing else is read again: art changes nothing but itself.
 */
export function useLeagueArtActions(couchId: string | null) {
  const qc = useQueryClient();
  return useMemo(() => {
    const key = leagueArtKey(couchId);
    const q = (league?: string) => `/api/me/league-art?${[league ? `league=${encodeURIComponent(league)}` : null, couchId ? `couch=${couchId}` : null].filter(Boolean).join("&")}`;
    const landed = (s: LeagueArtState) => {
      qc.setQueryData(key, s);
      // Another couch's read (a second couch) has your choices too.
      void qc.invalidateQueries({ queryKey: ["new-design", "league-art"], predicate: (x) => x.queryKey[2] !== (couchId ?? "none") });
      return s;
    };
    const send = async (url: string, init: RequestInit) => {
      const res = await fetch(url, init);
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(out.error || `Couldn't save (${res.status})`), { status: res.status });
      return landed(out as LeagueArtState);
    };
    return {
      choose: async (league: string, art: string | null) => {
        const before = qc.getQueryData<LeagueArtState>(key);
        if (before) {
          const mine = { ...before.mine };
          if (art) mine[league] = art;
          else delete mine[league];
          qc.setQueryData<LeagueArtState>(key, { ...before, mine });
        }
        try {
          return landed(await sendJson<LeagueArtState>(q(), "PUT", { league, art }));
        } catch (e) {
          if (before) qc.setQueryData(key, before);
          throw e;
        }
      },
      /** Your picture, already made 1280 by 720 in the browser. */
      upload: (league: string, picture: Blob) => send(q(league), { method: "PUT", headers: { "content-type": picture.type }, body: picture }),
      remove: (league: string) => send(q(league), { method: "DELETE" }),
    };
  }, [qc, couchId]);
}

/** A face as the home read has it: you, someone on one of your couches, or someone in a game with you. Only watches the home that's been read. Before it's in,
 *  yours as the signed-in layout read it (release 1.3: never the face your id makes while your own choice is on its way). */
export function usePerson(userId: string): PersonFace | null {
  const me = useMeMaybe();
  const { data } = useQuery({ queryKey: HOME_KEY, queryFn: () => get<Home>(homeUrl()), enabled: false, select: (h: Home) => faceIn(h, userId) });
  if (data === undefined && me?.face && me.id === userId) return { userId, name: me.name, ...me.face };
  return data ?? null;
}

/** Whether the faces' read (the home read) is in, so a face not in it is a stranger's, not one still on its way (release 1.3: until
 *  then a face that isn't known draws a quiet tile, never a guess: ui/bars.tsx Avatar, show/people-look.tsx). */
export function useFacesRead(): boolean {
  const { data } = useQuery({ queryKey: HOME_KEY, queryFn: () => get<Home>(homeUrl()), enabled: false, select: () => true });
  return data === true;
}

/** Everyone's face the home read has (you, everyone on your couches, and whoever's in a game with you), by user id, without reading it: one colour each on the
 *  league page (show/people-look.tsx). Before it's in, yours alone, as the signed-in layout read it. */
export function useFaces(): Map<string, HomeFace> {
  const me = useMeMaybe();
  const { data } = useQuery({ queryKey: HOME_KEY, queryFn: () => get<Home>(homeUrl()), enabled: false, select: facesOf });
  const mine = me?.face ?? null;
  const early = useMemo(() => (me && mine ? new Map<string, HomeFace>([[me.id, mine]]) : NO_FACES), [me, mine]);
  return data ?? early;
}
/** `face` and `colour`: as drawn ("own:<code>" or "initial"; a PALETTE hex), resolved across your couches: facesOf. */
type HomeFace = { colour: string | null; picture: number | null; face: string | null };
const NO_FACES = new Map<string, HomeFace>();
// Each one's face as drawn (lib/faces.ts resolveFaces, across everyone near you; the server's
// own-face and profile reads resolve the same people the same way), kept per home read.
const DRAWN = new WeakMap<Home, Map<string, HomeFace>>();
function facesOf(h: Home): Map<string, HomeFace> {
  const kept = DRAWN.get(h);
  if (kept) return kept;
  const m = new Map<string, HomeFace>();
  m.set(h.user.id, { colour: h.user.colour ?? null, picture: h.user.picture ?? null, face: h.user.face ?? null });
  for (const c of h.couches) for (const x of c.members) if (!m.has(x.userId)) m.set(x.userId, { colour: x.colour ?? null, picture: x.picture ?? null, face: x.face ?? null });
  const own = [...m].map(([id, f]) => ({ id, face: f.face, colour: f.colour }));
  for (const x of h.mates ?? []) if (!m.has(x.userId)) m.set(x.userId, { colour: x.colour, picture: null, face: x.face });
  const mates = (h.mates ?? []).map((x) => ({ id: x.userId, face: x.face, colour: x.colour }));
  const [drawn, colours] = [resolveNear(own, mates), resolveColours(own, mates)];
  for (const [id, f] of m) Object.assign(f, { face: drawn.get(id) ?? f.face, colour: colours.get(id) ?? f.colour });
  DRAWN.set(h, m);
  return m;
}

function faceIn(h: Home, userId: string): PersonFace | null {
  const { face = null, colour = null } = facesOf(h).get(userId) ?? {};
  if (h.user.id === userId) return { userId, name: h.user.name, colour, picture: h.user.picture ?? null, face };
  for (const c of h.couches) {
    const m = c.members.find((x) => x.userId === userId);
    if (m) return { userId, name: m.name, colour, picture: m.picture ?? null, face };
  }
  const mate = h.mates?.find((x) => x.userId === userId);
  return mate ? { userId, name: mate.name, colour, picture: null, face } : null;
}

export const profileApi = {
  /** Any of your name, colour, AI, spoiler setting, a notification moment, or What your couch sees; answers the profile
   *  as it now is. */
  save: (body: {
    name?: string;
    /** With a name: what you'd sign in as (way-in.ts usernamesFor); somebody else's already is a 409. */
    username?: string;
    colour?: string | null;
    face?: string | null;
    hideScores?: boolean;
    hideSportsScores?: boolean;
    redditSwearing?: boolean;
    redditNamesHidden?: boolean;
    fillsSeats?: boolean;
    notify?: { moment: MomentId; on: boolean } | { chat: ChatMode } | { pause: boolean };
    sharing?: { preset: SharePreset } | Partial<Sharing>;
  }) => sendJson<Profile>("/api/me/profile", "PUT", body),
  /** Your picture, already made small (256 by 256). Answers its version. */
  picture: async (image: Blob): Promise<{ picture: number }> => {
    const res = await fetch("/api/me/picture", { method: "PUT", headers: { "content-type": image.type }, body: image });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `Couldn't save (${res.status})`), { status: res.status });
    return out;
  },
};

/**
 * After a profile change: the profile as answered, and everything else read again in the background (your face and name on the
 * home; your seats' names everywhere; with Hide scores, what the guard lets out). Not waited on: the toast says it's saved at once.
 */
export function useAfterProfile() {
  const qc = useQueryClient();
  return useCallback(
    async (profile?: Profile) => {
      if (profile) qc.setQueryData(PROFILE_KEY, profile);
      void qc.invalidateQueries({ queryKey: ["new-design"], predicate: (q) => !(profile && q.queryKey[1] === "profile") });
    },
    [qc]
  );
}

/** After joining or leaving a couch or a game: everything the new design reads moves on. */
export const useAfterCouch = useAfterReveal;

// ---- notifications (step 15 part 2; notify-prefs.ts): the bell, read when it opens (its count rides on the home read, never
// polled), and a show's own switches, read when its sheet opens ----

export type { Note, ShowNotify } from "@/lib/server/notify-prefs";

export function useNotes(enabled: boolean) {
  return useQuery({ queryKey: ["new-design", "notes"], queryFn: () => get<{ notes: Note[]; readAt: string | null; asOf?: string }>("/api/me/notifications"), enabled, staleTime: 0 });
}

export function useShowNotify(seasonId: string, enabled: boolean) {
  return useQuery({ queryKey: ["new-design", "show-notify", seasonId], queryFn: () => get<ShowNotify>(`/api/seasons/${seasonId}/notifications`), enabled, staleTime: 30_000 });
}

export const notesApi = {
  /** You've looked, as far as the list you looked at (`asOf`): the bell's count starts again. */
  read: (asOf?: string) => post<{ ok: true }>("/api/me/notifications", { read: true, asOf }),
  /** One of a show's moments on or off for that show alone. */
  show: (seasonId: string, moment: MomentId, on: boolean) => sendJson<ShowNotify>(`/api/seasons/${seasonId}/notifications`, "PUT", { moment, on }),
};

/** After looking at the bell: its count on the home read is what's left (the home reads again in the background). */
export function useAfterNotesRead() {
  const qc = useQueryClient();
  return useCallback(
    (left = 0) => {
      qc.setQueryData<Home>(HOME_KEY, (h) => (h ? { ...h, notes: { unread: left } } : h));
    },
    [qc]
  );
}

// ---- the way in (step 9 part 2; way-in.ts): first run's catalog, open signed out, and saving its shows ----

export type { CatalogSeason } from "@/lib/server/way-in";

/** Every season first run can pick: on now or coming up first (the wall), then the rest (found by searching). */
/** `enabled`: false until it's needed (Add a show reads it only once it opens: step 11, from Noticed). */
export function useCatalog(enabled = true) {
  return useQuery({ queryKey: ["new-design", "catalog"], queryFn: () => get<{ seasons: CatalogSeason[] }>("/api/catalog"), staleTime: 300_000, enabled });
}

/** First run's shows for the account just made (or signed into), and the new design as the one it opens on. A show from the
 *  TV listings, or one added by name (step 10), is made if it has to be. */
export const saveFirstRun = (follows: FirstRunFollow[], teams: { league: string; team?: string }[] = []) => post<{ saved: number }>("/api/me/first-run", { follows, teams });
export type FirstRunFollow = ({ seasonId: string } | { listing: number } | { name: string }) & { seenThrough: number };

/** The face and colour a new account was made with, waiting to be let in or not. */
export const saveWho = (me: { face: string; colour: string }) => post<{ saved: number }>("/api/me/first-run", { follows: [], teams: [], ...me });

/** Early access's two questions (src/lib/server/early-access.ts): their answers (null until said) and the shows they follow. */
export function useEarlyAccess(enabled = true) {
  return useQuery({ queryKey: ["new-design", "early-access"], queryFn: () => get<{ answers: EarlyAccessAnswers | null; watching: string[] }>("/api/me/early-access"), enabled });
}
export const saveEarlyAccess = (a: EarlyAccessAnswers) => sendJson<{ answers: EarlyAccessAnswers }>("/api/me/early-access", "PUT", a);

// ---- watching (step 10 part 1; add-show.ts, listings.ts, follows.ts): Add a show, where you are, watch privately. Read when
// a sheet opens; nothing polls. ----

export type { ListingHit } from "@/lib/game/listing";
export type { AddedShow } from "@/lib/server/add-show";
export type { ListingSeason } from "@/lib/server/listings";

/** Shows in the TV listings whose names match (TVmaze, through our edge-cached proxy). */
export function useListingSearch(q: string) {
  const t = q.trim();
  return useQuery({
    queryKey: ["new-design", "listings", t.toLowerCase()],
    queryFn: () => get<{ hits: ListingHit[]; unavailable?: boolean }>(`/api/listings/search?q=${encodeURIComponent(t)}`),
    enabled: t.length >= 2,
    staleTime: 3600_000,
    placeholderData: keepPreviousData,
  });
}

/** One listing's season: what adding it would follow (or `season`, one picked by number), how much of it has aired (for where
 *  you are), and every season it has (the picker). A season just picked keeps the last one's answer in view while it's read. */
export function useListingSeason(tvmazeId: number | null, season: number | null = null) {
  return useQuery({
    queryKey: ["new-design", "listing", tvmazeId, season],
    queryFn: () => get<ListingSeason>(`/api/listings/${tvmazeId}${season != null ? `?season=${season}` : ""}`),
    enabled: tvmazeId != null,
    staleTime: 3600_000,
    placeholderData: keepPreviousData,
  });
}

export const watching = {
  /** Add a show from its listing (its season on now, or `season` by number) or by name, at where you are. */
  add: (body: ({ listing: number; season?: number } | { name: string }) & { seenThrough?: number; live?: boolean; private?: boolean }) => post<AddedShow>("/api/me/shows", body),
  /** Follow (or stop following) a season here, watch it privately, say where you are, answer the nudge, or how it keeps up.
   *  Kept alive past the page: Not yet and Seen it show at once and save behind (BACKLOG 111). */
  follow: (seasonId: string, change: { following?: boolean; private?: boolean; seenThrough?: number; nudgeOff?: boolean; keepUp?: KeepUp; notYet?: number; results?: "wait" | "now" | null; watchOnly?: boolean }) =>
    sendJson<{ seenThrough: number; following: boolean; private: boolean; keepUp: KeepUp; notYet: number | null; results: "wait" | "now" | null }>(`/api/me/follows/${seasonId}`, "PUT", change, { keepalive: true }),
  /** It's out (said-out.ts): your word on an episode nobody has said the hour of, on its day; `out` false takes it back. */
  out: (seasonId: string, episode: number, out: boolean) => post<{ episode: number; out: boolean }>(`/api/seasons/${seasonId}/out`, { episode, out }),
  /** Watch several seasons privately, or openly, in one write (a league's switch: every season of it you're on). */
  hide: (seasons: string[], priv: boolean) => sendJson<{ changed: number }>("/api/me/follows", "PUT", { seasons, private: priv }),
};

export type { KeepUp } from "@/lib/server/keep-up";
export type { RecapState } from "@/lib/server/episode-recaps";
export type { AskedEpisode, ResearchNow, ResultsResearch } from "@/lib/server/research-asks";

/** Fill in what happened (episode-recaps.ts): which aired episodes have no recap, and our bot's ask, read while it's going; and
 *  each episode's results (research-asks.ts), read while they come in one at a time. */
export function useRecaps(seasonId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "recaps", seasonId],
    queryFn: () => get<RecapState>(`/api/seasons/${seasonId}/recaps`),
    enabled: enabled && seasonId != null,
    staleTime: 30_000,
    retry: false,
    // Every 4 s while something's being asked (an answer's progress moves), else 6 s while results are still queued.
    refetchInterval: (q) =>
      q.state.data?.asking || q.state.data?.results?.now ? 4000 : q.state.data?.results?.asked.some((a) => a.status === "waiting" || a.status === "asking") ? 6000 : false,
  });
}

export type { Roster, RosterGroup, StatItem } from "@/lib/server/rosters";

/** A sport's Players tab (rosters.ts): who's playing by team, their stats, and our bot's ask or the stats fill, read while going. */
export function useRoster(seasonId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "roster", seasonId],
    queryFn: () => get<Roster>(`/api/seasons/${seasonId}/roster`),
    enabled: enabled && seasonId != null,
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.asking || q.state.data?.stats.asking ? 4000 : false),
  });
}

export const roster = {
  ask: (seasonId: string) => post<Roster>(`/api/seasons/${seasonId}/roster`, { action: "ask" }),
  paste: (seasonId: string, answer: string) => post<Roster & { filled: number }>(`/api/seasons/${seasonId}/roster`, { answer }),
  prompt: (seasonId: string) => get<{ prompt: string }>(`/api/seasons/${seasonId}/roster?prompt=1`),
};

export type { ScoringMoment, ScoringPage, ScoringSave } from "@/lib/server/maker-scoring";

/** A made game's scoring as its maker changes it (maker-scoring.ts): every moment's points, the questions to score from,
 *  and whether you may change it; null for a show that isn't a made game. */
export function useScoring(seasonId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "scoring", seasonId],
    queryFn: () => get<ScoringPage | null>(`/api/seasons/${seasonId}/scoring`),
    enabled: enabled && seasonId != null,
    staleTime: 30_000,
    retry: false,
  });
}

export const scoring = {
  /** Saved as a fix from the premiere; `ask`: the new moments that need the episodes looked up again. */
  save: (seasonId: string, body: { points?: Record<string, number | { exclusive: number; shared: number }>; add?: { label: string; counted: string; points: number; uses?: string }[]; remove?: string[] }) =>
    post<{ page: ScoringPage; ask: { id: string; label: string }[]; restaged: number[] }>(`/api/seasons/${seasonId}/scoring`, body),
  /** The episodes looked up already, asked about again: for just the new questions, or everything. */
  again: (seasonId: string, again: "missing" | "full") => post<{ page: ScoringPage; asked: number }>(`/api/seasons/${seasonId}/scoring`, { again }),
};

export const recaps = {
  ask: (seasonId: string) => post<RecapState>(`/api/seasons/${seasonId}/recaps`, { action: "ask" }),
  paste: (seasonId: string, answer: string) => post<RecapState & { filled: number }>(`/api/seasons/${seasonId}/recaps`, { answer }),
  prompt: (seasonId: string) => get<{ prompt: string }>(`/api/seasons/${seasonId}/recaps?prompt=1`),
};

// ---- one episode looked up from its show's page (episode-ask.ts; docs/PLAN-diy.md round 1) ----

export type { EpisodeAsk } from "@/lib/server/episode-ask";

const askUrl = (seasonId: string, couchId: string | null, query: Record<string, string> = {}) =>
  `/api/seasons/${seasonId}/ask?${new URLSearchParams({ ...(couchId ? { couch: couchId } : {}), ...query })}`;

/** What an episode has, what an ask would get, and how one is going: read every 4 s while it's out with ChatGPT or our bot. */
export function useEpisodeAsk(seasonId: string | null, couchId: string | null, episode: number, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "episode-ask", seasonId, couchId, episode],
    queryFn: () => get<EpisodeAsk>(askUrl(seasonId!, couchId, { episode: String(episode) })),
    enabled: enabled && seasonId != null,
    staleTime: 0,
    retry: false,
    refetchInterval: (q) => {
      const d = q.state.data;
      return d && ((d.out && !d.out.refused) || d.bot.results || d.bot.recap) ? 4000 : false;
    },
  });
}

export const episodeAsks = {
  link: (seasonId: string, couchId: string | null, episode: number, again: boolean) => post<{ run: string; code: string }>(askUrl(seasonId, couchId), { episode, action: "link", again }),
  bot: (seasonId: string, couchId: string | null, episode: number, again: boolean) => post<EpisodeAsk>(askUrl(seasonId, couchId), { episode, action: "bot", again }),
  paste: (seasonId: string, couchId: string | null, episode: number, text: string) => post<EpisodeAsk>(askUrl(seasonId, couchId), { episode, action: "paste", text }),
  undo: (seasonId: string, couchId: string | null, episode: number, run: string) => post<EpisodeAsk>(askUrl(seasonId, couchId), { episode, action: "undo", run }),
};

// ---- Getting it ready (docs/PLAN-getting-it-ready.md, season-fill.ts): a season's rules, cast and episodes, got by itself ----

export type { FillState } from "@/lib/server/season-fill";

/** A season getting ready: each step, its cast once it's in, each aired episode's tile. Read every 4 s while it's going (only
 *  while the page shows: React Query pauses a hidden tab's). */
export function useFill(seasonId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "fill", seasonId],
    queryFn: () => get<FillState>(`/api/seasons/${seasonId}/fill`),
    enabled: enabled && seasonId != null,
    staleTime: 10_000,
    retry: false,
    refetchInterval: (q) => (q.state.data?.status === "going" ? 4000 : false),
  });
}

export const fill = {
  /** Start it (after Add; the show's page for a season missing its rules or cast). `episodes` false leaves the episodes. */
  start: (seasonId: string, episodes = true) => post<FillState>(`/api/seasons/${seasonId}/fill`, { action: "start", episodes }),
  retry: (seasonId: string) => post<FillState>(`/api/seasons/${seasonId}/fill`, { action: "retry" }),
  /** The page that's open carries on a run that stopped partway. */
  go: (seasonId: string) => post<FillState>(`/api/seasons/${seasonId}/fill`, { action: "go" }),
  /** Copy and paste, the free way: the step it's on as a question, and its answer pasted back. */
  prompt: (seasonId: string) => get<{ prompt: string; task: string; step: "rules" | "cast" | "episodes" }>(`/api/seasons/${seasonId}/fill?prompt=1`),
  paste: (seasonId: string, answer: string) => post<FillState>(`/api/seasons/${seasonId}/fill`, { action: "paste", answer }),
};
export type { StepEpisode } from "@/lib/server/schedule";

/** A season's aired episodes for the where stepper (when each aired; titles as far as you've seen, a sport's always). */
export function useAiredEpisodes(seasonId: string | null) {
  return useQuery({
    queryKey: ["new-design", "aired", seasonId],
    queryFn: () => get<{ episodes: StepEpisode[] }>(`/api/seasons/${seasonId}/aired`),
    enabled: seasonId != null,
    staleTime: 300_000,
  });
}

/** After adding, following or moving where you are: everything moves on (the hub, the show, what you can see). */
export const useAfterWatching = useAfterReveal;

/**
 * I've seen it, on Home (Channels): where you are on a show you only watch moves to episode `n` at once and is saved behind it, with
 * everything read again after. One that doesn't save is put back, and throws. Answers the way back (Undo), which does the same.
 */
export function useStepMark() {
  const client = useQueryClient();
  const after = useAfterWatching();
  return useCallback(
    (seasonId: string, n: number) => {
      const was = client.getQueryData<Home>(HOME_KEY)?.shows.find((s) => s.seasonId === seasonId);
      const put = (x: Partial<HomeShow>) => {
        // A home read on its way already says the mark from before.
        void client.cancelQueries({ queryKey: HOME_KEY });
        client.setQueryData<Home>(HOME_KEY, (h) => (h ? { ...h, shows: h.shows.map((s) => (s.seasonId === seasonId ? { ...s, ...x } : s)) } : h));
      };
      const before: Partial<HomeShow> = { seenThrough: was?.seenThrough ?? n - 1, movedAt: was?.movedAt, finishedAt: was?.finishedAt };
      const now = new Date().toISOString();
      const to: Partial<HomeShow> = { seenThrough: n, movedAt: now, finishedAt: was?.status === "completed" && n >= was.latestAired ? now : was?.finishedAt };
      const move = async (x: Partial<HomeShow>, back: Partial<HomeShow>) => {
        put(x);
        try {
          await watching.follow(seasonId, { seenThrough: x.seenThrough! });
        } catch (e) {
          put(back);
          throw e;
        } finally {
          void after();
        }
      };
      return { saved: move(to, before), back: () => move(before, to) };
    },
    [client, after]
  );
}

// ---- Home's week (step 11; guide.ts): what I've hidden from it. The week itself comes with the home read; nothing polls. ----

/** `trending`: what everybody's watching on the streaming services this week, for a day with little on. `talk`: what was talked about most last night, by its listing and how many comments. */
export interface ListingsWeek {
  listings: WeekListing[];
  trending: TrendingShow[];
  talk?: { tvmazeId: number; comments: number }[];
}

/** The week on TV, for Home's week (step 11 part 2): the same for everyone, kept at the edge an hour, read once a visit. */
export function useListingsWeek() {
  return useQuery({ queryKey: ["new-design", "listings-week"], queryFn: () => get<ListingsWeek>("/api/listings/week"), staleTime: 3600_000 });
}

export const guide = {
  /** Hide a show here (by one of its seasons, or itself) from Home's week, or bring it back. Answers what's hidden now. */
  hide: (show: { seasonId: string } | { showId: string }, hidden: boolean) => post<{ hidden: HiddenShow[] }>("/api/me/guide/hidden", { ...show, hidden }),
  /** The same for a TV listing nobody has made a show of. */
  hideListing: (tvmazeId: number, name: string, hidden: boolean) => post<{ hidden: HiddenShow[] }>("/api/me/guide/hidden", { tvmazeId, name, hidden }),
};

/** The home's hidden list as an answer left it, put in place without reading the home again. */
export function useSetGuideHidden() {
  const client = useQueryClient();
  return useCallback((hidden: HiddenShow[]) => client.setQueryData<Home>(HOME_KEY, (h) => (h ? { ...h, guideHidden: hidden } : h)), [client]);
}

// ---- playing solo (step 9 part 3; solo.ts): a season's public pool and your practice couch. Read when the hub, a show's
// Games tab or the pool's page opens; nothing polls. The pool's pick goes through `moves.pick`, as every Survival Pool's. ----

/** Each of your shows' pool and practice couch (Home's Play on your own, for somebody on no couch). */
export function useSolo(enabled = true) {
  return useQuery({ queryKey: ["new-design", "solo"], queryFn: () => get<{ seasons: SoloSeason[] }>("/api/me/solo"), staleTime: 60_000, enabled });
}

/** A season's public pool for you: can you join, how many are in, and yours (the top ten and you). */
export function usePool(seasonId: string, enabled = true) {
  return useQuery({ queryKey: ["new-design", "pool", seasonId], queryFn: () => get<PoolInfo>(`/api/seasons/${seasonId}/pool`), staleTime: 30_000, enabled });
}

export const solo = {
  join: (seasonId: string) => post<{ leagueId: string; start: number }>(`/api/seasons/${seasonId}/pool`, { action: "join" }),
  /** Yours, just joined: read on its own, so a face tapped before joining can be its first pick (show/solo.tsx). */
  read: (seasonId: string) => getOne<PoolInfo>(`/api/seasons/${seasonId}/pool`),
  leave: (seasonId: string) => post<{ left: true }>(`/api/seasons/${seasonId}/pool`, { action: "leave" }),
  /** Who goes home? for the open episode; null takes it back. */
  call: (seasonId: string, castawayId: string | null) => post<{ call: string | null }>(`/api/seasons/${seasonId}/pool`, { action: "call", castawayId }),
};

/** After joining or leaving a pool, a call, or making a game: everything moves on (the moves, the games). */
export const useAfterSolo = useAfterReveal;

// ---- Make it a game (step 10 part 2a; make-game.ts): a show that isn't a game yet, set up from ChatGPT's answers. Read
// when the page opens; while our bot asks, only a version is polled (every 3 s), and the page reads it whole when it moves. ----

/** Make it a game for this season: who's at it, what's been found, the review. */
export function useMake(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "make", seasonId, couchId],
    queryFn: () => get<MakeState>(seasonUrl(seasonId, "/make", couchId ? { couch: couchId } : {})),
    enabled,
    staleTime: 0,
  });
}

/** While our bot asks: the version (one small row), every 3 s, so the page knows when to read it again. */
export function useMakePoll(seasonId: string, on: boolean) {
  return useQuery({
    queryKey: ["new-design", "make-poll", seasonId],
    queryFn: () => get<{ v: string; asking: boolean; stage: string | null }>(seasonUrl(seasonId, "/make", { poll: "1" })),
    enabled: on,
    refetchInterval: on ? 3000 : false,
    staleTime: 0,
  });
}

const makeUrl = (seasonId: string, couchId: string | null) => seasonUrl(seasonId, "/make", couchId ? { couch: couchId } : {});

export const make = {
  /** Ask ChatGPT for me (`again`: ask how it works, or who's in it, over); continue: the cast, when the first ask ran out of time. */
  ask: (seasonId: string, couchId: string | null, again?: "rules" | "cast") => post<MakeState>(makeUrl(seasonId, couchId), { action: "ask", again }),
  carryOn: (seasonId: string, couchId: string | null) => post<MakeState>(makeUrl(seasonId, couchId), { action: "continue" }),
  paste: (seasonId: string, couchId: string | null, part: "rules" | "cast", answer: string) => post<MakeState>(makeUrl(seasonId, couchId), { action: "paste", part, answer }),
  kind: (seasonId: string, couchId: string | null, kind: string, start: string | null) => post<MakeState>(makeUrl(seasonId, couchId), { action: "kind", kind, start }),
  restart: (seasonId: string, couchId: string | null, part: "all" | "cast") => post<MakeState>(makeUrl(seasonId, couchId), { action: "restart", part }),
  confirm: (seasonId: string, couchId: string | null) => post<MakeState>(makeUrl(seasonId, couchId), { action: "confirm" }),
  /** The desk's: start from a library rulebook (step 10 part 3). */
  template: (seasonId: string, couchId: string | null, template: string) => post<MakeState>(makeUrl(seasonId, couchId), { action: "template", template }),
  /** A question to copy into your own chat. */
  prompt: (seasonId: string, part: "rules" | "cast") => get<{ prompt: string; task: string }>(seasonUrl(seasonId, "/make", { prompt: part })),
};

// ---- Start a game that fits (step 10 part 2b; start-game.ts) and archive or delete one (end-game.ts). Read when the sheet
// or Game settings opens; nothing polls. ----

/** What can start on a season for a couch (start-game.ts startOptions): the season games and whether each fits, why the rest
 *  don't, Play it again's game; `late` from the episode on now, else `start` a later listed one (Starts). */
export function useStartOptions(seasonId: string | null, couchId: string | null, again: string | null, enabled = true, late = false, start: number | null = null) {
  return useQuery({
    queryKey: ["new-design", "start", seasonId, couchId, again, late, start],
    queryFn: () =>
      get<StartOptions>(seasonUrl(seasonId!, "/start", { couch: couchId!, ...(again ? { again } : {}), ...(late ? { late: "1" } : start !== null ? { start: String(start) } : {}) })),
    placeholderData: (prev) => prev,
    enabled: enabled && !!seasonId && !!couchId,
    staleTime: 0,
  });
}

/** Start a game (docs/PLAN-start-a-game-redo.md B1; start-spec.ts): startOptions plus the page the sheet checks and words games on.
 *  `wizard` is null only when the season can't start a game (`blocked`). `late`: from the episode on now; `start`: an aired episode
 *  to start from at your own pace; `again`: Play it again's game (its spec in `againSpec`). */
export function useWizardOptions(seasonId: string | null, couchId: string | null, enabled = true, late = false, start: number | "here" | null = null, again: string | null = null) {
  return useQuery({
    queryKey: ["new-design", "start-wizard", seasonId, couchId, late, start, again],
    queryFn: () =>
      get<WizardOptions>(seasonUrl(seasonId!, "/start", { ...(couchId ? { couch: couchId } : {}), wizard: "1", ...(late ? { late: "1" } : {}), ...(start ? { start: String(start) } : {}), ...(again ? { again } : {}) })),
    placeholderData: (prev) => prev,
    // C4: with no couch, a sport's season starts your own game (the server refuses any other season).
    enabled: enabled && !!seasonId,
    staleTime: 0,
    // A team's season just added fills its players after the add: read again until they're in, so the sheet can count them.
    refetchInterval: (q) => (q.state.data?.wizard?.scope?.filling ? 3000 : false),
    refetchIntervalInBackground: false,
  });
}

/** What if you'd played it (server/what-ifs.ts): the kinds of game there are to see on a season you watch, and one kind's season week by
 *  week, never past your own mark. While more are being made it looks again. */
export function useWhatIfs(seasonId: string | null, couchId: string | null) {
  return useQuery({
    queryKey: ["new-design", "what-ifs", seasonId, couchId],
    queryFn: () => get<WhatIfs>(seasonUrl(seasonId!, "/what-ifs", { couch: couchId! })),
    enabled: !!seasonId && !!couchId,
    staleTime: 5 * 60_000,
    refetchInterval: (q) => (q.state.data?.making ? (q.state.data.kinds.length ? 20_000 : 4_000) : false),
    refetchIntervalInBackground: false,
    // (Its place on the Games page is held while it's asked for: not for long.)
    retry: 1,
  });
}
export function useWhatIf(seasonId: string | null, couchId: string | null, kind: string | null) {
  return useQuery({
    queryKey: ["new-design", "what-if", seasonId, couchId, kind],
    queryFn: () => get<unknown>(seasonUrl(seasonId!, "/what-ifs", { couch: couchId!, kind: kind! })),
    enabled: !!seasonId && !!couchId && !!kind,
    staleTime: 30 * 60_000,
    retry: 1,
  });
}

/** Your saved games (docs/PLAN-start-a-game-redo.md B1; saved-games.ts): the heart beside Start in Start a game. */
export const SAVED_KEY = ["new-design", "saved-games"] as const;
export function useSavedGames(enabled = true) {
  return useQuery({ queryKey: SAVED_KEY, queryFn: () => get<{ games: SavedGame[] }>("/api/me/saved-games"), enabled, staleTime: 60_000 });
}
export const savedApi = {
  save: (game: { base: string; name: string; spec: unknown; length: SavedGame["length"]; from: SavedGame["from"]; on: string; seasonId?: string } | { games: unknown[] }) =>
    post<{ games: SavedGame[] }>("/api/me/saved-games", game),
  unsave: (key: string) => post<{ games: SavedGame[] }>("/api/me/saved-games", { unsave: key }),
};

export const wizardApi = {
  /** Start from a spec: the wizard's game, checked again on the server; whoever on the couch follows the show hears after the hold (who-hears.ts). */
  // C4: couchId null starts your own game (a sport's, on no couch).
  start: (seasonId: string, couchId: string | null, body: { spec: unknown; name?: string; /** They wrote the name themselves. */ typed?: true; tell: boolean; bots?: number; level?: BotLevel; late?: boolean; made?: Record<string, unknown>; pace?: "own" | "live" | "strict"; timing?: "final"; another?: boolean; own?: { label: string; counted: "yesNo" | "eachTime"; points: number }[]; first?: FirstMove }) =>
    post<SpecStarted>(seasonUrl(seasonId, "/start", couchId ? { couch: couchId } : {}), body),
  /** Take back a game you just started (inside the hold, nobody hears). */
  undo: (seasonId: string, couchId: string | null, leagueId: string) => post<{ undone: true }>(seasonUrl(seasonId, "/start", couchId ? { couch: couchId } : {}), { undo: leagueId }),
  /** Your words to a game (G1, game-words.ts): our bot drafts it, our check decides. About 40 seconds on the free bot. `ask`: the
   *  id the ask is kept under (ai-jobs.ts makes one), so `asked` can fetch the game if the connection drops during the wait. */
  words: (seasonId: string, couchId: string | null, words: string, ask?: string) =>
    post<GameWordsResult>(seasonUrl(seasonId, "/game-words", {}), { words, ...(couchId ? { couch: couchId } : {}), ...(ask ? { ask } : {}) }),
  /** A typed change: to an ask (`from`), or to a game the sheet holds (`spec` and its words), maybe a quick change's button. */
  change: (seasonId: string, couchId: string | null, change: { from?: string; spec?: unknown; game?: string; words: string; button?: string }, ask?: string) =>
    post<GameWordsResult>(seasonUrl(seasonId, "/game-words", {}), { change, ...(couchId ? { couch: couchId } : {}), ...(ask ? { ask } : {}) }),
  /** An ask by its id (game-words.ts askState): the game once it's in, `asking` while our bot is still at it; an error's status
   *  as the POST's (404: it never got there). */
  asked: async (seasonId: string, ask: string): Promise<GameWordsResult | { id: string; asking: true }> => {
    const res = await fetch(seasonUrl(seasonId, "/game-words", { ask }), { cache: "no-store" });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `Couldn't read it (${res.status})`), { status: res.status });
    return out;
  },
  /** A moment our check offered in an ask, added to the season for research to ask from the next episode. */
  addMoment: (seasonId: string, ask: string, moment: number) =>
    post<{ moment: { id: string; label: string; question: string; from: number; reliability: string }; existing: boolean; words: string }>(seasonUrl(seasonId, "/added-moments", {}), { ask, moment }),
};

/** The games here a Commissioner can archive or delete (archived ones too). */
export function useEndGames(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "end-games", seasonId, couchId],
    queryFn: () => get<{ games: EndGame[] }>(seasonUrl(seasonId, "/backstage/end", { couch: couchId! })),
    enabled: enabled && !!couchId,
  });
}

export const gamesApi = {
  /** A game at your own pace with teams (docs/PLAN-own-pace-games.md part 3a): your team, from who was in before your start. */
  team: (leagueId: string, castawayIds: string[]) => post<unknown>(`/api/leagues/${leagueId}/team`, { castawayIds }),
  archive: (seasonId: string, couchId: string, leagueId: string) => post<{ batch: string }>(seasonUrl(seasonId, "/backstage/end", { couch: couchId }), { action: "archive", leagueId }),
  unarchive: (seasonId: string, couchId: string, leagueId: string) => post<{ batch: string }>(seasonUrl(seasonId, "/backstage/end", { couch: couchId }), { action: "unarchive", leagueId }),
  /** B4: several at once (Game settings' Finished fold), one batch for one Undo. */
  archiveAll: (seasonId: string, couchId: string, leagueIds: string[]) => post<{ batch: string; archived: number }>(seasonUrl(seasonId, "/backstage/end", { couch: couchId }), { action: "archiveAll", leagueIds }),
  deletePreview: (seasonId: string, couchId: string, leagueId: string) =>
    post<DeletePreview>(seasonUrl(seasonId, "/backstage/end", { couch: couchId }), { action: "delete", leagueId, preview: true }),
  delete: (seasonId: string, couchId: string, leagueId: string) => post<{ batch: string }>(seasonUrl(seasonId, "/backstage/end", { couch: couchId }), { action: "delete", leagueId }),
};

// ---- planned nights (step 11 part 3; watch-plans.ts): a couch's watch alongs planned ahead. The plans come with the home
// read; the plan sheet reads what can be planned when it opens. Nothing polls. ----

/** What can be planned on a season for a couch: the episodes, who's on the couch, its plans there. */
export function usePlanOptions(seasonId: string | null, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "plans", seasonId, couchId],
    queryFn: () => get<PlanOptions>(seasonUrl(seasonId!, "/plans", { couch: couchId! })),
    enabled: enabled && !!seasonId && !!couchId,
    staleTime: 30_000,
  });
}

export const plansApi = {
  plan: (seasonId: string, couchId: string, body: { episode: number; how: PlanHow; startsAt?: string; invite: string[]; now?: boolean }) =>
    post<PlanAnswerOut & { told: number }>(seasonUrl(seasonId, "/plans", { couch: couchId }), body),
  /** I'm in on the live airing, or not any more: a quiet mark, told to nobody. */
  mark: (seasonId: string, couchId: string, episode: number, on: boolean) => post<{ plan: WatchPlan | null; plans: WatchPlan[] }>(seasonUrl(seasonId, "/plans", { couch: couchId }), { episode, in: on }),
  answer: (planId: string, answer: "in" | "out") => post<PlanAnswerOut>(`/api/plans/${planId}`, { answer }),
  cancel: (planId: string, cancel: boolean) => post<PlanAnswerOut>(`/api/plans/${planId}`, { cancel }),
};

/** After a plan, an answer or calling one off: the home's plans put in place (no second read of the home), and the plan sheet's
 *  read and the hub's feed read again. */
export function useSetPlans() {
  const client = useQueryClient();
  return useCallback(
    (plans: WatchPlan[]) => {
      client.setQueryData<Home>(HOME_KEY, (h) => (h ? { ...h, plans } : h));
      void client.invalidateQueries({ queryKey: ["new-design", "plans"] });
      void client.invalidateQueries({ queryKey: ["new-design", "couch-hub"] });
    },
    [client]
  );
}

// ---- React with a GIF (docs/PLAN-gif-reactions.md; episode-gifs.ts), in place of Rate it's stars: your GIF for an episode
// you've seen, and the couch's. Each episode's come with the Episodes read; the GIF sheet and the reveal's slide read their
// episode when they open. Nothing polls. ----

/** One episode's GIFs as the server answers them, and whether GIF search is set up here. */
export type EpisodeGifsRead = EpisodeGifs & { search: boolean };

/** One episode's GIFs (GET .../gifs/[n]): yours and the couch's. */
export function useEpisodeGifs(seasonId: string | null, couchId: string | null, episode: number | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "episode-gifs", seasonId, couchId, episode],
    queryFn: () => get<EpisodeGifsRead>(seasonUrl(seasonId!, `/gifs/${episode}`, couchId ? { couch: couchId } : {})),
    enabled: enabled && !!seasonId && !!episode,
    staleTime: 30_000,
  });
}

export const episodeGifsApi = {
  /** Your GIF for the episode (again), or null to take it back. */
  react: (seasonId: string, couchId: string | null, episode: number, gif: GifHit | null) =>
    post<EpisodeGifsRead>(seasonUrl(seasonId, `/gifs/${episode}`, couchId ? { couch: couchId } : {}), { gif }),
};

/** After your GIF: the answer put in place, and what shows it read again (Episodes' stacks and Tonight's row, the hub's points). */
export function useAfterGif() {
  const client = useQueryClient();
  return useCallback(
    (v: EpisodeGifsRead, couchId: string | null) => {
      client.setQueryData(["new-design", "episode-gifs", v.seasonId, couchId, v.episode], v);
      void client.invalidateQueries({ queryKey: ["new-design", "episodes", v.seasonId] });
      void client.invalidateQueries({ queryKey: ["new-design", "couch-hub"] });
    },
    [client]
  );
}

// ---- Call it and the couch's polls (step 12 part 2; calls.ts, polls.ts). The call sheet reads its episode when it opens (and
// Tonight's row the next one's, for how many you've called); a show's polls with its Games tab and Tonight; Commercial break's
// This week only when it opens. Nothing polls. ----

const couchQuery = (couchId: string | null): Record<string, string> => (couchId ? { couch: couchId } : {});

/** One episode's calls: the questions, yours, how many have called it; after it's aired and you've seen it, how they did. */
export function useEpisodeCalls(seasonId: string | null, couchId: string | null, episode: number | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "calls", seasonId, couchId, episode],
    queryFn: () => get<EpisodeCalls>(seasonUrl(seasonId!, `/calls/${episode}`, couchQuery(couchId))),
    enabled: enabled && !!seasonId && !!episode,
    staleTime: 30_000,
    retry: (n, e) => n < 2 && ![403, 404, 409].includes((e as { status?: number }).status ?? 0),
  });
}

export const callsApi = {
  call: (seasonId: string, couchId: string | null, episode: number, calls: Record<string, string | null>) =>
    post<EpisodeCalls>(seasonUrl(seasonId, `/calls/${episode}`, couchQuery(couchId)), { calls }),
  say: (seasonId: string, couchId: string | null, episode: number, said: Record<string, "yes" | "no" | null>) =>
    post<EpisodeCalls>(seasonUrl(seasonId, `/calls/${episode}`, couchQuery(couchId)), { said }),
};

/** After calls or a say: the sheet's answer put in place, and what counts them read again (the games, the home's moves, the
 *  pool). */
export function useAfterCalls() {
  const client = useQueryClient();
  return useCallback(
    (c: EpisodeCalls, couchId: string | null) => {
      client.setQueryData(["new-design", "calls", c.seasonId, couchId, c.episode], c);
      void client.invalidateQueries({ queryKey: ["new-design", "likes", c.seasonId] });
      void client.invalidateQueries({ queryKey: ["new-design", "games", c.seasonId] });
      void client.invalidateQueries({ queryKey: ["new-design", "pool", c.seasonId] });
      void client.invalidateQueries({ queryKey: ["new-design", "episodes", c.seasonId] });
      void client.invalidateQueries({ queryKey: HOME_KEY });
    },
    [client]
  );
}

// ---- a game's questions (step A4 part 2 of docs/PLAN-start-a-game-gpt.md; answers.ts): a Prediction Sheet's, or a draft's finale
// predictions. The sheet reads its game's when it opens (this week's, or an episode's for how it went); Tonight's rows read the
// latest episode's for how you did. Nothing polls. ----

/** A game's questions as you may see them: this week's (no episode) or an episode's, yours, how many have answered, and once
 *  each locks everyone's answers and how it stands at your mark. */
export function useGameQuestions(seasonId: string | null, leagueId: string | null, episode: number | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "answers", seasonId, leagueId, episode],
    queryFn: () => get<GameQuestions>(seasonUrl(seasonId!, "/answers", { league: leagueId!, ...(episode ? { episode: String(episode) } : {}) })).then((d) => sheetSeen(leagueId!, d)),
    enabled: enabled && !!seasonId && !!leagueId,
    staleTime: 30_000,
    retry: (n, e) => n < 2 && ![400, 403, 404, 409].includes((e as { status?: number }).status ?? 0),
  });
}

/** Each game's questions as this phone last had them, for an answer given with no signal (answersApi.answer). */
const sheets = new Map<string, GameQuestions>();
/** One put back from what the phone keeps (kept-reads.tsx) is one it last had, too. */
export const sheetSeen = (leagueId: string, d: GameQuestions) => (sheets.set(`${leagueId}:${d.episode ?? ""}`, d), d);
/** The same with your answers in, as they'll be once they're through. */
export const withMine = (d: GameQuestions, answers: Record<string, unknown>): GameQuestions => ({
  ...d,
  questions: d.questions.map((q) => (q.id in answers ? { ...q, mine: answers[q.id] as typeof q.mine, people: q.people.map((p) => (p.you ? { ...p, answer: answers[q.id] as typeof p.answer } : p)) } : q)),
});

// ---- "What happens next?" (docs/PLAN-story-games.md; server/story.ts): an episode's questions in a game. Its page asks again every 3 s while our bot's getting their answers, and every 15 while
// somebody's being waited for.

import type { StoryAsk, StoryPage } from "@/lib/server/story";
import type { StoryCounts } from "@/lib/server/story-counts";
export type { StoryAsk, StoryPage, StoryPageItem, StoryPerson } from "@/lib/server/story";
/** One of the next episode's, where nobody's playing on it yet (server/story.ts storyAhead); null on a sport, or with nothing left to ask about. */
export function useStoryAhead(seasonId: string) {
  return useQuery({ queryKey: ["new-design", "story-ahead", seasonId], queryFn: async () => (await get<{ ahead: import("@/lib/server/story").StoryAhead | null }>(storyUrl(seasonId, { ahead: "1" }))).ahead, enabled: !!seasonId, staleTime: 60_000, retry: 1 });
}
const storyUrl = (seasonId: string, query: Record<string, string> = {}) => `/api/seasons/${seasonId}/story${Object.keys(query).length ? `?${new URLSearchParams(query)}` : ""}`;
const storyKey = (seasonId: string | null, leagueId: string | null) => ["new-design", "story", seasonId, leagueId];

const countsKey = (seasonId: string, couchId: string | null) => ["new-design", "story-counts", seasonId, couchId];
/** What a story's watchers have counted by eye (GET /api/seasons/[id]/counts; docs/PLAN-story-games.md). */
export function useStoryCounts(seasonId: string, couchId: string | null, enabled = true) {
  return useQuery({ queryKey: countsKey(seasonId, couchId), queryFn: () => get<StoryCounts>(seasonUrl(seasonId, "/counts", { couch: couchId ?? "" })), enabled, staleTime: 15_000 });
}
/** Counts one: on screen at once, sent as the whole number, and put back where it couldn't be saved. The last of several quick taps is the one whose answer's kept. */
export function useCountIt(seasonId: string, couchId: string | null) {
  const qc = useQueryClient();
  const last = useRef(0);
  return async (episode: number, what: string, who: string, n: number) => {
    const key = countsKey(seasonId, couchId);
    const was = qc.getQueryData<StoryCounts>(key);
    const mine = (was?.mine ?? []).filter((m) => !(m[0] === episode && m[1] === what && m[2] === who));
    if (was) qc.setQueryData<StoryCounts>(key, { ...was, mine: n ? [...mine, [episode, what, who, n]] : mine });
    const turn = ++last.current;
    try {
      const now = await post<StoryCounts>(seasonUrl(seasonId, "/counts", { couch: couchId ?? "" }), { episode, what, who, n });
      if (turn === last.current) qc.setQueryData(key, now);
    } catch (e) {
      await qc.invalidateQueries({ queryKey: key });
      throw e;
    }
  };
}

export function useStory(seasonId: string, leagueId: string, episode: number | null, enabled = true) {
  return useQuery({
    queryKey: [...storyKey(seasonId, leagueId), episode],
    queryFn: () => get<StoryPage>(storyUrl(seasonId, { league: leagueId, ...(episode ? { episode: String(episode) } : {}) })),
    enabled,
    staleTime: 5_000,
    retry: (n, e) => n < 2 && ![400, 403, 404, 409].includes((e as { status?: number }).status ?? 0),
    refetchInterval: (q) => {
      const d = q.state.data;
      if (!d) return false;
      if (d.getting || d.items.some((t) => t.asking)) return 3_000;
      return d.items.some((t) => t.asked && !t.right && !t.none) ? 15_000 : false;
    },
  });
}
/** Where a trip to ChatGPT's got to: out, home, or why what came back couldn't be used. */
export function useStoryRun(seasonId: string, run: string | null) {
  return useQuery({
    queryKey: ["new-design", "story-run", seasonId, run],
    queryFn: () => get<{ state: "out" | "in" | "not-found" | "part" }>(storyUrl(seasonId, { run: run! })),
    enabled: !!run,
    staleTime: 0,
    retry: false,
    refetchInterval: (q) => (q.state.data && q.state.data.state !== "out" ? false : 3_000),
  });
}
/** What you're being asked on a season: "Rose is asking". */
export function useStoryAsks(seasonId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "story-asks", seasonId],
    queryFn: () => get<{ asks: StoryAsk[] }>(storyUrl(seasonId!, { asks: "1" })),
    enabled: enabled && !!seasonId,
    staleTime: 30_000,
  });
}
const storyDo = <T = StoryPage>(seasonId: string, league: string, episode: number, what: Record<string, unknown>) => post<T>(storyUrl(seasonId), { league, episode, ...what });
export const storyApi = {
  say: (seasonId: string, league: string, episode: number, says: Record<string, string | string[]>) => storyDo(seasonId, league, episode, { do: "say", says }),
  /** Our bot's to get, for everything open or for one. */
  get: (seasonId: string, league: string, episode: number, o: { one?: string }) => storyDo<object>(seasonId, league, episode, { do: "get", way: "bot", ...o }),
  /** Yours to carry. */
  link: (seasonId: string, league: string, episode: number, one: string | null) => storyDo<{ run: string; code: string }>(seasonId, league, episode, { do: "get", way: "link", ...(one ? { one } : {}) }),
  paste: (seasonId: string, run: string, text: string) => post<{ ok: true }>(storyUrl(seasonId), { do: "paste", run, text }),
  swap: (seasonId: string, league: string, episode: number, id: string) => storyDo(seasonId, league, episode, { do: "swap", id }),
};
/** Something on the page changed: it, the game's score and what's due are read again (`page`: as the write answered it). */
export function useAfterStory() {
  const client = useQueryClient();
  return useCallback(
    (seasonId: string, leagueId: string, page?: StoryPage) => {
      if (page) client.setQueriesData<StoryPage>({ queryKey: storyKey(seasonId, leagueId) }, (was) => (was && was.episode !== page.episode ? was : page));
      for (const queryKey of [storyKey(seasonId, leagueId), ["new-design", "answers", seasonId, leagueId], ["new-design", "games", seasonId], ["new-design", "story-asks", seasonId], HOME_KEY]) void client.invalidateQueries({ queryKey });
    },
    [client]
  );
}

/** Several games' questions at once (the chat's calls on a game, for the night's tally: Make a game step 5). */
export function useGamesQuestions(games: { seasonId: string; leagueId: string }[], every: number | false = false) {
  return useQueries({
    queries: games.map((g) => ({
      queryKey: ["new-design", "answers", g.seasonId, g.leagueId, null],
      queryFn: () => get<GameQuestions>(seasonUrl(g.seasonId, "/answers", { league: g.leagueId })),
      staleTime: 30_000,
      refetchInterval: every,
      refetchIntervalInBackground: false,
    })),
  });
}

/** Several games' questions, each at its own episode (a week's Pick'em's sheet, read by its games' cards: sports/week-picks.ts). */
export function useSheetsQuestions(sheets: { seasonId: string; leagueId: string; episode: number }[]) {
  return useQueries({
    queries: sheets.map((g) => ({
      queryKey: ["new-design", "answers", g.seasonId, g.leagueId, g.episode],
      queryFn: () => get<GameQuestions>(seasonUrl(g.seasonId, "/answers", { league: g.leagueId, episode: String(g.episode) })),
      staleTime: 30_000,
    })),
  });
}

/** Several episodes' calls at once (a Weekly Calls season, lane 7 part 9's Your calls): the same queries the Calls tab reads a night at
 *  a time, so stepping it costs nothing after. */
export function useEpisodesCalls(seasonId: string | null, couchId: string | null, episodes: number[], enabled = true) {
  return useQueries({
    queries: episodes.map((n) => ({
      queryKey: ["new-design", "calls", seasonId, couchId, n],
      queryFn: () => get<EpisodeCalls>(seasonUrl(seasonId!, `/calls/${n}`, couchQuery(couchId))),
      enabled: enabled && !!seasonId,
      staleTime: 30_000,
    })),
  });
}

export const answersApi = {
  /** The same on a call somebody made while you watch, in it with the same tap: kept till it's answered (src/new/outbox.ts). */
  call: (couchId: string, seasonId: string, leagueId: string, episode: number | null, answers: Record<string, unknown>, at: number | undefined, join: boolean, o: { event?: string; had?: boolean; ago?: number } = {}) =>
    outbox.put({
      kind: "call",
      slot: `call:${leagueId}`,
      url: seasonUrl(seasonId, "/answers", { league: leagueId }),
      body: { ...(episode ? { episode } : {}), answers, ...(at ? { at, ...(o.event && placeWaits(o.event) ? { stopped: true } : {}) } : { live: true }) },
      first: [...(join ? [{ url: `/api/couches/${couchId}/games/${leagueId}`, body: { action: "join" } }] : []), ...(at && o.event ? placeFirst(o.event) : [])],
      stands: !!o.had,
      ago: o.ago,
      note: { value: Object.values(answers)[0] ?? null },
    }),
  /** Answer, change or take back (null) yours before each locks. `slot`: answers that are one thing together (an episode's bets), so the ones just sent take the place of any still waiting. */
  answer: async (seasonId: string, leagueId: string, episode: number | null, answers: Record<string, unknown>, at?: number, slot?: string): Promise<GameQuestions> => {
    const url = seasonUrl(seasonId, "/answers", { league: leagueId });
    const body = { ...(episode ? { episode } : {}), answers };
    const had = sheets.get(`${leagueId}:${episode ?? ""}`) ?? [...sheets].find(([k]) => k.startsWith(`${leagueId}:`))?.[1];
    // An answer on a part of a game at your own moment has its own way (`call`, above).
    if (at || !had) return post<GameQuestions>(url, { ...body, ...(at ? { at } : {}) });
    // Kept till it's in: tapped before it closes with no signal, it still counts (late-pick.ts). Till then the page has it as it'll be, and the
    // picks' line says it's still to send. Each question's own, so one never takes another's place.
    const sent = await keepPick<GameQuestions>(`${leagueId}:${episode ?? ""}:${slot ?? Object.keys(answers).sort().join(",")}`, "POST", url, body);
    return sheetSeen(leagueId, sent === "waiting" ? withMine(had, answers) : sent.body);
  },
};

/** After answers: the sheet's read put in place, and what counts them read again (the games, the home's moves). */
// ---- a game's secret roles and the top scorer's twist (U1 step 2: the game page; the routes are A14's) ----

/** Your secret role in a game (GET /api/leagues/[id]/roles): only yours, and nobody's before the reveal. */
export interface LeagueRoles {
  roles: { name: string; count: number; points: number; mates: boolean };
  dealt: boolean;
  mine: { role: string; points: number | null; mates: { playerId: string; name: string }[] | null } | null;
  revealed: { at: number; holders: { playerId: string; name: string }[] } | null;
}

/** The top scorer's twist (GET /api/leagues/[id]/twist): its options, the episode being chosen for now and whether it's yours. */
export interface LeagueTwist {
  twist: { of: { id: string; name: string; times: number }[]; who?: string; by?: string; fallback?: string };
  next: { episode: number; closesAt: string | null; youChoose: boolean; choice: string | null; chosen?: boolean; tied?: boolean; by?: { name: string } | null } | null;
  played: { episode: number; twist: string | null; name: string | null; by: { playerId: string; name: string } | null }[];
}

export function useLeagueRoles(leagueId: string, enabled: boolean) {
  return useQuery({ queryKey: ["new-design", "roles", leagueId], queryFn: () => get<LeagueRoles>(`/api/leagues/${leagueId}/roles`), enabled, staleTime: 60_000, retry: false });
}

export function useLeagueTwist(leagueId: string, enabled: boolean) {
  return useQuery({ queryKey: ["new-design", "twist", leagueId], queryFn: () => get<LeagueTwist>(`/api/leagues/${leagueId}/twist`), enabled, staleTime: 30_000, retry: false });
}

/** A game's Scoring page (GET /api/leagues/[id]/points): what everything's worth here, who's done each and each of your episodes added
 *  up, at your mark; null for a game not scored by moments. Read when the page opens; a reveal or a fix drops it with everything else. */
export function useGameScoring(leagueId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["new-design", "points", leagueId],
    queryFn: () => get<{ scoring: import("@/lib/game/scoring-page").ScoringRead | null }>(`/api/leagues/${leagueId}/points`),
    enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

/** Changing them, for whoever runs the game: what else it could be scored by, what a draft would do (nothing written), saving it, and
 *  taking a change back (POST and DELETE on the same address). */
export const usePointsSets = (leagueId: string, enabled: boolean) =>
  useQuery({ queryKey: ["new-design", "points", leagueId, "sets"], queryFn: () => getOne<import("@/lib/server/game-points").PointsSets>(`/api/leagues/${leagueId}/points?sets=1`), enabled, staleTime: 60_000, retry: 1 });
type PointsDraft = import("@/lib/game/scoring-worth").PointsDraft;
export const gamePoints = {
  preview: async (leagueId: string, draft: PointsDraft) => (await post<{ effect: import("@/lib/game/scoring-worth").PointsEffect }>(`/api/leagues/${leagueId}/points`, { ...draft, preview: true })).effect,
  save: (leagueId: string, draft: PointsDraft, keep: { name?: string; into?: string } = {}) => post<{ batch: string | null; named: string | null }>(`/api/leagues/${leagueId}/points`, { ...draft, ...keep }),
  undo: (leagueId: string, batch: string) => send(`/api/leagues/${leagueId}/points?batch=${encodeURIComponent(batch)}`, "DELETE"),
  rename: (id: string, name: string) => send(`/api/point-sets/${id}`, "PATCH", { name }),
  remove: (id: string) => send(`/api/point-sets/${id}`, "DELETE"),
};

/** A group into one of your slots for an episode (PUT .../episodes/[epId]/group-slots/[playerId]; null empties it). */
export const setGroupSlot = (leagueId: string, epId: string, playerId: string, slot: number, groupId: string | null) =>
  sendJson<unknown>(`/api/leagues/${leagueId}/episodes/${epId}/group-slots/${playerId}`, "PUT", { slot, groupId });

/** Take (or change) a seat's squares in a squares game (PUT /api/leagues/[id]/squares: lane 6 S5), before its lock; [] gives them
 *  back. Then the games and the home read again (the move goes, the board shows them). */
export const takeSquares = (leagueId: string, playerId: string, cells: number[]) => sendJson<unknown>(`/api/leagues/${leagueId}/squares`, "PUT", { playerId, cells });

export function useAfterSquares() {
  const client = useQueryClient();
  return useCallback(
    async (seasonId: string) => {
      await client.invalidateQueries({ queryKey: ["new-design", "games", seasonId] });
      void client.invalidateQueries({ queryKey: HOME_KEY });
    },
    [client]
  );
}

/** Choose the twist for the open episode (POST /api/leagues/[id]/twist), while you're its chooser. */
export const chooseTwist = (leagueId: string, twist: string) => post<{ ok: true; episode: number; twist: string }>(`/api/leagues/${leagueId}/twist`, { twist });

export function useAfterAnswers() {
  const client = useQueryClient();
  return useCallback(
    (g: GameQuestions, seasonId: string, episode: number | null) => {
      // What comes back is this week's sheet, as a read with no episode has it (answers.ts answerQuestions), so it's put there as well: a week's Pick'em reads
      // that one, and without it the page went back to the sheet before the tap until it was read again. The pick vanished for a second, and the next one
      // tapped meanwhile was saved without it (2026-12-23; check-week-picks.js).
      for (const at of new Set([episode, null])) client.setQueryData(["new-design", "answers", seasonId, g.leagueId, at], g);
      void client.invalidateQueries({ queryKey: ["new-design", "answers", seasonId, g.leagueId] });
      void client.invalidateQueries({ queryKey: ["new-design", "games", seasonId] });
      void client.invalidateQueries({ queryKey: HOME_KEY });
      void client.invalidateQueries({ queryKey: COUCH_PICKS });
    },
    [client]
  );
}

/** A ballot picked on, or its winners seen, in pages of its own (show/ballot): every list that says how it stands, read again. */
export function useAfterBallot() {
  const client = useQueryClient();
  return useCallback(
    (seasonId: string) => {
      for (const queryKey of [["new-design", "games", seasonId], ["new-design", "answers", seasonId], HOME_KEY, COUCH_PICKS]) void client.invalidateQueries({ queryKey });
    },
    [client]
  );
}

/** The couch's polls on a season you may see, and whether you can start one. */
export function useSeasonPolls(seasonId: string | null, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "polls", seasonId, couchId],
    queryFn: () => get<SeasonPolls>(seasonUrl(seasonId!, "/polls", { couch: couchId! })),
    enabled: enabled && !!seasonId && !!couchId,
    staleTime: 30_000,
  });
}

export const pollsApi = {
  start: (seasonId: string, couchId: string, body: { question: string; cast: true } | { question: string; options: string[] }) =>
    post<SeasonPolls & { id: string }>(seasonUrl(seasonId, "/polls", { couch: couchId }), body),
  vote: (pollId: string, vote: string | null) => post<SeasonPolls>(`/api/polls/${pollId}`, { vote }),
  remove: (pollId: string) => post<SeasonPolls>(`/api/polls/${pollId}`, { remove: true }),
};

/** After a poll's started, voted in or taken down: the season's polls put in place. */
export function useAfterPoll() {
  const client = useQueryClient();
  return useCallback(
    (seasonId: string, couchId: string, polls: SeasonPolls) => {
      client.setQueryData(["new-design", "polls", seasonId, couchId], polls);
    },
    [client]
  );
}

// ---- bingo and trivia (step 12 part 3; bingo.ts, trivia.ts). A card is read when its sheet or row opens, and answered by each
// tick; trivia when its sheet, row or Commercial break opens. Nothing polls. ----

/** One episode's bingo card: yours, what you've ticked; once you've seen it, how the squares went and the couch's cards. */
/** An episode's bingo card: yours, or with `of`, someone else's on the couch (step 3's "Look at their card", under your own key). */
export function useEpisodeBingo(seasonId: string | null, couchId: string | null, episode: number | null, enabled = true, of: string | null = null) {
  return useQuery({
    queryKey: of ? ["new-design", "bingo", seasonId, couchId, episode, of] : ["new-design", "bingo", seasonId, couchId, episode],
    queryFn: () => get<EpisodeBingo>(seasonUrl(seasonId!, `/bingo/${episode}`, { ...couchQuery(couchId), ...(of ? { of } : {}) })),
    enabled: enabled && !!seasonId && !!episode,
    staleTime: 30_000,
    retry: (n, e) => n < 2 && ![403, 404, 409].includes((e as { status?: number }).status ?? 0),
  });
}

export const bingoApi = {
  /** Kept till it's answered (src/new/outbox.ts): the square stays ticked with no signal. `done` is the card. */
  tick: (seasonId: string, couchId: string | null, episode: number, square: number, ticked: boolean) =>
    outbox.put({ kind: "bingo", slot: `bingo:${seasonId}:${episode}:${couchId}:${square}`, url: seasonUrl(seasonId, `/bingo/${episode}`, couchQuery(couchId)), body: { square, ticked } }),
  /** A new card, until your first tick (at most two): the bingo bank's rerolls. */
  reroll: (seasonId: string, couchId: string | null, episode: number) => post<EpisodeBingo>(seasonUrl(seasonId, `/bingo/${episode}`, couchQuery(couchId)), { reroll: true }),
  /** Call BINGO on a line you've ticked all of (only a called line counts; the couch hears of it). */
  call: (seasonId: string, couchId: string | null, episode: number, line: number) =>
    outbox.put({ kind: "bingo", slot: `bingo:${seasonId}:${episode}:${couchId}:line${line}`, url: seasonUrl(seasonId, `/bingo/${episode}`, couchQuery(couchId)), body: { call: line } }),
  /** "This square's unfair": flag a square on your card (on: false takes it back). */
  flag: (seasonId: string, couchId: string | null, episode: number, square: string, on: boolean) =>
    post<EpisodeBingo>(seasonUrl(seasonId, `/bingo/${episode}`, couchQuery(couchId)), { flag: square, on }),
  /** "Did it happen?": a say on squares in the couch's called lines, once you've seen it. */
  say: (seasonId: string, couchId: string | null, episode: number, said: Record<string, "yes" | "no" | null>) =>
    post<EpisodeBingo>(seasonUrl(seasonId, `/bingo/${episode}`, couchQuery(couchId)), { said }),
};

/** Someone watching together with you ticked a square (step 13 part 3): your card for that episode, read again. */
/** The chat badge read again: the night's version moved (a chat line), or the watch along closed (its poll starts again). */
export function useRefreshChatBadge() {
  const client = useQueryClient();
  return useCallback((seasonId: string, couchId: string | null) => void client.invalidateQueries({ queryKey: ["new-design", "chat-badge", seasonId, couchId] }), [client]);
}

export function useRefreshBingo() {
  const client = useQueryClient();
  return useCallback(
    (seasonId: string, couchId: string | null, episode: number) => void client.invalidateQueries({ queryKey: ["new-design", "bingo", seasonId, couchId, episode] }),
    [client]
  );
}

/** After a tick: the card put in place, and what counts it read again (the games' tables; on a talk show a tick is a say, so
 *  the calls too). */
export function useAfterBingo() {
  const client = useQueryClient();
  return useCallback(
    (b: EpisodeBingo, couchId: string | null) => {
      client.setQueryData(["new-design", "bingo", b.seasonId, couchId, b.episode], b);
      void client.invalidateQueries({ queryKey: ["new-design", "games", b.seasonId] });
      if (b.by === "couch") void client.invalidateQueries({ queryKey: ["new-design", "calls", b.seasonId] });
    },
    [client]
  );
}

/** This week's trivia round on a season's show: its questions, your score once you've played, the couch's scores. */
export function useTrivia(seasonId: string | null, couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "trivia", seasonId, couchId],
    queryFn: () => get<TriviaRound>(seasonUrl(seasonId!, "/trivia", couchQuery(couchId))),
    enabled: enabled && !!seasonId,
    staleTime: 60_000,
  });
}

/** The trivia rounds on your shows this week (Commercial break). */
export function useMyTrivia(couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "my-trivia", couchId],
    queryFn: () => get<{ rounds: TriviaCard[] }>(`/api/me/trivia${couchId ? `?couch=${couchId}` : ""}`),
    enabled,
    staleTime: 60_000,
  });
}

export const triviaApi = {
  play: (seasonId: string, couchId: string | null, answers: Record<string, string>) => post<TriviaRound>(seasonUrl(seasonId, "/trivia", couchQuery(couchId)), { answers }),
  /** An earlier season of the show seen to the end (Seen it all): answers the round again, which can now ask about it. */
  seenAll: (seasonId: string, couchId: string | null, seen: string) => post<TriviaRound>(seasonUrl(seasonId, "/trivia", couchQuery(couchId)), { seen }),
  /** "This question's wrong": a researched question, gone from your rounds (and everyone's at two flags). */
  flag: (seasonId: string, question: string) => post<{ ok: true }>(seasonUrl(seasonId, "/trivia", {}), { flag: question }),
};

/** After a round's played: the round put in place, the lists that show its score read again. */
export function useAfterTrivia() {
  const client = useQueryClient();
  return useCallback(
    (seasonId: string, couchId: string | null, round: TriviaRound) => {
      client.setQueryData(["new-design", "trivia", seasonId, couchId], round);
      void client.invalidateQueries({ queryKey: ["new-design", "my-trivia"] });
      void client.invalidateQueries({ queryKey: ["new-design", "likes", seasonId] });
    },
    [client]
  );
}

// ---- Watch along (step 13 part 1; watch-along.ts). Tonight's card reads when the show opens; the watch along reads the reactions
// between two moments when it opens or its clock jumps, and polls the ones since while its clock runs (watch-along.tsx). Who's on
// now (part 2) rides on those reads; the clock is written when it starts, pauses or moves; the hub's On now reads once. Watching
// together (part 3): a planned night's session, one clock for everyone in it, its version asked every few seconds while it's open
// (with the reactions while it runs). ----

/** Tonight's Watch along card: the episode you'd watch along, and who on the couch left reactions on it (a count). */
export function useWatchCard(seasonId: string | null, couchId: string | null, enabled = true, fresh = false) {
  return useQuery({
    queryKey: ["new-design", "watch-card", seasonId, couchId],
    queryFn: () => get<WatchCard>(seasonUrl(seasonId!, "/watch", couchQuery(couchId))),
    enabled: enabled && !!seasonId,
    staleTime: 60_000,
    // The watch along's start reads it again as it opens: who's on now has moved since the show opened.
    ...(fresh ? { refetchOnMount: "always" as const } : {}),
  });
}

/** The hub's On now (step 13 part 2): who else on the couch is watching along right now. Read when the hub opens, never polled. */
export function useOnNow(couchId: string | null) {
  return useQuery({
    queryKey: ["new-design", "on-now", couchId],
    queryFn: () => get<{ now: OnNow[] }>(`/api/couches/${couchId}/now`),
    enabled: !!couchId,
    staleTime: 30_000,
  });
}

export const watchApi = {
  /** The reactions on an episode after `since` (ms; -1 from the start) through your clock's `at`; `open` adds pins and the count. `games`: whose games of
   *  yours come with it, where it's open on no couch and you've one (just me: just-me.ts). */
  read: (seasonId: string, couchId: string | null, episode: number, at: number, since: number, open = false, beat = false, together: { id: string; version: number | null } | null = null, rv: string | null = null, heard: number | null = null, games: string | null = null) =>
    get<WatchRead>(
      seasonUrl(seasonId, `/watch/${episode}`, {
        ...couchQuery(couchId),
        at: String(Math.floor(at)),
        ...copyQuery(seasonId, episode),
        since: String(Math.floor(since)),
        // The last answer's own time: what's been said since at a moment already passed comes too.
        ...(heard !== null ? { heard: String(heard) } : {}),
        ...(open ? { open: "1" } : {}),
        ...(beat ? { beat: "1" } : {}),
        ...(together ? { together: together.id, ...(together.version != null ? { sv: String(together.version) } : {}) } : {}),
        // Community scoring: the results' version it has (empty: none yet); answered null while it holds.
        ...(rv !== null ? { rv } : {}),
        ...(games && !couchId ? { games } : {}),
      })
    ),
  /** Your watch along's clock for the couch (who's on now): when it starts, pauses or moves; a paused one's beat; closing it. */
  session: (seasonId: string, couchId: string | null, episode: number, body: { at: number; mode: WatchMode; running: boolean; /** A second of the night, on it, and how long ago they were last there, for somebody away from it (watch-sessions.ts). */ pace?: number; away?: number } | { beat: true } | { at: number; leave: true }) =>
    post<SessionWrite>(seasonUrl(seasonId, `/watch/${episode}/session`, couchQuery(couchId)), "at" in body ? { ...body, at: Math.floor(body.at), ...myCopy(seasonId, episode) } : body),
  /** Closing (or the page going away): sent even as the page unloads. */
  leave: (seasonId: string, couchId: string | null, episode: number, at: number) => {
    void fetch(seasonUrl(seasonId, `/watch/${episode}/session`, couchQuery(couchId)), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ at: Math.floor(at), leave: true }),
      keepalive: true,
    }).catch(() => {});
  },
  /** Kept till it's answered (src/new/outbox.ts), at the moment it was said; `done` is { reaction }. */
  say: (seasonId: string, couchId: string | null, episode: number, body: { at: number; kind: string; text?: string; gif?: Gif }) =>
    outbox.put({ kind: "say", url: seasonUrl(seasonId, `/watch/${episode}`, couchQuery(couchId)), undo: `/api/seasons/${seasonId}/watch/${episode}/:key?sent=1`, body: { ...body, at: Math.floor(body.at), ...myCopy(seasonId, episode) }, note: { place: `watch:${seasonId}:${episode}:${couchId}` } }),
  unsay: (seasonId: string, episode: number, id: string) => outbox.put({ kind: "unsay", slot: `unsay:${id}`, method: "DELETE", url: `/api/seasons/${seasonId}/watch/${episode}/${encodeURIComponent(id)}` }),
  gifs: (q: string) => get<{ gifs: GifHit[] }>(`/api/gifs${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`),
};

/** Community scoring's Score it (docs/PLAN-community-scoring.md): its shapes for an episode, and the couch's draft results. */
export const scoreApi = {
  shapes: (seasonId: string, couchId: string | null, episode: number) => get<ScoreIt>(seasonUrl(seasonId, `/watch/${episode}/score-it`, couchQuery(couchId))),
  /** What locks when you start the episode: each of your games with a move for it, and what you've set (Round 2k). */
  locks: (seasonId: string, couchId: string | null, episode: number) => get<{ locks: LiveLock[] }>(seasonUrl(seasonId, `/watch/${episode}/locks`, couchQuery(couchId))),
  /** Kept till it's answered, as the rest of these taps are (src/new/outbox.ts): `done` is { id, agreed }. */
  add: (seasonId: string, couchId: string | null, episode: number, body: ScoreAdd) =>
    outbox.put({ kind: "score", url: seasonUrl(seasonId, `/watch/${episode}/results`, couchQuery(couchId)), undo: `/api/seasons/${seasonId}/watch/${episode}/results/:key?sent=1`, body: { ...body, at: Math.floor(body.at), ...myCopy(seasonId, episode) } }),
  /** Score it by stage (docs/PLAN-watch-along-split.md W4): what's known of a stage's outcome (its entry) at your moment. */
  stage: (seasonId: string, couchId: string | null, episode: number, entry: string, at: number) =>
    get<StageRead>(seasonUrl(seasonId, `/watch/${episode}/results`, { ...couchQuery(couchId), entry, at: String(Math.floor(at)), ...copyQuery(seasonId, episode) })),
  /** A covered result's tap (W5): which part it's from, who marked it, when that part usually comes; never what it is. */
  covered: (seasonId: string, couchId: string | null, episode: number, id: string, at: number) =>
    get<CoveredRead>(seasonUrl(seasonId, `/watch/${episode}/results/${encodeURIComponent(id)}`, { ...couchQuery(couchId), at: String(Math.floor(at)), ...copyQuery(seasonId, episode) })),
  /** Confirm a side of a split, or hide one for yourself. */
  act: (seasonId: string, couchId: string | null, episode: number, id: string, body: { action: "confirm"; at: number } | { action: "hide" }) =>
    outbox.put({ kind: "result", slot: `result:${id}`, url: seasonUrl(seasonId, `/watch/${episode}/results/${encodeURIComponent(id)}`, couchQuery(couchId)), body: "at" in body ? { ...body, at: Math.floor(body.at), ...myCopy(seasonId, episode) } : body }),
  /** Open a covered one: what it says is in the read after, so it's nothing without a signal. */
  reveal: (seasonId: string, couchId: string | null, episode: number, id: string) =>
    post<{ ok: true }>(seasonUrl(seasonId, `/watch/${episode}/results/${encodeURIComponent(id)}`, couchQuery(couchId)), { action: "reveal" }),
  takeBack: (seasonId: string, couchId: string | null, episode: number, id: string) =>
    outbox.put({ kind: "result", slot: `result:${id}`, method: "DELETE", url: seasonUrl(seasonId, `/watch/${episode}/results/${encodeURIComponent(id)}`, couchQuery(couchId)) }),
};
/** Show calls (docs/PLAN-show-calls.md; src/lib/server/show-calls.ts): what's offered at your point and the episode's calls, making
 *  one (with its 10 s Undo), answering, the couch's say, ending, carrying. */
export const showCallsApi = {
  /** `shut`: the night's polls put away on this phone (show/night-polls.tsx). */
  read: (seasonId: string, couchId: string | null, episode: number, at: number | null, shut: string[] = []) =>
    get<CallsRead>(seasonUrl(seasonId, `/watch/${episode}/calls`, { ...couchQuery(couchId), ...(at == null ? {} : { at: String(Math.floor(at)), ...copyQuery(seasonId, episode) }), ...(shut.length ? { shut: shut.join(",") } : {}) })),
  /** What you say to one of the night's polls: kept till it's answered, as a call's is. `asked`: where your clock was as it came up. */
  poll: (seasonId: string, couchId: string | null, episode: number, body: { poll: string; answer: string; at: number; asked: number; shut: string[] }) =>
    outbox.put({
      kind: "poll",
      slot: `poll:${seasonId}:${episode}:${body.poll}`,
      url: seasonUrl(seasonId, `/watch/${episode}/polls`, couchQuery(couchId)),
      body: { ...body, at: Math.floor(body.at), asked: Math.floor(body.asked), ...myCopy(seasonId, episode) },
      note: { value: body.answer },
    }),
  make: (seasonId: string, couchId: string | null, episode: number, body: { offer: string; at: number; span?: number; mode?: "stream" | "live"; question?: string; choices?: string[]; people?: boolean; pair?: string[]; line?: number; answer?: string | null; bots?: number }) =>
    post<{ id: string; undoUntil: number; tells?: string[] }>(seasonUrl(seasonId, `/watch/${episode}/calls`, couchQuery(couchId)), { ...body, at: Math.floor(body.at), ...myCopy(seasonId, episode) }),
  act: (seasonId: string, couchId: string | null, episode: number, id: string, body: { answer: string | null; at?: number; before?: boolean } | { said: string; at: number } | { end: true } | { carry: true } | { uncarry: true } | { letGo: true }) =>
    post<{ ok: true; id?: string; undoUntil?: number }>(seasonUrl(seasonId, `/watch/${episode}/calls/${encodeURIComponent(id)}`, couchQuery(couchId)), "at" in body && typeof body.at === "number" ? { ...body, at: Math.floor(body.at), ...myCopy(seasonId, episode) } : body),
  /** Your answer while you watch, or what happened on the couch's own: kept till it's answered (src/new/outbox.ts). `stopped`: it's open where you are, and
   *  the couch can't have heard where that is.
   *  `had`: you'd one in already. */
  tap: (seasonId: string, couchId: string | null, episode: number, id: string, body: { answer: string | null; at: number; stopped: boolean } | { said: string; at: number }, had = false) =>
    outbox.put({
      kind: "answer" in body ? "call" : "said",
      slot: `${"answer" in body ? "call" : "said"}:${id}`,
      url: seasonUrl(seasonId, `/watch/${episode}/calls/${encodeURIComponent(id)}`, couchQuery(couchId)),
      body: { ...body, at: Math.floor(body.at), ...myCopy(seasonId, episode) },
      stands: had,
      note: { value: "answer" in body ? body.answer : body.said },
    }),
  /** Undo within 10 s; with `at` (your clock), delete one you made while it's open. */
  undo: async (seasonId: string, couchId: string | null, episode: number, id: string, at?: number) => {
    const res = await fetch(seasonUrl(seasonId, `/watch/${episode}/calls/${encodeURIComponent(id)}`, { ...couchQuery(couchId), ...(at == null ? {} : { at: String(Math.floor(at)), ...copyQuery(seasonId, episode) }) }), { method: "DELETE" });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `Couldn't delete it (${res.status})`), { status: res.status });
  },
};

/** One add to Score it: its entry and moment, whom it names, and where your clock was. */
export interface ScoreAdd {
  entry: string;
  moment?: string;
  out?: boolean;
  /** Which way out, where a vote has several (banished as a Traitor, as a Faithful). */
  way?: string;
  people?: string[];
  group?: string;
  on?: string[];
  /** A show call it answers (its shortcut, its card's What happened?). */
  call?: string;
  member?: string;
  votes?: number;
  amount?: number;
  /** Who went home at a vote: which vote of the night, and nobody (no `people`). */
  vote?: number;
  /** A one-answer moment's: which time tonight (a finale's 2nd immunity: BACKLOG 569); the first by default. */
  nth?: number;
  nobody?: boolean;
  at: number;
  mode?: WatchMode;
  replaces?: string;
}

/** Watching together (step 13 part 3): a planned night's session, on its couch. */
export const togetherApi = {
  /** Its version alone while `v` is still it, else the session (null before anyone's opened it); `beat`: still here. */
  read: (seasonId: string, couchId: string, episode: number, planId: string, v: number | null, beat = false) =>
    get<TogetherAnswer>(seasonUrl(seasonId, `/watch/${episode}/together`, { couch: couchId, plan: planId, ...(v != null ? { v: String(v) } : {}), ...(beat ? { beat: "1" } : {}) })),
  join: (seasonId: string, couchId: string, episode: number, planId: string) =>
    post<TogetherAnswer>(seasonUrl(seasonId, `/watch/${episode}/together`, { couch: couchId }), { plan: planId, join: true }),
  /** Start ("3, 2, 1"), pause, resume, an ad break and back, or move it, for everyone in it. */
  move: (seasonId: string, couchId: string, episode: number, id: string, body: { change: TogetherChange; at: number; mode: WatchMode; running: boolean; ad: boolean }) =>
    post<TogetherAnswer>(seasonUrl(seasonId, `/watch/${episode}/together`, { couch: couchId }), { id, ...body, at: Math.floor(body.at) }),
  beat: (seasonId: string, couchId: string, episode: number, id: string) => post<TogetherAnswer>(seasonUrl(seasonId, `/watch/${episode}/together`, { couch: couchId }), { id, beat: true }),
  /** Closing (or the page going away): sent even as the page unloads. */
  leave: (seasonId: string, couchId: string, episode: number, id: string) => {
    void fetch(seasonUrl(seasonId, `/watch/${episode}/together`, { couch: couchId }), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, leave: true }),
      keepalive: true,
    }).catch(() => {});
  },
};

// ── Sports on the couch (docs/PLAN-start-a-game-gpt.md U1's sports slice): finding a game by team or league, a team's season, the
// guide's week, following a team, and starting one of a sport's standard games (src/app/api/sports/*). ──

export type { FoundTeams, TeamSchedule } from "@/lib/server/sports/find";
export type { SportsWeek, WeekGame, WeekSide } from "@/lib/server/sports/week";
export type { CouchLeague, CouchTeam, FollowedTeam, YourFollows } from "@/lib/server/sports/team-follows";
export type { SportStarted } from "@/lib/server/sports/start";
import type { FoundTeams, TeamSchedule } from "@/lib/server/sports/find";
import type { SportsWeek, WeekGame } from "@/lib/server/sports/week";
import type { CouchLeague, CouchTeam, YourFollows } from "@/lib/server/sports/team-follows";
import type { GameTimes, MyGame, SportSeason } from "@/lib/server/sports/mine";
export type { GameTimes } from "@/lib/server/sports/mine";
import type { LeagueNow } from "@/lib/sports/league-now";
import type { TeamForm } from "@/lib/sports/couch-table";
import type { Standings } from "@/lib/sports/standings";
import type { LeagueRosters } from "@/lib/sports/roster-book";
import type { Situation } from "@/lib/sports/situation";
import type { SportStarted } from "@/lib/server/sports/start";

/** Teams, a matchup and leagues some words name, asked once typing pauses (the edge keeps each an hour). */
export function useSportsSearch(q: string) {
  const t = q.trim();
  return useQuery({
    queryKey: ["new-design", "sports-search", t.toLowerCase()],
    queryFn: () => get<FoundTeams>(`/api/sports/search?q=${encodeURIComponent(t)}`),
    enabled: t.length >= 2,
    // Once more, then say so (Add's search shows "Teams didn't load": the check's P2), not three tries in silence.
    retry: 1,
    staleTime: 3600_000,
    placeholderData: keepPreviousData,
  });
}

/** A team's season (with `against`, their meetings), what adding each makes, and the season already made for it. */
export function useTeamSchedule(league: string | null, team: string | null, against: string | null = null) {
  return useQuery({
    queryKey: ["new-design", "team-schedule", league, team, against],
    queryFn: () => get<TeamSchedule>(`/api/sports/schedule?league=${encodeURIComponent(league!)}&team=${encodeURIComponent(team!)}${against ? `&against=${encodeURIComponent(against)}` : ""}`),
    enabled: !!league && !!team,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

/** A game's matchup for a pick (GET /api/sports/matchup: the line and total, each side's record, last five, points a game, who's
 *  hurt, their meetings this season), read when it's opened (docs/design-round/week-pickem-journey.md). ESPN slow to say who plays (`lineups`
 *  "late"), it's asked again a moment later, twice at most: the server has it by then. While who starts is due (from an hour before the start till it's
 *  out), every two minutes, so a page left open through the start says who did. */
export function useMatchup(league: string | null, event: string, away: string, home: string, enabled: boolean) {
  return useQuery({
    queryKey: ["new-design", "matchup", league, event],
    queryFn: () => get<PickMatchup>(`/api/sports/matchup?league=${encodeURIComponent(league!)}&event=${encodeURIComponent(event)}&away=${encodeURIComponent(away)}&home=${encodeURIComponent(home)}`),
    enabled: enabled && !!league,
    staleTime: 10 * 60_000,
    refetchInterval: (q) => (q.state.data?.lineups === "late" && q.state.dataUpdateCount < 3 ? 4_000 : q.state.data?.lineups === "due" ? 2 * 60_000 : false),
    refetchIntervalInBackground: false,
    retry: 1,
  });
}
export type { PickMatchup, MatchupSide, MatchupPlayer } from "@/lib/sports/pick-matchup";
import type { PickMatchup } from "@/lib/sports/pick-matchup";

/** One game for its matchup screen (GET /api/sports/matchup/game: src/lib/sports/matchup-game.ts): teams, records, the score and line
 *  score, team stats, leaders, the predictor. Read again every 15 s while it's on (the live view's poller keeps the play by play). */
export function useMatchupGame(league: string | null, event: string | null) {
  return useQuery(matchupGameRead(league, event));
}
/** Several at once (the games on now a list's players are in: sports/results.tsx useLiveYards), each one's read shared with its screen. */
export function useMatchupGames(league: string, events: string[]) {
  return useQueries({ queries: events.map((e) => matchupGameRead(league, e)) });
}
const faced = <T extends { game: { sides: [MatchupTeam, MatchupTeam] } }>(d: T): T => ({ ...d, game: { ...d.game, sides: facing(...d.game.sides) } });
function matchupGameRead(league: string | null, event: string | null) {
  return queryOptions({
    queryKey: ["new-design", "matchup-game", league, event],
    // ESPN refusing the server, the phone asks ESPN itself (direct.ts).
    queryFn: () => espn.matchup(`/api/sports/matchup/game?league=${encodeURIComponent(league!)}&event=${encodeURIComponent(event!)}`, league!, event!),
    enabled: !!league && !!event,
    // Its two teams in the colours they face each other in, so everything drawn of the game says the same of them (team-look/colours.ts: two blues, and one is in its other colour).
    select: faced,
    staleTime: 10_000,
    // A read that failed (ESPN not answering) is asked again by itself; a game that isn't there (404) isn't.
    refetchInterval: (q) => (q.state.status === "error" ? ((q.state.error as { status?: number } | null)?.status === 404 ? false : 20_000) : q.state.data?.game.state === "in" ? 15_000 : false),
    retry: 1,
  });
}
export type { MatchupGame, MatchupTeam, StatRow, LeaderRow, Leader } from "@/lib/sports/matchup-game";
import type { MatchupTeam } from "@/lib/sports/matchup-game";
import { espn } from "@/lib/sports/direct";
import { facing } from "@/lib/team-look/colours";
import { quickly, sinceAsked, useTooOld } from "./too-old";

/** The couch on one game (GET /api/sports/matchup/couch: src/lib/server/sports/matchup-couch.ts): every couch game it counts in, your
 *  pick in each, and the picks you may see. */
/** Play's Join in, its matchups (src/lib/server/sports/join-in.ts): the couch's one-game sports games that take you, a matchup each with
 *  its teams and who picked which side. Read when Play opens. */
export function useJoinIn(couchId: string | null, enabled = true) {
  return useQuery({
    queryKey: couchKey(couchId, "join-in"),
    queryFn: () => get<{ matchups: JoinInMatchup[] }>(`/api/couches/${couchId}/join-in`),
    enabled: !!couchId && enabled,
    staleTime: 30_000,
  });
}
export type { JoinInMatchup } from "@/lib/server/sports/join-in";
import type { JoinInMatchup } from "@/lib/server/sports/join-in";

export function useMatchupCouch(couchId: string | null, league: string | null, event: string | null) {
  return useQuery({
    queryKey: ["new-design", "matchup-couch", couchId, league, event],
    queryFn: () => get<{ games: MatchupCouchGame[]; asks: CouchAsk[] }>(`/api/sports/matchup/couch?couch=${couchId}&league=${encodeURIComponent(league!)}&event=${encodeURIComponent(event!)}`),
    enabled: !!couchId && !!league && !!event,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}
/** The couch's record on who wins in a league (GET /api/sports/matchup/record: src/lib/server/sports/pick-record.ts), read when it's opened. */
export function usePickRecord(couchId: string | null, league: string) {
  return useQuery({
    queryKey: ["new-design", "pick-record", couchId, league],
    queryFn: () => get<{ people: PickRecord[] }>(`/api/sports/matchup/record?couch=${couchId}&league=${encodeURIComponent(league)}`),
    enabled: !!couchId,
    staleTime: 10 * 60_000,
  });
}
import type { PickRecord } from "@/lib/sports/pick-record";
/** What the couch picked on who wins in a league, for its Games tab (GET /api/sports/couch/picks: src/lib/server/sports/couch-picks.ts): a line a
 *  person. Nothing polls: a pick of yours and a score shown read it again. */
const COUCH_PICKS = ["new-design", "couch-picks"] as const;
export function useCouchPicks(couchId: string | null, league: string) {
  return useQuery({
    queryKey: [...COUCH_PICKS, couchId, league],
    queryFn: () => get<CouchTable>(`/api/sports/couch/picks?couch=${couchId}&league=${encodeURIComponent(league)}`),
    enabled: !!couchId,
    staleTime: 60_000,
  });
}
/** One round of it opened, by its first day: everybody's picks, and what else we played. */
export function useCouchRound(couchId: string | null, league: string, round: string | null) {
  return useQuery({
    queryKey: [...COUCH_PICKS, couchId, league, round],
    queryFn: () => get<CouchRound>(`/api/sports/couch/picks?couch=${couchId}&league=${encodeURIComponent(league)}&round=${round}`),
    enabled: !!couchId && !!round,
    staleTime: 60_000,
  });
}
/**
 * Who wins, picked: on the couch's one sheet for that week, which your first pick puts you on, and in every other game of yours there that asks the same
 * (POST /api/sports/couch/picks: src/lib/server/sports/week-picks.ts). `pick`: a side a game, null takes it back; what it wouldn't take is thrown in
 * words. `open`: the sheet a game's week is on, to go to.
 */
export function useWeekPick(couchId: string | null, league: string) {
  const client = useQueryClient();
  return useMemo(() => {
    const send = async (body: { picks: Record<string, string | null> } | { open: string }) => {
      const r = await post<WeekPicked>(`/api/sports/couch/picks?couch=${couchId}`, { league, ...body });
      for (const k of [COUCH_PICKS, ["new-design", "answers"], ["new-design", "matchup-couch", couchId, league], ["new-design", "calls", couchId, league], ["new-design", "my-sports-games"], couchKey(couchId, "games"), HOME_KEY]) void client.invalidateQueries({ queryKey: k });
      if (r.refused.length) throw new Error(r.refused[0].why);
      return r;
    };
    return { pick: (picks: Record<string, string | null>) => send({ picks }), open: (event: string) => send({ open: event }) };
  }, [client, couchId, league]);
}
import type { WeekPicked } from "@/lib/server/sports/week-picks";

/** How often each of us is right, by what we picked: asked as the season's page opens. */
export function useCouchSeason(couchId: string | null, league: string, enabled = true) {
  return useQuery({
    queryKey: [...COUCH_PICKS, couchId, league, "season"],
    queryFn: () => get<SeasonPicks>(`/api/sports/couch/picks?couch=${couchId}&league=${encodeURIComponent(league)}&season=1`),
    enabled: enabled && !!couchId,
    staleTime: 60_000,
  });
}
import type { CouchRound, CouchTable, SeasonPicks } from "@/lib/sports/couch-picks";
export type { MatchupCouchGame, MatchupPick } from "@/lib/server/sports/matchup-couch";
import type { MatchupCouchGame } from "@/lib/server/sports/matchup-couch";
export type { CouchAsk } from "@/lib/server/sports/asks";
import type { CouchAsk } from "@/lib/server/sports/asks";

/** Your answer to one of the couch's questions on a game (POST /api/sports/ask: asks.ts), null taking it back; the question as it
 *  stands after, or null once nobody's in it. `people`, `ask`: a most's two, and its words, as the screen showed them. */
export function useAnswerAsk(couchId: string | null, league: string) {
  const client = useQueryClient();
  return useCallback(
    async (body: { event: string; team: string; id: string; answer: string | null; line?: number | null; people?: string[]; ask?: string }) => {
      const r = await post<{ ask: CouchAsk | null }>(`/api/sports/ask?couch=${couchId}`, { league, ...body }).catch((e) => {
        // Refused as the game stands now (the two players aren't the question's any more): both reads again, so the next tap is on who is.
        if ((e as { status?: number }).status === 409) {
          void client.invalidateQueries({ queryKey: ["new-design", "matchup", league, body.event] });
          void client.invalidateQueries({ queryKey: ["new-design", "matchup-couch", couchId, league, body.event] });
        }
        throw e;
      });
      void client.invalidateQueries({ queryKey: ["new-design", "matchup-couch", couchId, league, body.event] });
      void client.invalidateQueries({ queryKey: ["new-design", "my-sports-games"] });
      return r.ask;
    },
    [client, couchId, league]
  );
}

/** A week of games from `from` (a day in the East), the pro leagues and `also`'s. */
/**
 * A week's schedule for these leagues alone (/api/sports/week?part=schedule; src/lib/sports/week-parts.ts): who plays and when,
 * nothing of a result, so it keeps half an hour (and on this phone between visits: kept-reads.tsx). The hub's; its results come
 * last (useSportsScores, through sports/week-scores.ts).
 */
export function useSportsSchedule(from: string | null, leagues: string[], enabled = true, o: { kept?: boolean; to?: string } = {}) {
  const { kept, to } = o;
  const extra = [...new Set(leagues)].sort().join(",");
  const qc = useQueryClient();
  /** The newest one here of the same leagues, whatever day it's from. */
  const other = () =>
    qc
      .getQueryCache()
      .findAll({ queryKey: ["new-design", "sports-schedule"] })
      .filter((q) => q.queryKey[3] === extra && q.state.data !== undefined && typeof q.queryKey[2] === "string" && !!from && q.queryKey[2] <= from)
      .sort((a, b) => String(b.queryKey[2]).localeCompare(String(a.queryKey[2])))[0]?.state.data as SportsWeek | undefined;
  return useQuery({
    queryKey: ["new-design", "sports-schedule", from, extra, ...(to ? [to] : [])],
    queryFn: () => get<SportsWeek>(`/api/sports/week?part=schedule&${from ? `from=${from}&` : ""}${to ? `to=${to}&` : ""}also=${encodeURIComponent(extra)}`),
    enabled: enabled && !!extra,
    staleTime: 30 * 60_000,
    placeholderData: (was: SportsWeek | undefined) => was ?? (kept ? other() : undefined),
  });
}

/**
 * These games' results (/api/sports/week?part=scores), asked by their ids for the days they're on: only the games you may see
 * (shown, or with hiding off), and only once `enabled` (the page is up: scores come last). A change of the games keeps the results
 * already in until the new ones land. `old`: one of `begun` is on, and what's here of it is too old to be read as now (too-old.ts).
 */
export function useSportsScores(leagues: string[], from: string | null, to: string | null, events: string[], enabled = true, begun: string[] = []) {
  const extra = [...new Set(leagues)].sort().join(",");
  const ids = [...new Set(events)].sort().join(",");
  const key = `scores|${extra}|${from}|${to}|${ids}`;
  const q = useQuery({
    queryKey: ["new-design", "sports-scores", extra, from, to, ids],
    queryFn: () => sinceAsked(key, () => get<{ games: GameResult[] }>(`/api/sports/week?part=scores&from=${from}&to=${to}&also=${encodeURIComponent(extra)}&events=${encodeURIComponent(ids)}`)),
    enabled: enabled && !!extra && !!ids && !!from && !!to,
    staleTime: 60_000,
    // Each minute while one of `begun` isn't over.
    refetchInterval: (q) => (q.state.data && begun.some((id) => q.state.data!.games.find((g) => g.id === id)?.state !== "post") ? 60_000 : false),
    placeholderData: keepPreviousData,
    ...quickly,
  });
  const { refetch } = q;
  const on = enabled && begun.some((id) => q.data?.games.some((g) => g.id === id && g.state === "in"));
  const old = useTooOld(key, { on, askedAt: q.data?.askedAt ?? null, every: 60_000, again: () => refetch({ cancelRefetch: true }) });
  return { data: q.data, isFetching: q.isFetching, isFetched: q.isFetched, old };
}
export type { GameResult } from "@/lib/sports/week-parts";
import type { GameResult } from "@/lib/sports/week-parts";

/** `follow`: asked again each minute while a game in it is on, for a page that's left open through one (a week's picks: they said nobody had a point and
 *  every game was still to come, three minutes after the first was over: 2026-12-24). */
export function useSportsWeek(from: string | null, also: string[] = [], enabled = true, one: { only?: boolean; to?: string | null; follow?: boolean } = {}) {
  const extra = [...new Set(also)].sort().join(",");
  // `only`: just `also`'s leagues, to `to` (a league's page's week, docs/PLAN-sports-couch.md B1).
  const only = !!one.only && !!extra;
  const to = only ? (one.to ?? null) : null;
  return useQuery({
    queryKey: ["new-design", "sports-week", from, extra, only, to],
    queryFn: () =>
      get<SportsWeek>(`/api/sports/week?${from ? `from=${from}&` : ""}${extra ? `also=${encodeURIComponent(extra)}` : ""}${only ? `&only=1${to ? `&to=${to}` : ""}` : ""}`),
    enabled,
    staleTime: 2 * 60_000,
    refetchInterval: (q) => (one.follow && q.state.data?.days.some((d) => d.games.some((g) => onNow(g))) ? 60_000 : false),
    placeholderData: keepPreviousData,
  });
}
/** Begun, by its own word or by the clock, and not over. */
const onNow = (g: Pick<WeekGame, "state" | "at" | "called">) => !g.called && (g.state === "in" || (g.state === "pre" && !!g.at && Date.parse(g.at) <= Date.now()));

/** The couch's teams (those anyone on it follows, and those in the games it plays) and its leagues (those anyone on it follows). */
export function useCouchTeams(couchId: string | null) {
  return useQuery({
    queryKey: ["new-design", "couch-teams", couchId],
    queryFn: () => get<{ teams: CouchTeam[]; leagues: CouchLeague[] }>(`/api/sports/couch?couch=${couchId}`),
    enabled: !!couchId,
    // Changed by your own follows and recordings, which refresh it at once (round 475: asked less on each return to the app).
    staleTime: 10 * 60_000,
  });
}

/**
 * The spoiler shield (BACKLOG 427; /api/sports/held): each league's hold window (a game that began before it counts as seen) and the
 * games you've shown, from your account. Read again every few minutes, since a window moves as a new week or day's first game begins.
 */
export function useSportsHeld(enabled = true) {
  return useQuery({
    queryKey: ["new-design", "sports-held"],
    queryFn: () => get<{ windows: Record<string, string>; shown: string[]; moved?: number }>("/api/sports/held"),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
    enabled,
  });
}

/** The sports games you're watching as if live (the design round's step 7; /api/sports/recordings): hidden until you've watched. */
export function useSportsRecordings(enabled = true) {
  return useQuery({
    queryKey: ["new-design", "sports-recordings"],
    queryFn: () => get<{ recordings: { game: string; league: string; name?: string | null; startsAt?: string | null }[] }>("/api/sports/recordings"),
    // Changed by your own follows and recordings, which refresh it at once (round 475: asked less on each return to the app).
    staleTime: 10 * 60_000,
    enabled,
  });
}

/** The teams you follow, in the order you followed them (for somebody on no couch: there's none to read them from), each saying
 *  whether it's your team in its league, and the leagues you follow (a league's Follow). */
export function useYourTeams(enabled = true) {
  return useQuery({
    queryKey: ["new-design", "your-teams"],
    queryFn: () => get<YourFollows>("/api/sports/follow"),
    // Changed by your own follows and recordings, which refresh it at once (round 475: asked less on each return to the app).
    staleTime: 10 * 60_000,
    enabled,
  });
}

/** The games you play, by their provider's ids, with your pick on each (/api/sports/mine), and the sports seasons your games and
 *  your couches' are on, with their leagues. */
export function useMySportsGames(enabled = true) {
  return useQuery({
    queryKey: ["new-design", "my-sports-games"],
    queryFn: () => get<{ games: MyGame[]; seasons: SportSeason[]; times: GameTimes[] }>("/api/sports/mine"),
    staleTime: 60_000,
    enabled,
  });
}

/** Your results in a sports league (/api/sports/results; docs/design-round/sports-results-spec.md): each of your games there with
 *  each answer of yours and how it went, your points and place. Held results are the caller's to hold (sports/results.tsx). */
export function useSportsResults(league: string | null, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "sports-results", league],
    queryFn: () => get<{ results: SportResult[]; games: ResultGame[] }>(`/api/sports/results?league=${encodeURIComponent(league!)}`),
    enabled: enabled && !!league,
    staleTime: 60_000,
  });
}
export type { ResultGame, SportPick, SportResult };

/** Where a league's season is today (/api/sports/league/now: its week, or the off-season and when it's back), for its card in Your
 *  shows. The same for everyone and kept ten minutes at the edge; a league's calendar changes once a day. */
export function useLeaguesNow(leagues: string[]) {
  return useQueries({
    queries: leagues.map((league) => ({
      queryKey: ["new-design", "league-now", league],
      queryFn: () => get<LeagueNow>(`/api/sports/league/now?league=${encodeURIComponent(league)}`),
      staleTime: 30 * 60_000,
      retry: 1,
    })),
  });
}

/** What each league is called: its code where that's its name ("NFL"), else as its calendar has it ("Premier League" for "soccer/eng.1"), which is
 *  asked for only then; null while that's on its way. */
export function useLeagueNames(leagues: string[]): Record<string, string | null> {
  const ask = leagues.filter((l) => leagueName(l) !== l.split("/").pop()!.toUpperCase());
  const nows = useLeaguesNow(ask);
  return Object.fromEntries(
    leagues.map((l) => {
      const q = nows[ask.indexOf(l)];
      return [l, q ? (q.data?.leagueName ?? (q.fetchStatus === "fetching" ? null : leagueName(l))) : leagueName(l)];
    })
  );
}

/** The couch's table in a league (/api/sports/league/teams: each team's record, last five and meetings with the others; a league's
 *  This week, docs/PLAN-sports-couch.md B1). The same for everyone and kept ten minutes at the edge; results, so the page hides them. */
/** A league's standings (the Standings tab: /api/sports/league/standings), the same for everyone; null when the provider has none. */
export function useLeagueStandings(league: string, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "league-standings", league],
    queryFn: () => get<{ standings: Standings | null }>(`/api/sports/league/standings?league=${encodeURIComponent(league)}`),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** The real games an episode of a sports season is (/api/sports/game/seasons?season=&episode=; docs/PLAN-live-view.md slice 1), by
 *  start: its Watch along opens the game's live view. */
export function useEpisodeGames(seasonId: string | null, episode: number | null) {
  return useQuery({
    queryKey: ["new-design", "episode-games", seasonId, episode],
    queryFn: () => get<{ games: { league: string; event: string; startsAt: string | null }[] }>(`/api/sports/game/seasons?season=${seasonId}&episode=${episode}`),
    enabled: !!seasonId && episode != null,
    staleTime: 60_000,
  });
}

/** The seasons a real game is in and its episode in each (/api/sports/game/seasons; docs/PLAN-sports-couch.md B4): a game's sheet
 *  matches the couch's games to it. */
export function useGameSeasons(league: string, event: string | null) {
  return useQuery({
    queryKey: ["new-design", "game-seasons", league, event],
    queryFn: () => get<{ seasons: { seasonId: string; episode: number; team?: string | null }[] }>(`/api/sports/game/seasons?league=${encodeURIComponent(league)}&event=${encodeURIComponent(event!)}`),
    enabled: !!event,
    staleTime: 60_000,
  });
}

/** A league's every team by name (/api/sports/league/teams?all=1): Every team where the provider has no standings. */
export type LeagueTeam = { id: string; name: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null };
export function useLeagueTeamList(league: string, enabled = true) {
  return useQuery({
    queryKey: ["new-design", "league-team-list", league],
    queryFn: () => get<{ teams: LeagueTeam[] }>(`/api/sports/league/teams?league=${encodeURIComponent(league)}&all=1`),
    enabled,
    staleTime: 10 * 60_000,
  });
}

export function useLeagueTeams(league: string, teams: string[], enabled = true) {
  const ids = [...new Set(teams)].sort().join(",");
  return useQuery({
    queryKey: ["new-design", "league-teams", league, ids],
    queryFn: () => get<{ teams: TeamForm[] }>(`/api/sports/league/teams?league=${encodeURIComponent(league)}&teams=${encodeURIComponent(ids)}`),
    enabled: enabled && !!ids,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

/**
 * Where a live game stands now (/api/sports/now: the score, the clock, football's ball and down), asked every 15 s while `on` and
 * the screen is visible (React Query pauses its interval in a hidden tab), until the game's over. Only for a game you may be shown
 * live: the strip never passes `on` for a hidden one. `old`: what it has is too old to be read as now (too-old.ts), and it's being asked again.
 */
export function useLiveNow(league: string, event: string, on: boolean) {
  const key = `now|${league}|${event}`;
  const { data, refetch } = useQuery({
    queryKey: ["new-design", "sports-now", league, event],
    queryFn: () => sinceAsked(key, () => get<Situation & { asOf: string }>(`/api/sports/now?league=${encodeURIComponent(league)}&event=${encodeURIComponent(event)}`)),
    enabled: on,
    refetchInterval: (q) => (q.state.data?.status === "post" ? false : 15_000),
    refetchIntervalInBackground: false,
    staleTime: 10_000,
    ...quickly,
  });
  const old = useTooOld(key, { on: on && data?.status === "in", askedAt: data?.askedAt ?? null, every: 15_000, again: () => refetch({ cancelRefetch: true }) });
  return { data, old };
}

/** Start (on) or stop (off: you've watched it) watching a game as if live, the list kept in the cache as the server answers it. */
export function useSetRecording() {
  const qc = useQueryClient();
  return useCallback(
    async (game: string, league: string, on: boolean) => {
      // At once on this screen, then as the server has it.
      qc.setQueryData<{ recordings: { game: string; league: string }[] }>(["new-design", "sports-recordings"], (old) => ({
        recordings: on ? [{ game, league }, ...(old?.recordings ?? []).filter((r) => r.game !== game)] : (old?.recordings ?? []).filter((r) => r.game !== game),
      }));
      const out = await sendJson<{ recordings: { game: string; league: string }[] }>("/api/sports/recordings", "POST", { game, league, on });
      qc.setQueryData(["new-design", "sports-recordings"], out);
    },
    [qc]
  );
}

export const sportsApi = {
  /** Follow or stop following a team (following one follows its league); answers what you follow. */
  follow: (league: string, team: string, follow: boolean) => sendJson<YourFollows>("/api/sports/follow", "POST", { league, team, follow }),
  /** Follow or stop following a league, no team needed (its teams stay as they are); answers what you follow. */
  followLeague: (league: string, follow: boolean) => sendJson<YourFollows>("/api/sports/follow", "POST", { league, follow }),
  /** Make a team you follow your team in its league; answers what you follow. */
  myTeam: (league: string, team: string) => sendJson<YourFollows>("/api/sports/follow", "POST", { league, team, myTeam: true }),
  /** Add a team's games (or its season, or their meetings with `against`): made or found, and followed. */
  add: (body: { league: string; team: string; games?: string[]; whole?: "season" | "meetings"; against?: string; follow?: boolean }) =>
    sendJson<{ seasonId: string; made: boolean; name: string; games: string[] }>("/api/sports/add", "POST", body),
  /** Add a league's slate. */
  addSlate: (league: string, slate: { stage?: string; cadence?: string }, follow = true) => sendJson<{ seasonId: string; name: string; episodes: number }>("/api/sports/add", "POST", { league, slate, follow }),
  /** Start one of the sport's standard games on a team's games, or on a sport's season that's here; Undo is wizardApi.undo. */
  start: (couchId: string, body: { game: string; tell: boolean; league?: string; team?: string; games?: string[]; whole?: "season" | "meetings"; against?: string; slate?: { stage?: string; cadence?: string }; seasonId?: string; from?: number; to?: number; only?: boolean; make?: MakeAsk; first?: FirstMove; at?: number; another?: boolean }) =>
    sendJson<SportStarted>(`/api/sports/start?couch=${couchId}`, "POST", body),
  /** A made call taken back by its maker while it's still open (BACKLOG 346): its game and its line in the chat, for everyone. */
  deleteCall: async (couchId: string, leagueId: string) => {
    const res = await fetch(`/api/sports/calls?couch=${encodeURIComponent(couchId)}&call=${encodeURIComponent(leagueId)}`, { method: "DELETE" });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || `Couldn't delete it (${res.status})`);
  },
  /** One player's average a game in one stat, from their season line (Make a game's line for someone the kept finals hardly know). */
  makeLine: (league: string, athlete: string, stat: string) =>
    get<{ perGame: number | null; games: number; last: MakeLineGame[] }>(`/api/sports/make?league=${encodeURIComponent(league)}&athlete=${encodeURIComponent(athlete)}&stat=${encodeURIComponent(stat)}`),
};

export type { MakeOptions, MakePlayer, MakeAgain, MakeLineGame } from "@/lib/server/sports/make";
import type { MakeOptions, MakeLineGame } from "@/lib/server/sports/make";
import type { MakeAsk } from "@/lib/sports/make-game";
import type { MidCall } from "@/lib/server/sports/midgame";
import type { CouchAsks } from "@/lib/sports/ask-couch";
export type { MidCall } from "@/lib/server/sports/midgame";

/** Make a game's options (docs/PLAN-make-a-game.md step 4): the two teams' players with their averages, and the couch's Again. */
export function useMakeOptions(league: string | null, teams: string[], couchId: string | null) {
  return useQuery({
    queryKey: ["new-design", "make-options", league, teams.join(","), couchId],
    queryFn: () => get<MakeOptions>(`/api/sports/make?league=${encodeURIComponent(league!)}&teams=${encodeURIComponent(teams.join(","))}${couchId ? `&couch=${encodeURIComponent(couchId)}` : ""}`),
    enabled: !!league && teams.length > 0,
    staleTime: 5 * 60_000,
  });
}

/** A player's average a game in a stat, from their season line, while chosen. */
export function useMakeLine(league: string | null, athlete: string | null, stat: string | null) {
  return useQuery({
    queryKey: ["new-design", "make-line", league, athlete, stat],
    queryFn: () => sportsApi.makeLine(league!, athlete!, stat!),
    enabled: !!league && !!athlete && !!stat,
    staleTime: 60 * 60_000,
  });
}

export type { LoggedGame } from "@/lib/server/sports/player-log";
import type { LoggedGame } from "@/lib/server/sports/player-log";
import { markBotSeats } from "./ui/bot-seats";
import { noteBallots } from "./show/ballot/open";
import { noteStories } from "./show/story/open";
import type { Errand } from "@/lib/outbox";
import { ask, keepPick, outbox } from "./outbox";
import { placeFirst, placeWaits, sayPlace } from "./sports/place";

/** A sport's player's games in a season, newest first, up to where you may be told. */
/** A sport's athlete's past seasons (sports/history.ts): the last three before this one, asked when their sheet opens. */
export interface PastSeason {
  season: number;
  label: string;
  lines: { category: string; name: string; season: string; labels: string[]; values: string[]; team: string | null }[];
}
/** `team`: theirs, so a name two players share finds the right one (step 1.3). */
export function useAthleteHistory(seasonId: string | null, name: string | null, enabled = true, team: string | null = null) {
  return useQuery({
    queryKey: ["new-design", "athlete-history", seasonId, name, team],
    queryFn: () => get<{ seasons: PastSeason[]; source: string | null; unavailable: boolean }>(`/api/seasons/${seasonId}/athlete-history?name=${encodeURIComponent(name!)}${team ? `&team=${encodeURIComponent(team)}` : ""}`),
    enabled: enabled && !!seasonId && !!name,
    staleTime: 60 * 60_000,
  });
}

/** `team`: theirs, so a name two players share finds the right one (step 1.3). */
export function usePlayerLog(seasonId: string | null, name: string | null, enabled = true, team: string | null = null) {
  return useQuery({
    queryKey: ["new-design", "player-log", seasonId, name, team],
    queryFn: () => get<{ games: LoggedGame[]; newer: boolean }>(`/api/seasons/${seasonId}/player-log?name=${encodeURIComponent(name!)}${team ? `&team=${encodeURIComponent(team)}` : ""}`),
    enabled: enabled && !!seasonId && !!name,
    staleTime: 60_000,
  });
}

// ---- Settings Round 3b (A17): the players' vote on a moment a game's rules gained mid-season (moment-votes.ts) ----

export type { OpenVote, MomentVote } from "@/lib/server/moment-votes";
import type { OpenVote as Vote, MomentVote as VoteAnswer } from "@/lib/server/moment-votes";

/** The votes open for you in this couch's games on the season (settled ones drop off). Read with the show; nothing polls. */
export const useMomentVotes = (seasonId: string, couchId: string | null, enabled = true) =>
  useQuery({
    queryKey: ["new-design", "moment-votes", seasonId, couchId],
    queryFn: () => get<{ votes: Vote[] }>(seasonUrl(seasonId, "/moment-votes", { couch: couchId ?? "" })),
    enabled: !!couchId && enabled,
    staleTime: 60_000,
  });

export const momentVotes = {
  cast: (seasonId: string, couchId: string, leagueId: string, id: string, vote: VoteAnswer) =>
    sendJson<{ votes: Vote[] }>(seasonUrl(seasonId, "/moment-votes", { couch: couchId }), "POST", { leagueId, id, vote }),
  /** Whoever runs the game (its Commissioner): count one from the start, or from the episode it was recorded from. */
  decide: (seasonId: string, couchId: string, leagueId: string, id: string, to: "start" | "next") =>
    sendJson<{ batch: string }>(seasonUrl(seasonId, "/backstage/games", { couch: couchId }), "PATCH", { leagueId, moment: { id, to } }),
};

// ---- a fan's call, and I'm watching (docs/PLAN-sports-couch.md C2: src/lib/server/sports/calls.ts, watching.ts) ----

export type { CallGame } from "@/lib/sports/fan-call";
export type { Watching } from "@/lib/server/sports/watching";
export type { Lap, OpenLap } from "@/lib/server/sports/laps";
export type { LapResult } from "@/lib/server/league-chat";

type LapsRead = { open: import("@/lib/server/sports/laps").OpenLap[]; laps: import("@/lib/server/sports/laps").Lap[]; gifs?: boolean };

/** The victory lap (C3): your open laps among `teams` (none: your own teams in the league, the server's) and the couch's laps. */
export function useLaps(couchId: string | null, league: string, teams: string[]) {
  const ids = [...new Set(teams)].sort();
  return useQuery({
    queryKey: ["new-design", "laps", couchId, league, ids.join(",")],
    queryFn: () => get<LapsRead>(`/api/sports/laps?couch=${couchId}&league=${encodeURIComponent(league)}&teams=${ids.join(",")}`),
    enabled: !!couchId,
    staleTime: 30_000,
  });
}

/** Take a lap (a GIF and a line), say Not this time (`skip`), or take yours back; then what shows laps reads again. */
export function useLapActions(couchId: string | null, league: string) {
  const client = useQueryClient();
  const after = useCallback(() => {
    void client.invalidateQueries({ queryKey: ["new-design", "laps", couchId, league] });
    void client.invalidateQueries({ queryKey: ["new-design", "couch-hub"] });
    void client.invalidateQueries({ queryKey: ["new-design", "room-latest", league, couchId] });
    void client.invalidateQueries({ queryKey: ["new-design", "room-counts", league, couchId] });
  }, [client, couchId, league]);
  const take = useCallback(
    async (body: { event: string; team: string; gif?: GifHit | null; line?: string; skip?: boolean }) => {
      const r = await post<LapsRead>(`/api/sports/laps?couch=${couchId}`, { league, ...body });
      after();
      return r;
    },
    [after, couchId, league]
  );
  const takeBack = useCallback(
    async (event: string) => {
      const res = await fetch(`/api/sports/laps?couch=${couchId}&league=${encodeURIComponent(league)}&event=${encodeURIComponent(event)}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Couldn't take it back (${res.status})`);
      after();
    },
    [after, couchId, league]
  );
  return { take, takeBack };
}

/** The couch's call and rivalry games in a league this season (every winner pick, public), each with its teams and final: one read
 *  a league, whatever teams a screen shows (the calls' own events name theirs: docs/PLAN-sports-polish.md step 0). */
export function useCallGames(couchId: string | null, league: string) {
  return useQuery({
    queryKey: ["new-design", "calls", couchId, league],
    queryFn: () => get<{ games: import("@/lib/sports/fan-call").CallGame[] }>(`/api/sports/calls?couch=${couchId}&league=${encodeURIComponent(league)}`),
    enabled: !!couchId,
    staleTime: 30_000,
  });
}

/** Call, back or fade (side null takes it back); the read put in place. */
export function useCallPick(couchId: string | null, league: string) {
  const client = useQueryClient();
  return useCallback(
    async (body: { event: string; team: string; side: string | null }) => {
      const r = await post<{ game: import("@/lib/sports/fan-call").CallGame | null }>(`/api/sports/calls?couch=${couchId}`, { league, ...body });
      client.setQueriesData<{ games: import("@/lib/sports/fan-call").CallGame[] }>({ queryKey: ["new-design", "calls", couchId, league] }, (old) => {
        if (!old) return old;
        const prev = old.games.find((g) => g.event === body.event && g.kind === "call");
        const rest = old.games.filter((g) => !(g.event === body.event && g.kind === "call"));
        return { games: r.game ? [...rest, { ...r.game, winner: prev?.winner ?? r.game.winner, teams: prev?.teams ?? r.game.teams }] : rest };
      });
      void client.invalidateQueries({ queryKey: HOME_KEY });
      void client.invalidateQueries({ queryKey: ["new-design", "mine"] });
      void client.invalidateQueries({ queryKey: COUCH_PICKS });
      return r.game;
    },
    [client, couchId, league]
  );
}

/** Someone behind live: the comments around their moment, in whole minutes (five back, one on), so viewers near one moment share an
 *  answer at the edge; the line still shows nothing past the moment itself. */
export type RedditWindow = { from: number; to: number };
export const redditWindow = (moment: number): RedditWindow => ({ from: Math.floor((moment - 5 * 60_000) / 60_000) * 60_000, to: Math.ceil((moment + 60_000) / 60_000) * 60_000 });

/** Where a Reddit thread is for: an episode, or a game (its teams' abbreviations and short names, and its start, ISO). */
export type RedditPlace = { season: string; n: number } | { league: string; teams: string[]; names?: string[]; at: string };
export type ThreadInUse = import("@/lib/server/reddit").RedditThread & { added?: true };
export type AddedThread = import("@/lib/server/reddit-place").AddedThread;
type OfferedThread = import("@/lib/server/reddit").OfferedThread;
const placeKey = (p: RedditPlace) => ("season" in p ? `ep:${p.season}:${p.n}` : `game:${p.league}:${[...p.teams].sort().join(",")}:${p.at}`);
const placeQuery = (p: RedditPlace) => new URLSearchParams("season" in p ? { season: p.season, n: String(p.n) } : { league: p.league, teams: p.teams.join(","), names: (p.names ?? []).join(","), at: p.at });
/** When you last added a thread here or took one out: sent as `v`, a fresh key at the edge, so your own change shows at once (everyone
 *  else's within the edge's minute). */
const pickedAt = new Map<string, number>();
/** ...with the threads your couch added (`t`, their ids), read in the finder's place. */
const pickedV = (p: RedditPlace, t = "") => `${t ? `&t=${t}` : ""}${pickedAt.has(placeKey(p)) ? `&v=${pickedAt.get(placeKey(p))}` : ""}`;

async function pickSend<T>(method: "POST" | "DELETE", body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/reddit/pick", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const got = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(got.error || "Reddit didn't answer. Try again.");
  return got as T;
}

/**
 * The threads people added here by hand that you see (/api/reddit/pick): your couch's and yours, and which of everyone's are yours to take
 * out. Read as the talk opens and once a minute (a friend may add one). `ids`: what the reads below ask for in the finder's place;
 * `ready`: they're known, so the first read is the right one. And finding one, adding it, taking it out.
 */
/** `mine`: what you add is yours alone (just-me.ts); what the couch added is still there to read. */
export function useRedditAdded(place: RedditPlace, couchId: string | null, on: boolean, mine = false) {
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ["new-design", "reddit-added", placeKey(place), couchId],
    queryFn: () => get<{ added: AddedThread[] }>(`/api/reddit/pick?${placeQuery(place)}${couchId ? `&couch=${couchId}` : ""}`),
    enabled: on,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    staleTime: 50_000,
    retry: 0,
  });
  const key = placeKey(place);
  const kept = useMemo(() => (typeof window === "undefined" ? null : keptTalk.of(key)?.theirs), [key]);
  const added = q.data?.added ?? [];
  const again = async () => {
    pickedAt.set(placeKey(place), Date.now());
    await client.invalidateQueries({ queryKey: ["new-design", "reddit-added"] });
    await Promise.all([client.invalidateQueries({ queryKey: ["new-design", "reddit-open"] }), client.invalidateQueries({ queryKey: ["new-design", "reddit-around"] })]);
  };
  return {
    ready: !on || q.isFetched,
    added,
    // (Till they're read, what they were here last time.)
    ids: q.data
      ? added
          .filter((t) => t.whose !== "everyone")
          .map((t) => t.id)
          .join(",")
      : (kept ?? ""),
    /** `upto`: behind live, your moment in the thread's own time. */
    look: (ask: { q?: string; link?: string }, upto: number | null) =>
      get<{ threads: OfferedThread[]; why: string | null }>(`/api/reddit/find?${placeQuery(place)}${ask.q ? `&q=${encodeURIComponent(ask.q)}` : ""}${ask.link ? `&link=${encodeURIComponent(ask.link)}` : ""}${upto != null ? `&upto=${Math.round(upto)}` : ""}`),
    add: async (link: string) => {
      const r = await pickSend<{ whose: AddedThread["whose"] }>("POST", { ...place, couch: mine ? null : couchId, link });
      await again();
      return r.whose;
    },
    takeOut: async (t: AddedThread) => {
      await pickSend("DELETE", { ...place, couch: couchId, sub: t.sub, whose: t.whose });
      await again();
    },
  };
}

// ---- a thread, read into the talk ----

/** An episode's thread or a game's as it's read: who's talking in it, and its comments around your moment (live: the newest). */
export type ThreadRead = { threads: ThreadInUse[]; comments: import("@/lib/server/reddit").RedditComment[]; subs: string[]; airAt?: number | null; names?: string[]; away?: boolean };
/** All of it at once, for somebody who's just come to where they are: what was said before then too (the best of each minute, every one counted), and where nothing has been
 *  since it began, when the first is (`next`). `of`: what it's a thread for. */
export type ThreadOpened = ThreadRead & {
  of?: string;
  history?: import("@/lib/server/reddit").RedditComment[];
  counts?: import("@/lib/server/reddit").RedditCounts[];
  filling?: boolean;
  next?: { sub: string; at: number }[];
  /** The threads put up for the hours before it, whose words are in `history` too (1200). */
  before?: ThreadInUse[];
  upto?: number;
};
/** Up to where: so far into an episode's airing (its phone needn't know when that was), or a moment of the thread's own. Whole minutes, shared at the edge. */
export type OpenAt = { into: number } | { upto: number; /** Watching it live: the newest is what comes next. */ live?: boolean };
/** The words a history brings: the best few of each minute (the rest are counted, and read when a stretch is opened whole). */
const HISTORY_A_MINUTE = { episode: 5, game: 3 };

const apiOf = (p: RedditPlace) => `/api/reddit/${"season" in p ? "episode" : "game"}?${placeQuery(p)}`;
const openKey = (p: RedditPlace, at: OpenAt | null, theirs: string) => ["new-design", "reddit-open", placeKey(p), at && ("into" in at ? `into:${at.into}` : at.upto), theirs];
const aroundKey = (p: RedditPlace, from: number | null, theirs: string) => ["new-design", "reddit-around", placeKey(p), from, theirs];
const openRead = (client: QueryClient, p: RedditPlace, at: OpenAt | null, theirs: string) => ({
  queryKey: openKey(p, at, theirs),
  queryFn: async (): Promise<ThreadOpened> => {
    const had = client.getQueryData<ThreadOpened>(openKey(p, at, theirs));
    const got = await get<ThreadOpened>(`${apiOf(p)}&${"into" in at! ? `into=${at.into}` : `upto=${at!.upto}`}&pace=${HISTORY_A_MINUTE["season" in p ? "episode" : "game"]}${had?.filling ? "&more=1" : ""}${pickedV(p, theirs)}`);
    // What's around your moment came with it, so that isn't asked for as well.
    if (!had && !got.away) {
      const upto = "upto" in at! ? at.upto : got.airAt != null ? got.airAt + at!.into : null;
      const from = "upto" in at! && at.live ? null : upto != null ? redditWindow(upto + 30_000).from : undefined;
      if (from !== undefined && !client.getQueryData(aroundKey(p, from, theirs))) client.setQueryData<ThreadRead>(aroundKey(p, from, theirs), got);
    }
    return { ...got, of: placeKey(p) };
  },
});
/** Asked before it's opened (a way back in is on the screen), so it's there as it is. Once a minute at most, and none with Reddit off. */
export function warmTalk(client: QueryClient, p: RedditPlace, at: OpenAt) {
  try {
    if (localStorage.getItem("gys-reddit-amount") === "off") return;
  } catch {
    /* private browsing: it's as anybody has it */
  }
  const theirs = keptTalk.of(placeKey(p))?.theirs ?? "";
  void client.prefetchQuery({ ...openRead(client, p, at, theirs), staleTime: 60_000 });
}

/**
 * A thread for the talk. Coming in (`at`: a new one each time you've opened it or gone somewhere else in it), one ask brings all of it, and from then on what's around your
 * moment is asked for as it moves (`win`; null live, the newest), every `every` ms while `on`. Till the first answer there's the last this phone had of it (`from` it: what was
 * on its way here already, or what was read the last time), and `coming` says more is: "first", nothing's here yet; "more", it's from before where you are.
 */
export function useRedditThread(place: RedditPlace, { at, soon = false, on, win, every, added }: { at: OpenAt | null; /** It will be asked for as soon as it's known where they are, or whose it is. */ soon?: boolean; on: boolean; win: RedditWindow | null; every: number; added: { ids: string; ready: boolean } }) {
  const client = useQueryClient();
  const key = placeKey(place);
  const theirs = added.ids;
  const open = useQuery({
    ...openRead(client, place, at, theirs),
    enabled: !!at,
    placeholderData: (was: ThreadOpened | undefined) => {
      if (was?.of === key) return was;
      const [, , of] = openKey(place, null, "");
      const here = client.getQueryCache().findAll({ queryKey: ["new-design", "reddit-open", of] }).filter((q) => q.state.data).sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)[0];
      return (here?.state.data as ThreadOpened | undefined) ?? keptTalk.of(key)?.read;
    },
    refetchInterval: (q) => (q.state.data?.filling ? 3_000 : q.state.data?.away || q.state.status === "error" ? 10_000 : false),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    retry: 1,
  });
  const answered = !!at && !!open.data && !open.isPlaceholderData;
  const around = useQuery({
    queryKey: aroundKey(place, win?.from ?? null, theirs),
    queryFn: () => get<ThreadRead>(`${apiOf(place)}${win ? `&from=${win.from}&to=${win.to}` : ""}${pickedV(place, theirs)}`),
    placeholderData: keepPreviousData,
    enabled: on && (answered || open.isError),
    refetchInterval: every,
    refetchIntervalInBackground: false,
    staleTime: every * 0.75,
    retry: 1,
  });
  // (An answer about no thread, and one from before the couch's own were known, aren't the last word.)
  const read: ThreadRead | undefined = around.data && !around.isPlaceholderData && around.dataUpdatedAt >= open.dataUpdatedAt ? around.data : answered ? open.data : (around.data ?? open.data);
  const away = answered && !!open.data!.away;
  const failed = (!answered && open.isError) || (away && !open.data!.history?.length);
  const coming = !at ? (soon ? "first" : null) : failed ? null : !answered || (!added.ready && !read?.threads.length) ? (open.data?.threads.length ? "more" : "first") : open.data!.filling && !open.data!.history?.length ? "first" : null;
  const readAt = read && read === around.data ? around.dataUpdatedAt : open.dataUpdatedAt;
  return { read, /** When it came in. */ readAt, opened: open.data, answered, failed, coming: coming as "first" | "more" | null, filling: answered && !!open.data!.filling };
}

/** The talk as it last stood here, kept on this phone: one of them, what had reached them and no more (kept up to half a day, and gone with signing out: lib/auth-client.ts). */
const KEPT_TALK = "gys-talk";
const KEPT_TALK_MS = 12 * 3_600_000;
type KeptTalk = { of: string; at: number; theirs: string; read: ThreadOpened };
const keptTalk = {
  of(key: string): KeptTalk | null {
    try {
      const v = JSON.parse(localStorage.getItem(KEPT_TALK) ?? "null") as KeptTalk | null;
      return v?.of === key && Date.now() - v.at < KEPT_TALK_MS && Array.isArray(v.read?.threads) && Array.isArray(v.read.history) ? v : null;
    } catch {
      return null;
    }
  },
  put(v: KeptTalk) {
    try {
      localStorage.setItem(KEPT_TALK, JSON.stringify(v));
    } catch {
      /* private browsing, or full: it's read again next time */
    }
  },
};
/** ...as it's left, the phone's put away, and now and then while it's up. `said`: what's reached them. */
export function useKeepTalk(place: RedditPlace, theirs: string, read: ThreadRead | undefined, before: ThreadInUse[] | undefined, said: import("@/lib/server/reddit").RedditComment[], on: boolean) {
  const now = useRef<() => void>(() => {});
  const key = placeKey(place);
  useEffect(() => {
    now.current = () => {
      if (!on || !read || !said.length) return;
      const history = said.slice(-250).map(({ id, sub, at, score, body, url }) => ({ id, sub, at, score, body, url }));
      keptTalk.put({ of: key, at: Date.now(), theirs, read: { of: key, threads: read.threads, before, comments: [], subs: read.subs, airAt: read.airAt, names: read.names, history } });
    };
  });
  useEffect(() => {
    const keep = () => now.current();
    const hid = () => document.visibilityState === "hidden" && keep();
    const t = setInterval(keep, 20_000);
    document.addEventListener("visibilitychange", hid);
    window.addEventListener("pagehide", keep);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", hid);
      window.removeEventListener("pagehide", keep);
      keep();
    };
  }, [key]);
}

/** A game's recap Reddit (BACKLOG 306): each team's thread's most voted comment in each part of the game (`parts`, whole minutes, so
 *  everyone's recap shares an answer at the edge); asked again each minute while the kept copy fills in. */
export function useRedditBest(league: string, teams: string[], names: string[], startsAt: string | null, parts: { from: number; to: number }[], on: boolean) {
  const best = parts.map((p) => `${Math.floor(p.from / 60_000) * 60_000}-${Math.ceil(p.to / 60_000) * 60_000}`).join(",");
  const q = new URLSearchParams({ league, teams: teams.join(","), names: names.join(","), at: startsAt ?? "", best });
  return useQuery({
    queryKey: ["new-design", "reddit-best", league, teams.join(","), startsAt, best],
    queryFn: () => get<{ best: (import("@/lib/server/reddit").RedditComment & { window: number })[]; subs: string[] }>(`/api/reddit/game?${q}`),
    enabled: on && !!startsAt && teams.length > 0 && parts.length > 0,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    staleTime: 50_000,
    retry: 1,
  });
}

/** Part of a thread, whole, for a stretch of the talk opened whole ("See all 77"): the same reads someone at that moment has. */
export const readReddit = (place: RedditPlace, theirs: string, win: RedditWindow) =>
  get<{ comments: import("@/lib/server/reddit").RedditComment[] }>(`/api/reddit/${"season" in place ? "episode" : "game"}?${placeQuery(place)}&from=${win.from}&to=${win.to}&whole=1${pickedV(place, theirs)}`).then((r) => r.comments);

/** A call from any game card, by anyone on the couch (docs/PLAN-sport-show.md slice 1; POST /api/sports/call): the first tap
 *  starts the couch's one-game Pick'em on the game, a later one joins it; side null takes yours back. The calls read put in place. */
export function useGameCall(couchId: string | null, league: string) {
  const client = useQueryClient();
  return useCallback(
    async (body: { event: string; team: string; side: string | null }) => {
      const r = await post<{ game: import("@/lib/sports/fan-call").CallGame | null }>(`/api/sports/call?couch=${couchId}`, { league, ...body });
      client.setQueriesData<{ games: import("@/lib/sports/fan-call").CallGame[] }>({ queryKey: ["new-design", "calls", couchId, league] }, (old) => {
        if (!old) return old;
        const prev = old.games.find((g) => g.event === body.event && g.kind === "call");
        const rest = old.games.filter((g) => !(g.event === body.event && g.kind === "call"));
        return { games: r.game ? [...rest, { ...r.game, winner: prev?.winner ?? r.game.winner, teams: prev?.teams ?? r.game.teams }] : rest };
      });
      void client.invalidateQueries({ queryKey: ["new-design", "calls", couchId, league] });
      void client.invalidateQueries({ queryKey: HOME_KEY });
      void client.invalidateQueries({ queryKey: ["new-design", "my-sports-games"] });
      void client.invalidateQueries({ queryKey: COUCH_PICKS });
      return r.game;
    },
    [client, couchId, league]
  );
}

/** C4 (solo): your own calls on some teams this season, your season calls, and the teams' regular seasons. No teams: your own in
 *  the league, worked out on the server (one read from the first render: docs/PLAN-sports-polish.md step 0). */
export type OwnRead = import("@/lib/server/sports/own").OwnRead;
export function useOwnCalls(league: string, teams: string[], enabled = true) {
  const ids = [...new Set(teams)].sort();
  return useQuery({
    queryKey: ["new-design", "own-calls", league, ids.join(",")],
    queryFn: () => get<OwnRead>(`/api/sports/own?league=${encodeURIComponent(league)}&teams=${ids.join(",")}`),
    enabled,
    staleTime: 30_000,
  });
}

/** Your own call on a team's game (side null takes it back), or the season call ({ wins }); every own read refreshed. */
export function useOwnPick(league: string) {
  const client = useQueryClient();
  return useCallback(
    async (body: { team: string; event: string; side: string | null } | { team: string; wins: number }) => {
      const r = await post<OwnRead>("/api/sports/own", { league, ...body });
      await client.invalidateQueries({ queryKey: ["new-design", "own-calls", league] });
      void client.invalidateQueries({ queryKey: HOME_KEY });
      void client.invalidateQueries({ queryKey: ["new-design", "mine"] });
      return r;
    },
    [client, league]
  );
}

/** Who on the couch is watching a game in the league now (sharing When I'm watching; yours always); and who's said they're in for one, before it started. */
export function useWatching(couchId: string | null, league: string) {
  return useQuery({
    queryKey: ["new-design", "watching", couchId, league],
    queryFn: () => get<WhosWatching>(`/api/sports/watching?couch=${couchId}&league=${encodeURIComponent(league)}`),
    enabled: !!couchId,
    staleTime: 30_000,
    refetchInterval: 120_000,
  });
}

/** The calls the app asks while the couch watches a game (server/sports/midgame.ts), as you may see them at your moment (`at()`: ms, null
 *  live, read as it asks), and what they've asked each other for. `every`: asked again that often (ms), or not. */
export function useMidCalls(couchId: string | null, league: string, event: string, o: { at?: () => number | null; every?: number | false; on?: boolean } = {}) {
  const { at } = o;
  return useQuery({
    queryKey: midKey(couchId, league, event),
    queryFn: () => {
      const m = at?.() ?? null;
      return get<MidRead>(`/api/sports/midgame?couch=${couchId}&league=${encodeURIComponent(league)}&event=${encodeURIComponent(event)}${m != null ? `&at=${Math.round(m)}` : ""}&v=${MID_PAGE}`);
    },
    enabled: !!couchId && o.on !== false,
    staleTime: 10_000,
    refetchInterval: o.every ?? false,
  });
}
type MidRead = { calls: MidCall[]; /** (Not where nobody can ask: a sport that hasn't it, a server from before.) */ asks?: CouchAsks };
/** What this page has of it (server/sports/midgame.ts PAGE, ASKS). */
const MID_PAGE = 3;
/** Ask the couch one, take yours back, or say that one of theirs has come up here. What there is then comes back, and stands in the read. */
export type MidAsk = { ask: { kind: string; man?: string } } | { unask: true } | { come: { play: string; at: number; make: MakeAsk; want: string } };
export function useMidAsk(couchId: string | null, league: string, event: string) {
  const client = useQueryClient();
  return useCallback(
    async (what: MidAsk, moment: number | null): Promise<MidRead> => {
      // (Where they are is their account's to say: told first where it hasn't heard.)
      for (const f of moment == null ? [] : placeFirst(event)) await post(f.url, f.body);
      const r = await post<MidRead>(`/api/sports/midgame?couch=${couchId}`, { league, event, v: MID_PAGE, ...what, ...(moment != null && { moment: Math.round(moment) }) });
      await client.cancelQueries({ queryKey: midKey(couchId, league, event) });
      client.setQueryData<MidRead>(midKey(couchId, league, event), r);
      return r;
    },
    [client, couchId, league, event]
  );
}
const midKey = (couchId: string | null, league: string, event: string) => ["new-design", "midgame", couchId, league, event];
export interface MidAnswer {
  play: string;
  at: number;
  make: MakeAsk;
  answer: string;
  bet?: number | null;
  moment?: number;
  alone?: boolean;
  /** Watching it live: when the call closed is the server's to say, not this phone's. */
  live?: boolean;
  /** What it was asked for as, where it's somebody's (ask-couch.ts askId): whose it was goes with the first answer, if nobody's phone has got through to say so. */
  want?: string;
}
/** Answer one, by way of what's kept till it's answered (src/new/outbox.ts): a tap in a dead zone, or just before the watch along's left, still
 *  counts. Its call as it stands goes in the read as it's in. */
export function useAnswerMidgame(couchId: string | null, league: string, event: string) {
  const client = useQueryClient();
  return useCallback(
    (body: MidAnswer, o: { ago?: number; had?: boolean } = {}): { key: string; done: Promise<MidCall> } => {
      const { key, done } = outbox.put({ kind: "mid", slot: `mid:${couchId}:${event}:${body.play}`, url: `/api/sports/midgame?couch=${couchId}`, body: { league, event, v: MID_PAGE, ...body, ...(!body.live && placeWaits(event) ? { stopped: true } : {}) }, first: body.live ? null : placeFirst(event), stands: !!o.had, ago: o.ago, note: { couchId, event, bet: body.bet ?? null } });
      return {
        key,
        done: done.then((r) => {
          const call = r.call as MidCall | undefined;
          // (Another tab sent it: the next read has it.)
          if (!call) throw new Error("");
          client.setQueryData<MidRead>(midKey(couchId, league, event), (was) => ({ ...was, calls: [...(was?.calls ?? []).filter((c) => c.id !== call.id), call].sort((a, b) => a.at - b.at) }));
          return call;
        }),
      };
    },
    [client, couchId, league, event]
  );
}
/** The answers to a game's calls that haven't been sent yet, newest last. */
export const midWaiting = (waiting: Errand[], couchId: string | null, event: string): (MidAnswer & { key: string })[] =>
  waiting.filter((e) => e.kind === "mid" && e.note.couchId === couchId && e.note.event === event).map((e) => ({ ...(e.body as unknown as MidAnswer), key: e.key }));

type WhosWatching = { watching: import("@/lib/server/sports/watching").Watching[]; /** (Not in a read a phone kept from before.) */ in?: import("@/lib/server/sports/watching").Watching[] };
/** You're watching it, or not after all; with `at`, when a game that hasn't started does, you're in for it. Never by opening one that's just you (just-me.ts). */
export function useSetWatching(couchId: string | null, league: string) {
  const client = useQueryClient();
  return useCallback(
    async (game: string, on: boolean, at?: string | null) => {
      if (on && isJustMe(game)) return [];
      const r = await post<WhosWatching>(`/api/sports/watching?couch=${couchId}`, { league, game, on, ...(at ? { at } : {}) });
      client.setQueryData(["new-design", "watching", couchId, league], r);
      return r.watching;
    },
    [client, couchId, league]
  );
}
/** Closed by your own hand: the couch isn't told you're on it any more. Only said, never waited for. */
export function useLeftWatching(couchId: string | null, league: string) {
  const client = useQueryClient();
  return useCallback(
    (game: string) => {
      if (!couchId) return;
      void fetch(`/api/sports/watching?couch=${couchId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ league, game, on: false, left: true }), keepalive: true })
        .then(async (r) => r.ok && client.setQueryData(["new-design", "watching", couchId, league], (await r.json()) as WhosWatching))
        .catch(() => {});
    },
    [client, couchId, league]
  );
}
/** The couch's switch on a game (just-me.ts), from its door and from inside it. Off, whoever's told you're on it stops being: your place goes on being kept, as
 *  yours, and your marks on it are taken back, on every couch of yours, as many tries as it takes. On, they're told again, once it's `begun`. */
export function useCouchSwitch(couchId: string | null, league: string, game: string) {
  const just = useJustMe(game);
  const client = useQueryClient();
  const turn = useCallback(
    (on: boolean, begun: boolean) => {
      setJustMe(game, !on);
      sayPlace(game, league);
      if (!couchId || (on && !begun)) return;
      // (The same slot both ways: turned back before it was sent, only the last of them goes.)
      const told = outbox.put({ kind: "watching", slot: `watching:${game}`, url: `/api/sports/watching?couch=${couchId}`, body: { league, game, on, ...(on ? {} : { everywhere: true }) } });
      told.done.then((r) => r.watching && client.setQueryData(["new-design", "watching", couchId, league], r), () => {});
    },
    [client, couchId, league, game]
  );
  return { just, turn };
}
